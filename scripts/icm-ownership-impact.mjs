#!/usr/bin/env node
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const base=arg('--base','origin/main'),head=arg('--head','HEAD');
const changed=execFileSync('git',['diff','--name-only',base+'...'+head],{encoding:'utf8'}).split('\n').map(x=>x.trim()).filter(Boolean);
const registry=JSON.parse(readFileSync('docs/ICM/CONTRACT_OWNERSHIP.json','utf8'));
const backendPath='src/index.js',backend=readFileSync(backendPath,'utf8'),backendLines=backend.split('\n');
const tracked=execFileSync('git',['ls-files','src','public'],{encoding:'utf8'}).split('\n').map(x=>x.trim()).filter(Boolean).filter(x=>/\.(js|mjs|ts)$/.test(x));
const source=new Map(tracked.map(file=>[file,readFileSync(file,'utf8')]));

function routeInfo(line,index){
 const context=backendLines.slice(Math.max(0,index-2),index+4).join(' ');
 const method=context.match(/request\.method\s*===\s*["'](GET|POST|PUT|PATCH|DELETE)["']/)?.[1]||'ANY';
 const exact=line.match(/url\.pathname\s*===\s*["']([^"']+)["']/);
 if(exact)return {method,path:exact[1]};
 const starts=line.match(/url\.pathname\.startsWith\(["']([^"']+)["']\)/);
 if(starts){if(starts[1]==='/api/')return null;return {method,path:starts[1]+'*'};}
 const regex=line.match(/url\.pathname\.match\((\/.*?\/[a-z]*)\)/);
 if(regex){
  let pattern=regex[1],last=pattern.lastIndexOf('/');
  pattern=pattern.slice(1,last).replace(/\\\//g,'/');
  if(pattern.startsWith('^'))pattern=pattern.slice(1);
  pattern=pattern.replace(/\$$/,'').replace(/\(\?:[^)]*\)|\([^)]*\)/g,'*');
  if(pattern.startsWith('/api/sessions/'))pattern='/api/sessions/*';
  return {method,path:pattern,regex:regex[1]};
 }
 if(line.includes('new RegExp')&&line.includes('/api/explore/'))return {method:'POST',path:'/api/explore/*'};
 if(line.includes('claimMatch'))return {method:'POST',path:'/api/quests/*/claim'};
 return null;
}
function blockEnd(startLine){
 const text=backendLines.slice(startLine).join('\n');
 let state='code',depth=0,opened=false,escape=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i],next=text[i+1];
  if(state==='line'){if(ch==='\n')state='code';continue;}
  if(state==='block'){if(ch==='*'&&next==='/'){state='code';i++;}continue;}
  if(state==='single'||state==='double'||state==='template'){
   if(escape){escape=false;continue;}
   if(ch==='\\'){escape=true;continue;}
   if((state==='single'&&ch==="'")||(state==='double'&&ch==='"')||(state==='template'&&ch==='\x60'))state='code';
   continue;
  }
  if(ch==='/'&&next==='/'){state='line';i++;continue;}
  if(ch==='/'&&next==='*'){state='block';i++;continue;}
  if(ch==="'"){state='single';continue;}
  if(ch==='"'){state='double';continue;}
  if(ch==='\x60'){state='template';continue;}
  if(ch==='{'){depth++;opened=true;continue;}
  if(ch==='}'&&opened){depth--;if(depth===0){return startLine+text.slice(0,i+1).split('\n').length-1;}}
 }
 return Math.min(backendLines.length-1,startLine+80);
}
const routeStarts=[],seen=new Set();
for(let i=0;i<backendLines.length;i++){
 const line=backendLines[i];
  const matchVar=line.match(/const\s+(forestPathMatch|chapterReadMatch|exploreMatch|claimMatch|sessionMatch)\s*=/);
  if(!/url\.pathname/.test(line)&&!matchVar)continue;
  let info=routeInfo(line,i),start=i;
 if(matchVar){
  const variable=matchVar[1];
  for(let j=i+1;j<Math.min(backendLines.length,i+7);j++){
   if(new RegExp('\\b'+variable+'\\b').test(backendLines[j])&&/^\s*if\s*\(/.test(backendLines[j])){start=j;break;}
  }
 }
 if(!info&&matchVar&&matchVar[1]==='claimMatch')info={method:'POST',path:'/api/quests/*/claim'};
 if(!info&&matchVar&&matchVar[1]==='exploreMatch')info={method:'POST',path:'/api/explore/*'};
 if(!info||!info.path.startsWith('/api/')||info.path==='/api/*')continue;
 if(!/^\s*if\s*\(/.test(backendLines[start]))continue;
 if(seen.has(start))continue;seen.add(start);
 routeStarts.push({...info,line:start});
}
routeStarts.sort((a,b)=>a.line-b.line);
function globMatch(pattern,value){const escaped=pattern.split('*').map(x=>x.replace(/[.+?^()|[\]\\]/g,'\\$&')).join('.*');return new RegExp('^'+escaped+'$','i').test(value);}
function ownerFor(method,pathValue){return registry.contracts.find(c=>(method==='ANY'||c.method==='ANY'||c.method===method)&&globMatch(c.pattern,pathValue))||null;}
const imports=new Map();
for(const [file,sourceText] of source){
 const map=new Map();
 for(const m of sourceText.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)){
  if(!m[2].startsWith('.'))continue;
  const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),m[2]));
  for(const item of m[1].split(',')){const parts=item.trim().split(/\s+as\s+/);if(parts[0])map.set(parts[1]||parts[0],target);}
 }
 imports.set(file,map);
}
function functionRegions(text){
 const starts=[],re=/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/g;
 for(const m of text.matchAll(re))starts.push({name:m[1]||m[2],index:m.index});
 return starts.map((item,i)=>({...item,body:text.slice(item.index,starts[i+1]?.index??text.length)}));
}
const functionMap=new Map(functionRegions(backend).map(x=>[x.name,x]));
const helperModuleBySymbol=new Map();for(const module of registry.helperModules)for(const symbol of module.symbols)helperModuleBySymbol.set(symbol,module.path);
const helperOwnerBySymbol=new Map((registry.localHelpers||[]).map(item=>[item.symbol,item.owner]));
const importedSymbols=imports.get(backendPath)||new Map();
const allHelperNames=new Set([...functionMap.keys(),...importedSymbols.keys()]);
function calledNames(text){const out=new Set();for(const name of allHelperNames)if(new RegExp('\\b'+name.replace(/[$]/g,'\\$&')+'\\s*\\(').test(text))out.add(name);return [...out];}
function transitiveHelpers(initial){const found=new Set(initial),queue=[...initial];while(queue.length){const name=queue.shift(),region=functionMap.get(name);if(!region)continue;for(const child of calledNames(region.body))if(!found.has(child)){found.add(child);queue.push(child);}}return [...found];}
const routeBlocks=routeStarts.map(route=>{const end=blockEnd(route.line);const body=backendLines.slice(route.line,end+1).join('\n');return {...route,end,helpers:transitiveHelpers(calledNames(body))};});
const callers=[],endpointRe=/(["'\x60])(\/api\/[^"'\x60\s]*)\1/g;
function nearestFunction(text,index){const before=text.slice(0,index),re=/(?:async\s+)?function\s+([\w$]+)\s*\(|(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/g;let found;for(const m of before.matchAll(re))found=m;return found?.[1]||found?.[2]||'module/top-level';}
for(const file of tracked.filter(f=>f.startsWith('public/')&&/\.(js|mjs|html)$/.test(f))){const text=source.get(file);if(!text)continue;for(const m of text.matchAll(endpointRe)){const prefix=text.slice(Math.max(0,m.index-120),m.index);if(!/(?:\bapi|\bfetch|\bterritoryRequest)\s*\(\s*$/.test(prefix))continue;const raw=m[2].split(/[?#]/,1)[0],pathValue=raw.replace(/\$\{[^}]+\}/g,'*'),contract=ownerFor('ANY',pathValue);callers.push({file,line:text.slice(0,m.index).split('\n').length,path:pathValue,fn:nearestFunction(text,m.index),owner:contract?.owner||null,contract:contract?.id||null});}}
const helperConsumers=new Map();for(const route of routeBlocks)for(const helper of route.helpers){if(!helperConsumers.has(helper))helperConsumers.set(helper,[]);helperConsumers.get(helper).push(route);}
const report=[
'# ICM — Contract Ownership & Shared Helper Impact','',
'## Contract ownership inventory',
...routeBlocks.map(route=>{const contract=ownerFor(route.method,route.path),owner=contract&&registry.owners.find(o=>o.id===contract.owner),matched=callers.filter(c=>c.contract===contract?.id);return '- '+route.method+' '+route.path+' → '+(contract?contract.id+' / '+owner?.name:'UNASSIGNED — add an explicit registry entry')+'; frontend: '+(matched.map(c=>c.file+':'+c.line).join(', ')||'no literal caller mapped');}),
'','## Registered contract coverage',...registry.contracts.map(c=>'- '+c.id+' ('+c.method+' '+c.pattern+') → '+c.owner),
'','## Shared backend helper dependencies',
...[...helperConsumers.entries()].filter(([,routes])=>routes.length>1).map(([helper,routes])=>{const module=helperModuleBySymbol.get(helper)||backendPath,owner=helperOwnerBySymbol.get(helper)||registry.helperModules.find(m=>m.path===module)?.owner||'unassigned';return '- '+helper+' ['+module+'; owner '+owner+'] consumed by '+routes.length+' route blocks: '+routes.map(r=>r.method+' '+r.path).join(', ');}),
'','## Imported domain-module ownership',
...registry.helperModules.map(module=>{const symbols=module.symbols,consumers=routeBlocks.filter(route=>route.helpers.some(name=>symbols.includes(name)));return '- '+module.path+' → '+module.owner+'; symbols: '+symbols.join(', ')+'; route consumers: '+(consumers.map(r=>r.method+' '+r.path).join(', ')||'not detected');}),
'','## Changed shared-helper impact',
...changed.flatMap(file=>{const affected=routeBlocks.filter(route=>file===backendPath||route.helpers.some(name=>(helperModuleBySymbol.get(name)||backendPath)===file)),owners=registry.owners.filter(o=>o.paths.includes(file));return owners.length||affected.length?['### '+file,'- Owner(s): '+(owners.map(o=>o.id).join(', ')||'unassigned'),'- Candidate route consumers: '+(affected.map(r=>r.method+' '+r.path).join(', ')||'none detected')]:[];}),
'','## Ownership gaps and review prompts',
...routeBlocks.filter(r=>!ownerFor(r.method,r.path)).map(r=>'- Missing owner for '+r.method+' '+r.path),
'- Ownership is an explicit reviewed registry, not inferred from directory names. Update CONTRACT_OWNERSHIP.json when a route, owner, helper module or responsibility moves.',
'- Route bodies are delimited by a brace-aware scan; function regions and call references remain static approximations. Template-string interpolation, callbacks, aliases, computed dispatch and shared guards may be missed or over-attributed.',
'- Route matching and endpoint extraction are heuristic. Review method, dynamic path parameters, auth boundaries, request/response shape and D1 access manually.',
'- Read-only analysis: no API calls, D1 access, migrations, runtime edits or deployments.'
].join('\n');
process.stdout.write(report);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n');
