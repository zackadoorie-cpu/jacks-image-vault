'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const start=app.indexOf('  const AI_REVIEW_LIMIT='),end=app.indexOf('  function aiReviewWorkspace()',start);
const f=vm.runInNewContext(app.slice(start,end)+'\n({aiApprovalSnapshot,aiApprovalEvidence,aiApprovalParse,aiApprovalStatus,aiApprovalBatch})');
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const p=(n=1)=>({id:'media0000000000'+n,row:n+2,original:'generated'+n+'.png',folder:'Art',mime:'image/png',size:100,version:'7',at:1000,model:'gemini-3.1-flash-lite',before:{fileId:'media0000000000'+n,description:'old',tags:'old',review:'pending'},note:null,filename:'Blue_Temple_'+n+'.png',description:'A blue temple.',tags:'temple, blue',category:'illustration'});
const item=q=>({id:q.id,name:q.original,folder:q.folder,mime:q.mime,size:q.size,manifestRow:q.row});
const fields={filename:true,description:true,tags:false};
test('attestation binds exact source and edited proposal, not credentials',()=>{
 const q=p(),e=f.aiApprovalEvidence(q,fields,2000);
 assert.equal(f.aiApprovalStatus(q,item(q),e),'attested');
 for(const changed of [{filename:'Other.png'},{description:'new'},{tags:'new'},{version:'8'},{category:'other'}])assert.equal(f.aiApprovalStatus({...q,...changed},item(q),e),'stale');
 assert.equal(f.aiApprovalStatus(q,{...item(q),name:'other.png'},e),'stale');
 assert.equal(f.aiApprovalStatus(q,null,e),'blocked');
 assert.throws(()=>f.aiApprovalEvidence(q,{filename:false,description:false,tags:false},2000));
 assert.throws(()=>f.aiApprovalEvidence({...q,description:'=A1'},fields,2000));
 const raw=JSON.stringify({schema:1,...ctx,items:[{...e,key:'secret fixture'}]});
 assert.equal(f.aiApprovalParse(raw,ctx)[0].key,undefined);
 assert.throws(()=>f.aiApprovalParse(raw,{...ctx,account:'other00000000001'}));
 assert.throws(()=>f.aiApprovalParse(JSON.stringify({schema:1,...ctx,items:[e,e]}),ctx));
});
test('batch requires distinct current attestations, distinct rows and no filename conflicts',()=>{
 const a=p(1),b=p(2),all=[a,b],items=all.map(item),ev=all.map(q=>f.aiApprovalEvidence(q,fields,2000));
 assert.equal(f.aiApprovalBatch(all,ev,[a.id,b.id],5,items).length,2);
 assert.throws(()=>f.aiApprovalBatch(all,ev,[a.id,a.id],5,items));
 assert.throws(()=>f.aiApprovalBatch(all,ev,[a.id,b.id],100,items));
 assert.throws(()=>f.aiApprovalBatch(all,ev.slice(0,1),[a.id,b.id],5,items));
 assert.throws(()=>f.aiApprovalBatch(all,ev,[a.id,b.id],5,[items[0],{...items[1],name:'changed.png'}]));
 const c={...b,filename:a.filename};assert.throws(()=>f.aiApprovalBatch([a,c],[ev[0],f.aiApprovalEvidence(c,fields,2000)],[a.id,c.id],5,[item(a),item(c)]));
 const d={...b,row:a.row};assert.throws(()=>f.aiApprovalBatch([a,d],[ev[0],f.aiApprovalEvidence(d,fields,2000)],[a.id,d.id],5,[item(a),item(d)]));
});
test('new workspace only performs read-only checks and local proposal/evidence writes',()=>{
 const section=app.slice(app.indexOf('  function initAiApprovalWorkspace()'),app.indexOf('  // Optional AI panel: read-only inspection'));
 assert.match(section,/await liveCheck\(p,t\)/);assert.match(section,/aiApprovalEvidence\(q,fields\(\),Date.now\(\)\)/);assert.match(section,/el\('attest'\)\.checked/);
 assert.doesNotMatch(section,/sheetWriteApply\(|driveRenameApply\(|writeReviewNotes\(|saveCurrentReview\(|method:\s*['"](?:POST|PATCH|PUT)/);
});
