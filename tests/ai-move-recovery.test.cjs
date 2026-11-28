'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),tx=require('../src/ai-move-transaction.js');
const ctx={account:'account000001',sheetId:'sheet00000001'};
const p={schema:1,kind:'read-only-preview',...ctx,manifestTabId:5,fileId:'image00000001',name:'cat.png',mime:'image/png',size:200,version:'7',checksum:'a'.repeat(32),source:{id:'source000001',path:'Art/Inbox'},destination:{id:'dest00000001',path:'Art/Cats'},row:2,before:{B:'Art/Inbox',L:'Inbox'},after:{B:'Art/Cats',L:'Animals'},categoryEvidenceRows:2};
const key=tx.storageKey(ctx),hk=tx.historyKey(ctx);
const raw=(phase='drive-verified',v='8')=>tx.journalText({schema:1,phase,at:1,plan:p,driveVersion:v},ctx);
function storage(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
const final={status:'observed-after',version:'8'};
test('archive persists history before clearing and is idempotent across interruption',()=>{
 const s=storage();s.setItem(key,raw('synced'));const del=s.removeItem;s.removeItem=()=>{throw Error('interrupted');};
 assert.throws(()=>tx.archiveObservation(s,ctx,raw('synced'),final,2,()=>{}),/interrupted/);
 assert.equal(tx.historyParse(s.getItem(hk),ctx).length,1);assert.equal(s.getItem(key),raw('synced'));
 s.removeItem=del;tx.archiveObservation(s,ctx,raw('synced'),final,3,()=>{});
 assert.equal(s.getItem(key),null);assert.equal(tx.historyParse(s.getItem(hk),ctx).length,1);
});
test('archive refuses unresolved states, changed journal, invalid history and version conflicts',()=>{
 for(const seen of [{status:'observed-before',version:'7'},{status:'drive-only',version:'8'},{status:'conflict',version:'8'},{status:'observed-after',version:'9'}]){
  const s=storage();s.setItem(key,raw());assert.throws(()=>tx.archiveObservation(s,ctx,raw(),seen,2,()=>{}));assert.equal(s.getItem(key),raw());assert.equal(s.getItem(hk),null);
 }
 const s=storage();s.setItem(key,raw());assert.throws(()=>tx.archiveObservation(s,ctx,raw('synced'),final,2,()=>{}));s.setItem(hk,'invalid');assert.throws(()=>tx.archiveObservation(s,ctx,raw(),final,2,()=>{}));assert.equal(s.getItem(key),raw());
});
const cell=x=>({userEnteredValue:typeof x==='number'?{numberValue:x}:{stringValue:x}});
const grid=(title,sheetId,values)=>({sheets:[{properties:{title,sheetId},data:[{startRow:1,startColumn:0,rowData:[{values:values.map(cell)}]}]}]});
function fixture(fail=''){
 const s=storage();s.setItem(key,raw());let loc=p.before,calls=0;
 const file={id:p.fileId,name:p.name,mimeType:p.mime,size:String(p.size),parents:[p.destination.id],version:'8',md5Checksum:p.checksum,trashed:false,ownedByMe:true,shared:false};
 const a={storage:s,guard(){},confirm:()=>fail!=='cancel',readDrive:async url=>url.includes('/about?')?{user:{permissionId:ctx.account}}:file,
 readSheet:async url=>{if(url.includes('/about?'))return {user:{permissionId:fail==='account'?'other00000001':ctx.account}};const q=new URL(url).searchParams;
 if(q.get('ranges')==="'Rules'!A2:B2")return grid('Rules',9,[tx.POLICY_LABEL,tx.POLICY_TEXT]);
 if(q.get('fields').includes('protectedRanges'))return {sheets:[{properties:{title:'Manifest',sheetId:5}}]};
 return grid('Manifest',5,['Art',loc.B,'cat.png',p.fileId,'URL',p.mime,p.size,'','','','',loc.L]);},
 revalidateSync:async()=>{if(fail==='category')throw Error('category changed');},writeSheet:async q=>{calls++;assert.deepEqual(q,tx.requestPlan(p,ctx).sync);assert.equal(tx.journalParse(s.getItem(key),ctx).phase,'sheet-submitting');loc=p.after;if(fail==='lost')throw Error('lost response');}};
 return {s,a,file,calls:()=>calls};
}
test('explicit Sheet-only repair writes exactly once and verifies final state',async()=>{
 const f=fixture();assert.equal((await tx.recoverSheet(ctx,raw(),f.a)).status,'synced');assert.equal(f.calls(),1);assert.equal(tx.journalParse(f.s.getItem(key),ctx).phase,'synced');
});
test('cancel, changed version, wrong account, category drift and lost response fail closed',async()=>{
 for(const fail of ['cancel','account','category','lost','version']){
  const f=fixture(fail);if(fail==='version')f.file.version='9';
  if(fail==='cancel')assert.equal((await tx.recoverSheet(ctx,raw(),f.a)).status,'cancelled');else await assert.rejects(tx.recoverSheet(ctx,raw(),f.a));
  assert.equal(f.calls(),fail==='lost'?1:0);assert.ok(f.s.getItem(key));
  if(fail==='lost')assert.equal(tx.journalParse(f.s.getItem(key),ctx).phase,'sheet-submitting');
 }
});
