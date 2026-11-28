'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const start=app.indexOf('  const AI_REVIEW_LIMIT='),end=app.indexOf('  function aiReviewWorkspace()',start);
const f=vm.runInNewContext(app.slice(start,end)+'\n({aiRenameCandidate,aiRenameBaseline})',{
 smartRenameQueue:{smartRenameValidName:s=>typeof s==='string'&&s.length<=96},
 filenameReview:{filenameReviewValidName:(next,old)=>({ok:next.toLowerCase()!==old.toLowerCase(),reason:'same filename'})}
});
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const fixture=()=>({id:'media00000000001',row:2,original:'generated.png',folder:'Memes/AI',mime:'image/png',size:100,version:'7',at:1000,model:'gemini-3.1-flash-lite',before:{fileId:'media00000000001',description:'old',tags:'old',review:'pending'},note:null,filename:'Blue_Temple.png',description:'A blue temple.',tags:'temple, blue',category:'illustration'});
const itemFor=p=>({id:p.id,name:p.original,folder:p.folder,mime:p.mime,size:p.size,manifestRow:p.row,indexRow:4,manifestOriginalName:p.original,manifestCurrentName:''});
const parent={id:'folder0000000001',path:'Memes/AI'};
test('AI rename uses distinct source and exact indexed original, parent and rows',()=>{
 const p=fixture(),item=itemFor(p),out=f.aiRenameCandidate(p,item,parent,ctx,[item]);
 assert.equal(out.source,'Gemini suggestion · owner-attested');assert.equal(out.newName,p.filename);assert.equal(out.indexRow,4);
 for(const changed of [{indexRow:0},{manifestRow:3},{manifestOriginalName:'other.png'},{newInDrive:true},{manifestCurrentName:'another.png'}])assert.throws(()=>f.aiRenameCandidate(p,{...item,...changed},parent,ctx,[item]));
 assert.throws(()=>f.aiRenameCandidate(p,item,{...parent,missing:true},ctx,[item]));
 assert.throws(()=>f.aiRenameCandidate(p,item,parent,ctx,[item,{id:'different',folder:p.folder,name:p.filename.toUpperCase()}]));
});
test('renaming requires inspected Drive version and exact live metadata baseline',()=>{
 const p=fixture(),item=itemFor(p),live={id:p.id,name:p.original,mimeType:p.mime,size:String(p.size),version:p.version,trashed:false};
 assert.equal(f.aiRenameBaseline(p,item,live,p.before),true);
 assert.equal(f.aiRenameBaseline(p,item,{...live,version:'8'},p.before),false);
 assert.equal(f.aiRenameBaseline(p,item,live,{...p.before,tags:'changed'}),false);
});
test('AI rename preflight and immediate write boundary reuse verified smart workflow',()=>{
 const q=app.slice(app.indexOf('    async function queueAction('),app.indexOf('    function fillDrive(){',app.indexOf('    async function queueAction(')));
 assert.match(q,/personally inspected/);assert.match(q,/smartSelected=new Set\(\[p.id\]\)/);assert.doesNotMatch(q,/method:\s*['"](?:POST|PATCH)/);
 const one=app.slice(app.indexOf('  async function smartApplyOne('),app.indexOf('  async function smartApproveSelected('));
 assert.ok(one.indexOf('await aiRenameRecheck')<one.indexOf("smartMove(entry.fileId,'drive-submitting'"));
 assert.match(one,/await smartSyncSheet/);assert.match(one,/driveRenameVerified/);
});
