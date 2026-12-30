'use strict';
// Internal single-file transaction foundation. No OAuth or HTTP implementation.
// A future live adapter must verify both grants and exact typed cells/parents.
// Never resume an uncertain mutation automatically.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x)&&!x.startsWith('=');
const version=x=>typeof x==='string'&&/^\d{1,30}$/.test(x);
const phases=['drive-submitting','drive-verified','sheet-submitting','synced'];
function validatePlan(p,ctx){
 if(!p||p.schema!==1||p.kind!=='read-only-preview'||!id(ctx?.account)||!id(ctx?.sheetId)||p.account!==ctx.account||p.sheetId!==ctx.sheetId||
 !id(p.fileId)||!id(p.source?.id)||!id(p.destination?.id)||p.source.id===p.destination.id||
 !text(p.source.path,1000)||!text(p.destination.path,1000)||p.source.path===p.destination.path||
 p.source.path.split('/')[0]!==p.destination.path.split('/')[0]||
 !text(p.name,300)||typeof p.mime!=='string'||! /^(image|video)\//.test(p.mime)||!Number.isSafeInteger(p.size)||p.size<=0||
 !version(p.version)||typeof p.checksum!=='string'||! /^[a-f0-9]{32}$/i.test(p.checksum)||
 !Number.isSafeInteger(p.row)||p.row<2||p.row>5000||!Number.isSafeInteger(p.manifestTabId)||p.manifestTabId<0||
 p.before?.B!==p.source.path||p.after?.B!==p.destination.path||!text(p.before?.L,500)||!text(p.after?.L,500)||
 !Number.isSafeInteger(p.categoryEvidenceRows)||p.categoryEvidenceRows<1)throw Error('Invalid move transaction plan.');
 // Only whitelisted data enters storage; no tokens, images or AI text.
 return {schema:1,kind:p.kind,account:p.account,sheetId:p.sheetId,manifestTabId:p.manifestTabId,
  fileId:p.fileId,name:p.name,mime:p.mime,size:p.size,version:p.version,checksum:p.checksum.toLowerCase(),
  source:{id:p.source.id,path:p.source.path},destination:{id:p.destination.id,path:p.destination.path},row:p.row,
  before:{B:p.before.B,L:p.before.L},after:{B:p.after.B,L:p.after.L},categoryEvidenceRows:p.categoryEvidenceRows};
}
function observe(p,live,row){
 const conflict={drive:'conflict',sheet:'conflict',status:'conflict'};
 if(!live||live.id!==p.fileId||live.name!==p.name||live.mimeType!==p.mime||String(live.size)!==String(p.size)||
  live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||
  typeof live.md5Checksum!=='string'||live.md5Checksum.toLowerCase()!==p.checksum||!version(live.version)||
  !Array.isArray(live.parents)||live.parents.length!==1)return conflict;
 const drive=live.parents[0]===p.source.id&&live.version===p.version?'before':
  live.parents[0]===p.destination.id&&BigInt(live.version)>BigInt(p.version)?'after':'conflict';
 if(!row||row.tabId!==p.manifestTabId||row.row!==p.row||row.fileId!==p.fileId||row.literal!==true)return {...conflict,drive};
 const sheet=row.B===p.before.B&&row.L===p.before.L?'before':row.B===p.after.B&&row.L===p.after.L?'after':'conflict';
 const status=drive==='before'&&sheet==='before'?'observed-before':drive==='after'&&sheet==='before'?'drive-only':
  drive==='after'&&sheet==='after'?'observed-after':'conflict';
 return {drive,sheet,status,version:live.version};
}
function journalParse(raw,ctx){
 if(raw===null)return null;
 if(typeof raw!=='string'||raw.length>12000)throw Error('Invalid move journal; preserve original.');
 let j;try{j=JSON.parse(raw)}catch{throw Error('Unreadable move journal; preserve original.');}
 if(!j||j.schema!==1||!phases.includes(j.phase)||!Number.isSafeInteger(j.at)||j.at<=0)throw Error('Invalid move journal.');
 const plan=validatePlan(j.plan,ctx);
 if(j.phase==='drive-submitting'?j.driveVersion!==null:!version(j.driveVersion)||BigInt(j.driveVersion)<=BigInt(plan.version))throw Error('Invalid journal version.');
 return {schema:1,phase:j.phase,at:j.at,plan,driveVersion:j.driveVersion};
}
function journalText(j,ctx){const raw=JSON.stringify(j);return JSON.stringify(journalParse(raw,ctx));}
// Adapter contract: guard() checks active account/selection; revalidate() performs
// the complete current move preview plus both temporary grants and permissions;
// read() independently reads Drive and typed Sheet row; save() atomically persists
// with expected previous raw value. The caller must hold a cross-window lock.
// move() is parent-only; sync() is B/L-only; neither adapter may retry.
async function execute(plan,ctx,adapter){
 const p=validatePlan(plan,ctx),a=adapter;
 const guard=()=>a.guard();
 guard();const initial=await a.load();guard();
 if(journalParse(initial,ctx)!==null)throw Error('Existing move journal must be resolved first.');
 if(!await a.confirm(p))return {status:'cancelled'};
 guard();const fresh=validatePlan(await a.revalidate(p),ctx);guard();
 if(JSON.stringify(fresh)!==JSON.stringify(p))throw Error('Move preview changed.');
 const read=async()=>{guard();const {file,row}=await a.read(p);guard();return observe(p,file,row);};
 if((await read()).status!=='observed-before')throw Error('Original Drive or Sheet state changed.');
 let previous=initial,at=a.now();
 async function persist(phase,driveVersion){
  guard();const raw=journalText({schema:1,phase,at,plan:p,driveVersion},ctx);
  await a.save(raw,previous);previous=raw;guard();
 }
 // If a request or persistence fails, the last saved phase remains pending.
 await persist('drive-submitting',null);
 await a.move(p);guard();
 const moved=await read();
 if(moved.status!=='drive-only')throw Error('Drive submission uncertain; inspect journal, no retry.');
 await persist('drive-verified',moved.version);
 const beforeSync=await read();
 if(beforeSync.status!=='drive-only'||beforeSync.version!==moved.version)throw Error('Drive or Sheet changed before synchronization.');
 await persist('sheet-submitting',moved.version);
 await a.sync(p);guard();
 const after=await read();
 if(after.status!=='observed-after'||after.version!==moved.version)throw Error('Synchronization uncertain; inspect journal, no retry.');
 await persist('synced',moved.version);
 return {status:'synced',version:moved.version};
}

