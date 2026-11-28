'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8'),engine=require('../src/smart-collections.js');
const f=vm.runInNewContext(app.slice(app.indexOf('  const SORT_RULE_LIMIT='),app.indexOf('  let aiApprovalClose=()=>{};'))+'\n({sortTaxonomy,sortRule,sortParse,sortSerialize,sortCompile,sortRecommend,sortScan,sortCollectionMatches})');
const ctx={account:'account000000001',sheetId:'sheet00000000001'};
const roots=[{id:'root00000000001',path:'Art'},{id:'root00000000002',path:'Photos'}];
const folders=[...roots,{id:'folder000000001',path:'Art/Inbox'},{id:'folder000000002',path:'Art/Cats'},{id:'folder000000003',path:'Art/Animals'},{id:'folder000000004',path:'Photos/Cats'}];
const tax=()=>f.sortTaxonomy(folders,roots);
const rule=(n=2,aliases=['cat'],extra={})=>({folderId:folders[n+1].id,path:folders[n+1].path,mode:'any',field:'both',aliases,...extra});
const cat=()=>({id:'image0000000001',name:'example.png',folder:'Art/Inbox',manifestRow:2,stage:'source-reviewed',description:'A cat on a chair.',tags:'animal, pet',mime:'image/png'});
const recommend=(rules,item=cat())=>f.sortRecommend(item,f.sortCompile(rules,tax()),tax());
test('taxonomy excludes ambiguous identities, paths, invalid paths and roots',()=>{
 assert.equal(tax().length,4);
 assert.equal(f.sortTaxonomy([...folders,{...folders[3],path:'Art/Other'}],roots).some(x=>x.id===folders[3].id),false);
 assert.equal(f.sortTaxonomy([...folders,{id:'folder000000009',path:'art/cats'}],roots).some(x=>x.id===folders[3].id),false);
 assert.equal(f.sortTaxonomy([...folders,{id:'folder000000009',path:'Art/../Other'}],roots).length,4);
 assert.equal(f.sortTaxonomy(folders.map(x=>x.id===roots[0].id?{...x,missing:true}:x),roots).length,1);
 assert.equal(f.sortTaxonomy(folders,[]).length,0);
});
test('whole token matching, Unicode normalization, field modes, ties and root isolation',()=>{
 assert.equal(recommend([rule()]).status,'suggested');
 assert.equal(recommend([rule()],{...cat(),description:'A cathedral.'}).status,'unmatched');
 assert.equal(recommend([rule(2,['cát'])]).status,'suggested');
 assert.equal(recommend([rule(2,['cat on'])]).status,'suggested');
 assert.equal(recommend([rule(2,['cat','pet'],{mode:'all'})]).status,'suggested');
 assert.equal(recommend([rule(2,['cat'],{field:'tags'})]).status,'unmatched');
 assert.equal(recommend([rule(),rule(3,['animal'])]).status,'ambiguous');
 assert.equal(recommend([rule(),rule(4)]).matches.length,1);
 assert.equal(recommend([rule()],{...cat(),folder:'Art/Cats'}).status,'current');
 assert.equal(recommend([rule()],{...cat(),stage:'pending'}).status,'ineligible');
 assert.equal(recommend([rule()],{...cat(),newInDrive:true}).status,'ineligible');
 assert.equal(recommend([rule()],{...cat(),folder:'Art/Unknown'}).status,'ineligible');
 assert.equal(recommend([{...rule(),path:'Art/Renamed'}]).status,'unmatched');
});
test('scope, limits, corrupt storage and duplicate alias safeguards',()=>{
 const raw=f.sortSerialize([rule()],ctx);
 assert.equal(f.sortParse(raw,ctx).length,1);
 assert.throws(()=>f.sortParse(raw,{...ctx,account:'another00000001'}));
 assert.throws(()=>f.sortParse('broken',ctx));
 assert.throws(()=>f.sortSerialize([rule(),rule()],ctx));
 assert.throws(()=>f.sortRule(rule(2,['cat','CÁT'])));
 assert.throws(()=>f.sortRule(rule(2,Array.from({length:9},(_,i)=>'a'+i))));
 assert.throws(()=>f.sortSerialize(Array.from({length:41},(_,i)=>({...rule(),folderId:'folder'+String(i).padStart(10,'0')})),ctx));
});
test('existing Smart Collection engine only receives eligible reviewed evidence',()=>{
 const matches=f.sortCollectionMatches(cat(),engine.SMART_BUILTINS,engine);
 assert.ok(matches.some(x=>x.id==='builtin-cats'));
 assert.equal(f.sortCollectionMatches({...cat(),stage:'pending'},engine.SMART_BUILTINS,engine).length,0);
});
test('large local preview bounded, pagination and duplicate records fail closed',()=>{
 const items=Array.from({length:20000},(_,i)=>({...cat(),id:'image'+String(i).padStart(12,'0'),manifestRow:i+2}));
 const compiled=f.sortCompile([rule()],tax());
 const a=f.sortScan(items,compiled,tax(),{status:'suggested',offset:0});
 assert.equal(a.total,20000);assert.equal(a.rows.length,100);
 const b=f.sortScan(items,compiled,tax(),{status:'suggested',offset:19900});
 assert.equal(b.rows.length,100);assert.notEqual(a.rows[0].item.id,b.rows[0].item.id);
 const dup=f.sortScan([items[0],items[0]],compiled,tax());
 assert.equal(dup.counts.ineligible,1);
});
test('Sorting Desk has no AI or cloud-write calls and uses scoped storage and existing collection engine',()=>{
 const s=app.slice(app.indexOf('  function initSortingDesk()'),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(s,/sortCollectionMatches\(fresh,allSmartCollections\(\),smartEngine\)/);
 assert.match(s,/navigator\.locks\.request/);assert.match(s,/reviewStage\(i\)/);
 assert.doesNotMatch(s,/googleGet\(|fetch\(|sheetWriteApply\(|driveRenameApply\(|saveSmartCollections\(|method:\s*['"](?:POST|PATCH|PUT|DELETE)/);
});
