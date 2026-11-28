'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const queue=require('../src/smart-rename-queue.js'),filenameReview=require('../src/filename-review.js');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const f=vm.runInNewContext(app.slice(app.indexOf('  const AI_REVIEW_LIMIT='),app.indexOf('  function aiReviewWorkspace()'))+'\n({aiApprovalEvidence,aiRenameBatchEntries,aiRenameJournalAppend})',{smartRenameQueue:queue,filenameReview});
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const p=n=>({id:'media0000000000'+n,row:n+2,original:'generated'+n+'.png',folder:'Art',mime:'image/png',size:100,version:'7',at:1000,model:'gemini-3.1-flash-lite',before:{fileId:'media0000000000'+n,description:'old',tags:'old',review:'pending'},note:null,filename:'New_'+n+'.png',description:'new description',tags:'new tags',category:'illustration'});
const item=q=>({id:q.id,name:q.original,folder:q.folder,mime:q.mime,size:q.size,manifestRow:q.row,indexRow:q.row+10,manifestOriginalName:q.original,manifestCurrentName:''});
const fields={filename:true,description:false,tags:false},e=q=>f.aiApprovalEvidence(q,fields,2000);
const folders=[{id:'folder0000000001',path:'Art'}];
const fixture=n=>{const ps=Array.from({length:n},(_,i)=>p(i+1));return {batch:ps.map(p=>({p,e:e(p)})),items:ps.map(item)};};
test('five filename-only individually attested proposals, distinct IDs and both row anchors',()=>{
 const {batch,items}=fixture(5),build=(b=batch,i=items,d=folders,j=[])=>f.aiRenameBatchEntries(b,i,d,ctx,j);
 assert.equal(build().length,5);
 const six=fixture(6);assert.throws(()=>build(six.batch,six.items));
 assert.throws(()=>build([batch[0],batch[0]]));
 assert.throws(()=>build(batch,[items[0],{...items[1],indexRow:items[0].indexRow},...items.slice(2)]));
 assert.throws(()=>build(batch,items,[...folders,...folders]));
 assert.throws(()=>build(batch,items,folders,[{fileId:batch[0].p.id}]));
 assert.throws(()=>build([{...batch[0],e:{...batch[0].e,fields:{...fields,tags:true}}}]));
 assert.throws(()=>build([{...batch[0],p:{...batch[0].p,filename:'Edited.png'}}]));
 const q={...batch[1].p,filename:batch[0].p.filename.toUpperCase().replace('.PNG','.png')};
 assert.throws(()=>build([batch[0],{p:q,e:e(q)}]));
});
test('journal append cannot evict old recovery records or duplicate an attempt',()=>{
 const {batch,items}=fixture(5),entries=f.aiRenameBatchEntries(batch,items,folders,ctx,[]);
 let journal=queue.smartRenameEmpty(ctx.account,ctx.sheetId);
 journal=f.aiRenameJournalAppend(journal,entries[0],ctx,queue);
 assert.equal(journal.entries.length,1);
 assert.throws(()=>f.aiRenameJournalAppend(journal,entries[0],ctx,queue));
 const expired={...journal,entries:journal.entries.map(x=>({...x,updated:1}))};
 assert.throws(()=>f.aiRenameJournalAppend(expired,entries[1],ctx,queue));
});
test('bulk stage does not write, and each attempted AI rename retains existing live checks and journal',()=>{
 const stage=app.slice(app.indexOf("          if(action==='stageNames')"),app.indexOf("          if(action==='stageMeta')"));
 assert.match(stage,/await liveCheck/);assert.match(stage,/aiRenameBatchEntries/);assert.doesNotMatch(stage,/method:\s*['"](?:POST|PATCH)|smartApplyOne\(/);
 const apply=app.slice(app.indexOf('  async function smartApplyOne('),app.indexOf('  async function smartApproveSelected('));
 assert.ok(apply.indexOf('await aiRenameRecheck')<apply.indexOf('aiRenameJournalAppend'));
 assert.ok(apply.indexOf('aiRenameJournalAppend')<apply.indexOf("method:'PATCH'"));
 assert.match(apply,/await smartSyncSheet/);
 assert.match(apply,/batch\.filter/);
});

async function simulateRenameBatch(mode){
 const {batch,items}=fixture(5),entries=f.aiRenameBatchEntries(batch,items,folders,ctx,[]);
 const prepared={ctx,selection:batch.map(x=>x.p.id),entries:entries.map((entry,i)=>({entry,aiEvidence:batch[i].e,aiProposal:batch[i].p,aiTabID:42}))};
 const state={smartBusy:false,renameBusy:false,sheetWriteBusy:false,smartPreview:prepared,smartSelected:new Set(prepared.selection),smartJournal:queue.smartRenameEmpty(ctx.account,ctx.sheetId),authEpoch:1,view:'filename-review'};
 let attempts=[],confirmations=0,grants=0;
 const sandbox={state,AI_RENAME_BATCH_LIMIT:5,smartRenameQueue:queue,aiSmartSelection:{batch,ctx},activityContext:()=>ctx,smartSession:()=>true,renderSmartQueue:()=>{},renderFilenameReview:()=>{},
 confirm:()=>++confirmations!==2||mode!=='cancel',driveRenameAuthorize:async()=>{grants++;return 'mock';},sheetWriteAuthorize:async()=>{grants++;return 'mock';},
 smartCheckWriteIdentity:async()=>{if(mode==='wrong-account')throw Error('wrong account');},reconcileTabIDs:async()=>({manifestId:mode==='tab-drift'?43:42,indexId:44}),
 aiRenameSelectionCheck:()=>{},smartJournalEntry:id=>state.smartJournal.entries.find(x=>x.fileId===id),smartStoreJournal:log=>{state.smartJournal=log;},
 smartApplyOne:async item=>{
   attempts.push(item.entry.fileId);
   if(mode==='conflict'&&attempts.length===3)throw Error('conflict');
   state.smartJournal=f.aiRenameJournalAppend(state.smartJournal,item.entry,ctx,queue);
   state.smartJournal=queue.smartRenameMove(state.smartJournal,item.entry.fileId,'drive-submitting');
   if(mode==='lost'&&attempts.length===3){state.smartJournal=queue.smartRenameMove(state.smartJournal,item.entry.fileId,'drive-uncertain');throw Error('lost');}
   state.smartJournal=queue.smartRenameMove(state.smartJournal,item.entry.fileId,'drive-verified');
   state.smartJournal=queue.smartRenameMove(state.smartJournal,item.entry.fileId,'synced');
   state.smartSelected.delete(item.entry.fileId);
 }
 };
 const source=app.slice(app.indexOf('  async function smartApproveSelected('),app.indexOf('  async function smartResumeSheet('));
 const approve=vm.runInNewContext(source+'\nsmartApproveSelected',sandbox);
 await approve(true);return {attempts,grants,journal:state.smartJournal.entries,busy:state.smartBusy,message:state.smartMessage};
}
test('mocked batch controller stops on conflict or lost response; unattempted rows are not journaled',async()=>{
 const ok=await simulateRenameBatch('ok');assert.equal(ok.attempts.length,5);assert.equal(ok.journal.length,5);assert.ok(ok.journal.every(x=>x.status==='synced'));
 for(const mode of ['cancel','wrong-account','tab-drift']){
  const r=await simulateRenameBatch(mode);assert.equal(r.attempts.length,0);assert.equal(r.journal.length,0);assert.equal(r.busy,false);
 }
 for(const mode of ['conflict','lost']){
  const r=await simulateRenameBatch(mode);assert.equal(r.attempts.length,3);assert.equal(r.journal.filter(x=>x.status==='synced').length,2);assert.equal(r.journal.length,mode==='lost'?3:2);assert.match(r.message,/Queue STOPPED/);
 }
});
