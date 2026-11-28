'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const f=vm.runInNewContext(app.slice(app.indexOf('  const SORT_RULE_LIMIT='),app.indexOf('  let aiApprovalClose=()=>{};'))+'\n'+app.slice(app.indexOf('  function albumParse('),app.indexOf('  function albumSave('))+'\nconst safeId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{10,}$/.test(s);\n({sortTaxonomy,sortCompile,sortRecommend,sortScan,sortDecisionRecord,sortAcceptedAlbumPreview,sortAcceptedAlbumDraft,albumParse})');
const root={id:'root00000000001',path:'Art'};
const sources=[root,{id:'folder000000001',path:'Art/Inbox'},{id:'folder000000002',path:'Art/Cats'}];
const tax=f.sortTaxonomy(sources,[root]);
const rules=[{folderId:sources[2].id,path:sources[2].path,mode:'any',field:'both',aliases:['cat']}];
const compiled=f.sortCompile(rules,tax);
const stamp='["2026-11-28T10:00:00Z","2026-11-28T10:00:00Z"]',at='2026-11-28T11:00:00Z';
const item=(n)=>({id:'image'+String(n).padStart(12,'0'),name:'example'+n+'.png',folder:'Art/Inbox',manifestRow:n+2,stage:'source-reviewed',description:'A cat on a chair.',tags:'pet',mime:'image/png',size:1000});
const row=i=>({item:i,...f.sortRecommend(i,compiled,tax)});
const a=item(1),b=item(2),c=item(3);
const decisions=[f.sortDecisionRecord(row(a),rules,tax,stamp,'accepted',sources[2].id,at),f.sortDecisionRecord(row(b),rules,tax,stamp,'accepted',sources[2].id,at),f.sortDecisionRecord(row(c),rules,tax,stamp,'rejected',null,at)];
const fresh=id=>[a,b,c].find(i=>i.id===id)?row([a,b,c].find(i=>i.id===id)):null;
const preview=(ids,ds=decisions,lookup=fresh,st=stamp)=>f.sortAcceptedAlbumPreview(ids,ds,lookup,rules,tax,st);
test('exact fixed membership, independent of selection order',()=>{
 const p=preview([b.id,a.id]);assert.equal(JSON.stringify(p.ids),JSON.stringify([a.id,b.id]));
 assert.equal(p.evidence,preview([a.id,b.id]).evidence);
 const draft=f.sortAcceptedAlbumDraft('Accepted cats',p.ids,[],Date.now(),f.albumParse);
 assert.equal(draft.name,'Accepted cats');assert.equal(JSON.stringify(draft.ids),JSON.stringify(p.ids));
 assert.equal(f.albumParse(JSON.stringify({schema:1,albums:[draft]})).length,1);
});
test('stale, missing, rejected, duplicate and empty selections fail closed',()=>{
 for(const ids of [[],[a.id,a.id],[a.id,c.id],[a.id,'image0000000009']])assert.throws(()=>preview(ids));
 assert.throws(()=>preview([a.id],decisions,()=>null));
 assert.throws(()=>preview([a.id],decisions,()=>row({...a,description:'another cat'})));
 assert.throws(()=>preview([a.id],decisions,fresh,'changed snapshot'));
 assert.throws(()=>preview([a.id],[{...decisions[0],destination:'folder000000099'}]));
});
test('album name and storage limits preserve existing albums',()=>{
 const now=Date.now(),d=f.sortAcceptedAlbumDraft('Cats',[a.id],[],now,f.albumParse);
 assert.throws(()=>f.sortAcceptedAlbumDraft('CATS',[a.id],[d],now,f.albumParse));
 assert.throws(()=>f.sortAcceptedAlbumDraft('',[a.id],[],now,f.albumParse));
 assert.throws(()=>f.sortAcceptedAlbumDraft('New',[a.id],Array(40).fill(d),now,f.albumParse));
 assert.throws(()=>f.sortAcceptedAlbumDraft('New',[a.id,a.id],[],now,f.albumParse));
 const next=f.sortAcceptedAlbumDraft('New',[b.id],[d],now,f.albumParse);
 assert.notEqual(next.id,d.id);assert.equal(d.ids.length,1);
});
test('filter applies before pagination with unchanged global status counts',()=>{
 const items=Array.from({length:20000},(_,i)=>item(i));
 const filtered=f.sortScan(items,compiled,tax,{status:'suggested',include:r=>r.item.manifestRow%2===0});
 assert.equal(filtered.total,10000);assert.equal(filtered.counts.suggested,20000);assert.equal(filtered.rows.length,100);
 const second=f.sortScan(items,compiled,tax,{status:'suggested',include:r=>r.item.manifestRow%2===0,offset:100});
 assert.notEqual(second.rows[0].item.id,filtered.rows[0].item.id);
});
test('local album creation confirms preview and rechecks exact evidence and storage',()=>{
 const s=app.slice(app.indexOf('  function initSortingDesk()'),app.indexOf('  function initAiApprovalWorkspace()'));
 assert.match(s,/if\(busy\|\|!albumPlan\)return/);
 assert.match(s,/confirm\('Create fixed album/);
 assert.match(s,/current\.evidence!==plan\.preview\.evidence/);
 assert.match(s,/base\.raw!==plan\.base\.raw/);
 assert.match(s,/albumSave\(\[\.\.\.base\.albums,plan\.draft\]\)/);
 assert.doesNotMatch(s,/googleGet\(|fetch\(|sheetWriteApply\(|driveRenameApply\(|method:\s*['"](?:POST|PATCH|PUT|DELETE)/);
});