// Exact request descriptors; adapters must use separate account-verified grants.
const DRIVE_FIELDS='id,name,mimeType,size,parents,trashed,ownedByMe,shared,driveId,version,md5Checksum';
function requestPlan(p,ctx){
 p=validatePlan(p,ctx);
 const drive='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.fileId);
 const sheet='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(p.sheetId);
 const readFile=drive+'?'+new URLSearchParams({fields:DRIVE_FIELDS,supportsAllDrives:'true'});
 const readRow=sheet+'?'+new URLSearchParams({includeGridData:'true',ranges:"'Manifest'!A"+p.row+':L'+p.row,fields:'sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue))))'});
 const move=drive+'?'+new URLSearchParams({addParents:p.destination.id,removeParents:p.source.id,fields:DRIVE_FIELDS,supportsAllDrives:'true'});
 const requests=[[1,p.after.B],[11,p.after.L]].map(([col,value])=>({updateCells:{range:{sheetId:p.manifestTabId,startRowIndex:p.row-1,endRowIndex:p.row,startColumnIndex:col,endColumnIndex:col+1},rows:[{values:[{userEnteredValue:{stringValue:value}}]}],fields:'userEnteredValue'}}));
 return {readFile,readRow,move:{url:move,method:'PATCH',payload:{}},sync:{url:sheet+':batchUpdate',method:'POST',payload:{requests}}};
}
function typedRow(p,data){
 const match=(data?.sheets||[]).filter(s=>s.properties?.title==='Manifest'&&s.properties?.sheetId===p.manifestTabId);
 if(match.length!==1)throw Error('Manifest tab identity changed.');
 const grids=(match[0].data||[]).filter(g=>g.startRow===p.row-1&&(g.startColumn||0)===0);
 if(grids.length!==1||grids[0].rowData?.length!==1)throw Error('Manifest row unavailable.');
 const values=grids[0].rowData[0].values;
 if(!Array.isArray(values)||values.length!==12)throw Error('Manifest typed row incomplete.');
 const string=i=>{const v=values[i]?.userEnteredValue;return v&&Object.keys(v).length===1&&typeof v.stringValue==='string'?v.stringValue:null;};
 const fileId=string(3),B=string(1),L=string(11);
 const size=values[6]?.userEnteredValue?.numberValue;
 return {tabId:p.manifestTabId,row:p.row,fileId,B,L,literal:fileId!==null&&B!==null&&L!==null&&string(0)===p.source.path.split('/')[0]&&string(5)===p.mime&&size===p.size};
}
function storageKey(ctx){
 if(!id(ctx?.account)||!id(ctx?.sheetId))throw Error('Verified move workspace required.');
 return 'jack-vault-ai-move-journal-v1-'+ctx.account+'-'+ctx.sheetId;
}
function storageAdapter(storage,ctx,guard){
 const key=storageKey(ctx);
 return {load(){guard();const raw=storage.getItem(key);journalParse(raw,ctx);return raw;},
 save(next,previous){guard();const parsed=journalParse(next,ctx);if(!parsed||journalText(parsed,ctx)!==next)throw Error('Invalid journal payload.');
 if(storage.getItem(key)!==previous)throw Error('Move journal changed in another window.');
 storage.setItem(key,next);if(storage.getItem(key)!==next)throw Error('Move journal persistence failed.');
 }};
}
// Check exact write permission identities before an operation; no tokens stored.
async function verifyGrants(ctx,readDrive,readSheet,guard){
 if(!id(ctx?.account)||!id(ctx?.sheetId))throw Error('Verified move workspace required.');
 const url='https://www.googleapis.com/drive/v3/about?fields=user(permissionId)';
 for(const read of [readDrive,readSheet]){guard();const data=await read(url);guard();if(data?.user?.permissionId!==ctx.account)throw Error('Temporary Google grant belongs to another account.');}
}
async function readObservation(plan,ctx,readDrive,readSheet,guard){
 const p=validatePlan(plan,ctx),q=requestPlan(p,ctx);
 guard();const file=await readDrive(q.readFile);guard();const row=typedRow(p,await readSheet(q.readRow));guard();
 return {file,row};
}
function recoveryObservation(j,ctx,file,row){
 const p=validatePlan(j.plan,ctx),o=observe(p,file,row);
 if(j.driveVersion!==null&&o.drive==='after'&&o.version!==j.driveVersion)return {...o,status:'conflict'};
 return o;
}


