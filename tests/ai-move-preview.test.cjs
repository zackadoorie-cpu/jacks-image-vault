'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const core=app.slice(app.indexOf('  function aiMoveChoices('),app.indexOf('  function initAiApprovalWorkspace()'));
const f=vm.runInNewContext(core+'\n({aiMoveChoices,aiMoveCatalogBounds,aiMoveCatalogCheck,aiMoveCatalogRead,aiMovePreviewPlan})',{URLSearchParams,sortID:x=>typeof x==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(x)});
const source={id:'source000001',path:'Art/Inbox',rootId:'root00000001',rootPath:'Art'},dest={id:'dest00000001',path:'Art/Cats',rootId:source.rootId,rootPath:source.rootPath};
const item={id:'image00000001',name:'cat.png',folder:source.path,manifestRow:2};
const ctx={account:'account000001',sheetId:'sheet00000001'};
const meta={sheets:[{properties:{title:'Manifest',sheetId:5,gridProperties:{rowCount:100,columnCount:32}}},{properties:{title:'Folders',sheetId:6,gridProperties:{rowCount:10,columnCount:10}}}]};
const bounds=f.aiMoveCatalogBounds(meta);
const cells=values=>({values:values.map(v=>({userEnteredValue:typeof v==='string'?{stringValue:v}:v}))});
const grid=()=>{
 const manifest=[cells(['Art',source.path,'cat.png',item.id]),cells(['Art',dest.path,'other.png','image00000002']),cells(['Art',dest.path,'another.png','image00000003'])];
 const cat=[cells(['Inbox']),cells(['Animals']),cells(['Animals'])];
 return {sheets:[{properties:{title:'Manifest',sheetId:5},data:[{startRow:1,startColumn:0,rowData:manifest},{startRow:1,startColumn:11,rowData:cat}]},{properties:{title:'Folders',sheetId:6},data:[{startRow:1,startColumn:0,rowData:[cells(['Art',source.path,source.id]),cells(['Art',dest.path,dest.id])]}]}]};
};
test('same-root verified destinations and bounded inventory',()=>{
 assert.equal(f.aiMoveChoices({folder:source.path},[source,dest,{...dest,rootId:'other00000001'}]).candidates.length,1);
 assert.throws(()=>f.aiMoveChoices({folder:source.path},[source,source,dest]));
 assert.throws(()=>f.aiMoveCatalogBounds({sheets:[]}));
 const m=JSON.parse(JSON.stringify(meta));m.sheets[0].properties.gridProperties.rowCount=5001;
 assert.throws(()=>f.aiMoveCatalogBounds(m));
});
test('destination category requires consistent literal live catalog rows',()=>{
 const run=g=>f.aiMoveCatalogCheck(g,bounds,item,source,dest,'Inbox');
 const a=run(grid());assert.equal(a.category,'Animals');assert.equal(a.evidenceRows,2);assert.equal(a.manifestTabId,5);
 const g=grid();g.sheets[0].data[1].rowData[2]=cells(['Other']);assert.throws(()=>run(g));
 const h=grid();h.sheets[1].data[0].rowData.push(cells(['Art',dest.path,'wrong00000001']));assert.throws(()=>run(h));
 const i=grid();i.sheets[0].data[0].rowData[1]=cells(['Art',dest.path,'other.png',item.id]);assert.throws(()=>run(i));
 const j=grid();j.sheets[0].data[1].rowData[1]=cells([{formulaValue:'=A2'}]);assert.throws(()=>run(j));
 const k=grid();k.sheets[0].data[0].rowData[1]=cells(['Art',{formulaValue:'=B2'},'other.png','image00000002']);assert.throws(()=>run(k));
 const l=grid();l.sheets[0].data[0].rowData=l.sheets[0].data[0].rowData.slice(0,1);assert.throws(()=>run(l));
 const m=grid();m.sheets[0].properties.sheetId=99;assert.throws(()=>run(m));
});
test('read-only catalog calls bounded exact ranges and context guard',async()=>{
 const urls=[],read=async url=>{urls.push(url);return urls.length===1?meta:grid();};
 const out=await f.aiMoveCatalogRead(ctx.sheetId,item,source,dest,'Inbox',()=>{},read);
 assert.equal(out.category,'Animals');assert.equal(urls.length,2);
 const ranges=new URL(urls[1]).searchParams.getAll('ranges');
 assert.deepEqual(ranges,["'Folders'!A2:C10","'Manifest'!A2:D100","'Manifest'!L2:L100"]);
 let checks=0;await assert.rejects(f.aiMoveCatalogRead(ctx.sheetId,item,source,dest,'Inbox',()=>{if(++checks>1)throw Error('changed');},async()=>meta),/changed/);
});
test('plan contains exact B/L before/after, never authorizes a move',()=>{
 const p={id:item.id,row:2,version:'7'},observed={file:{version:'7',checksum:'a'.repeat(32),capabilityHints:true},sheet:{manifestRow:2,category:'Inbox',indexDerived:true}},catalog={manifestTabId:5,category:'Animals',evidenceRows:2};
 const plan=f.aiMovePreviewPlan(ctx,p,item,source,dest,observed,catalog);
 assert.equal(plan.kind,'read-only-preview');assert.equal(plan.before.B,source.path);assert.equal(plan.after.B,dest.path);assert.equal(plan.after.L,'Animals');
 assert.throws(()=>f.aiMovePreviewPlan(ctx,{...p,version:'8'},item,source,dest,observed,catalog));
 assert.throws(()=>f.aiMovePreviewPlan(ctx,p,item,source,{...dest,rootId:'other00000001'},observed,catalog));
});
test('AI Review move preview is read-only and revalidates context',()=>{
 const a=app.slice(app.indexOf("          if(action==='movePreview'){"),app.indexOf("          if(action==='suggestFolder'){"));
 assert.match(a,/await sortMoveReadOnly/);assert.match(a,/await aiMoveCatalogRead/);
 assert.match(a,/Actual move disabled/);assert.match(a,/aiApprovalStatus\(p,item,e\)!=='attested'/);
 assert.doesNotMatch(a,/addParents|removeParents|method:\s*['"](?:POST|PATCH|PUT|DELETE)|localStorage\.setItem/);
});
