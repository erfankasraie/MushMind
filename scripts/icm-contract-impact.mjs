#!/usr/bin/env node
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? fallback : process.argv[index + 1];
};
const base = arg('--base', 'origin/main');
const head = arg('--head', 'HEAD');
const changedPaths = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf8' })
  .split('\n').map((value) => value.trim()).filter(Boolean);

const backendPath = 'src/index.js';
const backend = readFileSync(backendPath, 'utf8');
const lines = backend.split('\n');

function cleanSql(value) {
  return value.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');
}
function referencedTables(value) {
  const sql = cleanSql(value);
  const names = new Set();
  const patterns = [
    /\b(?:FROM|JOIN|INTO|UPDATE|TABLE|REFERENCES)\s+["'`]?([a-z_][a-z0-9_]*)/gi,
    /\bDELETE\s+FROM\s+["'`]?([a-z_][a-z0-9_]*)/gi,
  ];
  for (const pattern of patterns) for (const match of sql.matchAll(pattern)) {
    const name = match[1].toLowerCase();
    if (!['select', 'set', 'values', 'where', 'on', 'excluded'].includes(name)) names.add(name);
  }
  return [...names].sort();
}
function routeLabel(line) {
  const exact = line.match(/url\.pathname\s*===\s*["']([^"']+)["']/);
  if (exact) return exact[1];
  const starts = line.match(/url\.pathname\.startsWith\(["']([^"']+)["']\)/);
  if (starts) return starts[1] + '*';
  const regex = line.match(/url\.pathname\.match\((\/.*?\/[a-z]*)\)/);
  if (regex) return regex[1];
  if (/url\.pathname/.test(line)) return line.trim().slice(0, 140);
  return null;
}

const routeStarts = [];
for (let i = 0; i < lines.length; i++) {
  if (!/url\.pathname/.test(lines[i])) continue;
  const label = routeLabel(lines[i]);
  if (label && (label.startsWith('/api/') || label.includes('api/'))) routeStarts.push({ line: i, label });
}
const routes = routeStarts.map((route, index) => {
  const end = routeStarts[index + 1]?.line ?? lines.length;
  const body = lines.slice(route.line, end).join('\n');
  return { ...route, end, tables: referencedTables(body) };
});

function migrationTables(file) {
  const sql = readFileSync(file, 'utf8');
  const tables = new Set();
  const patterns = [
    /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?([a-z_][a-z0-9_]*)/gi,
    /\bALTER\s+TABLE\s+["'`]?([a-z_][a-z0-9_]*)/gi,
    /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?["'`]?([a-z_][a-z0-9_]*)/gi,
    /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?["'`]?[^\s]+\s+ON\s+["'`]?([a-z_][a-z0-9_]*)/gi,
  ];
  for (const pattern of patterns) for (const match of sql.matchAll(pattern)) tables.add(match[1].toLowerCase());
  return [...tables].sort();
}
const migrationFiles = readdirSync('migrations').filter((file) => file.endsWith('.sql')).map((file) => path.join('migrations', file));
const migrationCatalog = migrationFiles.map((file) => ({ file, tables: migrationTables(file) }));
const changedMigrations = migrationCatalog.filter((entry) => changedPaths.includes(entry.file));
const changedTables = new Set(changedMigrations.flatMap((entry) => entry.tables));

const migrationImpacts = [...changedTables].map((table) => ({
  table,
  endpoints: routes.filter((route) => route.tables.includes(table)).map((route) => route.label),
}));
const backendChanged = changedPaths.includes(backendPath);
const apiChanged = backendChanged ? routes : [];
const allReferencedTables = [...new Set(routes.flatMap((route) => route.tables))].sort();

const output = [
  '# ICM — API & D1 Contract Impact',
  '',
  '## API route inventory (static extraction)',
  ...routes.map((route) => `- \`${route.label}\` (src/index.js:${route.line + 1}) → ${route.tables.length ? route.tables.map((table) => `\`${table}\``).join(', ') : 'no D1 table reference found in route block'}`),
  '',
  '## Changed migration impact',
  ...(changedMigrations.length ? changedMigrations.flatMap((entry) => [
    `### ${entry.file}`,
    `- DDL tables: ${entry.tables.length ? entry.tables.map((table) => `\`${table}\``).join(', ') : 'none confidently detected'}`,
    ...entry.tables.map((table) => {
      const consumers = routes.filter((route) => route.tables.includes(table));
      return `- \`${table}\` consumers: ${consumers.length ? consumers.map((route) => `\`${route.label}\``).join(', ') : 'no API route mapped'}`;
    }),
  ]) : ['- No SQL migration changed in this PR.']),
  '',
  '## Backend/API change impact',
  ...(backendChanged ? [
    '- src/index.js changed: review the complete API inventory above, authentication/session guards, request validation, response shapes and error behavior.',
    `- D1 tables referenced by route blocks: ${allReferencedTables.map((table) => `\`${table}\``).join(', ')}`,
  ] : ['- src/index.js unchanged; no direct API route rewrite inferred.']),
  '',
  '## Contract review checklist',
  '- Verify each changed endpoint request/response shape and its frontend caller.',
  '- Verify player ownership predicates, authorization gates and same-origin/Telegram authentication paths.',
  '- For changed D1 tables, inspect all mapped endpoint consumers, foreign keys, indexes, uniqueness, transaction/idempotency behavior and migration ordering.',
  '- Static extraction is heuristic: SQL assembled in helpers, dynamic identifiers, indirect D1 access and route blocks with shared helpers may be missed or over-attributed.',
  '- This report is read-only. It does not execute migrations, query production D1 or deploy Workers.',
  '',
].join('\n');

process.stdout.write(output);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, output + '\n');