// Positive opt-in in the inventory. Existing read-only rules never imply approval.
const POLICY_LABEL='Approved file organization';
const POLICY_TEXT='Original Drive files may be renamed or moved only after explicit owner approval, live verification and journaled inventory synchronization. No deletion or content alteration.';
function policyAllowed(data){
 const tabs=(data?.sheets||[]).filter(s=>s.properties?.title==='Rules');
 if(tabs.length!==1)return false;
 const hits=(tabs[0].data||[]).filter(g=>g.startRow===1&&(g.startColumn||0)===0);
 if(hits.length!==1||hits[0].rowData?.length!==1)return false;
 const v=hits[0].rowData[0].values||[];
 const literal=i=>v[i]?.userEnteredValue?.stringValue;
 return v.length===2&&literal(0)===POLICY_LABEL&&literal(1)===POLICY_TEXT;
}
function protectedTarget(data,p){
 const matches=(data?.sheets||[]).filter(s=>s.properties?.title==='Manifest'&&s.properties?.sheetId===p.manifestTabId);
 if(matches.length!==1)throw Error('Manifest protection metadata unavailable.');
 // Any named-range protection is conservatively blocked. Do not infer exemptions.
 const protections=matches[0].protectedRanges;
 if(protections!==undefined&&!Array.isArray(protections))throw Error('Invalid protection metadata.');
 for(const x of protections||[]){
  const g=x.range;if(!g||x.namedRangeId||g.sheetId!==p.manifestTabId)throw Error('Manifest protection is ambiguous.');
  const contains=(n,lo,hi)=>(lo===undefined||n>=lo)&&(hi===undefined||n<hi);
  if(contains(p.row-1,g.startRowIndex,g.endRowIndex)&&[1,11].some(c=>contains(c,g.startColumnIndex,g.endColumnIndex)))throw Error('Manifest target is protected; no move permitted.');
 }
}
async function verifyPolicyAndProtection(p,ctx,readSheet,guard){
 p=validatePlan(p,ctx);const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(p.sheetId);
 guard();const policy=await readSheet(base+'?'+new URLSearchParams({ranges:"'Rules'!A2:B2",includeGridData:'true',fields:'sheets(properties(title),data(startRow,startColumn,rowData(values(userEnteredValue))))'}));guard();
 if(!policyAllowed(policy))throw Error('Inventory Rules A2:B2 has not opted into approved file organization.');
 const protection=await readSheet(base+'?'+new URLSearchParams({fields:'sheets(properties(sheetId,title),protectedRanges(range,namedRangeId))'}));guard();
 protectedTarget(protection,p);
}
// The transport is injected and must not retry mutation calls. All URLs and bodies
// are constructed here from a validated plan; no arbitrary write endpoint.
function liveAdapter(plan,ctx,{storage,guard,confirm,now,readDrive,readSheet,writeDrive,writeSheet,revalidate,revalidateSync}){
 const p=validatePlan(plan,ctx),q=requestPlan(p,ctx),journal=storageAdapter(storage,ctx,guard);
 const read=()=>readObservation(p,ctx,readDrive,readSheet,guard);
 return {...journal,guard,confirm,now,read,
  async revalidate(){
   ensureHistoryRoom(storage,ctx);
   await verifyGrants(ctx,readDrive,readSheet,guard);
   await verifyPolicyAndProtection(p,ctx,readSheet,guard);
   const fresh=await revalidate();guard();return fresh;
  },
  async move(){
   await verifyPolicyAndProtection(p,ctx,readSheet,guard);
   if(JSON.stringify(validatePlan(await revalidate(),ctx))!==JSON.stringify(p))throw Error('Move preview changed before parent update.');guard();
   const {file,row}=await read();if(observe(p,file,row).status!=='observed-before')throw Error('Live move baseline changed.');
   guard();await writeDrive(q.move);guard();
  },
  async sync(){
   await verifyPolicyAndProtection(p,ctx,readSheet,guard);
   await revalidateSync();guard();
   const raw=journal.load(),j=journalParse(raw,ctx),{file,row}=await read();
   const seen=observe(p,file,row);
   if(j?.phase!=='sheet-submitting'||JSON.stringify(j.plan)!==JSON.stringify(p)||seen.status!=='drive-only'||seen.version!==j.driveVersion)throw Error('Live synchronization baseline changed.');
   guard();await writeSheet(q.sync);guard();
  }
 };
}


