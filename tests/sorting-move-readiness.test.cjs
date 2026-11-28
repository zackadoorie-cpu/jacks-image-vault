'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const f=vm.runInNewContext(app.slice(app.indexOf('  const SORT_RULE_LIMIT='),app.indexOf('  let aiApprovalClose=()=>{};'))+'\n({sortTaxonomy,sortMoveFolderChain,sortMoveFolderCheck,sortMoveFileCheck,sortMoveSheetAudit,sortMoveReadOnly})',{URLSearchParams});
const root={id:'root00000000001',path:'Art'},parent='parent000000001';
const folders=[root,{id:'folder000000001',path:'Art/Inbox'},{id:'folder000000002',path:'Art/Cats'}],tax=f.sortTaxonomy(folders,[root]),source=tax.find(x=>x.path==='Art/Inbox'),dest=tax.find(x=>x.path==='Art/Cats');
const item={id:'image0000000001',name:'cat.png',folder:source.path,mime:'image/png',size:100,manifestRow:5};
const folderMeta=(id,name,p)=>({id,name,parents:[p],mimeType:'application/vnd.google-apps.folder',trashed:false,ownedByMe:true,shared:false,capabilities:{canRemoveChildren:true,canAddChildren:true}});
const metas=[folderMeta(root.id,'Art',parent),folderMeta(source.id,'Inbox',root.id),folderMeta(dest.id,'Cats',root.id)];
const live={id:item.id,name:item.name,mimeType:item.mime,size:'100',parents:[source.id],trashed:false,ownedByMe:true,shared:false,version:'5',md5Checksum:'a'.repeat(32),modifiedTime:'2026-11-28T10:00:00Z',capabilities:{canMoveItemWithinDrive:true}};
const row=(startRow,values)=>({startRow,startColumn:0,rowData:[{values:values.map(v=>({userEnteredValue:typeof v==='string'?{stringValue:v}:v}))}]});
const header=['Collection','Folder path','Original filename','Drive file ID','Drive URL','MIME type','Size bytes','Created','Modified','Date','Date evidence','Folder category'];
const formula=c=>({formulaValue:'=ARRAYFORMULA(IF(Manifest!D2:D2500="","",Manifest!'+c+'2:'+c+'2500))'});
const sheet=()=>({sheets:[{properties:{title:'Manifest'},data:[row(0,header),row(4,['Art','Art/Inbox','cat.png',item.id,'',item.mime,{numberValue:100},'','','','','Test category'])]},{properties:{title:'Folders'},data:[row(0,['Collection','Folder path','Drive folder ID'])]},{properties:{title:'Search Index'},data:[row(0,['Collection','Folder']),row(1,[formula('A'),formula('B')])]}]});
test('folder path and ancestry must be exact, private and uniquely mapped',()=>{
 const chain=f.sortMoveFolderChain(source,tax);assert.equal(chain.length,2);
 assert.equal(f.sortMoveFolderCheck(chain,metas.slice(0,2)).id,source.id);
 for(const delta of [{name:'Changed'},{parents:[parent]},{shared:true},{driveId:'shared000000001'},{ownedByMe:false},{trashed:true}]){
  assert.throws(()=>f.sortMoveFolderCheck(chain,[metas[0],{...metas[1],...delta}]));
 }
 assert.throws(()=>f.sortMoveFolderChain(source,[...tax,source]));
});
test('file metadata, version, checksum, ownership and collision fail closed',()=>{
 const check=(l=live,list=[],d=dest)=>f.sortMoveFileCheck(item,source,d,l,metas[1],metas[2],list);
 assert.equal(check().version,'5');assert.equal(check().capabilityHints,true);
 assert.equal(check({...live,capabilities:{}}).capabilityHints,false);
 for(const delta of [{name:'other.png'},{size:'101'},{version:''},{md5Checksum:''},{parents:[dest.id]},{shared:true},{ownedByMe:false},{driveId:'shared000000001'}])assert.throws(()=>check({...live,...delta}));
 assert.throws(()=>check(live,[{id:'other0000000001',name:'CAT.PNG',trashed:false}]));
 assert.throws(()=>check(live,[],{...dest,rootId:'other0000000001'}));
});
test('typed Manifest location and Search Index formula linkage are checked, never written',()=>{
 assert.equal(f.sortMoveSheetAudit(sheet(),item,source,dest).indexDerived,true);
 const a=sheet();a.sheets[0].data[1].rowData[0].values[1].userEnteredValue={formulaValue:'=A5'};assert.throws(()=>f.sortMoveSheetAudit(a,item,source,dest));
 const b=sheet();b.sheets[0].data[1].rowData[0].values[3].userEnteredValue={stringValue:'other0000000001'};assert.throws(()=>f.sortMoveSheetAudit(b,item,source,dest));
 const c=sheet();c.sheets[2].data[1].rowData[0].values[1].userEnteredValue={formulaValue:'=A2'};assert.throws(()=>f.sortMoveSheetAudit(c,item,source,dest));
});
test('mocked live read path uses only approved GET endpoints and stops on context change',async()=>{
 const calls=[];const read=async url=>{calls.push(url);if(url.includes('sheets.googleapis.com'))return sheet();if(url.includes('/files?'))return {files:[],incompleteSearch:false};const id=url.split('/').pop().split('?')[0];return [...metas,live].find(x=>x.id===id);};
 const out=await f.sortMoveReadOnly(item,source,dest,tax,'sheet00000000001',()=>{},read);
 assert.equal(out.sheet.manifestRow,5);assert.equal(calls.length,6);
 assert.ok(calls.every(x=>x.startsWith('https://www.googleapis.com/drive/v3/')||x.startsWith('https://sheets.googleapis.com/v4/spreadsheets/')));
 let guards=0;await assert.rejects(f.sortMoveReadOnly(item,source,dest,tax,'sheet00000000001',()=>{if(++guards>2)throw Error('changed');},read),/changed/);
 const incomplete=async url=>url.includes('/files?')?{files:[],incompleteSearch:true}:read(url);
 await assert.rejects(f.sortMoveReadOnly(item,source,dest,tax,'sheet00000000001',()=>{},incomplete),/incomplete/);
});
test('UI clearly blocks actual moves and has no write or grant path',()=>{
 const s=app.slice(app.indexOf('  function sortMoveFolderChain('),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(s,/BLOCKED: actual moves disabled/);
 assert.match(s,/function sortMoveGet\(url,signal\)\{return googleGet\(url,\{signal\}\);\}/);
 assert.doesNotMatch(s,/addParents|removeParents|method:\s*['"](?:POST|PATCH|PUT|DELETE)|driveRenameApply\(|sheetWriteApply\(/);
});
