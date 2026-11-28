'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const f=vm.runInNewContext(app.slice(app.indexOf('  const SORT_RULE_LIMIT='),app.indexOf('  let aiApprovalClose=()=>{};'))+'\n({sortTaxonomy,sortCompile,sortRecommend,sortDecisionEvidence,sortDecisionParse,sortDecisionSerialize,sortDecisionState,sortDecisionRecord,sortDecisionMerge})');
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const root={id:'root00000000001',path:'Art'};
const sources=[root,{id:'folder000000001',path:'Art/Inbox'},{id:'folder000000002',path:'Art/Cats'},{id:'folder000000003',path:'Art/Pets'}];
const tax=f.sortTaxonomy(sources,[root]);
const rules=[{folderId:sources[2].id,path:sources[2].path,mode:'any',field:'both',aliases:['cat']}];
const item={id:'image0000000001',name:'example.png',folder:'Art/Inbox',manifestRow:2,stage:'source-reviewed',description:'A cat on a chair.',tags:'animal, pet',mime:'image/png',size:1000,modifiedTime:'2026-11-28T10:00:00Z'};
const stamp='["2026-11-28T10:00:00Z","2026-11-28T10:00:00Z"]',at='2026-11-28T11:00:00Z';
const row=(i=item,rs=rules,tx=tax)=>({item:i,...f.sortRecommend(i,f.sortCompile(rs,tx),tx)});
const record=(rr=row(),action='accepted',dest=sources[2].id,rs=rules,tx=tax,st=stamp)=>f.sortDecisionRecord(rr,rs,tx,st,action,dest,at);
const evidence=(rr=row(),rs=rules,tx=tax,st=stamp)=>f.sortDecisionEvidence(rr,rs,tx,st);
test('accept, reject, replace, exact roundtrip and account/Sheet isolation',()=>{
 const a=record(),raw=f.sortDecisionSerialize([a],ctx);
 assert.equal(f.sortDecisionParse(raw,ctx)[0].action,'accepted');
 assert.equal(f.sortDecisionState(a,evidence()),'accepted');
 const b=record(row(),'rejected');assert.equal(b.destination,null);
 assert.equal(f.sortDecisionMerge([a],[b],ctx)[0].action,'rejected');
 assert.throws(()=>f.sortDecisionParse(raw,{...ctx,account:'different000001'}));
 assert.throws(()=>f.sortDecisionParse(raw,{...ctx,sheetId:'different000001'}));
 assert.throws(()=>f.sortDecisionParse('broken',ctx));
});
test('exact source, rules, destination and discovery drift invalidate decisions',()=>{
 const a=record();
 for(const delta of [{name:'renamed.png'},{description:'A cat on a table.'},{tags:'cat'},{size:1001},{modifiedTime:'2026-11-28T11:00:00Z'},{manifestRow:3},{stage:'pending'},{folder:'Art/Unknown'}]){
   assert.equal(f.sortDecisionState(a,evidence(row({...item,...delta}))),'stale');
 }
 const changed=[{...rules[0],aliases:['cat','kitten']}];
 assert.equal(f.sortDecisionState(a,evidence(row(item,changed),changed)),'stale');
 assert.equal(f.sortDecisionState(a,evidence(row(),rules,tax,'new snapshot')),'stale');
 assert.equal(f.sortDecisionState(a,null),'stale');
 assert.equal(f.sortDecisionState(null,evidence()),'undecided');
 const renamed=sources.map(x=>x.id===sources[2].id?{...x,path:'Art/Kittens'}:x);
 const updatedTax=f.sortTaxonomy(renamed,[root]);
 assert.equal(f.sortDecisionState(a,evidence(row(item,rules,updatedTax),rules,updatedTax)),'stale');
});
test('ambiguity requires explicit matching destination, unmatched or provisional records cannot be approved',()=>{
 const rs=[...rules,{folderId:sources[3].id,path:sources[3].path,mode:'any',field:'tags',aliases:['pet']}];
 const rr=row(item,rs);assert.equal(rr.status,'ambiguous');
 assert.throws(()=>record(rr,'accepted','',rs));
 assert.throws(()=>record(rr,'accepted','folder000000099',rs));
 assert.equal(record(rr,'accepted',sources[3].id,rs).destination,sources[3].id);
 assert.throws(()=>record(row({...item,stage:'pending'})));
 assert.throws(()=>record(row({...item,newInDrive:true})));
 assert.throws(()=>record(row({...item,description:'dog',tags:'dog'})));
});
test('bounded atomic batches, duplicate and corrupt records fail closed',()=>{
 const entries=Array.from({length:26},(_,i)=>record(row({...item,id:'image'+String(i).padStart(12,'0')})));
 assert.equal(f.sortDecisionMerge([],entries.slice(0,25),ctx).length,25);
 assert.throws(()=>f.sortDecisionMerge([],entries,ctx));
 assert.throws(()=>f.sortDecisionMerge([],[entries[0],entries[0]],ctx));
 assert.throws(()=>f.sortDecisionSerialize([entries[0],entries[0]],ctx));
 assert.throws(()=>f.sortDecisionSerialize([{...entries[0],destination:'folder000000099'}],ctx));
 assert.throws(()=>f.sortDecisionSerialize(Array.from({length:251},(_,i)=>record(row({...item,id:'image'+String(i).padStart(12,'0')}))),ctx));
 assert.throws(()=>f.sortDecisionParse('x'.repeat(2000001),ctx));
});
test('UI decision write boundary rechecks snapshot and both storage values, uses shared lock and never writes cloud',()=>{
 const s=app.slice(app.indexOf('  function initSortingDesk()'),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(s,/navigator\.locks\.request\('jack-vault-sort-rules-/);
 assert.match(s,/localStorage\.getItem\(key\(\)\)!==raw\|\|localStorage\.getItem\(decisionKey\(\)\)!==decisionRaw/);
 assert.match(s,/before!==after/);
 assert.match(s,/stamp\(\)!==previewStamp/);
 assert.match(s,/localStorage\.setItem\(decisionKey\(\),payload\)/);
 assert.match(s,/el\('results'\)\.multiple=true/);
 assert.doesNotMatch(s,/googleGet\(|fetch\(|sheetWriteApply\(|driveRenameApply\(|saveSmartCollections\(|method:\s*['"](?:POST|PATCH|PUT|DELETE)/);
});