// A single atomic archive-and-clear record in the existing journal key would
// break older clients. Instead archive first, then compare-and-clear active.
// Repeating after a crash between the two is idempotent.
const HISTORY_LIMIT=50,HISTORY_KEEP=25,HISTORY_BYTES=600000;
function historyKey(ctx){return storageKey(ctx).replace('-journal-','-history-');}
function historyParse(raw,ctx){
 if(raw===null)return [];
 if(typeof raw!=='string'||raw.length>HISTORY_BYTES)throw Error('Invalid move history; preserve original.');
 let h;try{h=JSON.parse(raw)}catch{throw Error('Unreadable move history; preserve original.');}
 if(!h||h.schema!==1||h.account!==ctx.account||h.sheetId!==ctx.sheetId||!Array.isArray(h.entries)||h.entries.length>HISTORY_LIMIT)throw Error('Invalid move history workspace.');
 const seen=new Set();
 return h.entries.map(e=>{
  const journal=journalParse(JSON.stringify(e.journal),ctx);
  if(!journal||!['observed-before','observed-after'].includes(e.status)||!Number.isSafeInteger(e.at)||e.at<=0||!version(e.version)||
    (e.status==='observed-before'?(e.version!==journal.plan.version||journal.phase!=='drive-submitting'):
    BigInt(e.version)<=BigInt(journal.plan.version)||(journal.driveVersion!==null&&journal.driveVersion!==e.version)))throw Error('Invalid archived observation.');
  const key=journalText(journal,ctx);if(seen.has(key))throw Error('Duplicate move history record.');seen.add(key);
  return {journal,status:e.status,version:e.version,at:e.at};
 });
}
function historyText(entries,ctx){
 const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,entries});historyParse(raw,ctx);return raw;
}
// Reserve a history slot before starting a new cloud mutation. Existing
// journals must remain recoverable even when older clients filled the history.
function historyCapacity(raw,ctx){
 const count=historyParse(raw,ctx).length;
 return {count,limit:HISTORY_LIMIT,keep:HISTORY_KEEP,canPrune:count>HISTORY_KEEP};
}
function ensureHistoryRoom(storage,ctx){
 const h=historyCapacity(storage.getItem(historyKey(ctx)),ctx);
 if(h.count>=h.limit)throw Error('Move history is full. Export it and free history space before starting another move.');
 return h;
}
// Explicitly approved retention of a chronological suffix only. The caller
// must hold the same move lock and confirm the exact exported snapshot.
function pruneHistory(storage,ctx,exportedRaw,guard){
 const hk=historyKey(ctx),key=storageKey(ctx);
 guard();const raw=storage.getItem(hk),active=storage.getItem(key),entries=historyParse(raw,ctx);
 if(raw===null||raw!==exportedRaw)throw Error('Move history changed. Export the current history again.');
 if(entries.length<=HISTORY_KEEP)throw Error('No older move history needs removal.');
 const kept=entries.slice(-HISTORY_KEEP),removed=entries.slice(0,-HISTORY_KEEP);
 const j=journalParse(active,ctx);
 if(j&&removed.some(e=>journalText(e.journal,ctx)===journalText(j,ctx)))throw Error('Cannot remove history needed by the active move journal.');
 const next=historyText(kept,ctx);
 guard();if(storage.getItem(hk)!==raw||storage.getItem(key)!==active)throw Error('Move storage changed. Export again.');
 storage.setItem(hk,next);if(storage.getItem(hk)!==next)throw Error('Move history persistence failed.');
 return {removed:removed.length,kept:kept.length};
}
function archiveObservation(storage,ctx,expected,seen,at,guard){
 const key=storageKey(ctx),hk=historyKey(ctx),j=journalParse(expected,ctx);
 if(!j||!seen||seen.status!=='observed-after')throw Error('Only a matching final state may be archived; unresolved original or mixed states remain blocked.');
 if(seen.status==='observed-before'&&j.phase!=='drive-submitting')throw Error('Previously verified move cannot be archived as original.');
 if(seen.status==='observed-after'&&j.driveVersion!==null&&seen.version!==j.driveVersion)throw Error('Drive version changed.');
 guard();if(storage.getItem(key)!==expected)throw Error('Active move journal changed.');
 const raw=storage.getItem(hk),entries=historyParse(raw,ctx),canonical=journalText(j,ctx);
 const prior=entries.find(e=>journalText(e.journal,ctx)===canonical);
 if(prior&&(prior.status!==seen.status||prior.version!==seen.version))throw Error('Archived observation conflicts.');
 if(!prior){
  if(entries.length>=HISTORY_LIMIT)throw Error('Move history is full. Export it and free space, then archive this verified record. Active journal retained.');
  const next=historyText([...entries,{journal:j,status:seen.status,version:seen.version,at}],ctx);
  guard();if(storage.getItem(hk)!==raw||storage.getItem(key)!==expected)throw Error('Move storage changed.');
  storage.setItem(hk,next);if(storage.getItem(hk)!==next)throw Error('Move history persistence failed.');
 }
 guard();if(storage.getItem(key)!==expected)throw Error('Active move journal changed; archive retained.');
 storage.removeItem(key);if(storage.getItem(key)!==null)throw Error('Active journal could not be cleared.');
}
async function recoverSheet(ctx,expected,{storage,guard,confirm,readDrive,readSheet,writeSheet,revalidateSync}){
 const j=journalParse(expected,ctx);if(!j)throw Error('Missing active move journal.');
 const p=j.plan,store=storageAdapter(storage,ctx,guard),q=requestPlan(p,ctx);
 const check=()=>{guard();if(store.load()!==expected)throw Error('Active move journal changed.');};
 const read=async()=>{check();const {file,row}=await readObservation(p,ctx,readDrive,readSheet,check);return recoveryObservation(j,ctx,file,row);};
 check();await verifyGrants(ctx,readDrive,readSheet,check);await verifyPolicyAndProtection(p,ctx,readSheet,check);
 const initial=await read();if(initial.status!=='drive-only')throw Error('Only an observed Drive-only move can be reconciled.');
 if(!await confirm(p))return {status:'cancelled'};
 check();await revalidateSync(p);check();await verifyPolicyAndProtection(p,ctx,readSheet,check);
 const fresh=await read();if(fresh.status!=='drive-only'||fresh.version!==initial.version)throw Error('Recovery evidence changed.');
 const next=journalText({...j,phase:'sheet-submitting',driveVersion:fresh.version},ctx);
 store.save(next,expected);expected=next;check();
 await writeSheet(q.sync);check();
 const {file,row}=await readObservation(p,ctx,readDrive,readSheet,check);
 const after=recoveryObservation(journalParse(next,ctx),ctx,file,row);
 if(after.status!=='observed-after')throw Error('Recovery uncertain; do not retry blindly.');
 store.save(journalText({...j,phase:'synced',driveVersion:fresh.version},ctx),next);
 return {status:'synced'};
}


