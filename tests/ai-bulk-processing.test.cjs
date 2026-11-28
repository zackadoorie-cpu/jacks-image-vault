'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const start=app.indexOf('  const AI_REVIEW_LIMIT='),end=app.indexOf('  function aiReviewWorkspace()',start);
const f=vm.runInNewContext(app.slice(start,end)+'\n({aiBulkPlan,aiBulkBudget,aiBulkSequential})');
const image=(n,extra={})=>({id:'image000000'+n,name:'Generated_'+n+'.png',folder:'Art',mime:'image/png',size:100,manifestRow:n+2,stage:'pending',hasDescription:false,hasTags:false,...extra});
test('bounded exact batch skips saved, repeated, unindexed, unsupported and reviewed images',()=>{
 const all=[image(1),image(2),image(2),image(3,{newInDrive:true}),image(4,{stage:'reviewed'}),image(5,{mime:'video/mp4'}),image(6,{folder:'Other'}),image(7,{manifestRow:0}),image(8,{name:'broken.jpg'})];
 const p=f.aiBulkPlan(all,[{id:all[0].id}],{scope:'pending',filter:'art',size:5});
 assert.equal(p.items.length,1);assert.equal(p.items[0].id,all[1].id);
 const large=Array.from({length:150},(_,i)=>image(i+100));
 assert.equal(f.aiBulkPlan(large,Array.from({length:98},(_,i)=>({id:'prior'+i})),{size:100,scope:'all'}).items.length,2);
 assert.equal(f.aiBulkPlan(large,[],{size:100,scope:'all'}).items.length,100);
 assert.throws(()=>f.aiBulkPlan(large,[],{size:101}));
});
test('budget requires verified configured model and conservative remaining capacity',()=>{
 const s={configured:true,model:'gemini-3.1-flash-lite',spentNanoUSD:0,capNanoUSD:8000000000};
 assert.equal(f.aiBulkBudget(s,100,s.model),630000000);
 assert.throws(()=>f.aiBulkBudget({...s,spentNanoUSD:7999999999},1,s.model));
 assert.throws(()=>f.aiBulkBudget(s,1,'different'));
 assert.throws(()=>f.aiBulkBudget({...s,configured:false},1,s.model));
});
test('sequential processing stops on cancellation or failure, retains earlier saves, no retry',async()=>{
 let stop=false,active=true,seen=[];
 const items=[image(1),image(2),image(3)];
 let result=await f.aiBulkSequential(items,{active:()=>active,cancelled:()=>stop,onProgress:()=>{},inspect:async i=>{seen.push(i.id);stop=true;}});
 assert.equal(result.saved,1);assert.equal(result.stopped,true);assert.equal(seen.length,1);
 stop=false;seen=[];
 result=await f.aiBulkSequential(items,{active:()=>active,cancelled:()=>stop,onProgress:()=>{},inspect:async i=>{seen.push(i.id);if(seen.length===2)throw Error('quota');}});
 assert.equal(result.saved,1);assert.equal(result.failed.message,'quota');assert.equal(seen.length,2);
 active=false;result=await f.aiBulkSequential(items,{active:()=>active,cancelled:()=>false,onProgress:()=>{},inspect:async()=>{throw Error('must not start');}});
 assert.equal(result.saved,0);assert.equal(result.stopped,true);
});
test('bulk uses same guarded inspector, native status and single-window lock',()=>{
 assert.match(app,/await aiInspectLock\(async\(\)=>/);assert.match(app,/ifAvailable:true,mode:'exclusive'/);
 assert.match(app,/await inspectDriveItem\(item,check,plan.model/);assert.match(app,/await aiInspectLock\(\(\)=>inspectDriveItem/);
 const section=app.slice(app.indexOf('    async function bulkStart()'),app.indexOf('    async function run(action)'));
 assert.doesNotMatch(section,/method:\s*['"](?:PATCH|PUT)|sheetWriteApply\(|driveRenameApply\(/);
});
