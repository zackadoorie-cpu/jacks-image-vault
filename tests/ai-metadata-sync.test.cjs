'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8'),approval=require('../src/sheet-approval.js');
const f=vm.runInNewContext(app.slice(app.indexOf('  const AI_REVIEW_LIMIT='),app.indexOf('  function aiReviewWorkspace()'))+'\n({aiApprovalEvidence,aiMetadataDraft,aiMetadataPlans,aiMetadataReceiptParse,aiMetadataGridRows,aiMetadataObserve,aiMetadataResolve,aiMetadataRequireFreshEvidence,aiMetadataRequests})');
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const p=(n=1)=>({id:'media0000000000'+n,row:n+2,original:'generated'+n+'.png',folder:'Art',mime:'image/png',size:100,version:'7',at:1000,model:'gemini-3.1-flash-lite',before:{fileId:'media0000000000'+n,description:'old',tags:'old tags',review:'pending'},note:null,filename:'New_'+n+'.png',description:'new description',tags:'new tags',category:'illustration'});
const item=q=>({id:q.id,name:q.original,folder:q.folder,mime:q.mime,size:q.size,manifestRow:q.row});
const evidence=(q,fields={filename:false,description:true,tags:false})=>f.aiApprovalEvidence(q,fields,2000);
test('only selected metadata changes and existing Sheet builder writes literal M/N/T',()=>{
 const q=p(),plan=f.aiMetadataDraft(q,evidence(q),item(q),ctx,approval);
 assert.equal(plan.after.description,q.description);assert.equal(plan.after.tags,q.before.tags);
 const out=approval.sheetApprovalRequests([plan],1);
 assert.deepEqual(out.requests.map(x=>x.updateCells.start.columnIndex),[12,13,19]);
 assert.ok(out.requests.every(x=>typeof x.updateCells.rows[0].values[0].userEnteredValue.stringValue==='string'));
 assert.throws(()=>f.aiMetadataDraft(q,evidence(q,{filename:true,description:true,tags:false}),item(q),ctx,approval));
 assert.throws(()=>f.aiMetadataDraft({...q,description:'changed'},evidence(q),item(q),ctx,approval));
 const w={...q,before:{...q.before,tags:' spaces '}};assert.throws(()=>f.aiMetadataDraft(w,evidence(w),item(w),ctx,approval));
 const n={...q,note:{description:'local note',tags:'old tags',status:'draft',updatedAt:10}};assert.throws(()=>f.aiMetadataDraft(n,evidence(n),item(n),ctx,approval));
});
test('batch max 10 and no duplicated IDs or rows',()=>{
 const ps=Array.from({length:11},(_,i)=>p(i+1)),batch=ps.map(p=>({p,e:evidence(p)}));
 assert.equal(f.aiMetadataPlans(batch.slice(0,10),ps.map(item),ctx,approval).length,10);
 assert.throws(()=>f.aiMetadataPlans(batch,ps.map(item),ctx,approval));
 assert.throws(()=>f.aiMetadataPlans([batch[0],batch[0]],ps.map(item),ctx,approval));
});
test('receipt preserves pending state and exact undo fields; wrong scope fails closed',()=>{
 const q=p(),plan=f.aiMetadataDraft(q,evidence(q),item(q),ctx,approval),change=approval.sheetUndoSnapshot(plan);
 const r={id:'00000000-0000-4000-8000-000000000001',status:'pending',at:2000,tabID:42,changes:[change]};
 const raw=JSON.stringify({schema:1,...ctx,items:[r]});
 assert.equal(f.aiMetadataReceiptParse(raw,ctx)[0].status,'pending');
 assert.throws(()=>f.aiMetadataReceiptParse(raw,{...ctx,sheetId:'other00000000001'}));
 assert.throws(()=>f.aiMetadataReceiptParse(JSON.stringify({schema:1,...ctx,items:[r,r]}),ctx));
});
test('existing Sheet apply path checks AI source twice and persists uncertainty before POST',()=>{
 const section=app.slice(app.indexOf('  async function sheetWriteApply('),app.indexOf('  function activityTitle('));
 assert.equal((section.match(/await aiMetadataCheckLive/g)||[]).length,2);
 assert.ok(section.indexOf('aiMetadataStoreReceipts(ctx,[...aiMetadataReady(ctx,plans),receipt])')<section.indexOf("method:'POST'"));
 assert.ok(section.indexOf("status:'verified'")>section.indexOf('Read-back verification differed'));
 assert.match(section,/aiMetadataCheckPlan/);assert.match(section,/sheetApproval\.sheetUndoSnapshot/);
});

