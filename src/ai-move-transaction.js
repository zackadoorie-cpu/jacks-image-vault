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
 const readRow=sheet+'?'+new URLSearchParams({includeGridData:'true',ranges:"'Manifest'!A"+p.row+':L'+p.row,fields:'sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue))) )'.replace(/ /g,'')});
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

module.exports={validatePlan,observe,journalParse,journalText,execute,requestPlan,typedRow,storageKey,storageAdapter,verifyGrants,readObservation,recoveryObservation};
