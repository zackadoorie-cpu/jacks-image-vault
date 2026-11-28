'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),tx=require('../src/ai-move-transaction.js');
const ctx={account:'account000001',sheetId:'sheet00000001'};
const p={schema:1,kind:'read-only-preview',...ctx,manifestTabId:5,fileId:'image00000001',name:'cat.png',mime:'image/png',size:200,version:'7',checksum:'a'.repeat(32),source:{id:'source000001',path:'Art/Inbox'},destination:{id:'dest00000001',path:'Art/Cats'},row:2,before:{B:'Art/Inbox',L:'Inbox'},after:{B:'Art/Cats',L:'Animals'},categoryEvidenceRows:2};
const entry={journal:{schema:1,phase:'synced',at:1,plan:p,driveVersion:'8'},status:'observed-after',version:'8',at:2};
const raw=tx.historyText([entry],ctx);
const observed={file:{version:'8',checksum:p.checksum},sheet:{manifestRow:2,category:'Animals',indexDerived:true}};
const catalog={manifestTabId:5,category:'Inbox',evidenceRows:3};
const reverse=()=>tx.undoPlan(raw,ctx,0,observed,catalog);
test('inverse restores exact saved parent and literal B/L cells without changing identity',()=>{
 const q=reverse();assert.equal(q.fileId,p.fileId);assert.equal(q.version,'8');assert.deepEqual(q.source,p.destination);assert.deepEqual(q.destination,p.source);assert.deepEqual(q.before,p.after);assert.deepEqual(q.after,p.before);
 const req=tx.requestPlan(q,ctx),u=new URL(req.move.url);
 assert.equal(u.searchParams.get('addParents'),p.source.id);assert.equal(u.searchParams.get('removeParents'),p.destination.id);assert.deepEqual(req.move.payload,{});
 assert.deepEqual(req.sync.payload.requests.map(r=>r.updateCells.rows[0].values[0].userEnteredValue.stringValue),[p.before.B,p.before.L]);
});
test('reject uncertain history, newer same-file record, and foreign workspace',()=>{
 const uncertain={...entry,journal:{...entry.journal,phase:'sheet-submitting'}};
 assert.throws(()=>tx.undoCandidate(tx.historyText([uncertain],ctx),ctx,0));
 const later={...entry,journal:{...entry.journal,at:3,plan:reverse(),driveVersion:'9'},version:'9',at:4};
 assert.throws(()=>tx.undoCandidate(tx.historyText([entry,later],ctx),ctx,0),/later/);
 assert.equal(tx.undoCandidate(tx.historyText([entry,later],ctx),ctx,1).version,'9');
 assert.throws(()=>tx.undoCandidate(raw,{...ctx,account:'other00000001'},0));assert.throws(()=>tx.undoCandidate(raw,ctx,-1));
});
test('changed version, checksum, row, tab, category and empty evidence refuse reversal',()=>{
 for(const o of [{...observed,file:{...observed.file,version:'9'}},{...observed,file:{...observed.file,checksum:'b'.repeat(32)}},{...observed,sheet:{...observed.sheet,manifestRow:3}},{...observed,sheet:{...observed.sheet,indexDerived:false}},{...observed,sheet:{...observed.sheet,category:'Other'}}])assert.throws(()=>tx.undoPlan(raw,ctx,0,o,catalog));
 for(const c of [{...catalog,manifestTabId:6},{...catalog,category:'Changed'},{...catalog,evidenceRows:0}])assert.throws(()=>tx.undoPlan(raw,ctx,0,observed,c));
});
test('reverse move uses same transaction and keeps its own recovery record',async()=>{
 const q=reverse();let stored=null,loc=q.before,file={id:q.fileId,name:q.name,mimeType:q.mime,size:String(q.size),parents:[q.source.id],version:q.version,md5Checksum:q.checksum,trashed:false,ownedByMe:true,shared:false};
 const calls=[];
 const a={guard(){},load:async()=>stored,now:()=>3,confirm:()=>true,revalidate:async()=>q,read:async()=>({file,row:{tabId:5,row:2,fileId:q.fileId,literal:true,...loc}}),save:async(next,previous)=>{assert.equal(stored,previous);stored=next;calls.push(tx.journalParse(next,ctx).phase);},move:async()=>{file={...file,parents:[q.destination.id],version:'9'};},sync:async()=>{loc=q.after;}};
 assert.equal((await tx.execute(q,ctx,a)).status,'synced');assert.deepEqual(calls,['drive-submitting','drive-verified','sheet-submitting','synced']);assert.equal(tx.journalParse(stored,ctx).plan.destination.id,p.source.id);
});