// Undo is a new, separately approved journaled reverse move. Never reverse
// an uncertain archived observation or skip intervening moves of the same ID.
function undoCandidate(raw,ctx,index){
 const entries=historyParse(raw,ctx),e=entries[index];
 if(!Number.isSafeInteger(index)||index<0||!e||e.status!=='observed-after'||e.journal.phase!=='synced'||e.version!==e.journal.driveVersion)throw Error('Only a verified synchronized move may be reversed.');
 if(entries.slice(index+1).some(x=>x.journal.plan.fileId===e.journal.plan.fileId))throw Error('A later move exists for this file. Select the latest record.');
 return e;
}
function undoPlan(raw,ctx,index,observed,catalog){
 const e=undoCandidate(raw,ctx,index),p=e.journal.plan;
 if(observed?.file?.version!==e.version||typeof observed.file.checksum!=='string'||observed.file.checksum.toLowerCase()!==p.checksum||
 observed.sheet?.manifestRow!==p.row||observed.sheet.category!==p.after.L||observed.sheet.indexDerived!==true||
 catalog?.manifestTabId!==p.manifestTabId||catalog.category!==p.before.L||!Number.isSafeInteger(catalog.evidenceRows)||catalog.evidenceRows<1)throw Error('Original or destination evidence changed; undo blocked.');
 return validatePlan({...p,version:e.version,source:p.destination,destination:p.source,before:p.after,after:p.before,categoryEvidenceRows:catalog.evidenceRows},ctx);
}

module.exports={validatePlan,observe,journalParse,journalText,execute,requestPlan,typedRow,storageKey,storageAdapter,verifyGrants,readObservation,recoveryObservation,POLICY_LABEL,POLICY_TEXT,policyAllowed,protectedTarget,verifyPolicyAndProtection,liveAdapter,historyKey,historyParse,historyText,historyCapacity,ensureHistoryRoom,pruneHistory,archiveObservation,recoverSheet,undoCandidate,undoPlan};
