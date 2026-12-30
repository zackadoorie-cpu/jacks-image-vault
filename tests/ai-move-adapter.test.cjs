'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const tx=require('../src/ai-move-transaction.js');
const ctx={account:'account000001',sheetId:'sheet00000001'};
const p={schema:1,kind:'read-only-preview',...ctx,manifestTabId:5,fileId:'image00000001',name:'cat.png',mime:'image/png',size:200,version:'7',checksum:'a'.repeat(32),source:{id:'source000001',path:'Art/Inbox'},destination:{id:'dest00000001',path:'Art/Cats'},row:2,before:{B:'Art/Inbox',L:'Inbox'},after:{B:'Art/Cats',L:'Animals'},categoryEvidenceRows:2};
const cell=x=>({userEnteredValue:typeof x==='number'?{numberValue:x}:typeof x==='string'?{stringValue:x}:x});
const grid=(title,sheetId,values)=>({sheets:[{properties:{title,sheetId},data:[{startRow:1,startColumn:0,rowData:[{values:values.map(cell)}]}]}]});
const policy=()=>grid('Rules',9,[tx.POLICY_LABEL,tx.POLICY_TEXT]);
const row=(loc=p.before)=>grid('Manifest',5,['Art',loc.B,'cat.png',p.fileId,'URL',p.mime,p.size,'','','','',loc.L]);
const prot=(ranges=[])=>({sheets:[{properties:{title:'Manifest',sheetId:5},protectedRanges:ranges}]});
const storage=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)};};
test('exact parent-only PATCH and two typed Manifest updates, no other fields',()=>{
 const q=tx.requestPlan(p,ctx),url=new URL(q.move.url);
 assert.equal(url.origin,'https://www.googleapis.com');assert.equal(url.pathname,'/drive/v3/files/'+p.fileId);
 assert.equal(url.searchParams.get('addParents'),p.destination.id);assert.equal(url.searchParams.get('removeParents'),p.source.id);
 assert.deepEqual(q.move.payload,{});assert.equal(q.move.method,'PATCH');
 assert.equal(q.sync.url,'https://sheets.googleapis.com/v4/spreadsheets/'+ctx.sheetId+':batchUpdate');assert.equal(q.sync.method,'POST');
 assert.deepEqual(q.sync.payload.requests.map(r=>[r.updateCells.range.startColumnIndex,r.updateCells.range.endColumnIndex,r.updateCells.range.sheetId,r.updateCells.range.startRowIndex,r.updateCells.fields,r.updateCells.rows[0].values[0].userEnteredValue]),[[1,2,5,1,'userEnteredValue',{stringValue:p.after.B}],[11,12,5,1,'userEnteredValue',{stringValue:p.after.L}]]);
 assert.equal(new URL(q.readRow).searchParams.get('ranges'),"'Manifest'!A2:L2");
 assert.equal(tx.typedRow(p,row()).literal,true);
 assert.equal(tx.typedRow(p,row(p.after)).B,p.after.B);
 const bad=row();bad.sheets[0].data[0].rowData[0].values[1]=cell({formulaValue:'=A2'});assert.equal(tx.typedRow(p,bad).literal,false);
 assert.throws(()=>tx.typedRow(p,grid('Manifest',6,[])));
});
test('exact affirmative policy and protected range checks fail closed',()=>{
 assert.equal(tx.policyAllowed(policy()),true);
 assert.equal(tx.policyAllowed(grid('Rules',9,['Read-only','No original files moved'])),false);
 assert.equal(tx.policyAllowed(grid('Rules',9,[{formulaValue:'=A1'},tx.POLICY_TEXT])),false);
 assert.doesNotThrow(()=>tx.protectedTarget(prot([{range:{sheetId:5,startColumnIndex:2,endColumnIndex:3}}]),p));
 for(const x of [{range:{sheetId:5}},{range:{sheetId:5,startRowIndex:1,endRowIndex:2,startColumnIndex:11,endColumnIndex:12}},{namedRangeId:'named'}])assert.throws(()=>tx.protectedTarget(prot([x]),p));
});
test('local journal is scoped and refuses conflicting writes or corrupted storage',()=>{
 const store=storage(),a=tx.storageAdapter(store,ctx,()=>{});
 assert.equal(a.load(),null);
 const raw=tx.journalText({schema:1,phase:'drive-submitting',at:1,plan:p,driveVersion:null},ctx);
 a.save(raw,null);assert.equal(a.load(),raw);assert.throws(()=>a.save(raw,null),/changed/);
 assert.equal(tx.storageAdapter(store,{...ctx,account:'other00000001'},()=>{}).load(),null);
 store.setItem(tx.storageKey(ctx),'bad');assert.throws(()=>a.load());
});
function fixture(fail=''){
 const store=storage(),calls=[],q=tx.requestPlan(p,ctx);
 let file={id:p.fileId,name:p.name,mimeType:p.mime,size:String(p.size),parents:[p.source.id],version:p.version,md5Checksum:p.checksum,trashed:false,ownedByMe:true,shared:false},loc=p.before;
 const readDrive=async url=>url.includes('/about?')?{user:{permissionId:fail==='drive-account'?'other00000001':ctx.account}}:{...file};
 const readSheet=async url=>{
  if(url.includes('/about?'))return {user:{permissionId:fail==='sheet-account'?'other00000001':ctx.account}};
  const u=new URL(url);
  if(u.searchParams.get('ranges')==="'Rules'!A2:B2")return fail==='policy'?grid('Rules',9,['Read-only','No moves']):policy();
  if(u.searchParams.get('fields')?.includes('protectedRanges'))return fail==='protected'?prot([{range:{sheetId:5}}]):prot();
  assert.equal(url,q.readRow);return row(loc);
 };
 const a=tx.liveAdapter(p,ctx,{storage:store,guard(){},confirm:()=>true,now:()=>1,readDrive,readSheet,revalidate:async()=>p,revalidateSync:async()=>{if(fail==='category')throw Error('Category changed');},
  writeDrive:async req=>{assert.deepEqual(req,q.move);assert.equal(tx.journalParse(store.getItem(tx.storageKey(ctx)),ctx).phase,'drive-submitting');calls.push('move');file={...file,parents:[p.destination.id],version:'8'};if(fail==='lost-drive')throw Error('lost response');},
  writeSheet:async req=>{assert.deepEqual(req,q.sync);assert.equal(tx.journalParse(store.getItem(tx.storageKey(ctx)),ctx).phase,'sheet-submitting');calls.push('sync');loc=p.after;if(fail==='lost-sheet')throw Error('lost response');}
 });
 return {a,calls,store,j:()=>tx.journalParse(store.getItem(tx.storageKey(ctx)),ctx),observe:()=>tx.recoveryObservation(tx.journalParse(store.getItem(tx.storageKey(ctx)),ctx),ctx,file,tx.typedRow(p,row(loc)))};
}
test('mocked real API adapter performs exactly one parent change and two-cell synchronization',async()=>{
 const f=fixture();assert.equal((await tx.execute(p,ctx,f.a)).status,'synced');assert.deepEqual(f.calls,['move','sync']);assert.equal(f.j().phase,'synced');assert.equal(f.observe().status,'observed-after');
});
test('wrong account, legacy policy, protected cells block every mutation',async()=>{
 for(const x of ['drive-account','sheet-account','policy','protected']){const f=fixture(x);await assert.rejects(tx.execute(p,ctx,f.a));assert.deepEqual(f.calls,[]);assert.equal(f.j(),null);}
});
test('lost response or changed category leaves journal, never auto-resubmits',async()=>{
 for(const x of ['lost-drive','category','lost-sheet']){
  const f=fixture(x);await assert.rejects(tx.execute(p,ctx,f.a));assert.ok(f.j());
  assert.equal(f.observe().status,x==='lost-sheet'?'observed-after':'drive-only');
  const before=f.calls.slice();await assert.rejects(tx.execute(p,ctx,f.a),/journal/);assert.deepEqual(f.calls,before);
 }
});
test('browser bundle matches portable transaction source and keeps write transport isolated',()=>{
 const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'src/ai-move-transaction.js'),'utf8'),app=fs.readFileSync(path.join(root,'web/app.js'),'utf8');
 const names=s.match(/module\.exports=\{([^}]+)\};/)[1],portable=s.slice(s.indexOf('// Internal single-file'),s.indexOf('module.exports=')).trim();
 const expected=['  /* GENERATED AI MOVE TRANSACTION START */','  const aiMoveTransaction=(()=>{',...portable.split('\n').map(l=>'    '+l),'    return {'+names+'};','  })();','  /* GENERATED AI MOVE TRANSACTION END */'].join('\n');
 assert.ok(app.includes(expected));
 const section=app.slice(app.indexOf("          if(action==='moveApply'){"),app.indexOf("          if(action==='movePreview'){"));
 assert.match(section,/verifyPolicyAndProtection/);assert.match(section,/driveRenameAuthorize/);assert.match(section,/sheetWriteAuthorize/);assert.match(section,/FINAL APPROVAL/);assert.match(section,/aiMoveTransaction\.execute/);
 assert.doesNotMatch(section,/method:\s*['"](?:POST|PATCH|PUT)|addParents|removeParents/);
});
test('history capacity blocks new live mutations before a journal or API write',async()=>{
 const f=fixture(),entry=i=>({journal:{schema:1,phase:'synced',at:i+1,plan:{...p,fileId:'history_image_'+String(i).padStart(4,'0')},driveVersion:'8'},status:'observed-after',version:'8',at:i+2});
 const raw=tx.historyText(Array.from({length:50},(_,i)=>entry(i)),ctx);f.store.setItem(tx.historyKey(ctx),raw);
 await assert.rejects(tx.execute(p,ctx,f.a),/history is full/);
 assert.deepEqual(f.calls,[]);assert.equal(f.j(),null);assert.equal(f.store.getItem(tx.historyKey(ctx)),raw);
});
