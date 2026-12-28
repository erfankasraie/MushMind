#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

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

const domains = [
  { name: 'Backend / API / authentication', match: (p) => /^src\//.test(p) || /^wrangler\.jsonc$/.test(p), checks: ['npm run check:backend', 'npm test'], workers: ['mushmind (backend)'] },
  { name: 'Frontend / Web Game / static assets', match: (p) => /^public\//.test(p) || /^vite\.config\.(js|ts)$/.test(p) || /^wrangler\.frontend\.jsonc$/.test(p), checks: ['npm run build:frontend', 'npm test', 'inspect dist/ asset output'], workers: ['mushmind-web (frontend)'] },
  { name: 'D1 schema / persistence', match: (p) => /^migrations\//.test(p) || /(^|\/)(schema|database)\.[^/]+$/.test(p), checks: ['npm run db:check', 'review migration ordering and data preservation', 'review foreign keys and idempotency'], workers: ['mushmind (backend)'] },
  { name: 'Tests / validation', match: (p) => /^tests\//.test(p) || /^\.github\/workflows\//.test(p) || /^scripts\//.test(p), checks: ['npm test', 'npm run check'], workers: [] },
  { name: 'Product / architecture documentation', match: (p) => /^docs\//.test(p) || /(^|\/)AGENTS\.md$/.test(p), checks: ['review source-of-truth alignment', 'verify referenced paths and commands'], workers: [] },
  { name: 'Dependencies / build configuration', match: (p) => /^(package\.json|package-lock\.json|vite\.config\.[^/]+|wrangler[^/]*\.jsonc)$/.test(p), checks: ['npm install --no-audit --no-fund', 'npm run check'], workers: ['review both Worker build/deploy paths'] },
];

const matched = domains.map((domain) => ({ ...domain, files: changed.flatMap((entry) => entry.paths).filter(domain.match) })).filter((domain) => domain.files.length);
const workers = [...new Set(matched.flatMap((domain) => domain.workers))];
const highRisk = matched.some((domain) => ['D1 schema / persistence', 'Backend / API / authentication'].includes(domain.name));
const lines = [
  '# ICM — Change Impact Report',
  '',
  `- Base: \`${base}\``,
  `- Head: \`${head}\``,
  `- Changed paths: **${new Set(changed.flatMap((entry) => entry.paths)).size}**`,
  `- Risk signal: **${highRisk ? 'HIGH — mandatory security/data review' : matched.length > 2 ? 'MEDIUM — cross-domain review' : 'LOW — scoped review'}** (heuristic; human review remains required)`,
  '',
  '## Affected domains',
];

if (!matched.length) lines.push('- No changed paths detected.');
for (const domain of matched) {
  lines.push('', `### ${domain.name}`, ...domain.files.map((file) => `- \`${file}\``), '', '**Suggested validation**', ...domain.checks.map((check) => `- \`${check}\``));
}

lines.push('', '## Worker impact', ...(workers.length ? workers.map((worker) => `- ${worker}`) : ['- No Worker deployment impact inferred from changed paths.']), '', '## Review notes', '- This report is a path-based heuristic, not a dependency graph or proof of runtime impact.', '- Inspect callers, imports, service bindings, API contracts and D1 queries before approval.', '- A suggested Worker is not an instruction to deploy; deployment requires the normal release process.', '');

const report = lines.join('\n');
process.stdout.write(report);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) appendFileSync(summary, report + '\n');
