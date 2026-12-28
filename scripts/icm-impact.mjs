#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const base = arg('--base', 'origin/main');
const head = arg('--head', 'HEAD');
const changed = execFileSync('git', ['diff', '--name-status', '--find-renames', `${base}...${head}`], { encoding: 'utf8' })
  .trim().split('\n').filter(Boolean).map((line) => {
    const [status, ...paths] = line.split('\t');
    return { status, paths };
  });
const changedPaths = [...new Set(changed.flatMap((entry) => entry.paths))];

function sourceFiles(directory) {
  if (!statSync(directory, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(?:js|mjs|ts)$/.test(entry.name) ? [full] : [];
  });
}

function resolveLocalImport(fromFile, specifier) {
  const basePath = path.normalize(path.join(path.dirname(fromFile), specifier));
  const candidates = [basePath, ...['.js', '.mjs', '.ts', '.json'].map((ext) => basePath + ext),
    path.join(basePath, 'index.js'), path.join(basePath, 'index.mjs')];
  return candidates.find((candidate) => statSync(candidate, { throwIfNoEntry: false })?.isFile()) ?? null;
}

const graph = new Map();
for (const file of ['src', 'public', 'tests', 'scripts'].flatMap(sourceFiles)) {
  const source = readFileSync(file, 'utf8');
  const imports = new Set();
  const patterns = [
    /(?:import|export)\s+(?:[^'"]*?\s+from\s*)?['"]([^'"]+)['"]/g,
    /import\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      if (!match[1].startsWith('.')) continue;
      const resolved = resolveLocalImport(file, match[1]);
      if (resolved) imports.add(resolved);
    }
  }
  graph.set(file, imports);
}

const reverseGraph = new Map();
for (const [consumer, dependencies] of graph) {
  for (const dependency of dependencies) {
    if (!reverseGraph.has(dependency)) reverseGraph.set(dependency, new Set());
    reverseGraph.get(dependency).add(consumer);
  }
}
const impactedConsumers = new Set();
const queue = changedPaths.filter((file) => graph.has(file));
while (queue.length) {
  const dependency = queue.shift();
  for (const consumer of reverseGraph.get(dependency) ?? []) {
    if (impactedConsumers.has(consumer)) continue;
    impactedConsumers.add(consumer);
    queue.push(consumer);
  }
}

const domains = [
  { name: 'Backend / API / authentication', match: (p) => /^src\/(?!frontend\.js$)/.test(p) || /^wrangler\.jsonc$/.test(p), checks: ['npm run check:backend', 'npm test'], workers: ['mushmind (backend)'] },
  { name: 'Frontend / Web Game / static assets', match: (p) => /^public\//.test(p) || p === 'src/frontend.js' || /^vite\.config\.(js|ts)$/.test(p) || /^wrangler\.frontend\.jsonc$/.test(p), checks: ['npm run build:frontend', 'npm test', 'inspect dist/ asset output'], workers: ['mushmind-web (frontend)'] },
  { name: 'D1 schema / persistence', match: (p) => /^migrations\//.test(p) || /(^|\/)(schema|database)\.[^/]+$/.test(p), checks: ['npm run db:check', 'review migration ordering and data preservation', 'review foreign keys and idempotency'], workers: ['mushmind (backend)'] },
  { name: 'Tests / validation', match: (p) => /^tests\//.test(p) || /^\.github\/workflows\//.test(p) || /^scripts\//.test(p), checks: ['npm test', 'npm run check'], workers: [] },
  { name: 'Product / architecture documentation', match: (p) => /^docs\//.test(p) || /(^|\/)AGENTS\.md$/.test(p), checks: ['review source-of-truth alignment', 'verify referenced paths and commands'], workers: [] },
  { name: 'Dependencies / build configuration', match: (p) => /^(package\.json|package-lock\.json|vite\.config\.[^/]+|wrangler[^/]*\.jsonc)$/.test(p), checks: ['npm install --no-audit --no-fund', 'npm run check'], workers: ['review both Worker build/deploy paths'] },
];

const matched = domains.map((domain) => ({ ...domain, files: changedPaths.filter(domain.match) })).filter((domain) => domain.files.length);
const workers = [...new Set(matched.flatMap((domain) => domain.workers))];
const highRisk = matched.some((domain) => ['D1 schema / persistence', 'Backend / API / authentication'].includes(domain.name));
const lines = [
  '# ICM — Change Impact Report',
  '',
  `- Base: \`${base}\``,
  `- Head: \`${head}\``,
  `- Changed paths: **${changedPaths.length}**`,
  `- Risk signal: **${highRisk ? 'HIGH — mandatory security/data review' : matched.length > 2 ? 'MEDIUM — cross-domain review' : 'LOW — scoped review'}** (heuristic; human review remains required)`,
  '',
  '## Affected domains',
];

if (!matched.length) lines.push('- No changed paths detected.');
for (const domain of matched) {
  lines.push('', `### ${domain.name}`, ...domain.files.map((file) => `- \`${file}\``), '', '**Suggested validation**', ...domain.checks.map((check) => `- \`${check}\``));
}

lines.push('', '## Import-graph consumers (static analysis)', ...(impactedConsumers.size
  ? [...impactedConsumers].sort().map((file) => `- \`${file}\``)
  : ['- No transitive local JavaScript/TypeScript consumers found for changed source files.']),
  '', '## Worker impact', ...(workers.length ? workers.map((worker) => `- ${worker}`) : ['- No Worker deployment impact inferred from changed paths.']),
  '', '## Review notes',
  '- Import graph covers relative static imports, re-exports and literal dynamic imports in src/, public/, tests/ and scripts/.',
  '- Regex-based parsing can miss aliased, generated, package, computed dynamic and non-JavaScript dependencies; inspect callers and runtime wiring manually.',
  '- A suggested Worker is not an instruction to deploy; deployment requires the normal release process.', '');

const report = lines.join('\n');
process.stdout.write(report);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) appendFileSync(summary, report + '\n');
