#!/usr/bin/env node
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const base=arg('--base','origin/main'),head=arg('--head','HEAD');
const changed=execFileSync('git',['diff','--name-only',base+'...'+head],{encoding:'utf8'}).split('\n').map(x=>x.trim()).filter(Boolean);
const backend=readFileSync('src/index.js','utf8').split('\n');
function label(line){
 const a=line.match(/url\.pathname\s*===\s*["']([^"']+)["']/);if(a)return a[1];
 const b=line.match(/url\.pathname\.startsWith\(["']([^"']+)["']\)/);if(b)return b[1]+'*';
 const c=line.match(/url\.pathname\.match\((\/.*?\/[a-z]*)\)/);return c?c[1]:null;
}
const starts=[];
for(let i=0;i<backend.length;i++){if(!/url\.pathname/.test(backend[i]))continue;const l=label(backend[i]);if(l&&l!=='/api/*'&&(l.startsWith('/api/')||l.includes('api/')))starts.push({line:i,label:l});}
function tablesOf(s){
 const clean=s.replace(/--[^\n]*/g,' ').replace(/\/\*[\s\S]*?\*\//g,' '),out=new Set();
 const re=/\b(?:FROM|JOIN|INTO|UPDATE|TABLE|REFERENCES)\s+["'\x60]?([a-z_][a-z0-9_]*)/gi;
 for(const m of clean.matchAll(re)){const n=m[1].toLowerCase();if(!['select','set','values','where','on','excluded'].includes(n))out.add(n);}
 return [...out].sort();
}
const routes=starts.map((r,i)=>({ ...r,tables:tablesOf(backend.slice(r.line,starts[i+1]?.line??backend.length).join('\n')) }));
function prefix(label){
 if(label.endsWith('*'))return label.slice(0,-1);
 if(label.startsWith('/^'))return label.slice(2).replace(/\\\//g,'/').match(/^\/[a-zA-Z0-9_./-]*/)?.[0]||'/api/';
 return label;
}
function mapped(path,r){const p=prefix(r.label);return r.label.endsWith('*')||r.label.startsWith('/^')?path.startsWith(p):(path===p||path.startsWith(p.endsWith('/')?p:p+'/'));}
function fnName(lines,i){for(let n=i;n>=Math.max(0,i-80);n--){const m=lines[n].match(/(?:async\s+)?function\s+([\w$]+)|(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/);if(m)return m[1]||m[2];}return 'module/top-level';}
const tracked=execFileSync('git',['ls-files','public'],{encoding:'utf8'}).split('\n').map(x=>x.trim()).filter(Boolean);
const files=tracked.filter(f=>/\.(js|mjs|html)$/.test(f));
const callers=[];
const endpointRe=/(["'\x60])(\/api\/[^"'\x60\s]*)\1/g;
for(const file of files){let src;try{src=readFileSync(file,'utf8')}catch{continue;}const lines=src.split('\n');for(let i=0;i<lines.length;i++)for(const m of lines[i].matchAll(endpointRe)){const prefix=lines[i].slice(0,m.index);if(!/(?:\bapi|\bfetch|\bterritoryRequest)\s*\(\s*$/.test(prefix))continue;const raw=m[2].split(/[?#]/,1)[0];callers.push({file,line:i+1,path:raw.replace(/\$\{[^}]+\}/g,'*'),fn:fnName(lines,i)});}}
const unique=[...new Map(callers.map(c=>[c.file+':'+c.line+':'+c.path,c])).values()];
const migrations=execFileSync('git',['ls-files','migrations'],{encoding:'utf8'}).split('\n').map(x=>x.trim()).filter(x=>x.endsWith('.sql')&&changed.includes(x));
const changedTables=new Set();
for(const file of migrations){const sql=readFileSync(file,'utf8');const pats=[
/\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["'\x60]?([a-z_][a-z0-9_]*)/gi,
/\bALTER\s+TABLE\s+["'\x60]?([a-z_][a-z0-9_]*)/gi,
/\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?["'\x60]?([a-z_][a-z0-9_]*)/gi,
/\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?[^\s]+\s+ON\s+["'\x60]?([a-z_][a-z0-9_]*)/gi];
for(const re of pats)for(const m of sql.matchAll(re))changedTables.add(m[1].toLowerCase());}
const frontendChanged=changed.filter(f=>files.includes(f)),backendChanged=changed.includes('src/index.js');
const routeFor=c=>routes.filter(r=>mapped(c.path,r));
const affectedRoutes=routes.filter(r=>backendChanged||r.tables.some(t=>changedTables.has(t)));
const affectedCallers=unique.filter(c=>routeFor(c).some(r=>affectedRoutes.includes(r)));
const report=[
'# ICM — Frontend → API → D1 Contract Impact','',
'## Frontend endpoint callers',
...unique.map(c=>{const hits=routeFor(c);return '- '+c.file+':'+c.line+' ('+c.fn+') → '+c.path+' → '+(hits.length?hits.map(r=>r.label+' ['+(r.tables.join(', ')||'no table inferred')+']').join('; '):'no backend route confidently matched');}),
'','## Changed frontend impact',
...(frontendChanged.length?frontendChanged.flatMap(f=>{const entries=unique.filter(c=>c.file===f);return ['### '+f,...(entries.length?entries.map(c=>'- '+c.path+' ('+c.fn+')'):['- No literal API path found; inspect dynamic URL builders.'])]}):['- No tracked frontend HTML/JS caller file changed.']),
'','## Changed backend / migration impact',
...(backendChanged||migrations.length?[
...(backendChanged?['- Backend route source changed; review all extracted frontend callers.']:[]),
...(migrations.length?['- Changed migrations: '+migrations.join(', '),'- DDL tables: '+([...changedTables].sort().join(', ')||'none confidently detected')]:[]),
'- Candidate affected frontend callers: '+affectedCallers.length,
...affectedCallers.map(c=>'  - '+c.file+':'+c.line+' → '+c.path+' ('+c.fn+')'),
...affectedRoutes.map(r=>'- Route '+r.label+' (src/index.js:'+ (r.line+1)+') → '+(r.tables.join(', ')||'no table inferred'))
]:['- No backend route source or migration changed.']),
'','## Coverage and limitations',
'- Scanned tracked browser files: '+files.length+'; endpoint references: '+unique.length+'; backend route guards: '+routes.length+'.',
'- Detects literal /api paths and template placeholders. It can miss concatenated paths, constants, wrapper indirection, computed routes and runtime-generated URLs.',
'- Route-prefix and SQL-table mapping are heuristic; shared helpers can cause false positives or misses. Nearby function names are context hints, not a call graph.',
'- Read-only: no API requests, D1 queries or migrations, runtime edits or deployments.'
].join('\n');
process.stdout.write(report);
if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n');
