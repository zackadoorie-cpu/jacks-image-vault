'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8'),approval=require('../src/sheet-approval.js');
const f=vm.runInNewContext(app.slice(app.indexOf('  const AI_REVIEW_LIMIT='),app.indexOf('  function aiReviewWorkspace()'))+'\n({aiApprovalEvidence,aiMetadataDraft,aiMetadataPlans,aiMetadataReceiptParse})');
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
 const r={id:'00000000-0000-4000-8000-000000000001',status:'pending',at:2000,changes:[change]};
 const raw=JSON.stringify({schema:1,...ctx,items:[r]});
 assert.equal(f.aiMetadataReceiptParse(raw,ctx)[0].status,'pending');
 assert.throws(()=>f.aiMetadataReceiptParse(raw,{...ctx,sheetId:'other00000000001'}));
 assert.throws(()=>f.aiMetadataReceiptParse(JSON.stringify({schema:1,...ctx,items:[r,r]}),ctx));
});
test('existing Sheet apply path checks AI source twice and persists uncertainty before POST',()=>{
 const section=app.slice(app.indexOf('  async function sheetWriteApply('),app.indexOf('  function activityTitle('));
 assert.equal((section.match(/await aiMetadataCheckLive/g)||[]).length,2);
 assert.ok(section.indexOf('aiMetadataStoreReceipts(ctx,[...aiMetadataReady(ctx),receipt])')<section.indexOf("method:'POST'"));
 assert.ok(section.indexOf("status:'verified'")>section.indexOf('Read-back verification differed'));
 assert.match(section,/aiMetadataCheckPlan/);assert.match(section,/sheetApproval\.sheetUndoSnapshot/);
});
