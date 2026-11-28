'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validatePlan,observe,journalParse,execute}=require('../src/ai-move-transaction.js');
const ctx={account:'account000001',sheetId:'sheet00000001'};
const plan={schema:1,kind:'read-only-preview',...ctx,manifestTabId:5,fileId:'image00000001',name:'cat.png',mime:'image/png',size:200,version:'7',checksum:'a'.repeat(32),source:{id:'source000001',path:'Art/Inbox'},destination:{id:'dest00000001',path:'Art/Cats'},row:2,before:{B:'Art/Inbox',L:'Inbox'},after:{B:'Art/Cats',L:'Animals'},categoryEvidenceRows:2};
function fixture(fail=''){
 let raw=null, file={id:plan.fileId,name:plan.name,mimeType:plan.mime,size:'200',version:'7',md5Checksum:plan.checksum,trashed:false,ownedByMe:true,shared:false,parents:[plan.source.id]},row={tabId:5,row:2,fileId:plan.fileId,literal:true,...plan.before};
 const calls=[];
 const a={guard(){},now:()=>1,load:async()=>raw,confirm:async()=>fail!=='cancel',revalidate:async()=>fail==='drift'?{...plan,version:'6'}:plan,read:async()=>({file:{...file},row:{...row}}),save:async(next,prev)=>{assert.equal(raw,prev);const j=journalParse(next,ctx);calls.push(j.phase);if(fail===j.phase)throw Error('storage failed');raw=next;},move:async()=>{calls.push('move');file={...file,parents:[plan.destination.id],version:'8'};if(fail==='move')throw Error('lost response');},sync:async()=>{calls.push('sync');row={...row,...plan.after};if(fail==='sync')throw Error('lost response');}};
 return {a,calls,journal:()=>journalParse(raw,ctx),observed:()=>observe(validatePlan(plan,ctx),file,row),mutateFile:d=>Object.assign(file,d),mutateRow:d=>Object.assign(row,d)};
}
test('successful single-file transaction journals before both writes and verifies readback',async()=>{
 const f=fixture();assert.deepEqual(await execute(plan,ctx,f.a),{status:'synced',version:'8'});
 assert.deepEqual(f.calls,['drive-submitting','move','drive-verified','sheet-submitting','sync','synced']);
 assert.equal(f.journal().phase,'synced');assert.equal(f.observed().status,'observed-after');
});
test('cancelled, changed preview, original drift and initial storage failure do not mutate',async()=>{
 for(const x of ['cancel','drift','drive-submitting']){
  const f=fixture(x);if(x==='cancel')assert.equal((await execute(plan,ctx,f.a)).status,'cancelled');else await assert.rejects(execute(plan,ctx,f.a));
  assert.ok(!f.calls.includes('move')&&!f.calls.includes('sync'));
 }
 const f=fixture();f.mutateFile({version:'9'});await assert.rejects(execute(plan,ctx,f.a));assert.deepEqual(f.calls,[]);
});
test('lost responses and journal failures preserve uncertainty and never retry',async()=>{
 for(const x of ['move','drive-verified','sheet-submitting','sync','synced']){
  const f=fixture(x);await assert.rejects(execute(plan,ctx,f.a));
  assert.ok(f.journal());const before=f.calls.slice();await assert.rejects(execute(plan,ctx,f.a),/journal/);assert.deepEqual(f.calls,before);
  if(['move','drive-verified','sheet-submitting'].includes(x)){assert.equal(f.observed().status,'drive-only');assert.ok(!f.calls.includes('sync'));}
  else assert.equal(f.observed().status,'observed-after');
 }
});
test('unknown identity, other parent, mixed cells and formula targets fail closed',()=>{
 for(const d of [{md5Checksum:'b'.repeat(32)},{parents:['other00000001']},{shared:true},{name:'changed.png'},{version:'8'}]){
  const f=fixture();f.mutateFile(d);assert.equal(f.observed().status,'conflict');
 }
 for(const d of [{B:plan.after.B},{literal:false},{fileId:'other00000001'},{tabId:6}]){
  const f=fixture();f.mutateRow(d);assert.equal(f.observed().status,'conflict');
 }
});
test('journal is account-bound and strips secrets and extraneous payloads',async()=>{
 const f=fixture();await execute({...plan,token:'secret'},ctx,f.a);assert.equal(f.journal().plan.token,undefined);
 assert.throws(()=>journalParse(JSON.stringify(f.journal()),{...ctx,account:'wrong00000001'}));
 assert.throws(()=>journalParse('invalid',ctx));assert.throws(()=>validatePlan({...plan,destination:{...plan.destination,path:'Other/Cats'}},ctx));
});