const rec=(n=1)=>{
 const qs=Array.from({length:n},(_,i)=>p(i+1));
 const plans=qs.map(q=>f.aiMetadataDraft(q,evidence(q),item(q),ctx,approval));
 return {id:'00000000-0000-4000-8000-000000000001',status:'pending',at:2000,tabID:42,changes:plans.map(x=>approval.sheetUndoSnapshot(x))};
};
const observed=(r,side)=>r.changes.map(c=>({fileId:c.fileId,...c[side]}));
function grid(r,side){
 return {sheets:[{properties:{sheetId:r.tabID,title:'Manifest'},data:r.changes.map(c=>{
 const values=Array.from({length:17},()=>({}));
 for(const [i,v] of [[0,c.fileId],[9,c[side].description],[10,c[side].tags],[16,c[side].review]])values[i]={userEnteredValue:{stringValue:v}};
 return {startRow:c.row-1,startColumn:3,rowData:[{values}]};
 })}]};
}
test('typed grid reads reject coercion, formula, wrong tab, wrong rows and duplicates',()=>{
 const r=rec(10),rows=r.changes.map(c=>c.row),g=grid(r,'after');
 assert.equal(JSON.stringify(f.aiMetadataGridRows(g,rows,42)),JSON.stringify(observed(r,'after')));
 for(const bad of [
 x=>x.sheets[0].properties.sheetId=43,
 x=>x.sheets[0].data[0].startColumn=4,
 x=>x.sheets[0].data[0].startRow=99,
 x=>x.sheets[0].data[0].rowData[0].values[9]={userEnteredValue:{numberValue:42}},
 x=>x.sheets[0].data[0].rowData[0].values[9]={userEnteredValue:{formulaValue:'=A1'}},
 x=>x.sheets[0].data[0].rowData[0].values[9]={userEnteredValue:{boolValue:true}},
 x=>x.sheets[0].data[0].rowData[0].values[9]={userEnteredValue:{stringValue:'=A1'}},
 x=>x.sheets[0].data[0]=x.sheets[0].data[1],
 x=>x.sheets[0].data.pop()
 ]){const x=grid(r,'after');bad(x);assert.throws(()=>f.aiMetadataGridRows(x,rows,42));}
});
test('recovery is observation only, rejects wrong identity, mixed, changed and partial reads',()=>{
 const r=rec(10),before=f.aiMetadataObserve(r,observed(r,'before')),after=f.aiMetadataObserve(r,observed(r,'after'));
 assert.equal(before.status,'matched-before');assert.equal(after.status,'matched-after');
 const resolved=f.aiMetadataResolve(r,after,after,3000);assert.equal(resolved.status,'matched-after');
 const raw=JSON.stringify({schema:1,...ctx,items:[resolved]});assert.equal(f.aiMetadataReceiptParse(raw,ctx)[0].resolvedAt,3000);
 assert.throws(()=>f.aiMetadataResolve(r,before,after,3000));
 assert.throws(()=>f.aiMetadataObserve(r,[]));
 for(let i=0;i<10;i++){
  const mixed=observed(r,'after');mixed[i]=observed(r,'before')[i];
  const wrong=observed(r,'after');wrong[i].fileId='different0000001';
  const edited=observed(r,'after');edited[i].tags='concurrent edit';
  for(const live of [mixed,wrong,edited]){
   const o=f.aiMetadataObserve(r,live);assert.equal(o.status,'conflict');assert.throws(()=>f.aiMetadataResolve(r,o,o,3000));
  }
 }
 const recovered=f.aiMetadataResolve(r,before,before,3000);
 const plan={fileId:r.changes[0].fileId,aiEvidence:{at:2000}};
 assert.throws(()=>f.aiMetadataRequireFreshEvidence([recovered],[plan]));
 f.aiMetadataRequireFreshEvidence([recovered],[{...plan,aiEvidence:{at:3001}}]);
});
test('stress 1,000 ten-row recovery observations and all single-row conflicts',()=>{
 const r=rec(10);
 for(let n=0;n<1000;n++){
  const side=n%2?'before':'after',live=observed(r,side),good=f.aiMetadataObserve(r,live);
  assert.equal(good.status,'matched-'+side);
  live[n%10].description='changed '+n;
  assert.equal(f.aiMetadataObserve(r,live).status,'conflict');
 }
});
test('recovery UI uses two read-only observations and never submits a write or creates an undo',()=>{
 const s=app.slice(app.indexOf("          if(action==='observeReceipt'||"),app.indexOf("          if(action==='receipts'){"));
 assert.equal((s.match(/await aiMetadataObserveReceipt/g)||[]).length,2);
 assert.match(s,/aiMetadataResolve/);assert.match(s,/confirm\(message/);
 assert.doesNotMatch(s,/method:\s*['"](?:POST|PATCH)|sheetWriteApply\(|logActivity\(|sheetUndoRequests/);
});

test('actual AI request filter does not write unselected or unchanged metadata cells',()=>{
 const q=p(),plan=f.aiMetadataDraft(q,evidence(q),item(q),ctx,approval);
 const request=f.aiMetadataRequests([plan],42,approval);
 assert.deepEqual(Array.from(request.requests,x=>x.updateCells.start.columnIndex),[12,19]);
 assert.throws(()=>f.aiMetadataRequests([plan,{...plan,fileId:'different00000001'}],42,approval));
});
async function simulateApply(mode,n=10){
 const qs=Array.from({length:n},(_,i)=>p(i+1));
 const plans=qs.map(q=>f.aiMetadataDraft(q,evidence(q),item(q),ctx,approval));
 const state={connected:true,driveIdentity:ctx.account,config:{sheetId:ctx.sheetId},authEpoch:1,view:'sheet-write',sheetWriteBusy:false,images:qs.map(item),inventory:[],sheetWriteStaged:new Map(plans.map(p=>[p.fileId,p])),reviewEdits:new Map()};
 let receipts=[],writes=0,checks=0,confirmations=0,undos=0,requests=[],sent=false;
 const sandbox={state,sheetApproval:approval,aiMetadataRequests:f.aiMetadataRequests,renderSheetWrite:()=>{},updateReviewCounts:()=>{},crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},
 confirm:()=>++confirmations===2?mode!=='cancel':true,
 aiMetadataReady:()=>{if(receipts.some(r=>r.status==='pending'))throw Error('pending');return receipts;},
 aiMetadataCheckPlan:()=>{if(mode==='stale')throw Error('stale');},
 aiMetadataCheckLive:async(plan)=>{checks++;if(mode==='drift'&&checks>n)throw Error('Drive drift');return plan.aiNote;},
 sheetWriteAuthorize:async()=>{if(mode==='denied')throw Error('denied');return 'fake';},
 fetch:async()=>({ok:true,json:async()=>({user:{permissionId:mode==='wrong-account'?'wrong':ctx.account}})}),
 sheetWriteManifestID:async()=>42,
 aiMetadataReadExactRows:async(rows)=>{
   if(mode==='bad-grid')throw Error('invalid grid');
   return rows.map(row=>{const plan=plans.find(p=>p.row===row);return {fileId:plan.fileId,...(sent?plan.after:plan.before),...(sent&&mode==='readback'?{tags:'unexpected'}:{})};});
 },
 aiMetadataStoreReceipts:(_ctx,items)=>{if(mode==='storage')throw Error('storage unavailable');receipts=JSON.parse(JSON.stringify(items));},
 aiMetadataReceipts:()=>receipts,
 sheetWriteFetch:async(_url,_token,opts)=>{
   assert.equal(opts.method,'POST');assert.equal(receipts.at(-1).status,'pending');writes++;sent=true;requests=opts.payload.requests;
   if(mode==='lost')throw Error('connection lost');if(mode==='wrong-replies')return {replies:[]};
   return {replies:requests.map(()=>({}))};
 },
 logActivity:(kind)=>{if(kind==='sheet-write')undos++;return true;}
 };
 const source=app.slice(app.indexOf('  async function sheetWriteApply('),app.indexOf('  function activityTitle('));
 const apply=vm.runInNewContext(source+'\n sheetWriteApply',sandbox);
 await apply(true);
 return {writes,checks,receipts,undos,requests,staged:state.sheetWriteStaged.size,busy:state.sheetWriteBusy,message:state.sheetWriteMessage};
}
test('mocked production apply: success, cancellation, drift, identity, storage, response loss and readback',async()=>{
 const ok=await simulateApply('ok');assert.equal(ok.writes,1);assert.equal(ok.checks,20);assert.equal(ok.requests.length,20);assert.equal(ok.undos,10);assert.equal(ok.staged,0);assert.equal(ok.receipts[0].status,'verified');
 for(const mode of ['cancel','drift','stale','denied','wrong-account','storage','bad-grid']){
  const r=await simulateApply(mode);assert.equal(r.writes,0,mode);assert.equal(r.undos,0,mode);assert.equal(r.busy,false,mode);
 }
 for(const mode of ['lost','wrong-replies','readback']){
  const r=await simulateApply(mode);assert.equal(r.writes,1,mode);assert.equal(r.receipts[0].status,'pending',mode);assert.equal(r.undos,0,mode);assert.equal(r.staged,10,mode);assert.match(r.message,/WRITE MAY HAVE OCCURRED/);
 }
});
