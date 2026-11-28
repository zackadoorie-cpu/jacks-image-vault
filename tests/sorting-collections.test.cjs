'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8'),engine=require('../src/smart-collections.js');
const f=vm.runInNewContext(app.slice(app.indexOf('  const SORT_RULE_LIMIT='),app.indexOf('  let aiApprovalClose=()=>{};'))+'\n({sortSmartDraft,sortSmartPreview})');
const rule={folderId:'folder000000001',path:'Art/Cats',mode:'any',field:'both',aliases:['cat','kitten']};
const now=Date.now();
const draft=(r=rule,name='My cats',collections=[])=>f.sortSmartDraft(r,name,engine,collections,now);
test('conversion uses existing engine and preserves representable boolean logic',()=>{
 const d=draft();assert.equal(d.mode,'any');assert.equal(d.rules.length,4);
 assert.equal(engine.smartMatch({description:'A kitten'},d).matched,true);
 assert.equal(engine.smartMatch({tags:'cat'},d).matched,true);
 assert.equal(engine.smartMatch({name:'cat.png'},d).matched,false);
 const all=draft({...rule,field:'tags',mode:'all'});
 assert.equal(all.mode,'all');assert.equal(engine.smartMatch({tags:'cat kitten'},all).matched,true);
 assert.equal(engine.smartMatch({tags:'cat'},all).matched,false);
 assert.throws(()=>draft({...rule,mode:'all'}));
 assert.throws(()=>draft({...rule,aliases:['a','b','c','d','e']}));
});
test('name uniqueness, existing collection limits and valid backup',()=>{
 const d=draft();
 assert.throws(()=>draft(rule,'Cats & Animals'));
 assert.throws(()=>draft(rule,'MY CATS',[d]));
 assert.throws(()=>draft(rule,''));
 assert.throws(()=>draft(rule,'x'.repeat(81)));
 assert.throws(()=>draft(rule,'New',Array(40).fill(d)));
 const other=draft(rule,'Another',[d]);assert.notEqual(other.id,d.id);
 assert.equal(engine.smartParseBackup(engine.smartExportBackup([d,other])).length,2);
});
test('dynamic membership includes substrings, other folders and pending records; preview is exact and bounded',()=>{
 const d=draft();
 const items=[{id:'image0000000001',name:'a.png',folder:'Art/Cats',description:'cat',tags:'',stage:'reviewed'},
 {id:'image0000000002',name:'b.png',folder:'Other/Inbox',description:'cathedral',tags:'',stage:'pending'},
 {id:'image0000000003',name:'c.png',folder:'Other/Inbox',description:'dog',tags:'',stage:'source-reviewed'}];
 const p=f.sortSmartPreview(items,d,engine);
 assert.equal(p.count,2);assert.equal(p.unreviewed,1);
 assert.equal(f.sortSmartPreview([...items].reverse(),d,engine).evidence,p.evidence);
 assert.notEqual(f.sortSmartPreview(items.map(i=>({...i,stage:'reviewed'})),d,engine).evidence,p.evidence);
 assert.throws(()=>f.sortSmartPreview([...items,items[0]],d,engine));
 const large=Array.from({length:20000},(_,i)=>({...items[0],id:'image'+String(i).padStart(12,'0')}));
 const big=f.sortSmartPreview(large,d,engine);assert.equal(big.count,20000);assert.equal(big.sample.length,25);
});
test('creation requires explicit preview and confirmation, exact membership and storage checks',()=>{
 const s=app.slice(app.indexOf('  function initSortingDesk()'),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(s,/if\(busy\|\|!smartPlan\)return/);
 assert.match(s,/confirm\('Create "/);
 assert.match(s,/current\.evidence!==plan\.preview\.evidence/);
 assert.match(s,/base\.raw!==plan\.base\.raw/);
 assert.match(s,/sortSaveSmartDraft\(\[\.\.\.base\.collections,plan\.draft\]\)/);
 assert.doesNotMatch(s,/googleGet\(|fetch\(|sheetWriteApply\(|driveRenameApply\(|method:\s*['"](?:POST|PATCH|PUT|DELETE)/);
});
