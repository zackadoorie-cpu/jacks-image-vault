'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const core=app.slice(app.indexOf('  function aiDestinationInput('),app.indexOf('  async function aiDestinationCall('));
const f=vm.runInNewContext(core+'\n({aiDestinationInput,aiDestinationResult})',{aiApprovalStatus:(p,i,e)=>e?.snapshot==='current'?'attested':'stale',aiApprovalEvidence:(p,fields)=>({fields})});
const p={id:'file00000001',folder:'Art/Inbox',description:'A cat',tags:'cat, pet',filename:'secret.png'};
const e={id:p.id,snapshot:'current',fields:{description:true,tags:false,filename:true},at:1};
const folders=[{id:'source000001',rootId:'root00000001',rootPath:'Art',path:'Art/Inbox'},{id:'dest00000001',rootId:'root00000001',rootPath:'Art',path:'Art/Cats'},{id:'dest00000002',rootId:'root00000001',rootPath:'Art',path:'Art/Reactions'},{id:'other0000001',rootId:'root00000002',rootPath:'Other',path:'Other/Cats'}];
test('only attested text and same-root relative labels are sent',()=>{
 const result=f.aiDestinationInput(p,e,{},folders);
 assert.equal(JSON.stringify(result.payload),JSON.stringify({description:'A cat',tags:'',folders:['Cats','Reactions']}));
 assert.doesNotMatch(JSON.stringify(result.payload),/secret.png|source000001|dest00000001|file00000001|Other/);
 assert.throws(()=>f.aiDestinationInput(p,{...e,snapshot:'stale'}, {}, folders));
 assert.throws(()=>f.aiDestinationInput(p,{...e,fields:{filename:true}}, {}, folders));
 assert.throws(()=>f.aiDestinationInput(p,e,{},folders.slice(1)));
 assert.throws(()=>f.aiDestinationInput(p,e,{},[...folders,folders[0]]));
 assert.throws(()=>f.aiDestinationInput(p,e,{},[...folders,{...folders[1],path:'Art/cats'}]));
});
test('ordinals cannot choose unlisted folders; zero means keep',()=>{
 const {candidates}=f.aiDestinationInput(p,e,{},folders);
 assert.equal(f.aiDestinationResult({choice:0,reason:'No match'},candidates).folder,null);
 assert.equal(f.aiDestinationResult({choice:2,reason:'Reaction'},candidates).folder.id,'dest00000002');
 for(const choice of [-1,3,'1',1.5,undefined])assert.throws(()=>f.aiDestinationResult({choice,reason:'Test'},candidates));
 assert.throws(()=>f.aiDestinationResult({choice:1,reason:'x'.repeat(241)},candidates));
});
test('review integration requires explicit consent and before/after live checks; uses existing native budget endpoint',()=>{
 const start=app.indexOf("          if(action==='suggestFolder'){"),end=app.indexOf("          if(action==='observeReceipt'",start);
 const branch=app.slice(start,end);
 assert.match(branch,/if\(!confirm\(/);
 assert.equal((branch.match(/await liveCheck\(p,t\)/g)||[]).length,2);
 assert.match(branch,/AI suggestion only; not saved or approved/);
 assert.doesNotMatch(branch,/addParents|removeParents|sheetWriteApply|driveRenameApply|localStorage\.setItem/);
 const call=app.slice(app.indexOf('  async function aiDestinationCall('),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(call,/nativeVersionCompare\(status\.builtinVersion,'3\.2\.1'\)/);
 assert.match(call,/Action:'destination',Consent:true,Destination:payload/);
 assert.match(call,/\/__vault_gemini/);
});
