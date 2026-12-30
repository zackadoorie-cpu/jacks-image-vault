/* Jack's Image Vault — read-only Drive browser with verified local and GitHub updates. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const SHELL_STORAGE = 'jack-vault-settings-v2';
  const FAVORITES_STORAGE = 'jack-vault-favorites-v2';
  const REPO_STORAGE = 'jack-vault-public-update-repo-v2';
  const UPDATE_CHECK_STORAGE = 'jack-vault-last-update-check-v2';
  const DENSITY_STORAGE = 'jack-vault-gallery-density-v1';
  // Preserve all existing stored density names and add an optional fifth step.
  // Slider order deliberately runs from biggest tiles to smallest tiles.
  const GALLERY_DENSITIES=Object.freeze(['large','comfortable','compact','ultra-compact','micro']);
  const GALLERY_DENSITY_LABELS=Object.freeze(['Large','Comfortable','Compact','Ultra Compact','Micro']);
  const APP_PREFS_STORAGE = 'jack-vault-app-preferences-v1';
  const AUTO_CONNECT_STORAGE = 'jack-vault-autoconnect-binding-v1';
  const VAULT_THEMES = Object.freeze(['midnight','ocean','ember','forest','daylight']);
  const BROWSE_STORAGE = 'jack-vault-resume-position-v1';
  const REVIEW_STORAGE = 'jack-vault-local-reviews-v1';
  const SAVED_SEARCHES_STORAGE = 'jack-vault-searches-v2.1';
  const SMART_COLLECTIONS_STORAGE = 'jack-vault-smart-collections-v1';
  const ALBUM_STORE='jack-vault-manual-albums-v1';
  const MAX_SAVED_SEARCHES = 30;
  const MAX_REVIEW_BYTES = 2600000;
  const MAX_REVIEW_ITEMS = 15000;
  const SYNC_CACHE_STORAGE = 'jack-vault-readonly-sync-cache-v1';
  const MAX_SYNC_CACHE = 1800000;
  const SCOPES = 'https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/drive.readonly';
  const FALLBACK_ICONS = ['✦', '☼', '❖', '☺', '◈', '✺', '✻', '✿'];
  const DEMO = [
    ['Memes/Demo', 'Reaction collection', 'Playful illustrations and reactions', 'memes', 35],
    ['Memes/Demo', 'Creative collection', 'A colorful collection for inspiration', 'memes', 25],
    ['Jacks Photos/Demo', 'Travel collection', 'Travel memories belong here', 'photos', 20],
    ['Jacks Photos/Demo', 'Personal album', 'A home for your photographs', 'photos', 18]
  ].flatMap(([folder, base, desc, collection, total], i) => [0,1,2].map((n) => ({
    id: `example-${i}-${n}`, folder, collection: collection === 'photos' ? 'Jacks Photos' : 'Memes',
    name: `${base} ${n + 1}`, description: desc, tags: 'illustrative preview',
    captureDate: '', review: 'Illustration only', confidence: '', category: '', mime: 'image/png',
    size: 0, url: '', demo: true, total
  })));
  // Turbo Gallery keeps only a small, overscanned set of tiles in the DOM.
  // Counts, filtering, search and paging still refer to the full logical list.
  // Fixed-size rows make spacer heights deterministic and avoid scroll jumps.
  const turboGallery=Object.freeze({
    threshold:320,
    overscanRows:5,
    maxRows:32,
    rowHeight(layout,density){
      if(layout==='list')return 112;
      if(density==='micro')return 146;
      if(density==='ultra-compact')return 182;
      if(density==='compact')return 260;
      if(density==='large')return 405;
      return 315;
    },
    plan({loaded,columns,offset,viewport,rowHeight,gap}){
      const cols=Math.max(1,Math.floor(Number(columns)||1));
      const count=Math.max(0,Math.floor(Number(loaded)||0));
      const totalRows=Math.ceil(count/cols);
      const stride=Math.max(1,rowHeight+gap);
      const wanted=Math.min(this.maxRows,Math.max(1,Math.ceil(Math.max(1,viewport)/stride)+2*this.overscanRows));
      const firstRow=Math.min(Math.max(0,totalRows-wanted),Math.max(0,Math.floor(Math.max(0,offset)/stride)-this.overscanRows));
      const endRow=Math.min(totalRows,firstRow+wanted);
      const start=firstRow*cols;
      const end=Math.min(count,endRow*cols);
      const top=Math.max(0,firstRow*stride-(firstRow?gap:0));
      const bottomRows=totalRows-endRow;
      const bottom=Math.max(0,bottomRows*stride-(bottomRows?gap:0));
      return {start,end,top,bottom,columns:cols,totalRows};
    }
  });
  /* GENERATED ACTIVITY LEDGER START */
  const activityLedger=(()=>{
    const ACTIVITY_SCHEMA=1;
    const ACTIVITY_MAX_EVENTS=120;
    const ACTIVITY_MAX_BYTES=480*1024;
    const ACTIVITY_AGE_MS=90*24*60*60*1000;
    const ACTIVITY_KINDS=Object.freeze(['review-save','review-reset','review-import','review-backup','rename-plan','rename-clear','inventory','undo-review','sheet-write','sheet-write-unverified','sheet-undo','sheet-undo-unverified','drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified','sheet-name-sync','sheet-name-sync-unverified']);
    function activityReview(value){
      if(value==null)return null;
      if(typeof value!=='object'||Array.isArray(value)||
         typeof value.description!=='string'||value.description.length>2000||
         typeof value.tags!=='string'||value.tags.length>400||
         !['draft','deferred','reviewed'].includes(value.status)||
         (value.status==='reviewed'&&!value.description.trim())||
         !Number.isSafeInteger(value.updatedAt)||value.updatedAt<=0)return undefined;
      return {description:value.description,tags:value.tags,status:value.status,updatedAt:value.updatedAt};
    }
    function activityReviewEquals(a,b){
      if(a==null||b==null)return a==null&&b==null;
      const left=activityReview(a),right=activityReview(b);
      return !!left&&!!right&&left.description===right.description&&
        left.tags===right.tags&&left.status===right.status&&left.updatedAt===right.updatedAt;
    }
    function activitySheetUndoSnapshot(change){
     if(!change||typeof change!=='object'||Array.isArray(change)||
        !Number.isSafeInteger(change.row)||change.row<2||change.row>100000||
        !/^[a-zA-Z0-9_-]{10,100}$/.test(String(change.fileId||'')))return false;
     for(const name of ['before','after']){
      const fields=change[name];
      if(!fields||typeof fields!=='object'||Array.isArray(fields))return false;
      for(const key of ['description','tags','review']){
       const value=fields[key];
       if(typeof value!=='string'||value.length>8192||value.startsWith('='))return false;
      }
     }
     return change.after.review==='Reviewed by library owner in Image Vault'&&
       !!change.after.description.trim();
    }
    function activityDriveRenameSnapshot(change){
     if(!change||typeof change!=='object'||Array.isArray(change)||
      !/^[A-Za-z0-9_-]{10,100}$/.test(String(change.fileId||''))||
      !/^[A-Za-z0-9_-]{10,100}$/.test(String(change.parentId||''))||
      typeof change.beforeName!=='string'||typeof change.afterName!=='string'||
      !change.beforeName||!change.afterName||
      change.beforeName.length>96||change.afterName.length>96||
      change.beforeName===change.afterName)return false;
     for(const name of [change.beforeName,change.afterName]){
      if(/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(name)||/[ .]$/.test(name))return false;
     }
     return true;
    }
    function activityValidEntry(entry,now){
      if(!entry||typeof entry!=='object'||Array.isArray(entry)||
         typeof entry.id!=='string'||!/^[a-f0-9-]{36}$/i.test(entry.id)||
         !ACTIVITY_KINDS.includes(entry.kind)||
         !['complete','undone'].includes(entry.status)||
         !Number.isSafeInteger(entry.at)||entry.at<0||entry.at>now+60000||
         typeof entry.fileId!=='string'||entry.fileId.length>100||
         (entry.fileId!==''&&!/^[a-zA-Z0-9_-]{10,100}$/.test(entry.fileId))||
         !Number.isSafeInteger(entry.count)||entry.count<0||entry.count>20000||
         entry.before!==undefined&&activityReview(entry.before)===undefined||
         entry.after!==undefined&&activityReview(entry.after)===undefined||
         entry.sheetChange!==undefined&&(entry.kind!=='sheet-write'||!activitySheetUndoSnapshot(entry.sheetChange))||
         entry.kind==='sheet-undo'&&entry.fileId===''||
         entry.driveChange!==undefined&&(entry.kind!=='drive-rename'||!activityDriveRenameSnapshot(entry.driveChange))||
         entry.kind==='drive-rename'&&!activityDriveRenameSnapshot(entry.driveChange))return false;
      if(['review-save','review-reset'].includes(entry.kind)){
        if(!entry.fileId||!Object.hasOwn(entry,'after')||!Object.hasOwn(entry,'before'))return false;
        if(entry.kind==='review-save'&&entry.after==null)return false;
        if(entry.kind==='review-reset'&&entry.after!==null)return false;
      }else if(entry.before!==undefined||entry.after!==undefined){
        return false;
      }
      if(entry.sheetChange!==undefined&&(entry.fileId!==entry.sheetChange.fileId||entry.count!==1))return false;
      if(entry.driveChange!==undefined&&(entry.fileId!==entry.driveChange.fileId||entry.count!==1))return false;
      return true;
    }
    function activityEmpty(account,sheetId){
      return {schema:ACTIVITY_SCHEMA,account,sheetId,items:[]};
    }
    function activityParse(raw,{account,sheetId,now=Date.now()}){
      if(!account||!sheetId)throw new Error('A connected Google account and inventory are required.');
      if(!raw)return activityEmpty(account,sheetId);
      if(typeof raw!=='string'||raw.length>ACTIVITY_MAX_BYTES)
        throw new Error('Local activity history exceeds its size limit.');
      let parsed;
      try{parsed=JSON.parse(raw);}catch{throw new Error('Local activity history is damaged. Export or clear it before continuing.');}
      if(!parsed||parsed.schema!==ACTIVITY_SCHEMA||parsed.account!==account||
         parsed.sheetId!==sheetId||!Array.isArray(parsed.items)||
         parsed.items.length>ACTIVITY_MAX_EVENTS||
         !parsed.items.every(entry=>activityValidEntry(entry,now))||
         new Set(parsed.items.map(e=>e.id)).size!==parsed.items.length)
        throw new Error('Activity history does not match this Drive account or its format.');
      return parsed;
    }
    function activityAppend(log,entry,{account,sheetId,now=Date.now()}){
      if(!log||log.account!==account||log.sheetId!==sheetId)
        throw new Error('Activity history belongs to a different account or spreadsheet.');
      if(!activityValidEntry(entry,now))throw new Error('Invalid local activity entry.');
      let next={schema:ACTIVITY_SCHEMA,account,sheetId,
        items:[entry,...log.items.filter(e=>e.id!==entry.id && now-e.at<=ACTIVITY_AGE_MS)].slice(0,ACTIVITY_MAX_EVENTS)};
      let serialized=JSON.stringify(next);
      while(serialized.length>ACTIVITY_MAX_BYTES&&next.items.length>1){
        next.items.pop();serialized=JSON.stringify(next);
      }
      if(serialized.length>ACTIVITY_MAX_BYTES)throw new Error('Local activity entry is too large.');
      return next;
    }
    function activityMarkUndone(log,id,{account,sheetId}){
      if(log.account!==account||log.sheetId!==sheetId)
        throw new Error('Cannot modify activity history from another account.');
      const entry=log.items.find(e=>e.id===id);
      if(!entry||entry.status!=='complete'||!['review-save','review-reset'].includes(entry.kind))
        throw new Error('Only a completed local review edit can be marked undone.');
      return {...log,items:log.items.map(e=>e.id===id?{...e,status:'undone'}:e)};
    }
    function activityCanUndo(entry,current,{account,sheetId,entryAccount,entrySheetId}={}){
      if(!account||!sheetId||account!==entryAccount||sheetId!==entrySheetId)
        return {ok:false,reason:'The activity belongs to another Drive account or Sheet.'};
      if(!entry||entry.status!=='complete'||!['review-save','review-reset'].includes(entry.kind))
        return {ok:false,reason:'This entry cannot be undone.'};
      if(!activityReviewEquals(entry.after,current))
        return {ok:false,reason:'This review changed after the recorded action. Undo is blocked to protect newer work.'};
      return {ok:true,reason:'Only this device’s local review note will be restored.'};
    }
    function activityCanUndoSheet(entry,{account,sheetId,entryAccount,entrySheetId}={}){
     if(!account||!sheetId||account!==entryAccount||sheetId!==entrySheetId)
      return {ok:false,reason:'This Sheet edit belongs to a different Google account or inventory.'};
     if(!entry||entry.kind!=='sheet-write'||entry.status!=='complete'||
        !activitySheetUndoSnapshot(entry.sheetChange)||entry.fileId!==entry.sheetChange.fileId)
      return {ok:false,reason:'No verified before-and-after values are available for this Sheet edit.'};
     return {ok:true,reason:'Preview the live Manifest row before requesting temporary edit permission.'};
    }
    function activityMarkSheetUndone(log,id,{account,sheetId}){
     if(!log||log.account!==account||log.sheetId!==sheetId)
      throw new Error('Sheet activity belongs to another Google account or inventory.');
     const entry=log.items.find(e=>e.id===id);
     if(!activityCanUndoSheet(entry,{account,sheetId,entryAccount:log.account,entrySheetId:log.sheetId}).ok)
      throw new Error('Only a verified, completed Sheet approval can be marked undone.');
     return {...log,items:log.items.map(e=>e.id===id?{...e,status:'undone'}:e)};
    }
    function activityCanUndoDrive(entry,history,{account,sheetId,entryAccount,entrySheetId}={}){
     if(!account||!sheetId||account!==entryAccount||sheetId!==entrySheetId||
        history?.account!==account||history?.sheetId!==sheetId)
      return {ok:false,reason:'This rename belongs to another Google account or inventory.'};
     if(!entry||entry.kind!=='drive-rename'||entry.status!=='complete'||
        !activityDriveRenameSnapshot(entry.driveChange)||entry.fileId!==entry.driveChange.fileId||
        !Array.isArray(history.items))
      return {ok:false,reason:'No verified, undoable Drive rename snapshot exists.'};
     const position=history.items.findIndex(e=>e.id===entry.id);
     if(position<0)return {ok:false,reason:'The recorded rename is not in current private history.'};
     const later=history.items.some((e,i)=>e.fileId===entry.fileId&&e.id!==entry.id&&
       ['drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified'].includes(e.kind)&&
       (e.at>entry.at||(e.at===entry.at&&i<position)));
     if(later)return {ok:false,reason:'A newer Drive rename or uncertain change exists. Inspect the real file; older undo is blocked.'};
     return {ok:true,reason:'Read-only Drive preflight is required before this one-file restoration.'};
    }
    function activityMarkDriveUndone(log,id,{account,sheetId}){
     if(!log||log.account!==account||log.sheetId!==sheetId)
      throw new Error('Drive rename activity belongs to another Google account or inventory.');
     const entry=log.items.find(e=>e.id===id);
     const guard=activityCanUndoDrive(entry,log,{account,sheetId,entryAccount:log.account,entrySheetId:log.sheetId});
     if(!guard.ok)throw new Error(guard.reason);
     return {...log,items:log.items.map(e=>e.id===id?{...e,status:'undone'}:e)};
    }
    function activityPage(log,{filter='all',query='',page=1,pageSize=12}={}){
      const categories=['all','review','imports','plans','inventory','writes'];
      const chosen=categories.includes(filter)?filter:'all';
      const q=String(query||'').toLocaleLowerCase('en-US').trim().slice(0,120);
      const list=(log?.items||[]).filter(e=>{
        if(chosen==='review'&&!['review-save','review-reset','undo-review'].includes(e.kind))return false;
        if(chosen==='imports'&&!['review-import','review-backup'].includes(e.kind))return false;
        if(chosen==='plans'&&!['rename-plan','rename-clear','drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified','sheet-name-sync','sheet-name-sync-unverified'].includes(e.kind))return false;
        if(chosen==='inventory'&&e.kind!=='inventory')return false;
        if(chosen==='writes'&&!['sheet-write','sheet-write-unverified','sheet-undo','sheet-undo-unverified','drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified','sheet-name-sync','sheet-name-sync-unverified'].includes(e.kind))return false;
        return !q||e.kind.includes(q)||e.fileId.toLocaleLowerCase('en-US').includes(q);
      });
      const size=Math.max(1,Math.min(30,Math.floor(pageSize)||12));
      const pages=Math.max(1,Math.ceil(list.length/size));
      const at=Math.max(1,Math.min(pages,Math.floor(page)||1));
      return {filter:chosen,page:at,pages,count:list.length,items:list.slice((at-1)*size,at*size)};
    }
    return {ACTIVITY_SCHEMA,ACTIVITY_MAX_EVENTS,ACTIVITY_MAX_BYTES,ACTIVITY_AGE_MS,ACTIVITY_KINDS,activityReview,activityReviewEquals,activityValidEntry,activityEmpty,activityParse,activityAppend,activityMarkUndone,activityCanUndo,activityPage,activitySheetUndoSnapshot,activityCanUndoSheet,activityMarkSheetUndone,activityDriveRenameSnapshot,activityCanUndoDrive,activityMarkDriveUndone};
  })();
  /* GENERATED ACTIVITY LEDGER END */
  /* GENERATED SMART RENAME QUEUE START */
  const smartRenameQueue=(()=>{
    const SMART_RENAME_SCHEMA=1;
    const SMART_RENAME_LIMIT=25;
    const SMART_RENAME_HISTORY_LIMIT=100;
    const SMART_RENAME_MAX_BYTES=80*1024;
    const SMART_RENAME_AGE_MS=90*24*60*60*1000;
    const SMART_RENAME_STATES=Object.freeze([
     'ready','drive-submitting','drive-verified','drive-uncertain',
     'sheet-submitting','synced','sheet-uncertain','blocked',
     'undo-drive-submitting','undo-drive-verified','undo-drive-uncertain',
     'undo-sheet-submitting','undone','undo-sheet-uncertain'
    ]);
    const SMART_RENAME_TRANSITIONS={
     ready:['drive-submitting','blocked'],
     'drive-submitting':['drive-verified','drive-uncertain'],
     'drive-verified':['sheet-submitting','synced','blocked'],
     'sheet-submitting':['synced','sheet-uncertain'],
     synced:['undo-drive-submitting'],
     'undo-drive-submitting':['undo-drive-verified','undo-drive-uncertain'],
     'undo-drive-verified':['undo-sheet-submitting','undone','blocked'],
     'undo-sheet-submitting':['undone','undo-sheet-uncertain'],
     blocked:['drive-submitting','sheet-submitting','undo-sheet-submitting']
    };
    function smartRenameID(s){return typeof s==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(s);}
    function smartRenameValidName(s){
     return typeof s==='string'&&!!s&&s.length<=96&&s.trim()===s&&
      !/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(s)&&!/[ .]$/.test(s);
    }
    function smartRenameBuild(model,media,selected,drafts,folders,{account,sheetId}={}){
     if(!model?.connected||model.account!==account||model.sheetId!==sheetId||
        !(selected instanceof Set)||selected.size<1||selected.size>SMART_RENAME_LIMIT)
      throw new Error('Select 1–25 reviewed Manifest R proposals for the connected account and Sheet.');
     const items=Array.isArray(media)?media:[],rows=new Map(model.rows.map(x=>[x.fileId,x]));
     const edits=drafts instanceof Map?drafts:new Map(),dirs=Array.isArray(folders)?folders:[];
     const proposals=[],seen=new Set();
     for(const id of selected){
      if(!smartRenameID(id)||seen.has(id))throw new Error('Duplicate or invalid Drive ID in selection.');
      seen.add(id);
      const row=rows.get(id),item=items.find(x=>x.id===id&&!x.demo);
      const folder=dirs.find(x=>x.path===row?.folder&&!x.missing);
      if(!row||!item||row.status!=='ready'||!row.eligible||!row.sheetProposal||
         !['reviewed','source-reviewed'].includes(row.stage)||
         !Number.isSafeInteger(row.row)||row.row<2||
         !Number.isSafeInteger(item.indexRow)||item.indexRow<2||
         row.row!==item.manifestRow||row.oldName!==item.name||
         item.manifestOriginalName!==row.oldName||
         !!item.manifestCurrentName&&item.manifestCurrentName!==row.oldName||
         row.mime!==item.mime||row.folder!==item.folder||item.newInDrive||
         !smartRenameID(folder?.id))
       throw new Error('Selected filename lacks verified Manifest R review, unchanged source/index rows or parent folder: '+String(row?.oldName||id));
      const proposal=edits.get(id)??row.proposed;
      const oldExt=/\.[A-Za-z0-9]{2,6}$/.exec(row.oldName)?.[0].toLowerCase();
      const newExt=/\.[A-Za-z0-9]{2,6}$/.exec(proposal)?.[0].toLowerCase();
      if(!smartRenameValidName(proposal)||!oldExt||newExt!==oldExt||
         proposal===row.oldName)
       throw new Error('Invalid or changed-extension filename proposal for '+row.oldName);
      const proposedKey=row.folder.normalize('NFKC').toLocaleLowerCase('en-US')+'\0'+proposal.normalize('NFKC').toLocaleLowerCase('en-US');
      if(proposals.some(x=>x.key===proposedKey)||items.some(x=>x.id!==id&&
          x.folder===row.folder&&typeof x.name==='string'&&
          x.name.normalize('NFKC').toLocaleLowerCase('en-US')===proposal.normalize('NFKC').toLocaleLowerCase('en-US')))
       throw new Error('Two proposals or an existing library file would have the same name in '+row.folder);
      proposals.push({fileId:id,oldName:row.oldName,newName:proposal,
        folder:row.folder,folderId:folder.id,mimeType:row.mime,
        manifestRow:row.row,indexRow:item.indexRow,account,sheetId,
        source:'Reviewed Manifest R',key:proposedKey});
     }
     return proposals.map(({key,...p})=>p);
    }
    function smartRenameEmpty(account,sheetId){
     if(!account||!sheetId)return null;
     return {schema:SMART_RENAME_SCHEMA,account,sheetId,updated:Date.now(),entries:[]};
    }
    function smartRenameValidEntry(e){
     return !!e&&typeof e==='object'&&!Array.isArray(e)&&
       smartRenameID(e.fileId)&&smartRenameID(e.folderId)&&
       smartRenameValidName(e.oldName)&&smartRenameValidName(e.newName)&&
       e.oldName!==e.newName&&typeof e.folder==='string'&&e.folder.length<512&&
       typeof e.mimeType==='string'&&e.mimeType.length<128&&
       Number.isSafeInteger(e.manifestRow)&&e.manifestRow>=2&&e.manifestRow<=100000&&
       Number.isSafeInteger(e.indexRow)&&e.indexRow>=2&&e.indexRow<=100000&&
       SMART_RENAME_STATES.includes(e.status)&&
       Number.isSafeInteger(e.updated)&&e.updated>0&&
       typeof e.note==='string'&&e.note.length<=300;
    }
    function smartRenameParse(raw,{account,sheetId,now=Date.now()}={}){
     if(!account||!sheetId)throw new Error('Connect the correct Google account and Sheet first.');
     if(!raw)return smartRenameEmpty(account,sheetId);
     if(typeof raw!=='string'||raw.length>SMART_RENAME_MAX_BYTES)
      throw new Error('Smart Rename progress journal is too large; export it for inspection.');
     let log;try{log=JSON.parse(raw);}catch{throw new Error('Smart Rename progress journal is damaged. Do not overwrite it.');}
     if(!log||log.schema!==SMART_RENAME_SCHEMA||log.account!==account||log.sheetId!==sheetId||
        !Number.isSafeInteger(log.updated)||log.updated>now+60000||
        !Array.isArray(log.entries)||log.entries.length>SMART_RENAME_HISTORY_LIMIT||
        log.entries.some(e=>!smartRenameValidEntry(e)||e.updated>now+60000)||
        new Set(log.entries.map(e=>e.fileId)).size!==log.entries.length)
      throw new Error('Smart Rename progress belongs to another account or contains unsupported entries.');
     return log;
    }
    function smartRenameAppend(log,plans,{account,sheetId,now=Date.now()}={}){
     if(!log||log.account!==account||log.sheetId!==sheetId||
       !Array.isArray(plans)||!plans.length||plans.length>SMART_RENAME_LIMIT)
      throw new Error('Smart Rename batch must contain 1–25 proposals for the connected account.');
     const prior=new Set(log.entries.map(e=>e.fileId));
     if(plans.some(p=>prior.has(p.fileId)||!smartRenameID(p.fileId)||
        !smartRenameID(p.folderId)||!smartRenameValidName(p.newName)||
        !Number.isSafeInteger(p.indexRow)))
      throw new Error('Some selected items already exist in the progress journal or lack stable IDs.');
     const entries=plans.map(p=>({fileId:p.fileId,folderId:p.folderId,
      oldName:p.oldName,newName:p.newName,folder:p.folder,mimeType:p.mimeType,
      manifestRow:p.manifestRow,indexRow:p.indexRow,
      status:'ready',note:'Approved selection; no write sent',updated:now}));
     const older=log.entries.filter(e=>now-e.updated<=SMART_RENAME_AGE_MS);
     const next={...log,updated:now,entries:[...entries,...older].slice(0,SMART_RENAME_HISTORY_LIMIT)};
     if(JSON.stringify(next).length>SMART_RENAME_MAX_BYTES)
      throw new Error('Smart Rename progress journal is full; export completed entries before another run.');
     return next;
    }
    function smartRenameMove(log,fileId,status,note='',now=Date.now()){
     if(!log||!SMART_RENAME_STATES.includes(status)||typeof note!=='string'||
        note.length>300)throw new Error('Unsupported Smart Rename progress transition.');
     const existing=log.entries.find(e=>e.fileId===fileId);
     if(!existing||!SMART_RENAME_TRANSITIONS[existing.status]?.includes(status))
      throw new Error('Unsafe or repeated progress transition from '+String(existing?.status||'missing')+' to '+status);
     return {...log,updated:now,entries:log.entries.map(e=>e.fileId===fileId?
      {...e,status,note,updated:now}:e)};
    }
    function smartRenameTotals(log){
     const counts={total:0,synced:0,undone:0,needsSheet:0,uncertain:0,pending:0,blocked:0};
     for(const e of log?.entries||[]){
      counts.total++;
      if(e.status==='synced')counts.synced++;
      else if(e.status==='undone')counts.undone++;
      else if(['drive-verified','undo-drive-verified'].includes(e.status))counts.needsSheet++;
      else if(/uncertain|submitting/.test(e.status))counts.uncertain++;
      else if(e.status==='blocked')counts.blocked++;
      else counts.pending++;
     }
     return counts;
    }
    return {SMART_RENAME_SCHEMA,SMART_RENAME_LIMIT,SMART_RENAME_HISTORY_LIMIT,SMART_RENAME_MAX_BYTES,SMART_RENAME_STATES,smartRenameID,smartRenameValidName,smartRenameBuild,smartRenameEmpty,smartRenameValidEntry,smartRenameParse,smartRenameAppend,smartRenameMove,smartRenameTotals};
  })();
  /* GENERATED SMART RENAME QUEUE END */
  /* GENERATED NAMING COMPLETION START */
  const namingCompletion=(()=>{
    const NAMING_COMPLETION_PAGE_SIZE=12;
    const NAMING_COMPLETION_BATCH_LIMIT=25;
    const NAMING_COMPLETION_FILTERS=Object.freeze([
     'unresolved','all','ready','needs-review','conflict','blocked',
     'needs-sheet','uncertain','sheet-recorded','history','meme','photo','video'
    ]);
    const NAMING_COMPLETION_PRIORITY={
     ready:0,'needs-sheet':1,'needs-review':2,conflict:3,uncertain:4,
     blocked:5,history:6,'sheet-recorded':7
    };
    function namingCompletionKind(item){
     return String(item?.mime||'').startsWith('video/')?'video':
       String(item?.folder||'').startsWith('Memes/')?'meme':'photo';
    }
    function namingCompletionValidProposal(proposal,original){
     if(typeof proposal!=='string'||!proposal||proposal.length>96||proposal.trim()!==proposal||
        /[\\/:*?"<>|\u0000-\u001f\u007f]/.test(proposal)||/[ .]$/.test(proposal)||
        proposal.startsWith('='))return false;
     const a=/(\.[A-Za-z0-9]{2,6})$/.exec(String(original||''))?.[0].toLowerCase();
     const b=/(\.[A-Za-z0-9]{2,6})$/.exec(proposal)?.[0].toLowerCase();
     if(!a||!b||a!==b)return false;
     const stem=proposal.slice(0,-b.length);
     if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem))return false;
     return proposal.normalize('NFKC').toLocaleLowerCase('en-US')!==
       String(original||'').normalize('NFKC').toLocaleLowerCase('en-US');
    }
    function namingCompletionStatus(item,source,journal,{duplicate=false}={}){
     const suggested=String(item.manifestProposedName||'').trim();
     const original=String(item.manifestOriginalName||'');
     const current=String(item.manifestCurrentName||'');
     const indexed=String(item.name||'');
     if(duplicate)return {status:'blocked',reason:'The loaded inventory contains this Drive ID more than once. Sync and inspect the original Sheet before acting.'};
     // Manifest AD is a recorded value, not a substitute for live Drive read-back.
     if(current&&current===suggested&&indexed===suggested)
       return {status:'sheet-recorded',reason:'Manifest AD and the formula-derived index record this name. A fresh live Drive check is still required for another change.'};
     if(journal){
      if(['drive-verified','undo-drive-verified'].includes(journal.status))
       return {status:'needs-sheet',reason:'Verified Drive change awaiting a separate, explicitly approved Manifest AD sync.'};
      if(/submitting|uncertain/.test(journal.status))
       return {status:'uncertain',reason:'An operation may have reached Google. Inspect the exact Drive ID and Sheet before any retry.'};
      if(['synced','undone'].includes(journal.status))
       return {status:'history',reason:'A prior rename or undo has a verified local record. Inspect Activity before reapplying.'};
      if(journal.status==='blocked')
       return {status:'blocked',reason:'Previous batch was blocked. Inspect the recorded reason before another approval.'};
     }
     if(!source)return {status:'blocked',reason:'The proposal cannot be joined to a source-reviewed filename row in the current index.'};
     if(source.status==='conflict')
       return {status:'conflict',reason:source.reason||'Two source proposals or filenames collide.'};
     if(!['reviewed','source-reviewed'].includes(source.stage))
       return {status:'needs-review',reason:'Visual source evidence is not yet sufficient for a Drive rename.'};
     if(source.status!=='ready'||!source.eligible||!source.sheetProposal)
       return {status:'blocked',reason:source.reason||'The source review is not eligible for an automatic filename approval.'};
     if(!namingCompletionValidProposal(suggested,original))
      return {status:'blocked',reason:'Invalid, reserved or changed-extension filename proposal. No Drive update can be approved.'};
     if(!original||source.oldName!==original||indexed!==original||
        source.proposed!==suggested||source.row!==item.manifestRow||
        !Number.isSafeInteger(item.indexRow)||item.indexRow<2||
        current&&current!==indexed||item.newInDrive||source.mime!==item.mime||
        source.folder!==item.folder)
      return {status:'blocked',reason:'Indexed filename, Manifest C/R/AD, file ID or row identity differs. Reload and inspect the source.'};
     if(!suggested||suggested===indexed)
      return {status:'blocked',reason:'The proposed name is empty or already identical to the current name.'};
     return {status:'ready',reason:'Source-reviewed Manifest R proposal. Full Drive identity, version and folder collision checks occur at read-only preview.'};
    }
    function namingCompletionBuild(media,review,journal,{filter='unresolved',query='',page=1,
     pageSize=NAMING_COMPLETION_PAGE_SIZE}={}){
     const items=Array.isArray(media)?media:[],rows=new Map((review?.rows||[]).map(x=>[x.fileId,x]));
     const log=new Map((journal?.entries||[]).map(x=>[x.fileId,x]));
     const idCount=new Map();
     for(const item of items)if(item&&!item.demo&&item.id){
      idCount.set(item.id,(idCount.get(item.id)||0)+1);
     }
     const counts={total:0,ready:0,needsReview:0,conflict:0,blocked:0,
      needsSheet:0,uncertain:0,sheetRecorded:0,history:0};
     const results=[];
     for(const item of items){
      if(!item||item.demo||item.newInDrive||!item.manifestProposedName)continue;
      const proposal=String(item.manifestProposedName).trim();
      if(!proposal)continue;
      const source=rows.get(item.id);
      const {status,reason}=namingCompletionStatus(item,source,log.get(item.id),
       {duplicate:idCount.get(item.id)>1});
      const rec={fileId:String(item.id||''),name:String(item.name||''),
       original:String(item.manifestOriginalName||item.name||''),
       proposal,folder:String(item.folder||''),mime:String(item.mime||''),
       row:Number(item.manifestRow||0),indexRow:Number(item.indexRow||0),
       kind:namingCompletionKind(item),status,reason,stage:source?.stage||'',
       evidence:source?.source||'',journalStatus:log.get(item.id)?.status||''};
      counts.total++;
      if(status==='needs-review')counts.needsReview++;
      else if(status==='needs-sheet')counts.needsSheet++;
      else if(status==='sheet-recorded')counts.sheetRecorded++;
      else counts[status]=(counts[status]||0)+1;
      results.push(rec);
     }
     results.sort((a,b)=>(NAMING_COMPLETION_PRIORITY[a.status]??9)-
      (NAMING_COMPLETION_PRIORITY[b.status]??9)||a.row-b.row||
      a.fileId.localeCompare(b.fileId));
     const chosen=NAMING_COMPLETION_FILTERS.includes(filter)?filter:'unresolved';
     const term=String(query||'').trim().slice(0,120).normalize('NFKC').toLocaleLowerCase('en-US');
     const filtered=results.filter(x=>{
      if(chosen==='unresolved'&&['sheet-recorded','history'].includes(x.status))return false;
      if(chosen!=='all'&&chosen!=='unresolved'&&
          chosen!==x.status&&chosen!==x.kind)return false;
      return !term||[x.name,x.original,x.proposal,x.folder,x.fileId,String(x.row),
       x.kind,x.status,x.reason].some(v=>String(v).normalize('NFKC').toLocaleLowerCase('en-US').includes(term));
     });
     const size=Math.max(6,Math.min(40,Math.floor(Number(pageSize))||NAMING_COMPLETION_PAGE_SIZE));
     const pages=Math.max(1,Math.ceil(filtered.length/size));
     const at=Math.max(1,Math.min(pages,Math.floor(Number(page))||1));
     return {connected:!!review?.connected,filter:chosen,query:term,
      counts,all:results,filtered,page:at,pages,total:filtered.length,
      items:filtered.slice((at-1)*size,at*size)};
    }
    function namingCompletionSelect(model,limit=NAMING_COMPLETION_BATCH_LIMIT){
     if(!model?.connected)return [];
     return model.filtered.filter(x=>x.status==='ready').slice(0,
      Math.max(1,Math.min(NAMING_COMPLETION_BATCH_LIMIT,Number(limit)||NAMING_COMPLETION_BATCH_LIMIT)))
      .map(x=>x.fileId);
    }
    return {NAMING_COMPLETION_PAGE_SIZE,NAMING_COMPLETION_BATCH_LIMIT,NAMING_COMPLETION_FILTERS,namingCompletionKind,namingCompletionValidProposal,namingCompletionStatus,namingCompletionBuild,namingCompletionSelect};
  })();
  /* GENERATED NAMING COMPLETION END */
  /* GENERATED FILENAME INTEGRITY START */
  const filenameIntegrity=(()=>{
    const INTEGRITY_PAGE_SIZE=15;
    const INTEGRITY_FILTERS=Object.freeze([
     'all','sheet-unverified','original-unverified','live-verified',
     'original-unchanged','drift','external-rename','inaccessible','blocked','uncertain'
    ]);
    function integritySafeId(value){
     return typeof value==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(value);
    }
    function integritySource(media,journal){
     const rows=Array.isArray(media)?media:[],counts=new Map();
     for(const item of rows)if(item&&!item.demo&&!item.newInDrive&&integritySafeId(item.id))
      counts.set(item.id,(counts.get(item.id)||0)+1);
     const log=new Map((journal?.entries||[]).map(x=>[x.fileId,x.status]));
     return rows.filter(x=>x&&!x.demo&&!x.newInDrive).map(item=>{
      const fileId=String(item.id||''),original=String(item.manifestOriginalName||'');
      const recorded=String(item.manifestCurrentName||'');
      const indexed=String(item.name||''),expected=recorded||original;
      const logStatus=String(log.get(fileId)||'');
      const invalid=!integritySafeId(fileId)||!original||!expected||
       !Number.isSafeInteger(item.manifestRow)||item.manifestRow<2||
       counts.get(fileId)!==1||!String(item.mime||'');
      const conflict=!!indexed&&indexed!==expected;
      const pending=/(?:submitting|uncertain|drive-verified)/.test(logStatus);
      const status=invalid||conflict?'blocked':pending?'uncertain':
       recorded?'sheet-unverified':'original-unverified';
      return {fileId,original,recorded,indexed,expected,
       mime:String(item.mime||''),folder:String(item.folder||''),
       folderId:String(item.folderId||''),row:item.manifestRow||0,
       review:String(item.review||''),logStatus, status,
       liveName:'',checkedAt:'',reason:invalid?
       'Missing or duplicate source ID, original name, row or MIME. Audit blocked.':
       conflict?'Search Index does not agree with Manifest C/AD. Audit blocked.':
       pending?'A rename journal is pending or uncertain; use its existing recovery flow.':
       'Not independently checked against live Drive metadata.'};
     });
    }
    function integrityCompare(row,live,now){
     if(!row||!integritySafeId(row.fileId))throw new Error('Invalid source identity');
     if(!['sheet-unverified','original-unverified'].includes(row.status))
      return {...row};
     const when=String(now||'');
     if(!live||live.error){
      return {...row,status:'inaccessible',checkedAt:when,
       reason:'Live Drive metadata unavailable; no assumption that the file was deleted.'};
     }
     if(live.id!==row.fileId||live.mimeType!==row.mime||
        live.trashed===true||!Array.isArray(live.parents)||live.parents.length!==1||
        (row.folderId&&live.parents[0]!==row.folderId)||
        typeof live.name!=='string'||!live.name){
      return {...row,status:'blocked',liveName:typeof live.name==='string'?live.name:'',
       checkedAt:when,reason:'Drive identity, MIME, parent, trash or name differs from verified source. No repair attempted.'};
     }
     if(live.name!==row.expected){
      return {...row,status:row.recorded?'drift':'external-rename',
       liveName:live.name,checkedAt:when,
       reason:row.recorded?'Live Drive filename differs from Manifest AD. Review explicitly.':
       'Drive name changed outside Manifest C; no automatic proposal or rewrite.'};
     }
     return {...row,status:row.recorded?'live-verified':'original-unchanged',
      liveName:live.name,checkedAt:when,
      reason:row.recorded?'Live Drive filename matches recorded Manifest AD.':
       'Original Manifest C matches the current Drive filename. Blank AD is normal.'};
    }
    function integrityPage(rows,{filter='all',query='',page=1,pageSize=INTEGRITY_PAGE_SIZE}={}){
     const entries=Array.isArray(rows)?rows:[],selected=INTEGRITY_FILTERS.includes(filter)?filter:'all';
     const term=String(query||'').trim().slice(0,120).normalize('NFKC').toLocaleLowerCase('en-US');
     const matching=entries.filter(x=>(selected==='all'||x.status===selected)&&(!term||
      [x.fileId,x.original,x.recorded,x.indexed,x.liveName,x.folder,x.status,x.reason]
        .some(v=>String(v||'').normalize('NFKC').toLocaleLowerCase('en-US').includes(term))));
     const size=Math.max(5,Math.min(50,Math.floor(Number(pageSize))||INTEGRITY_PAGE_SIZE));
     const pages=Math.max(1,Math.ceil(matching.length/size));
     const at=Math.min(pages,Math.max(1,Math.floor(Number(page))||1));
     const counts={total:entries.length};
     for(const status of INTEGRITY_FILTERS.slice(1))counts[status]=0;
     for(const row of entries)counts[row.status]=(counts[row.status]||0)+1;
     return {filter:selected,query:term,page:at,pages,total:matching.length,counts,
       items:matching.slice((at-1)*size,at*size)};
    }
    function integrityCSV(rows){
     const headings=['Drive file ID','Manifest row','Folder','Original filename',
      'Recorded filename','Indexed filename','Expected filename','Live filename',
      'Status','Checked UTC','Reason','Review evidence'];
     const csvCell=v=>{
      let s=String(v??'').replace(/\r\n?/g,'\n');
      if(/^[\s]*[=+\-@]/.test(s))s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
     };
     const out=[headings.map(csvCell).join(',')];
     for(const row of rows||[])out.push([
      row.fileId,row.row,row.folder,row.original,row.recorded,row.indexed,
      row.expected,row.liveName,row.status,row.checkedAt,row.reason,row.review
     ].map(csvCell).join(','));
     return '\ufeff'+out.join('\r\n')+'\r\n';
    }
    return {INTEGRITY_PAGE_SIZE,INTEGRITY_FILTERS,integritySafeId,integritySource,integrityCompare,integrityPage,integrityCSV};
  })();
  /* GENERATED FILENAME INTEGRITY END */
  /* GENERATED RECOVERY DESK START */
  const recoveryDesk=(()=>{
    const RECOVERY_PAGE_SIZE=12;
    const RECOVERY_FILTERS=Object.freeze(['action','all','drift','external-rename',
     'uncertain','inaccessible','blocked','needs-visual','poster-only','sampled-video',
     'date-evidence','verified']);
    const RECOVERY_ISSUE_STATUSES=new Set(['drift','external-rename','uncertain','inaccessible','blocked']);
    function recoveryEvidence(item, stage){
     const mime=String(item?.mime||'').toLowerCase(),
      note=String(item?.review||'')+' '+String(item?.analysisMethod||''),
      visual=String(stage||'');
     if(mime.startsWith('video/')){
      if(/full(?:[- ]length)? (?:video )?playback (?:was )?verified|continuous playback verified/i.test(note))
       return {kind:'full-video',label:'Full playback evidenced',needsVisual:false};
      if(/(?:original drive video sampled|original (?:mp4(?: video)?|video) (?:visually )?sampled|video preview reviewed; sampled frames|(?:video|original) (?:frames?|storyboard) (?:were )?sampled|sampled (?:original )?(?:video )?frames?|preview frames decoded|16 actual frames)/i.test(note))
       return {kind:'sampled-video',label:'Sampled video frames; audio unverified',needsVisual:false};
      if(/(?:poster(?:[- ]only| thumbnail| preview)|single (?:app[- ]generated )?thumbnail|video frames.*not inspected)/i.test(note))
       return {kind:'poster-only',label:'Poster only; original video frames not verified',needsVisual:true};
      return {kind:visual==='pending'?'needs-visual':'video-unverified',
       label:'Video review evidence not established',needsVisual:true};
     }
     const noDate=!!(!String(item?.captureDate||'').trim()&&
      /^(?:none|no original exif|date missing|unknown)$/i.test(String(item?.filenameDateEvidence||'').trim()));
     if(visual==='pending'||visual==='deferred')
      return {kind:'needs-visual',label:'Visual review pending',needsVisual:true,noDateEvidence:noDate};
     if(noDate)return {kind:'date-evidence',
      label:'No verified capture date in index; not a visual-review failure',needsVisual:false,noDateEvidence:true};
     return {kind:'reviewed',label:'Visual review evidence recorded',needsVisual:false};
    }
    function recoveryAction(row){
     switch(row?.status){
     case 'drift':case 'external-rename':
      return {kind:'inspect',label:'Review live mismatch',reason:'Inspect both names, then use only a separately approved, fresh-preflight correction.'};
     case 'uncertain':
      return {kind:'activity',label:'Inspect recovery history',reason:'An uncertain or interrupted operation must never be replayed automatically.'};
     case 'inaccessible':
      return {kind:'retry',label:'Recheck Drive metadata',reason:'An HTTP failure is not proof a file was deleted.'};
     case 'blocked':
      return {kind:'blocked',label:'Reload and inspect source',reason:'A source identity or index mismatch prevents automatic recovery.'};
     case 'live-verified':case 'original-unchanged':
      return {kind:'none',label:'No repair needed',reason:'Live and indexed filenames agree.'};
     case 'sheet-unverified':case 'original-unverified':
      return {kind:'pending',label:'Complete live audit first',reason:'Sheet records alone do not establish the current Drive filename.'};
     default:
      return {kind:'blocked',label:'Unknown state',reason:'Do not proceed until the record has a supported state.'};
     }
    }
    function recoveryCanRecheck(row){
     return !!row&&['drift','external-rename','inaccessible','live-verified',
      'original-unchanged'].includes(row.status)&&
      typeof row.fileId==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(row.fileId)&&
      !!row.folderId&&!!row.original&&!!row.mime&&Number.isSafeInteger(row.row)&&row.row>=2;
    }
    function recoveryBuild(audit,inventory,{filter='action',query='',page=1,pageSize=RECOVERY_PAGE_SIZE}={}){
     const source=new Map((Array.isArray(inventory)?inventory:[])
      .filter(x=>x?.id&&!x.demo&&!x.newInDrive).map(x=>[x.id,x]));
     const items=(Array.isArray(audit)?audit:[]).map(row=>{
      const src=source.get(row.fileId);
      const evidence=recoveryEvidence(src,src?.stage);
      const action=recoveryAction(row);
      const issue=RECOVERY_ISSUE_STATUSES.has(row.status);
      return {...row,action,evidence,issue};
     });
     const counts={total:items.length,issues:0,needsVisual:0,posterOnly:0,
      sampledVideo:0,dateEvidence:0,verified:0,unverified:0};
     for(const x of items){
      if(x.issue)counts.issues++;
      if(x.evidence.kind==='needs-visual')counts.needsVisual++;
      if(x.evidence.kind==='poster-only')counts.posterOnly++;
      if(x.evidence.kind==='sampled-video')counts.sampledVideo++;
      if(x.evidence.kind==='date-evidence')counts.dateEvidence++;
      if(['live-verified','original-unchanged'].includes(x.status))counts.verified++;
      if(['sheet-unverified','original-unverified'].includes(x.status))counts.unverified++;
     }
     const selected=RECOVERY_FILTERS.includes(filter)?filter:'action';
     const term=String(query||'').trim().slice(0,120).normalize('NFKC').toLocaleLowerCase('en-US');
     const list=items.filter(row=>{
      if(selected==='action'&&!row.issue&&!row.evidence.needsVisual)return false;
      if(selected==='verified'&&!['live-verified','original-unchanged'].includes(row.status))return false;
      if(selected==='needs-visual'&&!row.evidence.needsVisual)return false;
      if(selected==='poster-only'&&row.evidence.kind!=='poster-only')return false;
      if(selected==='sampled-video'&&row.evidence.kind!=='sampled-video')return false;
      if(selected==='date-evidence'&&row.evidence.kind!=='date-evidence')return false;
      if(!['all','action','verified','needs-visual','poster-only','sampled-video','date-evidence'].includes(selected)&&row.status!==selected)return false;
      return !term||[row.fileId,row.expected,row.liveName,row.original,row.recorded,
       row.folder,row.status,row.action.label,row.evidence.label].some(x=>
       String(x||'').normalize('NFKC').toLocaleLowerCase('en-US').includes(term));
     });
     const size=Math.max(5,Math.min(40,Math.floor(Number(pageSize))||RECOVERY_PAGE_SIZE));
     const pages=Math.max(1,Math.ceil(list.length/size)),at=Math.max(1,Math.min(pages,Math.floor(Number(page))||1));
     return {filter:selected,query:term,page:at,pages,total:list.length,counts,
      items:list.slice((at-1)*size,at*size)};
    }
    function recoveryPreflight(row,live,context){
     const fail=reason=>({ok:false,reason,plan:null});
     if(!context||!context.account||!context.sheetId||!context.snapshot)return fail('Account or Sheet snapshot missing.');
     if(!recoveryCanRecheck(row))return fail('This record is not eligible for a targeted live recheck.');
     if(!live||live.id!==row.fileId||live.mimeType!==row.mime||
        !Array.isArray(live.parents)||live.parents.length!==1||live.parents[0]!==row.folderId||
        live.trashed===true||typeof live.name!=='string'||!live.name||
        !Number.isFinite(Number(live.version))||Number(live.version)<1)
      return fail('Live Drive ID, parent, MIME, version or name changed. Stop and reload.');
     return {ok:true,reason:'Fresh read-only verification; no write or approval is implied.',plan:{
      fileId:row.fileId,account:context.account,sheetId:context.sheetId,snapshot:context.snapshot,
      manifestRow:row.row,mime:row.mime,folderId:row.folderId,
      original:row.original,recorded:row.recorded,expected:row.expected,
      liveName:live.name,version:String(live.version)}};
    }
    return {RECOVERY_PAGE_SIZE,RECOVERY_FILTERS,recoveryEvidence,recoveryAction,recoveryCanRecheck,recoveryBuild,recoveryPreflight};
  })();
  /* GENERATED RECOVERY DESK END */
  /* GENERATED FILENAME RECONCILE START */
  const filenameReconcile=(()=>{
    const RECONCILE_DRIVE_KINDS=['drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified','sheet-name-sync','sheet-name-sync-unverified'];
    function reconcileID(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(value);}
    function reconcileName(value){
     return typeof value==='string'&&value.length>0&&value.length<=96&&
      value.trim()===value&&!/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(value)&&!/[ .]$/.test(value)&&!value.startsWith('=');
    }
    function reconcileNewest(history,fileId,{account,sheetId}={}){
     if(!history||history.account!==account||history.sheetId!==sheetId||
      !reconcileID(fileId)||!Array.isArray(history.items))return null;
     const ops=history.items.filter(e=>e.fileId===fileId&&RECONCILE_DRIVE_KINDS.includes(e.kind))
      .sort((a,b)=>b.at-a.at||history.items.indexOf(a)-history.items.indexOf(b));
     const head=ops[0];
     if(!head||head.status!=='complete')return null;
     let source,oldName,newName;
     if(head.kind==='drive-rename'){
      source=head;oldName=head.driveChange?.beforeName;newName=head.driveChange?.afterName;
     }else if(head.kind==='drive-undo'){
      const matches=ops.slice(1).filter(e=>e.kind==='drive-rename'&&e.status==='undone'&&
       e.at<=head.at&&e.driveChange);
      if(matches.length!==1)return null;
      source=matches[0];oldName=source.driveChange.afterName;newName=source.driveChange.beforeName;
     }else return null;
     const change=source.driveChange;
     if(!reconcileID(change?.fileId)||!reconcileID(change?.parentId)||
        change.fileId!==fileId||!reconcileName(oldName)||!reconcileName(newName)||
        oldName===newName)return null;
     return {eventId:head.id,fileId,parentId:change.parentId,oldName,newName,
      originKind:head.kind,account,sheetId};
    }
    function reconcileDraft(history,item,{account,sheetId,parentId}={}){
     if(!item||item.demo||item.newInDrive||!reconcileID(item.id)||
      !Number.isSafeInteger(item.manifestRow)||item.manifestRow<2||item.manifestRow>100000||
      !Number.isSafeInteger(item.indexRow)||item.indexRow<2||item.indexRow>100000||
      !reconcileID(parentId)||typeof item.mime!=='string'||!item.mime)return null;
     const recent=reconcileNewest(history,item.id,{account,sheetId});
     if(!recent||recent.parentId!==parentId||
      (item.name!==recent.oldName&&item.name!==recent.newName)||
      (item.manifestOriginalName!==recent.oldName&&item.manifestOriginalName!==recent.newName))
      return null;
     return {...recent,manifestRow:item.manifestRow,indexRow:item.indexRow,
      mimeType:item.mime,folder:item.folder};
    }
    function reconcileLiveDrive(plan,live,{baselineVersion=null}={}){
     if(!plan||!live||live.id!==plan.fileId||live.name!==plan.newName||
        live.mimeType!==plan.mimeType||live.trashed!==false||
        !Array.isArray(live.parents)||live.parents.length!==1||
        live.parents[0]!==plan.parentId)
      return {ok:false,reason:'Real Drive name, ID, MIME, trash state or parent differs from verified rename history.'};
     if(!/^\d+$/.test(String(live.version||''))||
        baselineVersion!==null&&String(live.version)!==String(baselineVersion))
      return {ok:false,reason:'Drive file version is missing or changed since preview.'};
     return {ok:true,version:String(live.version)};
    }
    function reconcileSheetCheck(plan,sheet){
     if(!plan||!sheet||sheet.manifestId!==plan.fileId||sheet.indexId!==plan.fileId)
      return {ok:false,reason:'Manifest or Search Index Drive ID changed. No Sheet values will be modified.'};
     if(sheet.formulaIntact!==true)
      return {ok:false,reason:'Search Index formula anchors are missing or altered. Manual inspection required.'};
     if(sheet.currentIsFormula===true||!reconcileName(sheet.manifestOriginal)||
       typeof sheet.manifestCurrent!=='string'||sheet.manifestCurrent.startsWith('=')||
       typeof sheet.indexName!=='string'||sheet.indexName.startsWith('='))
      return {ok:false,reason:'A source name is invalid, or Manifest!AD contains a formula.'};
     const effective=sheet.manifestCurrent||sheet.manifestOriginal;
     if(effective===plan.newName&&sheet.indexName===plan.newName)
      return {ok:false,reason:'Manifest and the formula-derived Search Index already match Drive.'};
     if(effective!==plan.oldName||sheet.indexName!==plan.oldName)
      return {ok:false,reason:'The current Manifest and Search Index filenames differ from the verified previous Drive name.'};
     return {ok:true,reason:'Source filename and formula-derived index match the exact previous Drive name.'};
    }
    function reconcileRequests(plan,{manifestId,indexId}={}){
     if(!plan||!reconcileID(plan.fileId)||!reconcileName(plan.newName)||
        !Number.isSafeInteger(plan.manifestRow)||plan.manifestRow<2||
        !Number.isSafeInteger(plan.indexRow)||plan.indexRow<2||
        !Number.isSafeInteger(manifestId)||manifestId<0||
        !Number.isSafeInteger(indexId)||indexId<0||manifestId===indexId)
      throw new Error('Verified Manifest and formula-driven Search Index tabs are required.');
     return {requests:[{updateCells:{
      start:{sheetId:manifestId,rowIndex:plan.manifestRow-1,columnIndex:29},
      rows:[{values:[{userEnteredValue:{stringValue:plan.newName}}]}],
      fields:'userEnteredValue'
     }}],includeSpreadsheetInResponse:false};
    }
    function reconcileVerified(plan,sheet,drive){
     return !!plan&&!!sheet&&sheet.formulaIntact===true&&sheet.currentIsFormula!==true&&
      sheet.manifestId===plan.fileId&&sheet.indexId===plan.fileId&&
      sheet.manifestCurrent===plan.newName&&sheet.indexName===plan.newName&&
      reconcileLiveDrive(plan,drive).ok;
    }
    return {RECONCILE_DRIVE_KINDS,reconcileID,reconcileName,reconcileNewest,reconcileDraft,reconcileLiveDrive,reconcileSheetCheck,reconcileRequests,reconcileVerified};
  })();
  /* GENERATED FILENAME RECONCILE END */
  /* GENERATED SHEET APPROVAL START */
  const sheetApproval=(()=>{
    const SHEET_APPROVAL_LIMIT=10;
    const SHEET_REVIEW_STATUS='Reviewed by library owner in Image Vault';
    function sheetApprovalCandidate(item,note){
     return !!item&&!item.demo&&!item.newInDrive&&
      /^[A-Za-z0-9_-]{10,}$/.test(String(item.id||''))&&
      Number.isSafeInteger(item.manifestRow)&&item.manifestRow>=2&&
      note&&note.status==='reviewed'&&typeof note.description==='string'&&
      note.description.trim()!==''&&note.description.length<=2000&&
      typeof note.tags==='string'&&note.tags.length<=400&&
      Number.isSafeInteger(note.updatedAt)&&note.updatedAt>0;
    }
    function sheetApprovalDraft(item,note,before,{account,sheetId}={}){
     if(!sheetApprovalCandidate(item,note)||!account||!sheetId||
      !before||before.fileId!==item.id||
      !['description','tags','review'].every(k=>typeof before[k]==='string'))
      throw new Error('This local review has no safe matching Manifest row.');
     if([before.description,before.tags,before.review].some(x=>x.startsWith('=')))
      throw new Error('A target Manifest cell contains a formula. Refusing to overwrite it.');
     const after={description:note.description.trim(),tags:note.tags.trim(),review:SHEET_REVIEW_STATUS};
     if(before.description===after.description&&before.tags===after.tags&&before.review===after.review)
      throw new Error('This review is already identical to the source spreadsheet.');
     return {account,sheetId,fileId:item.id,row:item.manifestRow,
      name:String(item.name||''),before:{...before},after,
      noteUpdatedAt:note.updatedAt};
    }
    function sheetApprovalCheck(plan,live,note,{account,sheetId}={}){
     if(!plan||plan.account!==account||plan.sheetId!==sheetId)
      return {ok:false,reason:'Account or inventory Sheet changed since approval.'};
     if(!Number.isSafeInteger(plan.row)||plan.row<2||!plan.fileId)
      return {ok:false,reason:'Missing verified Manifest identity.'};
     if(!live||plan.fileId!==live.fileId)
      return {ok:false,reason:'Manifest Drive file ID changed. Refusing the update.'};
     for(const key of ['description','tags','review']){
      if(plan.before[key]!==live[key])return {ok:false,reason:'Manifest '+key+' changed since the preview. Re-stage this review.'};
     }
     if(!note||note.status!=='reviewed'||note.updatedAt!==plan.noteUpdatedAt||
      note.description.trim()!==plan.after.description||
      note.tags.trim()!==plan.after.tags)
      return {ok:false,reason:'Your local review changed after staging. Re-stage this review.'};
     return {ok:true,reason:'Exact source ID, baseline values and local review match.'};
    }
    function sheetApprovalRequests(plans,tabID){
     if(!Number.isSafeInteger(tabID)||tabID<0||!Array.isArray(plans)||
      plans.length<1||plans.length>SHEET_APPROVAL_LIMIT)
      throw new Error('Choose 1–10 verified reviews and a valid Manifest tab.');
     const seen=new Set(),requests=[];
     for(const plan of plans){
      if(!plan||!Number.isSafeInteger(plan.row)||plan.row<2||
        !/^[A-Za-z0-9_-]{10,}$/.test(String(plan.fileId||''))||seen.has(plan.fileId))
        throw new Error('A duplicate or invalid Drive ID was staged.');
      seen.add(plan.fileId);
      if(typeof plan.after?.description!=='string'||!plan.after.description.trim()||
       plan.after.description.length>2000||
       typeof plan.after?.tags!=='string'||plan.after.tags.length>400||
       plan.after.review!==SHEET_REVIEW_STATUS)
       throw new Error('Staged review values are invalid.');
      for(const [columnIndex,value] of [[12,plan.after.description],[13,plan.after.tags],[19,plan.after.review]]){
       requests.push({updateCells:{
        start:{sheetId:tabID,rowIndex:plan.row-1,columnIndex},
        rows:[{values:[{userEnteredValue:{stringValue:value}}]}],
        fields:'userEnteredValue'
       }});
      }
     }
     return {requests,includeSpreadsheetInResponse:false};
    }
    
    const SHEET_UNDO_FIELDS=['description','tags','review'];
    function sheetUndoSnapshot(plan){
     if(!plan||!Number.isSafeInteger(plan.row)||plan.row<2||plan.row>100000||
        !/^[A-Za-z0-9_-]{10,100}$/.test(String(plan.fileId||'')))
       throw new Error('Undo needs an exact verified Manifest row and Drive ID.');
     const before={},after={};
     for(const key of SHEET_UNDO_FIELDS){
      if(typeof plan.before?.[key]!=='string'||typeof plan.after?.[key]!=='string')
       throw new Error('Undo needs every original and applied Manifest value.');
      const original=plan.before[key],applied=plan.after[key];
      if(original.startsWith('=')||applied.startsWith('='))
       throw new Error('Formula-like Sheet values cannot be safely restored from a text-only snapshot.');
      if(original.length>8192||applied.length>8192)
       throw new Error('A Manifest field is too long for a bounded undo history.');
      before[key]=original;after[key]=applied;
     }
     if(after.review!==SHEET_REVIEW_STATUS||!after.description.trim())
      throw new Error('Undo snapshot does not represent a verified owner approval.');
     return {fileId:plan.fileId,row:plan.row,before,after};
    }
    function sheetUndoCheck(change,live){
     if(!change||!Number.isSafeInteger(change.row)||change.row<2||
       !/^[A-Za-z0-9_-]{10,100}$/.test(String(change.fileId||'')))
       return {ok:false,reason:'The original Manifest identity is not available.'};
     if(!live||live.fileId!==change.fileId)
       return {ok:false,reason:'Manifest Drive file ID changed. This row cannot be restored.'};
     for(const key of SHEET_UNDO_FIELDS){
      if(typeof change.before?.[key]!=='string'||typeof change.after?.[key]!=='string'||
       typeof live[key]!=='string'||change.before[key].startsWith('=')||
       change.after[key].startsWith('=')||live[key].startsWith('='))
       return {ok:false,reason:'A formula-like or invalid '+key+' value blocks this undo.'};
      if(change.after[key]!==live[key])
       return {ok:false,reason:'Manifest '+key+' changed since approval. Undo is blocked to protect newer edits.'};
     }
     return {ok:true,reason:'Exact Drive ID and all three applied Sheet values still match.'};
    }
    function sheetUndoRequests(change,tabID){
     if(!Number.isSafeInteger(tabID)||tabID<0)
       throw new Error('Undo requires the live Manifest tab ID.');
     // Verify snapshot shape and field bounds, and build ONLY text values for M/N/T.
     // This builder can never emit formulas or modify Drive originals.
     const safe=sheetUndoSnapshot({...change,after:change.after});
     return {requests:[[12,'description'],[13,'tags'],[19,'review']].map(([columnIndex,key])=>({
      updateCells:{
       start:{sheetId:tabID,rowIndex:safe.row-1,columnIndex},
       rows:[{values:[{userEnteredValue:{stringValue:safe.before[key]}}]}],
       fields:'userEnteredValue'
      }
     })),includeSpreadsheetInResponse:false};
    }
    return {SHEET_APPROVAL_LIMIT,SHEET_REVIEW_STATUS,sheetApprovalCandidate,sheetApprovalDraft,sheetApprovalCheck,sheetApprovalRequests,sheetUndoSnapshot,sheetUndoCheck,sheetUndoRequests};
  })();
  /* GENERATED SHEET APPROVAL END */
  /* GENERATED MANAGER DESK START */
  const managerDesk=(()=>{
    const MANAGER_DESK_SCHEMA=1;
    const MANAGER_DESK_MAX_SCAN=20000;
    const MANAGER_DESK_PAGE_SIZE=12;
    const MANAGER_DESK_FILTERS=Object.freeze(['all','review','approval','undo','naming','new']);
    function managerDeskBuild(records=[],notes=new Map(),history=null,{account='',sheetId=''}={}){
     const connected=typeof account==='string'&&!!account&&typeof sheetId==='string'&&!!sheetId&&Array.isArray(records);
     const counts={all:0,review:0,approval:0,undo:0,naming:0,new:0};
     if(!connected)return {schema:MANAGER_DESK_SCHEMA,connected:false,counts,rows:[],scanned:0,truncated:false};
     const undoByFile=new Map();
     // The history was validated against one account/Sheet before reaching this
     // builder. Check both again; no cross-account candidate is ever offered.
     if(history?.account===account&&history?.sheetId===sheetId&&Array.isArray(history.items)){
      for(const event of history.items){
       if(event?.kind!=='sheet-write'||event.status!=='complete'||
          typeof event.fileId!=='string'||undoByFile.has(event.fileId)||
          !event.sheetChange||event.sheetChange.fileId!==event.fileId||
          !Number.isSafeInteger(event.sheetChange.row)||event.sheetChange.row<2||
          typeof event.id!=='string')continue;
       undoByFile.set(event.fileId,{id:event.id,row:event.sheetChange.row});
      }
     }
     const seen=new Set(),rows=[];
     const limit=Math.min(records.length,MANAGER_DESK_MAX_SCAN);
     const lookup=notes instanceof Map?notes:new Map();
     for(let i=0;i<limit;i++){
      const x=records[i];
      if(!x||x.demo||typeof x.id!=='string'||!/^[A-Za-z0-9_-]{10,100}$/.test(x.id)||seen.has(x.id))continue;
      seen.add(x.id);
      const note=lookup.get(x.id);
      const row=Number.isSafeInteger(x.manifestRow)&&x.manifestRow>=2?x.manifestRow:null;
      const stage=typeof x.stage==='string'?x.stage:'';
      const fileId=x.id,folder=typeof x.folder==='string'?x.folder:'';
      const newInDrive=x.newInDrive===true;
      const review=newInDrive||!['reviewed','source-reviewed'].includes(stage);
      const alreadyApplied=note?.status==='reviewed'&&
        typeof note.description==='string'&&typeof note.tags==='string'&&
        x.description===note.description.trim()&&x.tags===note.tags.trim()&&
        x.review==='Reviewed by library owner in Image Vault';
      const approval=!alreadyApplied&&!newInDrive&&row!==null&&note?.status==='reviewed'&&
        typeof note.description==='string'&&!!note.description.trim()&&note.description.length<=2000&&
        typeof note.tags==='string'&&note.tags.length<=400&&
        Number.isSafeInteger(note.updatedAt)&&note.updatedAt>0;
      const recorded=undoByFile.get(fileId);
      const undo=!!recorded&&row!==null&&recorded.row===row&&!newInDrive;
      const suggestion=typeof x.suggestion==='string'&&x.suggestion!==x.name?x.suggestion:'';
      const naming=!!suggestion;
      const flags={review,approval,undo,naming,new:newInDrive};
      const rank=newInDrive?0:approval?1:undo?2:review?3:naming?4:5;
      const local=note&&typeof note==='object'?{
       description:typeof note.description==='string'?note.description:'',
       tags:typeof note.tags==='string'?note.tags:'',
       status:typeof note.status==='string'?note.status:''
      }:null;
      rows.push({fileId,row,name:typeof x.name==='string'?x.name:'Unnamed file',
       folder,mime:typeof x.mime==='string'?x.mime:'',stage,rank,flags,
       suggestion,undoId:undo?recorded.id:'',
       sheet:{description:typeof x.description==='string'?x.description:'',
         tags:typeof x.tags==='string'?x.tags:'',
         review:typeof x.review==='string'?x.review:''},
       local});
      counts.all++;
      for(const key of ['review','approval','undo','naming','new'])if(flags[key])counts[key]++;
     }
     rows.sort((a,b)=>a.rank-b.rank||a.folder.localeCompare(b.folder)||
      a.name.localeCompare(b.name)||a.fileId.localeCompare(b.fileId));
     return {schema:MANAGER_DESK_SCHEMA,connected:true,counts,rows,
      scanned:limit,truncated:records.length>limit};
    }
    function managerDeskPage(model,{filter='all',query='',page=1,pageSize=MANAGER_DESK_PAGE_SIZE}={}){
     const selected=MANAGER_DESK_FILTERS.includes(filter)?filter:'all';
     const q=String(query||'').toLocaleLowerCase('en-US').trim().slice(0,120);
     const size=Math.max(1,Math.min(30,Number.isSafeInteger(pageSize)?pageSize:MANAGER_DESK_PAGE_SIZE));
     const matching=(model?.rows||[]).filter(row=>
      (selected==='all'||row.flags?.[selected]===true)&&
      (!q||[row.name,row.folder,row.fileId,row.suggestion,String(row.row||'')]
        .some(value=>String(value||'').toLocaleLowerCase('en-US').includes(q))));
     const pages=Math.max(1,Math.ceil(matching.length/size));
     const at=Math.min(pages,Math.max(1,Number.isSafeInteger(page)?page:1));
     return {filter:selected,page:at,pages,total:matching.length,
      items:matching.slice((at-1)*size,at*size)};
    }
    return {MANAGER_DESK_SCHEMA,MANAGER_DESK_MAX_SCAN,MANAGER_DESK_PAGE_SIZE,MANAGER_DESK_FILTERS,managerDeskBuild,managerDeskPage};
  })();
  /* GENERATED MANAGER DESK END */
  /* GENERATED FILENAME REVIEW START */
  const filenameReview=(()=>{
    const FILENAME_REVIEW_SCHEMA='image-vault-filename-review-v1';
    const FILENAME_REVIEW_LIMIT=20000;
    const FILENAME_REVIEW_BATCH_LIMIT=25;
    const FILENAME_REVIEW_PAGE_SIZE=12;
    const FILENAME_REVIEW_FILTERS=Object.freeze(['all','ready','conflict','blocked','staged','sheet','photo','meme','video']);
    const FILENAME_REVIEW_EXTS=Object.freeze(['.jpg','.jpeg','.png','.webp','.gif','.heic','.heif','.tif','.tiff','.mp4','.webm','.mov','.m4v']);
    function filenameReviewText(v){return typeof v==='string'?v:'';}
    function filenameReviewExt(name){
     const x=/(\.[A-Za-z0-9]{2,6})$/.exec(filenameReviewText(name));
     return x?x[1].toLowerCase():'';
    }
    function filenameReviewKey(folder,name){
     return filenameReviewText(folder).normalize('NFKC').toLocaleLowerCase('en-US')+'\u0000'+
      filenameReviewText(name).normalize('NFKC').toLocaleLowerCase('en-US');
    }
    function filenameReviewOpaque(name){
     const stem=filenameReviewText(name).replace(/\.[^.]*$/,'').trim();
     return /^(?:img|image|photo|pic|picture|pxl|dsc|dscn|screenshot|download|untitled|file|scan|dji|mov|vid|mvi|gemini_generated_image)(?:[\s_.-]|\d|$)/i.test(stem)||
      /^\d{7,}(?:[_-]\d+)*$/.test(stem)||
      /^20\d{2}(?:[_-]\d{1,3})?$/.test(stem)||
      /^[a-z0-9_-]{7,11}$/i.test(stem)&&/\d/.test(stem)&&/[a-z]/i.test(stem);
    }
    function filenameReviewCapture(value){
     // Manifest!P / Search Index!H only, never filename, upload or modified dates.
     // Treat EXIF camera clock as a wall-clock value, with NO timezone conversion.
     const input=filenameReviewText(value).trim();
     const m=/^(\d{4})[-:/](\d{2})[-:/](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(input);
     if(!m)return null;
     const [y,mo,d]=[+m[1],+m[2],+m[3]];
     if(y<1900||y>2100||mo<1||mo>12||d<1||d>31)return null;
     const valid=new Date(Date.UTC(y,mo-1,d));
     if(valid.getUTCFullYear()!==y||valid.getUTCMonth()!==mo-1||valid.getUTCDate()!==d)return null;
     const clock=m[4]!==undefined;
     const [h,min,sec]=[+(m[4]||0),+(m[5]||0),+(m[6]||0)];
     if(h>23||min>59||sec>59)return null;
     const day=m[1]+'-'+m[2]+'-'+m[3];
     const suffix=clock?'_'+String(m[4])+'-'+String(m[5])+'-'+String(m[6]||'00'):'';
     return {day,time:clock?String(m[4])+':'+String(m[5])+':'+String(m[6]||'00'):'',
       filename:day+suffix,hasTime:clock};
    }
    function filenameReviewValidName(next,oldName){
     if(typeof next!=='string'||!next||next.length>96||next.trim()!==next||
      next.endsWith(' ')||next.endsWith('.')||/[\u0000-\u001f\u007f\\/:*?"<>|]/.test(next)||
      next==='.'||next==='..')return {ok:false,reason:'Filename must be Windows-safe and at most 96 characters.'};
     const ext=filenameReviewExt(next);
     if(!FILENAME_REVIEW_EXTS.includes(ext)||ext!==filenameReviewExt(oldName))
      return {ok:false,reason:'Keep the exact file extension and a supported media type.'};
     const stem=next.slice(0,-ext.length);
     if(!stem||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(stem))
      return {ok:false,reason:'This name is reserved on Windows.'};
     if(filenameReviewKey('',next)===filenameReviewKey('',oldName))
      return {ok:false,reason:'The proposed name is identical to the original.'};
     return {ok:true,reason:'Local format checks passed; no live Drive check has been performed.'};
    }
    function filenameReviewBuild(records,{account='',sheetId=''}={}){
     const connected=!!account&&!!sheetId&&Array.isArray(records);
     const empty={ready:0,blocked:0,conflict:0,photo:0,meme:0,video:0};
     if(!connected)return {schema:FILENAME_REVIEW_SCHEMA,connected:false,account:'',sheetId:'',rows:[],counts:empty,scanned:0,truncated:false};
     const library=records.filter(x=>x&&!x.demo&&typeof x.id==='string');
     const originals=new Map(),proposalMap=new Map(),seen=new Set(),rows=[];
     // All loaded originals, even beyond the bounded UI review scan, participate
     // in duplicate-name checks to prevent hiding known collisions.
     for(const item of library){
      const key=filenameReviewKey(item.folder,item.name);
      if(!originals.has(key))originals.set(key,new Set());
      originals.get(key).add(item.id);
     }
     for(const item of records.slice(0,FILENAME_REVIEW_LIMIT)){
      if(!item||item.demo||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{10,100}$/.test(item.id)||
         seen.has(item.id))continue;
      seen.add(item.id);
      const oldName=filenameReviewText(item.name),folder=filenameReviewText(item.folder),mime=filenameReviewText(item.mime);
      const ext=filenameReviewExt(oldName);
      const kind=mime.startsWith('video/')?'video':folder.startsWith('Memes/')&&mime.startsWith('image/')?'meme':
        folder.startsWith('Jacks Photos/')&&mime.startsWith('image/')?'photo':'';
      // A review-backed Sheet proposal is an explicit naming candidate even when
      // the original filename falls outside our heuristic opaque-name patterns.
      // It is NOT a verified Drive name and still requires all approval checks.
      const sheetDraft=filenameReviewText(item.manifestProposedName).trim();
      if(!kind||!FILENAME_REVIEW_EXTS.includes(ext)||
         (!filenameReviewOpaque(oldName)&&!sheetDraft))continue;
      const row=Number.isSafeInteger(item.manifestRow)&&item.manifestRow>=2&&item.manifestRow<=100000?item.manifestRow:null;
      const stage=filenameReviewText(item.stage),capture=kind==='photo'?filenameReviewCapture(item.captureDate):null;
      // Manifest R stores proposed names, never verified current Drive names.
      // A reviewed Sheet proposal is not evidence of an EXIF capture date.
      const sheetReviewed=['reviewed','source-reviewed'].includes(stage);
      let proposed='',source='',reason='';
      if(sheetDraft){
       proposed=sheetDraft;
       source=sheetReviewed?'Visually reviewed filename proposal · Manifest!R':'';
       reason=sheetReviewed?
         'Proposed in the Sheet from prior review evidence. No Drive rename or EXIF capture date is implied.':
         'This Sheet proposal needs independent reviewed visual evidence before a rename.';
      }else if(kind==='photo'){
       if(capture){
        proposed=capture.filename+ext;source=capture.hasTime?'EXIF camera date and time · Manifest!P':'EXIF camera date only · Manifest!P';
        reason=capture.hasTime?'EXIF camera wall-clock time; timezone not shifted.':'Only capture date was available. No time has been invented.';
       }else{reason=item.filenameDate?'Filename-derived or upload date is not EXIF capture evidence.':'No valid EXIF camera capture date recorded in Manifest!P.';}
      }else if(kind==='meme'){
       if(['reviewed','source-reviewed'].includes(stage)){
        proposed=filenameReviewText(item.memeSuggestion);source='Existing visually reviewed tags';
        reason=proposed?'Heuristic title from verified local/Sheet tags, not AI inspection.':'At least two meaningful reviewed tags are required.';
       }else reason='Original image has not been visually reviewed.';
      }else{
       if(['reviewed','source-reviewed'].includes(stage)&&item.videoEligible===true){
        proposed=filenameReviewText(item.videoSuggestion);source='Existing reviewed video title/description';
        reason=proposed?'Title comes from indexed video review evidence. A poster or sampled frames are not full-video verification.':
          'A reviewed video description or title is needed.';
       }else reason='Video needs indexed Manifest row and reviewed source evidence.';
      }
      const identity=!!row&&!item.newInDrive;
      const eligible=identity&&!!proposed&&!!source;
      if(!identity)reason='This file has no stable indexed Manifest row. Sync and review before naming.';
      const format=proposed?filenameReviewValidName(proposed,oldName):null;
      if(proposed&&!format.ok)reason=format.reason;
      const entry={fileId:item.id,row,folder,kind,mime,oldName,proposed,source,
       reason,stage,eligible:eligible&&!!format?.ok,status:'blocked',
       sheetProposal:!!sheetDraft,
       captureTime:sheetDraft?'':capture?.time||'',newInDrive:item.newInDrive===true};
      if(entry.eligible){
       const nameKey=filenameReviewKey(folder,proposed);
       if(!proposalMap.has(nameKey))proposalMap.set(nameKey,[]);
       proposalMap.get(nameKey).push(entry.fileId);
      }
      rows.push(entry);
     }
     const counts={...empty};
     for(const row of rows){
      if(row.eligible){
       const key=filenameReviewKey(row.folder,row.proposed);
       const collision=[...(originals.get(key)||[])].some(id=>id!==row.fileId)||
         (proposalMap.get(key)||[]).some(id=>id!==row.fileId);
       row.status=collision?'conflict':'ready';
       if(collision)row.reason='Filename conflict within the loaded folder or another proposal. Edit before staging.';
      }
      counts[row.status]++;counts[row.kind]++;
     }
     const order={conflict:0,ready:1,blocked:2};
     rows.sort((a,b)=>order[a.status]-order[b.status]||a.folder.localeCompare(b.folder)||
       a.oldName.localeCompare(b.oldName)||a.fileId.localeCompare(b.fileId));
     return {schema:FILENAME_REVIEW_SCHEMA,connected:true,account,sheetId,rows,counts,
      scanned:Math.min(FILENAME_REVIEW_LIMIT,records.length),truncated:records.length>FILENAME_REVIEW_LIMIT};
    }
    function filenameReviewPage(model,{filter='all',query='',page=1,pageSize=FILENAME_REVIEW_PAGE_SIZE,staged=new Set()}={}){
     const safe=FILENAME_REVIEW_FILTERS.includes(filter)?filter:'all';
     const text=String(query||'').slice(0,120).trim().toLocaleLowerCase('en-US');
     const items=(model?.rows||[]).filter(row=>
      (safe==='all'||safe==='staged'&&staged.has(row.fileId)||safe==='sheet'&&row.sheetProposal||safe===row.status||safe===row.kind)&&
      (!text||[row.oldName,row.proposed,row.folder,row.fileId,String(row.row||'')].some(v=>
        String(v).toLocaleLowerCase('en-US').includes(text))));
     const size=Math.max(1,Math.min(25,Number.isSafeInteger(pageSize)?pageSize:FILENAME_REVIEW_PAGE_SIZE));
     const pages=Math.max(1,Math.ceil(items.length/size));
     const at=Math.min(pages,Math.max(1,Number.isSafeInteger(page)?page:1));
     return {total:items.length,page:at,pages,items:items.slice((at-1)*size,at*size)};
    }
    function filenameReviewValidate(row,proposal,library,otherStaged=[]){
     if(!row?.eligible||row.newInDrive||!row.row)
      return {ok:false,reason:'Missing reviewed source evidence or stable Manifest identity.'};
     const nameCheck=filenameReviewValidName(proposal,row.oldName);
     if(!nameCheck.ok)return nameCheck;
     const key=filenameReviewKey(row.folder,proposal);
     if((Array.isArray(library)?library:[]).some(x=>x&&x.id!==row.fileId&&
        filenameReviewKey(x.folder,x.name)===key))
      return {ok:false,reason:'Another loaded file in this folder already has that filename.'};
     if((Array.isArray(otherStaged)?otherStaged:[]).some(x=>x&&x.fileId!==row.fileId&&
        filenameReviewKey(x.folder,x.proposed)===key))
      return {ok:false,reason:'Another staged proposal in this folder uses the same filename.'};
     return {ok:true,reason:'Dry-run valid against currently loaded library only. Live Drive verification is still required.'};
    }
    function filenameReviewExport(model,selected,drafts,library,{account='',sheetId=''}={}){
     if(!model?.connected||model.account!==account||model.sheetId!==sheetId)
      throw new Error('A matching connected Google account and inventory are required.');
     const staged=selected instanceof Set?selected:new Set();
     if(!staged.size||staged.size>FILENAME_REVIEW_BATCH_LIMIT)
      throw new Error('Choose between 1 and 25 individually reviewed proposals.');
     const edited=drafts instanceof Map?drafts:new Map();
     const byId=new Map((model.rows||[]).map(x=>[x.fileId,x]));
     const checked=[];
     for(const id of staged){
      const row=byId.get(id);
      if(!row)throw new Error('A staged file is no longer in the current review queue.');
      const live=(Array.isArray(library)?library:[]).find(x=>x?.id===id);
      if(!live||live.name!==row.oldName||live.folder!==row.folder||live.mime!==row.mime||
        live.manifestRow!==row.row||live.newInDrive)
       throw new Error('Source Drive metadata changed. Reload and review this proposal.');
      const proposed=edited.get(id)??row.proposed;
      const safe=filenameReviewValidate(row,proposed,library,checked);
      if(!safe.ok)throw new Error(row.oldName+': '+safe.reason);
      checked.push({...row,proposed});
     }
     return {schema:FILENAME_REVIEW_SCHEMA,kind:'review-only-filename-plan',status:'unapplied',
      sourceAccount:account,sourceSheetId:sheetId,generatedAt:new Date().toISOString(),
      requiresLiveDriveRecheck:true,
      warning:'PREVIEW ONLY. No Drive or Sheet file has been modified. Each Drive ID, name, folder and rights must be verified before any separately authorized rename.',
      entries:checked.map(x=>({driveId:x.fileId,manifestRow:x.row,folder:x.folder,
        mime:x.mime,category:x.kind,expectedName:x.oldName,proposedName:x.proposed,
        evidence:x.source,evidenceDetail:x.reason,reviewStage:x.stage,
        undo:{expectedCurrentName:x.proposed,restoreName:x.oldName}}))};
    }
    // Phase 10G: import a saved filename proposal plan, NOT visual reviews.
    // Return a validated local queue; Drive and Sheets writes are never part
    // of this parser. Both Filename Review and the older Video Rename Desk
    // exporters are recognized, but account and live index must still match.
    function filenameReviewImportPlan(data,model,library,{account='',sheetId=''}={}){
     if(!data||typeof data!=='object'||Array.isArray(data)||
        !model?.connected||!account||!sheetId||
        model.account!==account||model.sheetId!==sheetId)
      throw new Error('Connect the matching Google account and spreadsheet before importing a filename plan.');
     const filename=data.schema===FILENAME_REVIEW_SCHEMA&&
       data.kind==='review-only-filename-plan';
     const video=data.schema==='image-vault-rename-plan-v1'&&
       data.kind==='approval-review-only';
     if(!filename&&!video)
      throw new Error('Choose a Filename Review or Video Rename Desk exported JSON plan, not a visual-review batch.');
     if(data.status!=='unapplied'||data.sourceAccount!==account||
        data.sourceSheetId!==sheetId||
        !Array.isArray(data.entries)||data.entries.length<1||
        data.entries.length>FILENAME_REVIEW_BATCH_LIMIT||
        filename&&data.requiresLiveDriveRecheck!==true)
      throw new Error('Filename plan is invalid, already applied, exceeds 25 entries, or belongs to another Google account/Sheet.');
     const rows=new Map((model.rows||[]).map(row=>[row.fileId,row]));
     const originals=new Map((Array.isArray(library)?library:[]).map(item=>[item.id,item]));
     const checked=[],seen=new Set();
     for(const entry of data.entries){
      const id=entry?.driveId;
      if(!entry||typeof id!=='string'||seen.has(id))
       throw new Error('Filename plan has duplicate or missing Drive IDs.');
      seen.add(id);
      const row=rows.get(id),live=originals.get(id);
      if(!row||!live||!row.eligible||live.newInDrive||
         !['reviewed','source-reviewed'].includes(row.stage)||
         row.row!==entry.manifestRow||live.manifestRow!==row.row||
         row.oldName!==entry.expectedName||live.name!==row.oldName||
         row.mime!==entry.mime||live.mime!==row.mime||
         row.folder!==entry.folder||live.folder!==row.folder||
         entry.category!==undefined&&entry.category!==row.kind||
         !entry.undo||entry.undo.expectedCurrentName!==entry.proposedName||
         entry.undo.restoreName!==entry.expectedName)
       throw new Error('An exported name, reviewed source, Manifest row or Drive ID is stale. Refresh the library and prepare a new plan.');
      const safe=filenameReviewValidate(row,entry.proposedName,library,checked.map(item=>({
        fileId:item.fileId,folder:item.folder,proposed:item.proposed
      })));
      if(!safe.ok)throw new Error('Unsafe or conflicting filename for '+row.oldName+': '+safe.reason);
      checked.push({fileId:id,oldName:row.oldName,proposed:entry.proposedName,
        folder:row.folder,mime:row.mime,manifestRow:row.row});
     }
     return {kind:filename?'filename-review':'video-rename',entries:checked};
    }
    return {FILENAME_REVIEW_SCHEMA,FILENAME_REVIEW_LIMIT,FILENAME_REVIEW_BATCH_LIMIT,FILENAME_REVIEW_PAGE_SIZE,FILENAME_REVIEW_FILTERS,filenameReviewCapture,filenameReviewOpaque,filenameReviewValidName,filenameReviewBuild,filenameReviewPage,filenameReviewValidate,filenameReviewExport,filenameReviewImportPlan};
  })();
  /* GENERATED FILENAME REVIEW END */
  /* GENERATED DRIVE RENAME START */
  const driveRename=(()=>{
    const DRIVE_RENAME_SCHEMA=1;
    const DRIVE_RENAME_SCOPE='https://www.googleapis.com/auth/drive.metadata';
    const DRIVE_RENAME_MAX_FOLDER=10000;
    const DRIVE_RENAME_MAX_NAME=96;
    function driveRenameID(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(v);}
    function driveRenamePlan(candidate,proposed,{account='',sheetId='',folderId=''}={}){
     if(!candidate||!driveRenameID(candidate.fileId)||!driveRenameID(folderId)||
       !Number.isSafeInteger(candidate.row)||candidate.row<2||candidate.row>100000||
       !account||!sheetId||!candidate.eligible||candidate.newInDrive)
      throw new Error('A connected account, stable Manifest row and verified folder are required.');
     if(typeof proposed!=='string'||!proposed||proposed===candidate.oldName||
       proposed.length>DRIVE_RENAME_MAX_NAME||
       proposed.trim()!==proposed||/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(proposed)||
       /[ .]$/.test(proposed))
      throw new Error('Invalid proposed filename. Review the draft before renaming.');
     // The proposal's source engine already checks the original extension; do
     // not let a direct call to the rename logic accidentally bypass that gate.
     const extension=name=>(/\.[A-Za-z0-9]{2,6}$/.exec(name||'')||[''])[0].toLowerCase();
     if(!extension(candidate.oldName)||extension(candidate.oldName)!==extension(proposed))
      throw new Error('File extension changes are not allowed.');
     const stem=proposed.slice(0,-extension(proposed).length);
     if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem))
      throw new Error('Reserved Windows filename.');
     return {schema:DRIVE_RENAME_SCHEMA,fileId:candidate.fileId,manifestRow:candidate.row,
      oldName:candidate.oldName,newName:proposed,folder:candidate.folder,
      folderId,mimeType:candidate.mime,account,sheetId,source:candidate.source};
    }
    function driveRenameCheck(plan,live,files,{baselineVersion=null}={}){
     if(!plan||plan.schema!==DRIVE_RENAME_SCHEMA||!driveRenameID(plan.fileId)||
       !driveRenameID(plan.folderId)||!live||live.id!==plan.fileId||
       live.name!==plan.oldName||live.mimeType!==plan.mimeType||
       live.trashed!==false||live.capabilities?.canRename!==true||
       !Array.isArray(live.parents)||live.parents.length!==1||
       live.parents[0]!==plan.folderId)
      return {ok:false,reason:'Live Drive identity, name, folder, MIME type or rename permission differs from the reviewed plan.'};
     if(!/^\d+$/.test(String(live.version||'')))
      return {ok:false,reason:'Drive did not provide a verifiable file version.'};
     if(baselineVersion!==null&&String(live.version)!==String(baselineVersion))
      return {ok:false,reason:'File changed since the first preview. Refresh and review again.'};
     if(!Array.isArray(files)||files.length>DRIVE_RENAME_MAX_FOLDER)
      return {ok:false,reason:'Live folder listing is incomplete or exceeds 10,000 items.'};
     const matches=files.some(item=>item&&item.id!==plan.fileId&&item.trashed===false&&
       typeof item.name==='string'&&item.name.normalize('NFKC').toLocaleLowerCase('en-US')===
        plan.newName.normalize('NFKC').toLocaleLowerCase('en-US'));
     if(matches)return {ok:false,reason:'The proposed filename now conflicts with another file in the actual Drive folder.'};
     return {ok:true,version:String(live.version),reason:'Live identity, file version, parent folder, permissions and folder names match.'};
    }
    function driveRenamePatch(plan){
     if(!plan||plan.schema!==DRIVE_RENAME_SCHEMA||!driveRenameID(plan.fileId)||
      typeof plan.newName!=='string'||plan.newName.length>DRIVE_RENAME_MAX_NAME||
      !plan.newName||/[\\/:*?"<>|\u0000-\u001f\u007f]/.test(plan.newName))
      throw new Error('Invalid name-only rename request.');
     return {name:plan.newName};
    }
    // Reverse a verified history record without trusting stale Sheet filenames.
    // The live Drive identity, version, parent and collision checks still apply.
    function driveRenameUndoPlan(entry,item,{account='',sheetId='',folderId=''}={}){
     const change=entry?.driveChange;
     if(!change||entry.kind!=='drive-rename'||entry.status!=='complete'||
       !driveRenameID(change.fileId)||!driveRenameID(change.parentId)||
       !item||item.demo||item.id!==change.fileId||
       folderId!==change.parentId||
       typeof change.beforeName!=='string'||typeof change.afterName!=='string'||
       (item.name!==change.beforeName&&item.name!==change.afterName))
      throw new Error('Private rename history no longer matches the indexed Drive file or parent.');
     return driveRenamePlan({fileId:change.fileId,row:item.manifestRow,
       oldName:change.afterName,folder:item.folder,mime:item.mime,
       source:'Verified private rename history',eligible:true,newInDrive:false},
       change.beforeName,{account,sheetId,folderId});
    }
    function driveRenameVerified(plan,after){
     return !!plan&&!!after&&after.id===plan.fileId&&after.name===plan.newName&&
      after.mimeType===plan.mimeType&&after.trashed===false&&
      Array.isArray(after.parents)&&after.parents.length===1&&after.parents[0]===plan.folderId;
    }
    return {DRIVE_RENAME_SCHEMA,DRIVE_RENAME_SCOPE,DRIVE_RENAME_MAX_FOLDER,DRIVE_RENAME_MAX_NAME,driveRenameID,driveRenamePlan,driveRenameCheck,driveRenamePatch,driveRenameUndoPlan,driveRenameVerified};
  })();
  /* GENERATED DRIVE RENAME END */
  const startingPrefs = readPreferences();
  const state = {
    config: readSettings(),
    accessToken: null,
    expiry: 0,
    tokenClient: null,
    authProvider: 'browser',
    images: DEMO,
    catalogManifestIDs: new Set(),
    folders: [],
    connected: false,
    view: 'home',
    folder: 'all',
    search: '',
    searchRenderTimer: null,
    sort: 'name',
    savedSearches: [],
    activeSavedSearch: '',
    smartCollections: [],
    manualAlbums: [],manualAlbumId:'',albumHealthy:true,
    albumEditId:'',albumRefreshPending:false,
    bulkEnabled:false,bulkIds:new Set(),
    smartCollectionId: '',
    smartDraft: null,
    smartStorageHealthy: true,
    memoryYear: 'all',
    memorySource: 'all',
    memorySelection: {key:'all',source:'all'},
    similarityCrossFolder: false,
    similarityEpoch: 0,
    similarityLocalItems: [],
    similarityDriveEpoch: 0,
    similarityDriveBusy: false,
    similarityDriveAbort: null,
    similarityDriveMessage: '',
    similarityDriveEvidence: new Map(),
    similarityDriveErrors: new Map(),
    similarityProcessing: false,
    similarityProgress: '',
    similarityError: '',
    layout: 'grid',
    density: readDensity(),
    densityRenderScheduled: false,
    folderQuery: '',
    page: 1,
    pageSize: startingPrefs.batchSize,
    autoLoad: startingPrefs.autoLoad,
    rememberBrowsing: startingPrefs.rememberBrowsing,
    autoReconnect: startingPrefs.autoReconnect,
    theme: startingPrefs.theme,
    authEpoch: 0,
    authMode: 'idle',
    autoReconnectStatus: '',
    browseSaveTimer: null,
    resumeScrollY: null,
    renderedCount: 0,
    autoLoadObserver: null,
    autoLoadPending: false,
    galleryRevision: 0,
    filtered: [],
    filteredById: new Map(),
    turboEnabled: false,
    turboStart: -1,
    turboEnd: -1,
    turboScrollScheduled: false,
    activeImage: null,
    returnFocus: null,
    quickPeekId: null,
    quickPeekReturnFocus: null,
    compareIds: [],
    compareReturnFocus: null,
    thumbCache: new Map(),
    thumbCacheBytes: 0,
    maxThumbCacheBytes: 48*1024*1024,
    loadingThumbs: new Map(),
    thumbJobs: [],
    thumbErrors: new Map(),
    activeControllers: new Set(),
    runningThumbJobs: 0,
    runningVideoPosterJobs: 0,
    galleryEpoch: 0,
    maxConcurrentThumbs: 8,
    viewportThumbScheduled: false,
    observer: null,
    favorites: new Set(readFavorites()),
    reviewEdits: new Map(),
    sheetWriteStaged: new Map(),
    sheetWritePreview: null,
    sheetWritePage: 1,
    sheetWriteMessage: '',
    sheetWriteBusy: false,
    recoveryFilter: 'action',
    recoveryQuery: '',
    recoveryPage: 1,
    recoveryMessage: '',
    recoveryPreview: null,
    recoveryBusy: false,
    recoveryAbort: null,
    integrityRows: [],
    integrityKey: '',
    integrityMessage: '',
    integrityRunning: false,
    integrityAbort: null,
    integrityFilter: 'all',
    integrityQuery: '',
    integrityPage: 1,
    catalogSelected: new Set(),
    catalogPreview: null,
    catalogBusy: false,
    catalogMessage: '',
    catalogJournal: null,
    reconcilePrepared: null,
    reconcileMessage: '',
    managerFilter: 'all',
    managerQuery: '',
    managerPage: 1,
    filenameFilter: 'all',
    filenameQuery: '',
    filenamePage: 1,
    filenameDrafts: new Map(),
    filenameStaged: new Set(),
    filenameImportedQueue: [],
    smartSelected: new Set(),
    namingFilter: 'unresolved',
    namingQuery: '',
    namingPage: 1,
    smartPreview: null,
    smartUndoPreview: null,
    smartBusy: false,
    smartJournal: null,
    smartMessage: '',
    smartJournalError: '',
    filenameMessage: '',
    renamePrepared: null,
    renameBusy: false,
    sheetUndoPreview: null,
    sheetUndoMessage: '',
    driveUndoPreview: null,
    driveUndoMessage: '',
    activityHistory: null,
    activityError: '',
    activityFilter: 'all',
    activityQuery: '',
    activityPage: 1,
    reviewFilter: 'pending',
    inboxFilter: 'all',
    inboxPage: 1,
    inboxPreviewId: null,
    inboxPreviewReturnFocus: null,
    reviewDirty: false,
    installPrompt: null,
    updater: null,
    updateRepo: readUpdateRepo(),
    remoteRelease: null,
    mediaType: 'all',
    inventory: [], // Spreadsheet snapshot. Never mutated by Drive sync.
    folderSources: [], // Live folders, including newly discovered nested folders.
    baseFolderSources: [], // Stable, read-only folder baseline from the private spreadsheet.
    libraryRoots: [], // Verified Drive root folders, never hard-coded.
    lastDiscoveryAt: null,
    lastFallbackScanAt: null,
    discoveryError: null,
    syncedFolders: new Map(), // Live metadata held in memory for this session only.
    health: new Map(),
    lastScanAt: null,
    scanning: false,
    scanTimer: null,
    scanDelayTimer: null,
    scanController: null,
    scanGeneration: 0,
    scanFailures: new Map(),
    syncErrorVisible: false,
    changeToken: null,
    driveIdentity: null,
    lastFullScanAt: null,
    videoObjectUrl: null,
    videoStreamId: '',
    videoLastRenew: 0,
    videoController: null,
    playingMediaId: null,
    posterController: null,
    posterWorkingId: null,
    posterError: new Map(),
    videoLibraryFilter: 'all',
    videoQuery: '',
    renameQuery: '',
    renameFilter: 'all',
    renamePage: 1,
    renameDrafts: new Map(),
    renameStaged: new Set(),
    videoTitleMode: 'title',
    videoLibraryPage: 1,
    videoSessionEvidence: new Map(),
    storyboardController: null,
    storyboardWorkingId: null,
    storyboardFrames: [],
    snapshotLoadedAt: null,
    lastSyncAttemptAt: null,
    lastSyncSuccessAt: null,
    lastSyncError: '',
    shortcutReturnFocus: null,
  };
  const safeId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{10,}$/.test(id);
  const format = n => Number(n || 0).toLocaleString('en-US');
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const folderName = folder => String(folder || '').split('/').slice(-1)[0];
  const folderKind = folder => String(folder || '')==='Memes'||String(folder || '').startsWith('Memes/') ? 'memes' : 'photos';
  const folderStyle = folder => {
    const text = folder.toLowerCase();
    if (text.includes('pepe')) return {kind:'pepe',icon:'☺'};
    if (text.includes('wojak')) return {kind:'wojak',icon:'◉'};
    if (text.includes('israel')) return {kind:'israel',icon:'☼'};
    if (text.includes('rhinebeck')) return {kind:'rhinebeck',icon:'✈'};
    return {kind:'generic',icon:'✦'};
  };
  const mediaKind = item => item.mime?.startsWith('video/') ? 'video' : item.mime === 'application/pdf' ? 'pdf' : 'image';
  const supportedMedia = mime => mime?.startsWith('image/') || mime?.startsWith('video/') || mime === 'application/pdf';
  /* GENERATED MEDIA CONTRACT START */
  const mediaContract = (() => {
    const MEDIA_RECORD_SCHEMA_VERSION = 1;
    const MEDIA_EVIDENCE_LEVELS = Object.freeze([
      'unverified', 'still-image', 'poster-only', 'sampled-frames', 'full-video'
    ]);
    
    function mediaContractText(value) {
      return typeof value === 'string' ? value : '';
    }
    
    function mediaContractEvidence(record) {
      const status = mediaContractText(record.review).toLowerCase();
      const method = mediaContractText(record.analysisMethod).toLowerCase();
      const mime = mediaContractText(record.mime).toLowerCase();
      const explicitlyUnverified = record.newInDrive ||
        /(?:needs review|not reviewed|unreviewed|awaiting review|pending review|^review blocked|not visually inspected|sensitive non-meme pdf)/.test(status) ||
        /not visually (?:verified|reviewed|inspected)/.test(status);
      const visualStatus = /(?:visually verified|visually reviewed|visually inspected|visual review:|video preview (?:frame inspected|reviewed)|renamed.*verified|reviewed by|review complete|verified by|approved|^verified\b|^reviewed\b|direct original drive still(?:[- ]image)? (?:verification|visual verification|inspected|verified)|animated gif checked against original)/.test(status);
      const visualMethod = /(?:actual pixels inspected|actual pixels;|original image .*visually inspected|original image pixels inspected|original image inspected|direct inspection of original pixels|original drive video sampled|preview frames decoded|original drive mp4 previewed|chatgpt visual inspection|sampled animation frames)/.test(method);
      let level = 'unverified';
      if (!explicitlyUnverified && mediaContractText(record.description).trim()) {
        if (mime.startsWith('video/')) {
          if (/\b(full[ -]motion|entire video|full video) (?:visually )?(?:reviewed|verified|inspected)\b/.test(status))
            level = 'full-video';
          else if (/(?:video preview|sampled frames|preview frames)/.test(status + ' ' + method))
            level = /(?:poster[- ]only|single.{0,45}(?:poster|thumbnail)|poster thumbnail)/.test(status + ' ' + method)
              ? 'poster-only' : 'sampled-frames';
        } else if (mime.startsWith('image/') && (visualStatus || visualMethod)) {
          level = 'still-image';
        }
      }
      return {level, source:record.newInDrive?'drive':'manifest',
        detail:mediaContractText(record.review),
        analysisMethod:mediaContractText(record.analysisMethod)};
    }
    
    function mediaContractDateEvidence(record) {
      // Search Index!H is mapped to Manifest!P (original EXIF capture value).
      // Manifest!J is separately filename-derived; never relabel it as EXIF.
      const captureDate = mediaContractText(record.captureDate).trim();
      const filenameDate = mediaContractText(record.filenameDate).trim();
      const filenameBasis = mediaContractText(record.filenameDateEvidence);
      if (captureDate) return {value:captureDate,source:'exif',basis:'Manifest!P'};
      if (filenameDate) return {value:filenameDate,source:'filename',basis:filenameBasis||'Manifest!J'};
      return {value:'',source:'unknown',basis:''};
    }
    
    function normalizeMediaRecord(record) {
      if (!record || typeof record !== 'object' || Array.isArray(record))
        throw new TypeError('Media record must be an object');
      const safeSize = Number(record.size);
      const normalized = {
        ...record,
        schemaVersion:MEDIA_RECORD_SCHEMA_VERSION,
        id:mediaContractText(record.id),
        folder:mediaContractText(record.folder),
        name:mediaContractText(record.name),
        collection:mediaContractText(record.collection),
        description:mediaContractText(record.description),
        tags:mediaContractText(record.tags),
        review:mediaContractText(record.review),
        analysisMethod:mediaContractText(record.analysisMethod),
        captureDate:mediaContractText(record.captureDate),
        filenameDate:mediaContractText(record.filenameDate),
        filenameDateEvidence:mediaContractText(record.filenameDateEvidence),
        mime:mediaContractText(record.mime),
        size:Number.isFinite(safeSize)&&safeSize>=0?safeSize:0
      };
      // Descriptive evidence is not authorization to edit Drive or Sheet data.
      normalized.provenance = {
        visual: mediaContractEvidence(normalized),
        date: mediaContractDateEvidence(normalized)
      };
      return normalized;
    }
    return {MEDIA_RECORD_SCHEMA_VERSION,MEDIA_EVIDENCE_LEVELS,
      mediaContractEvidence,mediaContractDateEvidence,normalizeMediaRecord};
  })();
  /* GENERATED MEDIA CONTRACT END */
  /* GENERATED SEARCH ENGINE START */
  const searchEngine=(()=>{
    const SEARCH_ENGINE_VERSION=1;
    const SEARCH_MAX_QUERY=300;
    const SEARCH_FILTER_NAMES=new Set(['tag','folder','type','before','after','review','favorite']);
    
    function searchNormalize(value){
      return String(value??'').normalize('NFKD').replace(/\p{M}/gu,'')
        .toLocaleLowerCase().replace(/\s+/gu,' ').trim();
    }
    function searchTokens(input){
      const result=[];let current='',quoted=false;
      for(const ch of String(input??'').slice(0,SEARCH_MAX_QUERY)){
        if(ch==='"'){quoted=!quoted;continue;}
        if(/\s/u.test(ch)&&!quoted){
          if(current){result.push(current);current='';}
        }else current+=ch;
      }
      if(current)result.push(current);
      return result;
    }
    function searchValidDay(input){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(input))return false;
      const date=new Date(input+'T00:00:00Z');
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===input;
    }
    function parseSearchQuery(input){
      const raw=String(input??'').slice(0,SEARCH_MAX_QUERY);
      const parsed={raw,terms:[],filters:[],errors:[]};
      for(const token of searchTokens(raw)){
        const colon=token.indexOf(':');
        const field=colon>0?token.slice(0,colon).toLowerCase():'';
        const value=colon>0?token.slice(colon+1):'';
        if(!SEARCH_FILTER_NAMES.has(field)){const word=searchNormalize(token);if(word)parsed.terms.push(word);continue;}
        const word=searchNormalize(value);
        if(!word){parsed.errors.push('Missing value for '+field+':');continue;}
        if((field==='after'||field==='before')&&!searchValidDay(word)){
          parsed.errors.push(field+': requires a real YYYY-MM-DD date');continue;
        }
        if(field==='type'&&!['image','gif','video','pdf'].includes(word)){
          parsed.errors.push('type: must be image, gif, video or pdf');continue;
        }
        if(field==='review'&&!['pending','deferred','reviewed','source-reviewed'].includes(word)){
          parsed.errors.push('review: must be pending, deferred, reviewed or source-reviewed');continue;
        }
        if(field==='favorite'&&!['true','false'].includes(word)){
          parsed.errors.push('favorite: must be true or false');continue;
        }
        parsed.filters.push({field,value:word});
      }
      return parsed;
    }
    function searchKind(item){
      const mime=String(item.mime||'').toLowerCase();
      return mime.startsWith('video/')?'video':mime==='application/pdf'?'pdf':'image';
    }
    function searchDate(item){
      const date=String(item.provenance?.date?.value||item.captureDate||item.filenameDate||'').slice(0,10);
      return searchValidDay(date)?date:'';
    }
    function searchRank(item,query,context={}){
      if(query.errors.length)return null;
      const fields={
        name:searchNormalize(item.name),
        // Only a caller-validated suggestion may be searched. Never mistake it
        // for the current Google Drive filename or apply it automatically.
        suggestion:searchNormalize(context.suggestedName??''),
        tags:searchNormalize(context.tags??item.tags),
        description:searchNormalize(context.description??item.description),
        folder:searchNormalize(item.folder),
        category:searchNormalize(item.category),
        date:searchNormalize(searchDate(item))
      };
      for(const {field,value} of query.filters){
        if(field==='tag' && !fields.tags.includes(value))return null;
        if(field==='folder' && !fields.folder.includes(value))return null;
        if(field==='type' && (value==='gif'?String(item.mime).toLowerCase()==='image/gif':searchKind(item)===value)===false)return null;
        if(field==='after' && !(searchDate(item) && searchDate(item)>=value))return null;
        if(field==='before' && !(searchDate(item) && searchDate(item)<=value))return null;
        if(field==='review' && context.review!==value)return null;
        if(field==='favorite' && Boolean(context.favorite)!==(value==='true'))return null;
      }
      let score=0;
      for(const word of query.terms){
        let best=0;
        for(const [field,weight] of [['name',110],['suggestion',100],['tags',80],['description',55],['category',35],['folder',22],['date',12]]){
          const value=fields[field];
          if(!value)continue;
          if(value===word)best=Math.max(best,weight+40);
          else if(value.startsWith(word))best=Math.max(best,weight+18);
          else if(value.includes(word))best=Math.max(best,weight);
        }
        if(best===0)return null; // Terms can match across independent fields.
        score+=best;
      }
      if(query.terms.length){
        const phrase=query.terms.join(' ');
        if(fields.name===phrase)score+=100;
        else if(fields.name.includes(phrase))score+=35;
        else if(fields.suggestion===phrase)score+=80;
        else if(fields.suggestion.includes(phrase))score+=30;
        else if(fields.tags.includes(phrase))score+=20;
      }
      return score;
    }
    function searchMedia(items,parsed,contextForItem=()=>({})){
      const output=[];
      for(const item of items){
        const rank=searchRank(item,parsed,contextForItem(item));
        if(rank!==null)output.push({item,rank});
      }
      output.sort((a,b)=>b.rank-a.rank||
        String(a.item.name||'').localeCompare(String(b.item.name||''))||
        String(a.item.id||'').localeCompare(String(b.item.id||'')));
      return output;
    }
    return {SEARCH_ENGINE_VERSION,SEARCH_MAX_QUERY,searchNormalize,searchTokens,
      searchValidDay,parseSearchQuery,searchKind,searchDate,searchRank,searchMedia};
  })();
  /* GENERATED SEARCH ENGINE END */
  /* GENERATED SMART COLLECTIONS START */
  const smartEngine=(()=>{
    const SMART_COLLECTIONS_SCHEMA='image-vault-smart-collections-v1';
    const SMART_COLLECTION_LIMIT=40;
    const SMART_RULE_LIMIT=8;
    const SMART_BACKUP_LIMIT=100000;
    const SMART_FIELDS=Object.freeze(['text','name','description','tags','folder','category','dateAfter','dateBefore','type','favorite']);
    const SMART_TYPES=Object.freeze(['image','gif','video','pdf']);
    const SMART_BUILTINS=Object.freeze([
      {id:'builtin-cats',name:'Cats & Animals',mode:'any',rules:[
        {field:'text',value:'cat'},{field:'text',value:'kitten'},{field:'text',value:'animal'}]},
      {id:'builtin-aircraft',name:'Aircraft & Aviation',mode:'any',rules:[
        {field:'text',value:'aircraft'},{field:'text',value:'airplane'},{field:'text',value:'aviation'}]},
      {id:'builtin-travel',name:'Travel & Places',mode:'any',rules:[
        {field:'text',value:'travel'},{field:'text',value:'vacation'},{field:'text',value:'landmark'}]},
      {id:'builtin-reactions',name:'Reaction Memes',mode:'any',rules:[
        {field:'text',value:'reaction'},{field:'text',value:'wojak'},{field:'text',value:'pepe'}]},
      {id:'builtin-gifs',name:'Animated GIFs',mode:'all',rules:[
        {field:'type',value:'gif'}]}
    ]);
    function smartText(value){
      return String(value??'').normalize('NFKD').replace(/\p{M}/gu,'')
        .toLocaleLowerCase().replace(/\s+/gu,' ').trim();
    }
    function smartDate(value){
      const day=String(value??'').slice(0,10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';
      const d=new Date(day+'T00:00:00Z');
      return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day?day:'';
    }
    function smartMimeType(mime){
      const type=String(mime??'').toLowerCase();
      if(type==='image/gif')return 'gif';
      if(type.startsWith('image/'))return 'image';
      if(type.startsWith('video/'))return 'video';
      if(type==='application/pdf')return 'pdf';
      return 'other';
    }
    function smartRuleValid(rule){
      if(!rule||typeof rule!=='object'||Array.isArray(rule)||!SMART_FIELDS.includes(rule.field)||
        typeof rule.value!=='string'||!rule.value.trim()||rule.value.length>150)return false;
      const value=smartText(rule.value);
      if(['dateAfter','dateBefore'].includes(rule.field))return smartDate(value)===value;
      if(rule.field==='type')return SMART_TYPES.includes(value);
      if(rule.field==='favorite')return ['true','false'].includes(value);
      return !!value;
    }
    function smartValidateCollection(value,{builtin=false}={}){
      if(!value||typeof value!=='object'||Array.isArray(value)||
        typeof value.id!=='string'||!(builtin?/^builtin-[a-z]+$/.test(value.id):/^c\d{13}_[0-9]{1,4}$/.test(value.id))||
        typeof value.name!=='string'||!value.name.trim()||value.name.length>80||
        !['all','any'].includes(value.mode)||!Array.isArray(value.rules)||
        !value.rules.length||value.rules.length>SMART_RULE_LIMIT||
        !value.rules.every(smartRuleValid))return null;
      if(!builtin && (!Number.isSafeInteger(value.createdAt)||!Number.isSafeInteger(value.updatedAt)||
        value.createdAt<0||value.updatedAt<value.createdAt||
        value.updatedAt>Date.now()+60000))return null;
      return {id:value.id,name:value.name.trim(),mode:value.mode,
        rules:value.rules.map(r=>({field:r.field,value:r.value.trim()})),
        ...(builtin?{builtin:true}:{createdAt:value.createdAt,updatedAt:value.updatedAt})};
    }
    function smartEvaluateRule(record,rule,context={}){
      const value=smartText(rule.value);
      const fields={
        name:smartText(record.name),
        description:smartText(context.description??record.description),
        tags:smartText(context.tags??record.tags),
        folder:smartText(record.folder),
        category:smartText(record.category)
      };
      const text=[fields.name,fields.description,fields.tags,fields.category].join(' ');
      let match=false;
      if(rule.field==='text')match=text.includes(value);
      else if(['name','description','tags','folder','category'].includes(rule.field))
        match=fields[rule.field].includes(value);
      else if(rule.field==='favorite')match=Boolean(context.favorite)===(value==='true');
      else if(rule.field==='type'){
        const type=smartMimeType(record.mime);
        match=type===value||(value==='image'&&type==='gif');
      }else if(['dateAfter','dateBefore'].includes(rule.field)){
        const date=smartDate(record.provenance?.date?.value||record.captureDate||record.filenameDate);
        match=!!date&&(rule.field==='dateAfter'?date>=value:date<=value);
      }
      const label=rule.field==='text'?'Text':rule.field==='dateAfter'?'Date on/after':
        rule.field==='dateBefore'?'Date on/before':
        rule.field==='favorite'?'Favorite':rule.field==='type'?'Media type':
        rule.field.charAt(0).toUpperCase()+rule.field.slice(1);
      return {matched:match,reason:label+': '+rule.value};
    }
    function smartMatch(record,collection,context={}){
      if(!collection||!Array.isArray(collection.rules)||!collection.rules.length)
        return {matched:false,reasons:[]};
      const checks=collection.rules.map(rule=>smartEvaluateRule(record,rule,context));
      const matched=collection.mode==='all'?checks.every(x=>x.matched):checks.some(x=>x.matched);
      return {matched,reasons:matched?checks.filter(x=>x.matched).map(x=>x.reason):[]};
    }
    function smartMembers(records,collection,contextFor=()=>({})){
      const seen=new Set(),members=[];
      for(const record of records){
        if(!record||typeof record.id!=='string'||seen.has(record.id))continue;
        seen.add(record.id);
        const result=smartMatch(record,collection,contextFor(record));
        if(result.matched)members.push({id:record.id,item:record,reasons:result.reasons});
      }
      return members;
    }
    function smartExplain(collection){
      if(!collection||!Array.isArray(collection.rules))return '';
      return collection.rules.map(r=>smartEvaluateRule({},r).reason)
        .join(collection.mode==='all'?' AND ':' OR ');
    }
    function smartParseBackup(raw){
      if(typeof raw!=='string'||raw.length>SMART_BACKUP_LIMIT)
        throw new Error('Collection backup exceeds 100 KB');
      let value;
      try{value=JSON.parse(raw);}catch{throw new Error('Collection backup is not JSON');}
      if(!value||value.schema!==SMART_COLLECTIONS_SCHEMA||!Array.isArray(value.collections)||
        value.collections.length>SMART_COLLECTION_LIMIT)
        throw new Error('Invalid Smart Collections backup format');
      const records=[],ids=new Set(),names=new Set();
      for(const item of value.collections){
        const parsed=smartValidateCollection(item);
        if(!parsed||ids.has(parsed.id)||names.has(smartText(parsed.name)))
          throw new Error('Invalid, duplicate, or conflicting Smart Collection');
        ids.add(parsed.id);names.add(smartText(parsed.name));records.push(parsed);
      }
      return records;
    }
    function smartExportBackup(collections){
      if(!Array.isArray(collections)||collections.length>SMART_COLLECTION_LIMIT)
        throw new Error('Too many Smart Collections to export');
      const raw=JSON.stringify({schema:SMART_COLLECTIONS_SCHEMA,collections});
      smartParseBackup(raw);
      return raw;
    }
    return {SMART_COLLECTIONS_SCHEMA,SMART_COLLECTION_LIMIT,SMART_RULE_LIMIT,
      SMART_BACKUP_LIMIT,SMART_FIELDS,SMART_TYPES,SMART_BUILTINS,smartText,smartDate,
      smartMimeType,smartRuleValid,smartValidateCollection,smartEvaluateRule,
      smartMatch,smartMembers,smartExplain,smartParseBackup,smartExportBackup};
  })();
  /* GENERATED SMART COLLECTIONS END */
  /* GENERATED MEMORY LANE START */
  const memoryEngine=(()=>{
    const MEMORY_LANE_SCHEMA=1;
    const MEMORY_SOURCES=Object.freeze(['exif','filename','drive-upload','unknown']);
    const MEMORY_SOURCE_LABELS=Object.freeze({
      exif:'EXIF camera date',filename:'Filename-derived date',
      'drive-upload':'Drive added (local date)',unknown:'Date unknown'
    });
    function memoryValidDay(input){
      const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(input||''));
      if(!match)return '';
      const y=+match[1],m=+match[2],d=+match[3];
      if(y<1900||y>2100||m<1||m>12||d<1||d>31)return '';
      const dt=new Date(Date.UTC(y,m-1,d));
      return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?
        match[0]:'';
    }
    function memoryCaptureDay(value){
      const m=/^(\d{4})[-:/](\d{2})[-:/](\d{2})(?=$|[ T])/.
        exec(typeof value==='string'?value.trim():'');
      return m?memoryValidDay(m[1]+'-'+m[2]+'-'+m[3]):'';
    }
    function memoryLocalDriveDay(value){
      if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value))
        return '';
      const parsed=new Date(value);
      if(!Number.isFinite(parsed.getTime()))return '';
      const day=[parsed.getFullYear(),String(parsed.getMonth()+1).padStart(2,'0'),
        String(parsed.getDate()).padStart(2,'0')].join('-');
      return memoryValidDay(day);
    }
    function memoryEvidence(record){
      if(!record||typeof record!=='object')return {day:'',source:'unknown',label:MEMORY_SOURCE_LABELS.unknown,basis:''};
      // Camera and filename calendar dates are intentionally NOT timezone-shifted.
      const exif=memoryCaptureDay(record.exifCapture||record.captureDate);
      if(exif)return {day:exif,source:'exif',label:MEMORY_SOURCE_LABELS.exif,
        basis:record.provenance?.date?.source==='exif'?
          (record.provenance.date.basis||'Manifest!P'):'Manifest!P'};
      const filename=memoryCaptureDay(record.filenameDate);
      if(filename)return {day:filename,source:'filename',label:MEMORY_SOURCE_LABELS.filename,
        basis:record.filenameDateEvidence||'Manifest!J'};
      // Drive creation is an instant, and is converted to the viewing device's
      // local calendar day. It is never presented as the moment a photo was taken.
      const created=memoryLocalDriveDay(record.driveCreatedAt);
      if(created)return {day:created,source:'drive-upload',label:MEMORY_SOURCE_LABELS['drive-upload'],
        basis:'Manifest!H · '+record.driveCreatedAt};
      return {day:'',source:'unknown',label:MEMORY_SOURCE_LABELS.unknown,basis:''};
    }
    function memoryDedupe(items){
      const seen=new Set(),unique=[];
      for(const item of items||[]){
        if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id))continue;
        seen.add(item.id);unique.push(item);
      }
      return unique;
    }
    function memoryMatches(item,selection={},now=new Date()){
      const e=memoryEvidence(item),source=selection.source||'all',key=selection.key||'all';
      if(source!=='all'&&e.source!==source)return false;
      if(key==='all')return true;
      if(key==='unknown')return e.source==='unknown';
      if(key==='today'){
        if(!['exif','filename'].includes(e.source)||!e.day||!Number.isFinite(now.getTime()))return false;
        const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),
          String(now.getDate()).padStart(2,'0')].join('-');
        return +e.day.slice(0,4)<now.getFullYear()&&e.day.slice(5)===today.slice(5);
      }
      if(/^\d{4}-\d{2}$/.test(key))return e.day.startsWith(key+'-');
      return false;
    }
    function memoryBuildTimeline(records,{year='all',source='all',now=new Date()}={}){
      const items=memoryDedupe(records);
      const allYears=new Set(),sourceCounts={exif:0,filename:0,'drive-upload':0,unknown:0};
      const groups=new Map(),unknown=[],today=[];
      for(const item of items){
        const evidence=memoryEvidence(item);
        sourceCounts[evidence.source]++;
        if(evidence.day)allYears.add(evidence.day.slice(0,4));
        if(memoryMatches(item,{key:'today',source},now))today.push({item,evidence});
        if(source!=='all'&&evidence.source!==source)continue;
        if(year!=='all'&&(evidence.day?evidence.day.slice(0,4):'unknown')!==year)continue;
        if(!evidence.day){unknown.push({item,evidence});continue;}
        const key=evidence.day.slice(0,7);
        if(!groups.has(key))groups.set(key,{key,year:key.slice(0,4),month:key.slice(5),
          count:0,sources:{exif:0,filename:0,'drive-upload':0},sample:[]});
        const group=groups.get(key);group.count++;group.sources[evidence.source]++;
        if(group.sample.length<3)group.sample.push({name:item.name||'Untitled media',id:item.id});
      }
      return {
        schema:MEMORY_LANE_SCHEMA,
        years:[...allYears].sort((a,b)=>b.localeCompare(a)),
        sourceCounts,
        months:[...groups.values()].sort((a,b)=>b.key.localeCompare(a.key)),
        unknownCount:unknown.length,
        onThisDay:today.sort((a,b)=>b.evidence.day.localeCompare(a.evidence.day)),
        total:items.length
      };
    }
    function memoryMonthLabel(key){
      const m=/^(\d{4})-(\d{2})$/.exec(key||'');
      if(!m||!memoryValidDay(key+'-01'))return 'Unknown month';
      return new Date(Date.UTC(+m[1],+m[2]-1,1)).
        toLocaleDateString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
    }
    return {MEMORY_LANE_SCHEMA,MEMORY_SOURCES,MEMORY_SOURCE_LABELS,
      memoryValidDay,memoryCaptureDay,memoryLocalDriveDay,memoryEvidence,
      memoryDedupe,memoryMatches,memoryBuildTimeline,memoryMonthLabel};
  })();
  /* GENERATED MEMORY LANE END */
  /* GENERATED VIDEO LIBRARY START */
  const videoLibrary=(()=>{
    const VIDEO_LIBRARY_SCHEMA=1;
    const VIDEO_STORYBOARD_MAX=12*1024*1024;
    const VIDEO_PLAYBACK_MAX=32*1024*1024;
    const VIDEO_STORYBOARD_FRAMES=3;
    const VIDEO_MAX_DIMENSION=3840;
    const VIDEO_MAX_PIXELS=16000000;
    const VIDEO_CATALOG_PAGE=36;
    const VIDEO_EVIDENCE=Object.freeze(['unverified','poster-only','sampled-frames','full-video']);
    function videoMime(item){
      return String(typeof item==='string'?item:item?.mime||'').split(';')[0].toLowerCase().trim();
    }
    function videoFormat(item){
      const mime=videoMime(item);
      return mime==='video/mp4'?'MP4':mime==='video/webm'?'WebM':'Unsupported';
    }
    function videoEligibility(item,{operation='storyboard',canPlay=true}={}){
      const size=Number(item?.size),format=videoFormat(item);
      const limit=operation==='playback'?VIDEO_PLAYBACK_MAX:VIDEO_STORYBOARD_MAX;
      if(format==='Unsupported')return {allowed:false,reason:'This video format is not supported by the in-app player. Open in Drive.',limit};
      if(!Number.isSafeInteger(size)||size<=0)return {allowed:false,reason:'Video size is unknown. Open in Drive rather than downloading without a safe limit.',limit};
      if(size>limit)return {allowed:false,reason:'This video exceeds the '+(limit/1048576)+' MB in-app '+(operation==='playback'?'playback':'storyboard')+' limit. Open in Drive.',limit};
      if(!canPlay)return {allowed:false,reason:'This browser does not support the reported video codec. Open in Drive.',limit};
      return {allowed:true,reason:'',limit};
    }
    const VIDEO_STREAM_MAX=32*1024*1024*1024;
    function videoStreamEligibility(item,{canPlay=true}={}){
      const size=Number(item?.size),format=videoFormat(item);
      // Container types are only an eligibility check, not a guarantee that
      // the embedded browser can decode the actual codec inside the file.
      if(format==='Unsupported'&&!['video/quicktime','video/x-m4v','video/ogg','video/x-matroska'].includes(videoMime(item)))
        return {allowed:false,reason:'This format is not supported by the in-app video stream. Open in Drive.',limit:VIDEO_STREAM_MAX};
      if(!Number.isSafeInteger(size)||size<=0||size>VIDEO_STREAM_MAX)return {allowed:false,
        reason:'The video has an unknown size or exceeds the 32 GiB streaming limit. Open in Drive.',
        limit:VIDEO_STREAM_MAX};
      if(!canPlay)return {allowed:false,
        reason:'The player cannot decode the reported video codec. Open in Drive.',limit:VIDEO_STREAM_MAX};
      return {allowed:true,reason:'',limit:VIDEO_STREAM_MAX};
    }
    function videoValidateSignature(bytes,item){
      const data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes||[]);
      const format=videoFormat(item);
      if(format==='MP4'){
        return data.length>=12 &&
          data[4]===0x66&&data[5]===0x74&&data[6]===0x79&&data[7]===0x70;
      }
      if(format==='WebM'){
        return data.length>=8 &&
          data[0]===0x1a&&data[1]===0x45&&data[2]===0xdf&&data[3]===0xa3;
      }
      return false;
    }
    function videoStoryboardTimes(duration){
      const n=Number(duration);
      if(!Number.isFinite(n)||n<=0||n>12*60*60)throw new Error('Invalid or unavailable video duration');
      // Avoid sampling frame zero, which is frequently a black thumbnail.
      const positions=[0.15,0.5,0.85].map(p=>Math.max(0,Math.min(n-0.04,n*p)));
      return positions.map(x=>Number(x.toFixed(3)));
    }
    function videoEvidence(item,session={}){
      const manifest=String(item?.provenance?.visual?.level||'').toLowerCase();
      const valid=VIDEO_EVIDENCE.includes(manifest)?manifest:'unverified';
      const frameCount=Number.isSafeInteger(session.sampledFrames)?session.sampledFrames:0;
      const local=frameCount>=VIDEO_STORYBOARD_FRAMES?'sampled-frames':
        session.poster===true?'poster-only':'unverified';
      const order=VIDEO_EVIDENCE;
      const level=order.indexOf(valid)>=order.indexOf(local)?valid:local;
      const origin=order.indexOf(valid)>=order.indexOf(local)&&valid!=='unverified'?'manifest':
        local!=='unverified'?'session':'none';
      const titles={
        unverified:'Visual review not verified',
        'poster-only':'Still poster only',
        'sampled-frames':'Sampled video frames',
        'full-video':'Full video visual review documented in Manifest'
      };
      return {level,origin,label:titles[level],
        playback:session.playbackEnded===true?
          'Playback reached the end during this session, not a content review':
          'Playback completion not established',
        audio:'Audio not reviewed. A poster, storyboard, or playback event does not verify audio.'};
    }
    function videoList(records,{filter='all',page=1}={}){
      const seen=new Set(),list=[];
      for(const item of Array.isArray(records)?records:[]){
        if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id)||!videoMime(item).startsWith('video/'))continue;
        seen.add(item.id);
        const evidence=videoEvidence(item).level;
        if(filter==='unverified'&&evidence!=='unverified')continue;
        if(filter==='reviewed'&&evidence==='unverified')continue;
        if(filter==='oversized'&&videoEligibility(item,{operation:'storyboard'}).allowed)continue;
        list.push(item);
      }
      list.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))||a.id.localeCompare(b.id));
      const totalPages=Math.max(1,Math.ceil(list.length/VIDEO_CATALOG_PAGE));
      const current=Math.max(1,Math.min(totalPages,Math.floor(Number(page)||1)));
      return {total:list.length,page:current,pageCount:Math.max(1,Math.ceil(list.length/VIDEO_CATALOG_PAGE)),
        entries:list.slice((current-1)*VIDEO_CATALOG_PAGE,current*VIDEO_CATALOG_PAGE)};
    }
    return {VIDEO_LIBRARY_SCHEMA,VIDEO_STORYBOARD_MAX,VIDEO_PLAYBACK_MAX,
      VIDEO_STORYBOARD_FRAMES,VIDEO_MAX_DIMENSION,VIDEO_MAX_PIXELS,VIDEO_CATALOG_PAGE,
      VIDEO_EVIDENCE,videoMime,videoFormat,videoEligibility,videoValidateSignature,
      videoStoryboardTimes,videoEvidence,videoList,
      VIDEO_STREAM_MAX,videoStreamEligibility};
  })();
  /* GENERATED VIDEO LIBRARY END */
  /* GENERATED COMMAND CENTER START */
  const commandEngine=(()=>{
    const COMMAND_CENTER_SCHEMA=1;
    const COMMAND_VIDEO_LEVELS=Object.freeze(['unverified','poster-only','sampled-frames','full-video']);
    function commandTime(value){
      if(typeof value!=='string'||!value)return null;
      const date=new Date(value);
      return Number.isFinite(date.getTime())?date.toISOString():null;
    }
    function commandSafeCount(value){
      return Number.isSafeInteger(value)&&value>=0?value:0;
    }
    function commandCenter(input={}){
      const connected=input.connected===true;
      const inventory=connected&&Array.isArray(input.inventory)?input.inventory:[];
      const live=connected&&Array.isArray(input.images)?input.images.filter(x=>x&&!x.demo):[];
      const folderCount=commandSafeCount(input.folderCount);
      const syncedFolders=commandSafeCount(input.syncedFolderCount);
      const failedFolders=commandSafeCount(input.failedFolders);
      const fullVerified=connected&&!!commandTime(input.fullVerifiedAt)&&folderCount>0&&
        syncedFolders===folderCount&&failedFolders===0&&!input.discoveryError&&
        !input.scanning&&!input.lastError;
      const idSet=new Set(inventory.map(x=>x?.id).filter(Boolean));
      const liveIDs=new Set(live.map(x=>x.id).filter(Boolean));
      const added=fullVerified?[...liveIDs].filter(id=>!idSet.has(id)).length:null;
      const missing=fullVerified?[...idSet].filter(id=>!liveIDs.has(id)).length:null;
      const levels={unverified:0,'poster-only':0,'sampled-frames':0,'full-video':0};
      let videos=0;
      for(const item of live){
        if(!String(item.mime||'').startsWith('video/'))continue;
        videos++;
        const level=String(item.videoLevel||'unverified');
        levels[COMMAND_VIDEO_LEVELS.includes(level)?level:'unverified']++;
      }
      const expired=connected&&Number.isFinite(input.expiresAt)&&input.expiresAt<=Number(input.now||Date.now());
      const lastError=typeof input.lastError==='string'&&input.lastError.trim()?input.lastError.trim().slice(0,250):'';
      const syncing=connected&&input.scanning===true;
      const health=!connected?'disconnected':expired?'expired':syncing?'checking':
        lastError||failedFolders?'warning':fullVerified?'verified':'snapshot-only';
      const labels={
        disconnected:'Connect Drive to load the private Sheet index.',
        expired:'Google session expired. Reconnect to sync.',
        checking:'Checking Drive. Counts are provisional until verification finishes.',
        warning:'Last sync encountered a problem. Previous verified data is retained.',
        verified:'Full Drive folder verification available for this session.',
        'snapshot-only':'Sheet snapshot loaded. Full Drive comparison not yet verified.'
      };
      return {
        connected,health,label:labels[health],
        snapshot:connected?inventory.length:null,
        gallery:connected?liveIDs.size:null,
        liveVerified:fullVerified,
        added,missing,
        lastSuccessfulSync:commandTime(input.lastSuccessfulSync),
        lastAttempt:commandTime(input.lastAttempt),
        lastChangeCheck:commandTime(input.lastScanAt),
        lastFullVerification:commandTime(input.fullVerifiedAt),
        snapshotLoadedAt:commandTime(input.snapshotLoadedAt),
        failure:lastError,
        reviewPending:connected?commandSafeCount(input.reviewPending):null,
        reviewDeferred:connected?commandSafeCount(input.reviewDeferred):null,
        videos:connected?videos:null,
        video:connected?levels:null,
        previewFailed:connected?commandSafeCount(input.previewFailed):null,
        previewQueue:connected?commandSafeCount(input.previewQueue):null,
        previewActive:connected?commandSafeCount(input.previewActive):null,
        folders:connected?folderCount:null
      };
    }
    const COMMAND_PULSE_SCHEMA=1;
    // Phase 9C uses full-verified Sheet comparisons, never guesses recent Drive events.
    function commandPulse(input={},metrics=commandCenter(input)){
      const connected=metrics.connected===true;
      const verified=metrics.liveVerified===true&&metrics.health!=='expired';
      const ids=new Map();
      if(connected&&Array.isArray(input.images))for(const item of input.images){
        if(item&&!item.demo&&typeof item.id==='string'&&item.id&&!ids.has(item.id))ids.set(item.id,item);
      }
      const total=ids.size;
      let described=0;
      for(const item of ids.values())if(typeof item.description==='string'&&item.description.trim())described++;
      const pending=connected?commandSafeCount(input.reviewPending):null;
      const deferred=connected?commandSafeCount(input.reviewDeferred):null;
      const reviewed=connected?Math.min(total,commandSafeCount(input.reviewReviewed)+commandSafeCount(input.reviewSourceReviewed)):null;
      const folderCount=connected?commandSafeCount(input.folderCount):null;
      const foldersObserved=connected?Math.min(folderCount,commandSafeCount(input.syncedFolderCount)):null;
      const folderFailures=connected?commandSafeCount(input.failedFolders):null;
      const previewFailures=connected?commandSafeCount(input.previewFailed):null;
      const bottlenecks=[];
      if(connected){
        if(folderFailures)bottlenecks.push('Folder scan failures');
        if(metrics.health==='warning'&&!folderFailures)bottlenecks.push('Sync needs attention');
        if(!metrics.liveVerified)bottlenecks.push('Full comparison pending');
        if(pending+deferred)bottlenecks.push('Visual reviews awaiting attention');
        if(previewFailures)bottlenecks.push('Browser preview failures');
      }
      const actions=[];
      const suggest=(id,title,note)=>{if(actions.length<3)actions.push({id,title,note});};
      if(!connected)suggest('connect','Connect Google Drive','Load the private Sheet inventory.');
      else if(metrics.health==='expired')suggest('connect','Reconnect Google','Access expired.');
      else{
        if(!verified&&!input.scanning)suggest('verify','Verify Drive folders','Read-only full folder comparison.');
        if(verified&&(metrics.added>0||metrics.missing>0))suggest('health','Inspect inventory differences','Review verified Sheet-versus-Drive gaps.');
        if(pending+deferred)suggest('reviews','Open review inbox','Review pending and deferred images.');
        if(previewFailures)suggest('gallery','Inspect gallery previews','Review unavailable browser previews.');
        if(!actions.length&&verified)suggest('collections','Explore collections','All available health checks look clear.');
      }
      const kinds={
        'review-save':'Saved a local review','review-reset':'Reset a local review',
        'review-import':'Imported local reviews','review-backup':'Exported a review backup',
        'rename-plan':'Exported a rename proposal','rename-clear':'Cleared rename staging',
        inventory:'Loaded a Sheet inventory','undo-review':'Undid a local review',
        'sheet-write':'Verified an approved Sheet write',
        'sheet-write-unverified':'Sheet write outcome requires checking'
      };
      const activity=connected&&Array.isArray(input.activity)?input.activity.filter(e=>
        e&&typeof e.kind==='string'&&Object.hasOwn(kinds,e.kind)&&
        Number.isSafeInteger(e.at)&&e.at>=0&&e.at<=8640000000000000).slice(0,3).map(e=>({
          title:kinds[e.kind],at:new Date(e.at).toISOString(),
          status:e.status==='undone'?'Undone':e.kind==='sheet-write-unverified'?'Uncertain':'Recorded'
        })):[];
      return {schema:COMMAND_PULSE_SCHEMA,connected,verified,
        total:connected?total:null,described:connected?described:null,
        descriptionCoverage:connected?(total?Math.round(100*described/total):0):null,
        reviewed,reviewCoverage:connected?(total?Math.round(100*reviewed/total):0):null,
        pending,deferred,added:verified?metrics.added:null,missing:verified?metrics.missing:null,
        foldersObserved,folderCount,folderFailures,previewFailures,bottlenecks,actions,activity};
    }
    return {COMMAND_CENTER_SCHEMA,COMMAND_VIDEO_LEVELS,commandTime,commandSafeCount,commandCenter,COMMAND_PULSE_SCHEMA,commandPulse};
  })();
  /* GENERATED COMMAND CENTER END */
  /* GENERATED REVIEW INBOX START */
  const reviewInboxEngine=(()=>{
    const REVIEW_INBOX_SCHEMA = 1;
    const REVIEW_INBOX_MAX_SCAN = 20000;
    const REVIEW_INBOX_PAGE_SIZE = 24;
    const REVIEW_INBOX_NAME_LIMIT = 96;
    const REVIEW_INBOX_FILTERS = Object.freeze(['all','new','pending','deferred','naming']);
    const REVIEW_INBOX_IMAGE_EXTS = Object.freeze(['.jpg','.jpeg','.png','.webp','.gif']);
    
    function reviewInboxText(value){
      return typeof value==='string'?value:'';
    }
    function reviewInboxId(value){
      return typeof value==='string'&&/^[A-Za-z0-9_-]{10,}$/.test(value);
    }
    function reviewInboxExt(name){
      const match=/(\.[a-zA-Z0-9]{1,8})$/.exec(reviewInboxText(name));
      return match?match[1].toLowerCase():'';
    }
    function reviewInboxOpaqueName(value){
      const stem=reviewInboxText(value).replace(/\.[^.]*$/,'').trim();
      return /^(?:img|dsc|image|images|photo|pic|screenshot|rdt|untitled|download|file|gemini_generated_image)(?:[\s_.-]|\d|$)/i.test(stem)||
        /^\d{7,}/.test(stem)||
        (/^[a-z0-9_-]{7,11}$/i.test(stem)&&/\d/.test(stem)&&/[a-z]/i.test(stem))||
        /^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(stem);
    }
    function reviewInboxCleanSegment(input){
      const normalized=reviewInboxText(input).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
        .replace(/[\\/:*?"<>|#\u0000-\u001f\u007f]/g,' ')
        .replace(/[^a-zA-Z0-9 ()'&.,_-]/g,' ')
        .replace(/\s+/g,' ').replace(/^[\s._-]+|[\s._-]+$/g,'');
      return normalized.slice(0,65).trim();
    }
    function reviewInboxSafeFilename(name,existing,folder){
      const next=reviewInboxText(name).trim();
      if(!next||next.length>REVIEW_INBOX_NAME_LIMIT||next!==name||
         /[\\/:*?"<>|\u0000-\u001f\u007f]/.test(next)||
         /[. ]$/.test(next)||next==='.'||next==='..')
        return {ok:false,reason:'Invalid Windows-safe filename.'};
      const ext=reviewInboxExt(next);
      if(!REVIEW_INBOX_IMAGE_EXTS.includes(ext))
        return {ok:false,reason:'Only supported image filename extensions can be previewed.'};
      const stem=next.slice(0,-ext.length);
      if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem))
        return {ok:false,reason:'Reserved Windows device filename.'};
      if(Array.isArray(existing)&&existing.some(item=>
        reviewInboxText(item.folder).toLowerCase()===reviewInboxText(folder).toLowerCase()&&
        reviewInboxText(item.name).toLowerCase()===next.toLowerCase()))
        return {ok:false,reason:'Another file in this folder already has this name.'};
      return {ok:true,reason:'Filename format and same-folder uniqueness checked against the loaded gallery only.'};
    }
    function reviewInboxSuggest(item){
      const stage=reviewInboxText(item.stage),name=reviewInboxText(item.name);
      if(!['reviewed','source-reviewed'].includes(stage))
        return {name:'',reason:'Visual review required before suggesting a filename.'};
      if(!reviewInboxText(item.mime).startsWith('image/'))
        return {name:'',reason:'This first phase suggests filenames for images only.'};
      if(!reviewInboxText(item.folder).startsWith('Memes/'))
        return {name:'',reason:'Personal photo names require verified capture evidence or a manual title.'};
      if(!reviewInboxOpaqueName(name))
        return {name:'',reason:'Current filename is already descriptive; no change suggested.'};
      if(!reviewInboxText(item.description).trim())
        return {name:'',reason:'No reviewed visual description available.'};
      const ext=reviewInboxExt(name);
      if(!REVIEW_INBOX_IMAGE_EXTS.includes(ext))
        return {name:'',reason:'Format needs a manual filename review.'};
      const tags=reviewInboxText(item.tags).split(',').map(x=>reviewInboxCleanSegment(x))
        .filter(x=>x.length>=2&&x.length<=45);
      // Tags come from user/sheet evidence, not an unseen image or AI upload.
      if(tags.length<2)return {name:'',reason:'At least two meaningful reviewed tags are needed.'};
      const proposed=(tags[0]+' - '+tags[1]).slice(0,REVIEW_INBOX_NAME_LIMIT-ext.length).trim()+ext;
      if(proposed.toLowerCase()===name.toLowerCase())
        return {name:'',reason:'Current filename already matches the tag suggestion.'};
      return {name:proposed,reason:'Heuristic preview from existing reviewed tags only; verify against image before approval.'};
    }
    function reviewInboxEntries(records,{limit=REVIEW_INBOX_MAX_SCAN}={}){
      const bounded=Math.max(0,Math.min(REVIEW_INBOX_MAX_SCAN,Number.isSafeInteger(limit)?limit:REVIEW_INBOX_MAX_SCAN));
      const seen=new Set(),items=[];
      const list=Array.isArray(records)?records:[];
      for(let index=0;index<Math.min(list.length,bounded);index++){
        const original=list[index];
        if(!original||original.demo||!reviewInboxId(original.id)||seen.has(original.id))continue;
        seen.add(original.id);
        const item={...original};
        const stage=reviewInboxText(item.stage);
        const suggestion=reviewInboxSuggest(item);
        let bucket='';
        if(item.newInDrive===true)bucket='new';
        else if(stage==='deferred')bucket='deferred';
        else if(stage==='pending'||stage==='draft'||!stage)bucket='pending';
        else if(suggestion.name)bucket='naming';
        if(!bucket)continue;
        items.push({
          id:item.id,name:reviewInboxText(item.name),folder:reviewInboxText(item.folder),
          mime:reviewInboxText(item.mime),stage,bucket,newInDrive:!!item.newInDrive,
          description:reviewInboxText(item.description),tags:reviewInboxText(item.tags),
          evidence:reviewInboxText(item.analysisMethod),suggestion:suggestion.name,
          suggestionReason:suggestion.reason,manifestRow:Number.isSafeInteger(item.manifestRow)?item.manifestRow:null
        });
      }
      const rank={new:0,pending:1,deferred:2,naming:3};
      items.sort((a,b)=>rank[a.bucket]-rank[b.bucket]||a.folder.localeCompare(b.folder)||
        a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
      const counts={all:items.length,new:0,pending:0,deferred:0,naming:0};
      for(const x of items)counts[x.bucket]++;
      return {schema:REVIEW_INBOX_SCHEMA,scanned:Math.min(list.length,bounded),
        truncated:list.length>bounded,counts,items};
    }
    function reviewInboxPage(inbox,{filter='all',page=1,pageSize=REVIEW_INBOX_PAGE_SIZE}={}){
      const safeFilter=REVIEW_INBOX_FILTERS.includes(filter)?filter:'all';
      const size=Math.max(1,Math.min(REVIEW_INBOX_PAGE_SIZE,Number.isSafeInteger(pageSize)?pageSize:REVIEW_INBOX_PAGE_SIZE));
      const rows=(inbox?.items||[]).filter(x=>safeFilter==='all'||x.bucket===safeFilter);
      const pages=Math.max(1,Math.ceil(rows.length/size));
      const number=Math.max(1,Math.min(pages,Number.isSafeInteger(page)?page:1));
      return {filter:safeFilter,page:number,pages,total:rows.length,items:rows.slice((number-1)*size,number*size)};
    }
    function reviewInboxFilenamePreview(entry,candidate,allFiles){
      if(!entry||!reviewInboxId(entry.id))
        return {kind:'preview-only',ok:false,reason:'A verified Drive file ID is required.'};
      if(entry.newInDrive&&entry.manifestRow)
        return {kind:'preview-only',ok:false,reason:'Inconsistent indexed/Drive-new evidence.'};
      if(!['reviewed','source-reviewed'].includes(entry.stage))
        return {kind:'preview-only',ok:false,reason:'Visual review must be completed before naming.'};
      const filename=reviewInboxText(candidate);
      if(filename.toLowerCase()===entry.name.toLowerCase())
        return {kind:'preview-only',ok:false,reason:'The filename would not change.'};
      if(reviewInboxExt(filename)!==reviewInboxExt(entry.name))
        return {kind:'preview-only',ok:false,reason:'Changing file extensions is not supported.'};
      const existing=(Array.isArray(allFiles)?allFiles:[]).filter(x=>x.id!==entry.id);
      const check=reviewInboxSafeFilename(filename,existing,entry.folder);
      if(!check.ok)return {kind:'preview-only',ok:false,reason:check.reason};
      return {kind:'preview-only',ok:true,fileId:entry.id,folder:entry.folder,
        previous:entry.name,proposed:filename,manifestRow:entry.manifestRow,
        reason:'Preview only. No Drive rename, Sheet edit, approval or undo transaction has occurred.'};
    }
    // Future opt-in write-back must re-fetch the EXACT Manifest row and compare
    // account, Sheet, Drive ID, and each edited cell before allowing a commit.
    // This compare helper is only a dry-run conflict detector, NOT atomic CAS.
    function reviewInboxConflict(expected,current){
      const keys=['account','sheetId','fileId','row','description','tags','review'];
      if(!expected||!current||!reviewInboxId(expected.fileId)||!Number.isSafeInteger(expected.row)||
        expected.row<2)return {ok:false,reason:'Missing a verified Manifest row identity.'};
      const mismatches=keys.filter(key=>expected[key]!==current[key]);
      return mismatches.length?{ok:false,reason:'Source changed. Refresh and review again.',fields:mismatches}:
        {ok:true,reason:'Dry-run values match. A real write would still need conflict-safe authorization.'};
    }
    return {REVIEW_INBOX_SCHEMA,REVIEW_INBOX_MAX_SCAN,REVIEW_INBOX_PAGE_SIZE,REVIEW_INBOX_FILTERS,reviewInboxId,reviewInboxOpaqueName,reviewInboxCleanSegment,reviewInboxSafeFilename,reviewInboxSuggest,reviewInboxEntries,reviewInboxPage,reviewInboxFilenamePreview,reviewInboxConflict};
  })();
  /* GENERATED REVIEW INBOX END */
  /* GENERATED RENAME DESK START */
  const renameDeskEngine=(()=>{
    const RENAME_DESK_SCHEMA = 'image-vault-rename-plan-v1';
    const RENAME_DESK_MAX_EXPORT = 25;
    const RENAME_DESK_MAX_RECORDS = 1000;
    const RENAME_DESK_EXTENSIONS = Object.freeze(['.mp4','.webm','.mov','.m4v']);
    function renameDeskExtension(name){
      const match=/(\.[a-zA-Z0-9]{2,6})$/.exec(typeof name==='string'?name:'');
      return match?match[1].toLowerCase():'';
    }
    function renameDeskDisplayName(title,original){
      const ext=renameDeskExtension(original);
      if(!RENAME_DESK_EXTENSIONS.includes(ext)||typeof title!=='string')return '';
      const normalized=title.normalize('NFKC').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]/g,' ')
        .replace(/[.·–—]+/g,' - ').replace(/\s+/g,' ')
        .replace(/^[\s._-]+|[\s._-]+$/g,'').trim();
      return normalized?normalized.slice(0,95-ext.length).trim()+ext:'';
    }
    function renameDeskSafeName(candidate,oldName){
      if(typeof candidate!=='string'||candidate.length<5||candidate.length>95||
         candidate.trim()!==candidate||candidate.endsWith('.')||candidate==='.'||candidate==='..'||
         /[\u0000-\u001f\u007f\\/:*?"<>|]/.test(candidate))return {ok:false,reason:'Use a Windows-safe filename (up to 95 characters).'};
      const ext=renameDeskExtension(candidate);
      if(!RENAME_DESK_EXTENSIONS.includes(ext)||ext!==renameDeskExtension(oldName))
        return {ok:false,reason:'Keep the exact original video extension.'};
      if(candidate.toLocaleLowerCase('en-US')===oldName.toLocaleLowerCase('en-US'))
        return {ok:false,reason:'The proposed name matches the current filename.'};
      const stem=candidate.slice(0,-ext.length);
      if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem))return {ok:false,reason:'Reserved Windows device name.'};
      if(!/[a-zA-Z0-9\u00c0-\uffff]/.test(stem))return {ok:false,reason:'Name must contain descriptive text.'};
      return {ok:true,reason:'Filename format is valid.'};
    }
    function renameDeskRow(item,titleInfo,reviewStage,evidence){
      if(!item||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{10,}$/.test(item.id)||
         typeof item.mime!=='string'||!item.mime.startsWith('video/')||item.demo)return null;
      const oldName=String(item.name||'');
      const ext=renameDeskExtension(oldName);
      const eligible=['reviewed','source-reviewed'].includes(reviewStage)&&!item.newInDrive&&
        Number.isSafeInteger(item.manifestRow)&&item.manifestRow>=2&&
        RENAME_DESK_EXTENSIONS.includes(ext);
      const suggested=eligible&&titleInfo?.suggested?renameDeskDisplayName(titleInfo.title,oldName):'';
      return {
        id:item.id,oldName,folder:String(item.folder||''),mime:item.mime,
        manifestRow:Number.isSafeInteger(item.manifestRow)?item.manifestRow:null,
        reviewStage:String(reviewStage||''),evidence:String(evidence||''),
        proposed:suggested,eligible,
        reason:eligible&&suggested?'Suggested from previously indexed review metadata. Verify the video first.':
          eligible?'No automatic suggestion; enter a descriptive name if you want to rename this video.':
          'This video needs verified source evidence and a Manifest row before naming.'
      };
    }
    function renameDeskValidate(row,next,library,otherStaged=[]){
      if(!row||!row.eligible||typeof row.id!=='string')
        return {ok:false,reason:'This record needs a verified review and indexed Manifest row.'};
      const format=renameDeskSafeName(next,row.oldName);
      if(!format.ok)return format;
      const matches=(Array.isArray(library)?library:[]).some(item=>
        item&&item.id!==row.id&&String(item.folder||'').toLocaleLowerCase('en-US')===
          row.folder.toLocaleLowerCase('en-US')&&
        String(item.name||'').toLocaleLowerCase('en-US')===next.toLocaleLowerCase('en-US'));
      if(matches)return {ok:false,reason:'Another file in this folder already has this name.'};
      const stagedClash=(Array.isArray(otherStaged)?otherStaged:[]).some(other=>other.id!==row.id&&
        String(other.folder||'').toLocaleLowerCase('en-US')===row.folder.toLocaleLowerCase('en-US')&&
        String(other.proposed||'').toLocaleLowerCase('en-US')===next.toLocaleLowerCase('en-US'));
      if(stagedClash)return {ok:false,reason:'Another staged rename in this folder uses the same name.'};
      return {ok:true,reason:'Local preview checks passed. Recheck the live Drive file before any rename.'};
    }
    function renameDeskExport(rows,selected,library,{account,sheetId}={}){
      if(typeof account!=='string'||!account||typeof sheetId!=='string'||!sheetId)
        throw new Error('Connect a verified Drive account and Sheet before exporting.');
      const selectedSet=selected instanceof Set?selected:new Set();
      if(selectedSet.size===0||selectedSet.size>RENAME_DESK_MAX_EXPORT)
        throw new Error('Stage 1 to 25 proposals individually before exporting.');
      const all=Array.isArray(rows)?rows:[];
      if(all.length>RENAME_DESK_MAX_RECORDS)throw new Error('Rename catalog is too large.');
      const byId=new Map(all.filter(r=>r?.id).map(r=>[r.id,r]));
      if(byId.size!==all.filter(r=>r?.id).length)throw new Error('Duplicate Drive IDs in rename catalog.');
      const staged=[];
      for(const id of selectedSet){
        const row=byId.get(id);
        if(!row)throw new Error('A staged record is no longer in the current catalog. Refresh.');
        const live=(Array.isArray(library)?library:[]).find(x=>x?.id===id);
        if(!live||live.name!==row.oldName||live.folder!==row.folder||live.mime!==row.mime||
           live.manifestRow!==row.manifestRow)
          throw new Error('Source metadata has changed. Reconnect/sync and review the proposal.');
        const check=renameDeskValidate(row,row.proposed,library,staged);
        if(!check.ok)throw new Error(row.oldName+': '+check.reason);
        staged.push(row);
      }
      const entries=staged.map(row=>({
        driveId:row.id,manifestRow:row.manifestRow,folder:row.folder,mime:row.mime,
        expectedName:row.oldName,proposedName:row.proposed,
        evidence:row.evidence,reviewStage:row.reviewStage,
        undo:{expectedCurrentName:row.proposed,restoreName:row.oldName}
      }));
      return {schema:RENAME_DESK_SCHEMA,kind:'approval-review-only',status:'unapplied',
        sourceAccount:account,sourceSheetId:sheetId,
        generatedAt:new Date().toISOString(),
        warning:'No Drive files or Sheet cells were modified. Live metadata and authorization must be rechecked before each approved write or undo.',
        entries};
    }
    return {RENAME_DESK_SCHEMA,RENAME_DESK_MAX_EXPORT,renameDeskExtension,renameDeskDisplayName,renameDeskSafeName,renameDeskRow,renameDeskValidate,renameDeskExport};
  })();
  /* GENERATED RENAME DESK END */
  /* GENERATED SIMILARITY LAB START */
  const similarityEngine=(()=>{
    const SIMILARITY_MAX_SCAN=20000;
    const SIMILARITY_MAX_GROUPS=120;
    const SIMILARITY_MAX_LOCAL_FILES=24;
    const SIMILARITY_MAX_FILE_BYTES=15*1024*1024;
    const SIMILARITY_MAX_TOTAL_BYTES=96*1024*1024;
    const SIMILARITY_MAX_PIXELS=40*1000*1000;
    const SIMILARITY_NEAR_DISTANCE=5;
    function similarityName(value){
      return String(value||'').normalize('NFKC').trim().toLowerCase();
    }
    function similarityCandidates(records,{maxScan=SIMILARITY_MAX_SCAN,maxGroups=SIMILARITY_MAX_GROUPS}={}){
      const limit=Math.max(0,Math.min(SIMILARITY_MAX_SCAN,Math.floor(Number(maxScan)||0)));
      const cap=Math.max(0,Math.min(SIMILARITY_MAX_GROUPS,Math.floor(Number(maxGroups)||0)));
      const input=Array.isArray(records)?records:[];
      const seen=new Set(),groups=new Map();
      let scanned=0,eligible=0;
      for(const item of input){
        if(scanned>=limit)break;
        scanned++;
        if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id))continue;
        seen.add(item.id);
        if(!String(item.mime||'').startsWith('image/')||item.demo)continue;
        const size=Number(item.size),name=similarityName(item.name);
        if(!Number.isSafeInteger(size)||size<=0||!name)continue;
        eligible++;
        // A metadata lead is never an exact content duplicate.
        const key=size+'|'+name;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(item);
      }
      const leads=[...groups.values()].filter(g=>g.length>=2).map(members=>({
        kind:'metadata-lead',name:members[0].name,size:Number(members[0].size),
        members:members.slice().sort((a,b)=>String(a.folder||'').localeCompare(String(b.folder||''))||a.id.localeCompare(b.id)),
        crossFolder:new Set(members.map(x=>String(x.folder||''))).size>1,
        evidence:'Matching filename and byte size. Image contents have not been compared.'
      })).sort((a,b)=>Number(b.crossFolder)-Number(a.crossFolder)||b.members.length-a.members.length||
        a.name.localeCompare(b.name));
      return {groups:leads.slice(0,cap),totalGroups:leads.length,scanned,eligible,
        limited:input.length>scanned||leads.length>cap};
    }
    function similarityHamming(a,b){
      if(!/^[0-9a-f]{16}$/i.test(String(a||''))||!/^[0-9a-f]{16}$/i.test(String(b||'')))return null;
      let count=0;
      for(let i=0;i<16;i++){
        let x=parseInt(a[i],16)^parseInt(b[i],16);
        while(x){count++;x&=x-1;}
      }
      return count;
    }
    function similarityDHash(pixels){
      if(!pixels||pixels.width!==9||pixels.height!==8||!pixels.data||pixels.data.length!==9*8*4)
        throw new Error('A 9×8 RGBA image is required for perceptual hashing');
      let bits='';
      const grayscale=(x,y)=>{
        const idx=(y*9+x)*4;
        const alpha=pixels.data[idx+3]/255;
        // Transparent image edges are composited on a neutral white background.
        return (pixels.data[idx]*0.299+pixels.data[idx+1]*0.587+
          pixels.data[idx+2]*0.114)*alpha+255*(1-alpha);
      };
      for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits+=grayscale(x,y)>grayscale(x+1,y)?'1':'0';
      let hex='';
      for(let i=0;i<64;i+=4)hex+=parseInt(bits.slice(i,i+4),2).toString(16);
      return hex;
    }
    function similarityLocalPairs(records,{nearDistance=SIMILARITY_NEAR_DISTANCE}={}){
      const items=Array.isArray(records)?records.slice(0,SIMILARITY_MAX_LOCAL_FILES):[];
      const threshold=Math.max(0,Math.min(10,Number(nearDistance)||0));
      const pairs=[];
      for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
        const a=items[i],b=items[j];
        if(!a||!b)continue;
        const exact=/^[0-9a-f]{64}$/i.test(String(a.sha256||''))&&
          String(a.sha256).toLowerCase()===String(b.sha256||'').toLowerCase();
        const distance=similarityHamming(a.dhash,b.dhash);
        if(exact){
          pairs.push({a,b,kind:'exact-sha256',distance,description:'Identical SHA-256 of locally chosen files'});
        }else if(distance!==null&&distance<=threshold){
          pairs.push({a,b,kind:'perceptual-near',distance,
            description:'Similar 64-bit dHash preview. This is NOT evidence of identical files.'});
        }
      }
      pairs.sort((x,y)=>Number(y.kind==='exact-sha256')-Number(x.kind==='exact-sha256')||
        (x.distance??65)-(y.distance??65)||x.a.name.localeCompare(y.a.name));
      return pairs;
    }
    function similarityValidateFiles(files){
      const entries=Array.from(files||[]);
      if(entries.length>SIMILARITY_MAX_LOCAL_FILES)
        throw new Error('Choose at most '+SIMILARITY_MAX_LOCAL_FILES+' files');
      let total=0;
      for(const file of entries){
        if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))
          throw new Error('Only JPEG, PNG or WebP images are supported for local comparison');
        if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>SIMILARITY_MAX_FILE_BYTES)
          throw new Error('Every file must be 1 byte to 15 MB');
        total+=file.size;
        if(total>SIMILARITY_MAX_TOTAL_BYTES)throw new Error('Choose at most 96 MB total');
      }
      return entries;
    }
    const SIMILARITY_DRIVE_BATCH=25;
    const SIMILARITY_DRIVE_MAX_FILE_BYTES=8*1024*1024;
    const SIMILARITY_DRIVE_MAX_BATCH_BYTES=48*1024*1024;
    function similarityHashValid(value,length){
      return typeof value==='string'&&new RegExp('^[0-9a-f]{'+length+'}$','i').test(value);
    }
    function similarityFingerprintAudit(records,{maxScan=SIMILARITY_MAX_SCAN,maxGroups=SIMILARITY_MAX_GROUPS}={}){
      const input=Array.isArray(records)?records:[];
      const scanLimit=Math.max(0,Math.min(SIMILARITY_MAX_SCAN,Math.floor(Number(maxScan)||0)));
      const groupLimit=Math.max(0,Math.min(SIMILARITY_MAX_GROUPS,Math.floor(Number(maxGroups)||0)));
      const seen=new Set(),shaGroups=new Map(),pHashGroups=new Map();
      let scanned=0,eligible=0,shaCount=0,manifestSHA=0,sessionSHA=0,pHashCount=0,sessionDHash=0;
      let invalidSHA=0,invalidPHash=0;
      for(const item of input){
        if(scanned>=scanLimit)break;
        scanned++;
        if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id))continue;
        seen.add(item.id);
        if(item.demo||!String(item.mime||'').startsWith('image/'))continue;
        eligible++;
        const original=String(item.manifestSHA||'').trim();
        const session=String(item.sessionSHA||'').trim();
        const sha=similarityHashValid(session,64)?session.toLowerCase():
          similarityHashValid(original,64)?original.toLowerCase():'';
        if(original&&!similarityHashValid(original,64))invalidSHA++;
        if(sha){
          shaCount++;
          if(similarityHashValid(original,64))manifestSHA++;
          if(similarityHashValid(session,64))sessionSHA++;
          if(!shaGroups.has(sha))shaGroups.set(sha,[]);
          shaGroups.get(sha).push({...item,hashOrigin:similarityHashValid(session,64)?'live-session':'manifest'});
        }
        const pHash=String(item.manifestPHash||'').trim();
        if(pHash&&!similarityHashValid(pHash,16))invalidPHash++;
        if(similarityHashValid(pHash,16)){
          pHashCount++;
          const key=pHash.toLowerCase();
          if(!pHashGroups.has(key))pHashGroups.set(key,[]);
          pHashGroups.get(key).push(item);
        }
        if(similarityHashValid(item.sessionDHash,16))sessionDHash++;
      }
      const rank=groups=>[...groups.values()].filter(members=>members.length>1).map(members=>({
        members:members.slice(0,12),
        count:members.length,
        crossFolder:new Set(members.map(x=>String(x.folder||''))).size>1
      })).sort((a,b)=>b.count-a.count||Number(b.crossFolder)-Number(a.crossFolder)||
        String(a.members[0].id).localeCompare(String(b.members[0].id)));
      const exact=rank(shaGroups),visual=rank(pHashGroups);
      return {scanned,eligible,shaCount,missingSHA:eligible-shaCount,manifestSHA,sessionSHA,
        pHashCount,sessionDHash,invalidSHA,invalidPHash,
        exactGroups:exact.slice(0,groupLimit),visualGroups:visual.slice(0,groupLimit),
        totalExactGroups:exact.length,totalVisualGroups:visual.length,
        limited:scanned<input.length||exact.length>groupLimit||visual.length>groupLimit};
    }
    function similarityDriveBatchCandidates(records,completed=new Map(),errors=new Map()){
      const input=Array.isArray(records)?records:[];
      const done=completed instanceof Map?completed:new Map();
      const failed=errors instanceof Map?errors:new Map();
      const files=[],seen=new Set();
      let bytes=0,unsupported=0,oversized=0;
      for(const item of input.slice(0,SIMILARITY_MAX_SCAN)){
        if(!item||typeof item.id!=='string'||!item.id||seen.has(item.id))continue;
        seen.add(item.id);
        if(item.demo||!String(item.mime||'').startsWith('image/'))continue;
        if(similarityHashValid(String(item.manifestSHA||'').trim(),64)||done.has(item.id)||failed.has(item.id))continue;
        if(!['image/jpeg','image/png','image/webp'].includes(item.mime)){unsupported++;continue;}
        const size=Number(item.size);
        if(!Number.isSafeInteger(size)||size<=0||size>SIMILARITY_DRIVE_MAX_FILE_BYTES){oversized++;continue;}
        if(files.length>=SIMILARITY_DRIVE_BATCH)continue;
        if(bytes+size>SIMILARITY_DRIVE_MAX_BATCH_BYTES)continue;
        files.push(item);bytes+=size;
      }
      return {files,bytes,unsupported,oversized,limited:input.length>SIMILARITY_MAX_SCAN};
    }
    return {SIMILARITY_MAX_SCAN,SIMILARITY_MAX_GROUPS,SIMILARITY_MAX_LOCAL_FILES,
      SIMILARITY_MAX_FILE_BYTES,SIMILARITY_MAX_TOTAL_BYTES,SIMILARITY_MAX_PIXELS,
      SIMILARITY_NEAR_DISTANCE,similarityCandidates,similarityHamming,similarityDHash,
      similarityLocalPairs,similarityValidateFiles,SIMILARITY_DRIVE_BATCH,
      SIMILARITY_DRIVE_MAX_FILE_BYTES,SIMILARITY_DRIVE_MAX_BATCH_BYTES,
      similarityHashValid,similarityFingerprintAudit,similarityDriveBatchCandidates};
  })();
  /* GENERATED SIMILARITY LAB END */
  const humanBytes = n => n ? `${(n / 1024 / 1024).toFixed(1)} MB` : 'Unknown size';
  const SCAN_INTERVAL = 15 * 60 * 1000;
  const FULL_SCAN_INTERVAL = 24 * 60 * 60 * 1000;
  const MAX_AMBIGUOUS_LOOKUPS = 25;
  const MAX_DISCOVERED_FOLDERS = 300;
  const MAX_DISCOVERY_DEPTH = 8;
  const MAX_DISCOVERED_MEDIA = 20000;
  const MAX_VIDEO_PREVIEW = 32 * 1024 * 1024;
  const MAX_GIF_PREVIEW = 20 * 1024 * 1024;
  const MAX_POSTER_VIDEO = 12 * 1024 * 1024;
  // Gallery poster auto-generation is lazy, bounded, and never written back.
  // Small video originals can provide a still when Drive has no thumbnail.
  const MAX_AUTO_VIDEO_POSTER = 5 * 1024 * 1024;
  const isGIF = item => (item?.mime||'').toLowerCase()==='image/gif';
  const linkToDrive = item => safeId(item?.id) ? `https://drive.google.com/file/d/${encodeURIComponent(item.id)}/view` : '';
  function readSettings() {
    try {const p = JSON.parse(localStorage.getItem(SHELL_STORAGE) || '{}'); return {clientId:p.clientId || '', sheetId:p.sheetId || ''};}
    catch {return {clientId:'',sheetId:''};}
  }
  function readUpdateRepo() {try {return localStorage.getItem(REPO_STORAGE) || '';} catch {return '';}}
  function readDensity() {
    try{const value=localStorage.getItem(DENSITY_STORAGE);return GALLERY_DENSITIES.includes(value)?value:'comfortable';}
    catch{return 'comfortable';}
  }
  function readPreferences() {
    const defaults={autoLoad:true,batchSize:32,rememberBrowsing:true,autoReconnect:false,theme:'midnight'};
    try{
      const raw=JSON.parse(localStorage.getItem(APP_PREFS_STORAGE)||'{}');
      return {autoLoad:typeof raw.autoLoad==='boolean'?raw.autoLoad:true,
        batchSize:[16,32,48].includes(raw.batchSize)?raw.batchSize:32,
        rememberBrowsing:typeof raw.rememberBrowsing==='boolean'?raw.rememberBrowsing:true,
        autoReconnect:raw.autoReconnect===true,
        theme:VAULT_THEMES.includes(raw.theme)?raw.theme:'midnight'};
    }catch{return defaults;}
  }
  function applyVaultTheme(theme){
    const next=VAULT_THEMES.includes(theme)?theme:'midnight';
    document.documentElement.dataset.theme=next;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=next==='daylight'?'#eef2f8':
      next==='ocean'?'#081726':next==='ember'?'#170f15':
      next==='forest'?'#0b1816':'#0b0c18';
    document.querySelectorAll('button[data-palette]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.palette===next));
    });
  }
  // Only a pointer gesture that starts AND ends on the native dialog backdrop dismisses it.
  // This keeps clicks within dialog padding, selections and drags from closing the editor.
  function isDialogBackdropHit(event,dialog){
    if(event.target!==dialog)return false;
    const box=dialog.getBoundingClientRect();
    return event.clientX<box.left||event.clientX>box.right||
      event.clientY<box.top||event.clientY>box.bottom;
  }
  function dismissBackdropDialog(dialog){
    if(dialog.id==='preferencesDialog')cancelPreferences();
    else if(dialog.id==='imageDialog')closeImage(); // Retains unsaved-review confirmation.
    else if(dialog.id==='shortcutsDialog')commandCloseHelp();
    else if(dialog.id==='reviewInboxPreviewDialog')reviewInboxClosePreview();
    else if(dialog.id==='smartEditorDialog'){state.smartDraft=null;dialog.close();}
    else dialog.close();
  }
  function enableBackdropDismissal(){
    document.querySelectorAll('dialog.dialog').forEach(dialog=>{
      let startedOutside=false;
      dialog.addEventListener('pointerdown',event=>{
        startedOutside=isDialogBackdropHit(event,dialog);
      });
      dialog.addEventListener('click',event=>{
        const clickedOutside=startedOutside&&isDialogBackdropHit(event,dialog);
        startedOutside=false;
        if(!clickedOutside||!dialog.open)return;
        const active=[...document.querySelectorAll('dialog[open]')];
        if(active[active.length-1]===dialog)dismissBackdropDialog(dialog);
      });
      dialog.addEventListener('close',()=>{startedOutside=false;});
    });
  }
  function readAutoBinding(){
    try{
      const r=JSON.parse(localStorage.getItem(AUTO_CONNECT_STORAGE)||'null');
      if(r?.schema!==1||r.clientId!==state.config.clientId||
        r.sheetId!==state.config.sheetId||!safeId(r.accountId))return null;
      return r;
    }catch{return null;}
  }
  function saveAutoBinding(){
    // Desktop OAuth belongs to a separate Google client. Never bind its
    // account to the browser client's silent reconnect grant.
    if(state.authProvider==='desktop')return;
    if(!state.autoReconnect||!state.connected||!safeId(state.driveIdentity))return;
    try{localStorage.setItem(AUTO_CONNECT_STORAGE,JSON.stringify({
      schema:1,clientId:state.config.clientId,sheetId:state.config.sheetId,
      accountId:state.driveIdentity
    }));}catch{
      state.autoReconnectStatus='Automatic reconnect could not be saved in this browser.';
    }
  }
  function clearAutoBinding(){
    try{localStorage.removeItem(AUTO_CONNECT_STORAGE);}catch{}
  }
  function showPreferences(){
    $('prefAutoLoad').checked=state.autoLoad;
    $('prefBatchSize').value=String(state.pageSize);
    $('prefDensity').value=state.density;
    $('prefRememberBrowsing').checked=state.rememberBrowsing;
    $('prefAutoReconnect').checked=!IN_NATIVE_DESKTOP&&state.autoReconnect;
    $('prefAutoReconnect').disabled=IN_NATIVE_DESKTOP;
    $('prefReconnectStatus').textContent=IN_NATIVE_DESKTOP?
      'Windows auto-login is managed under Drive connection → Stay signed in. It uses a Windows-encrypted read-only session and is separate from browser reconnect.':
      state.connected&&safeId(state.driveIdentity)?
      'Current Google account verified. This remembers only its account ID, the OAuth client ID and Sheet ID.':
      'Automatic reconnect starts after your next successful manual connection to a verified Google account.';
    $('prefTheme').value=state.theme;
    applyVaultTheme(state.theme);
    $('preferencesDialog').showModal();
  }
  function cancelPreferences(){
    applyVaultTheme(state.theme);
    if($('preferencesDialog').open)$('preferencesDialog').close();
  }
  function savePreferences(event){
    event.preventDefault();
    const autoLoad=$('prefAutoLoad').checked;
    const batchSize=Number($('prefBatchSize').value);
    const density=$('prefDensity').value;
    const rememberBrowsing=$('prefRememberBrowsing').checked;
    const autoReconnect=!IN_NATIVE_DESKTOP&&$('prefAutoReconnect').checked;
    const theme=$('prefTheme').value;
    if(![16,32,48].includes(batchSize)||!GALLERY_DENSITIES.includes(density)||
      !VAULT_THEMES.includes(theme))return;
    const shown=state.renderedCount;
    state.autoLoad=autoLoad;
    state.pageSize=batchSize;
    state.density=density;
    state.rememberBrowsing=rememberBrowsing;
    state.autoReconnect=autoReconnect;
    state.theme=theme;
    applyVaultTheme(theme);
    if(!rememberBrowsing)clearBrowsingPosition();
    state.page=Math.max(1,Math.ceil(shown/batchSize));
    if(!autoReconnect)clearAutoBinding();else saveAutoBinding();
    try{
      localStorage.setItem(APP_PREFS_STORAGE,JSON.stringify({autoLoad,batchSize,rememberBrowsing,autoReconnect,theme}));
      localStorage.setItem(DENSITY_STORAGE,density);
    }catch{alertUser('App preferences could not be saved to this device. They will apply for this session.', 'error');}
    $('preferencesDialog').close();
    if(state.view!=='home'&&state.view!=='health'){
      renderGallery();
      if(rememberBrowsing)scheduleBrowseSave();
    }else if(state.view==='home')renderHome();
  }
  function clearBrowsingPosition(){
    if(state.browseSaveTimer)clearTimeout(state.browseSaveTimer);
    state.browseSaveTimer=null;
    try{localStorage.removeItem(BROWSE_STORAGE);}catch{}
  }
  function browsingView(){return ['all','memes','photos','favorites','review','smart','smart-results','memory','memory-results'].includes(state.view);}
  function saveBrowsingPosition(){
    if(state.browseSaveTimer)clearTimeout(state.browseSaveTimer);
    state.browseSaveTimer=null;
    if(!state.connected||!state.rememberBrowsing||!state.driveIdentity||!browsingView())return;
    const position={
      schema:1,account:state.driveIdentity,sheetId:state.config.sheetId,savedAt:Date.now(),
      view:state.view,smartCollectionId:state.smartCollectionId,
      memoryYear:state.memoryYear,memorySource:state.memorySource,memorySelection:state.memorySelection,
      folder:state.folder,search:state.search.slice(0,200),
      sort:state.sort,mediaType:state.mediaType,layout:state.layout,
      page:Math.max(1,Math.min(20,state.page)),
      scrollY:Math.max(0,Math.min(100000,Math.floor(window.scrollY||window.pageYOffset||0)))
    };
    try{localStorage.setItem(BROWSE_STORAGE,JSON.stringify(position));}catch{}
  }
  function scheduleBrowseSave(){
    if(!state.connected||!state.rememberBrowsing||!browsingView())return;
    if(state.browseSaveTimer)clearTimeout(state.browseSaveTimer);
    state.browseSaveTimer=setTimeout(saveBrowsingPosition,350);
  }
  function restoreBrowsingPosition(){
    if(!state.rememberBrowsing||!state.driveIdentity)return false;
    let saved;
    try{saved=JSON.parse(localStorage.getItem(BROWSE_STORAGE)||'null');}catch{return false;}
    if(!saved||saved.schema!==1||saved.account!==state.driveIdentity||
       saved.sheetId!==state.config.sheetId||!['all','memes','photos','favorites','review','smart','smart-results','memory','memory-results'].includes(saved.view)||
       !Number.isFinite(saved.savedAt)||saved.savedAt>Date.now()+60000||
       Date.now()-saved.savedAt>30*24*60*60*1000)return false;
    state.smartCollectionId=typeof saved.smartCollectionId==='string'&&allSmartCollections().some(x=>x.id===saved.smartCollectionId)?saved.smartCollectionId:'';
    state.memoryYear=typeof saved.memoryYear==='string'&&/^(all|\d{4})$/.test(saved.memoryYear)?saved.memoryYear:'all';
    state.memorySource=['all',...memoryEngine.MEMORY_SOURCES].includes(saved.memorySource)?saved.memorySource:'all';
    const savedKey=saved.memorySelection?.key;
    state.memorySelection={key:typeof savedKey==='string'&&/^(today|unknown|\d{4}-\d{2})$/.test(savedKey)?savedKey:'all',
      source:['all',...memoryEngine.MEMORY_SOURCES].includes(saved.memorySelection?.source)?saved.memorySelection.source:'all'};
    state.view=saved.view==='smart-results'&&!state.smartCollectionId?'smart':
      saved.view==='memory-results'&&state.memorySelection.key==='all'?'memory':saved.view;
    state.folder=typeof saved.folder==='string'&&(saved.folder==='all'||state.folders.some(f=>f.path===saved.folder))?saved.folder:'all';
    state.search=typeof saved.search==='string'?saved.search.slice(0,200):'';
    state.sort=['name','date-desc','date-asc','review'].includes(saved.sort)?saved.sort:'name';
    state.mediaType=['all','image','video','pdf'].includes(saved.mediaType)?saved.mediaType:'all';
    state.layout=['grid','list'].includes(saved.layout)?saved.layout:'grid';
    state.page=Number.isInteger(saved.page)?Math.max(1,Math.min(20,saved.page)):1;
    state.resumeScrollY=Number.isFinite(saved.scrollY)?Math.max(0,Math.min(100000,saved.scrollY)):0;
    $('searchInput').value=state.search;
    $('sortSelect').value=state.sort;
    $('mediaTypeSelect').value=state.mediaType;
    return true;
  }
  function finishBrowsingRestore(){
    if(state.resumeScrollY===null)return;
    const y=state.resumeScrollY;
    state.resumeScrollY=null;
    setTimeout(()=>window.scrollTo({top:y,behavior:'instant'}),80);
  }
  function updateScrollControls(){
    const active=state.connected&&browsingView()&&(window.scrollY||window.pageYOffset||0)>650;
    $('backToTop').classList.toggle('hidden',!active);
  }

  function reviewStorageKey(){
    if(!state.driveIdentity||!state.config.sheetId)return '';
    return REVIEW_STORAGE+'-'+state.driveIdentity+'-'+state.config.sheetId;
  }
  function activityContext(){
    return state.driveIdentity&&state.config.sheetId?
      {account:state.driveIdentity,sheetId:state.config.sheetId}:null;
  }
  function activityStorageKey(){
    const ctx=activityContext();
    return ctx?'jack-vault-private-activity-v1-'+ctx.account+'-'+ctx.sheetId:'';
  }
  function loadActivityHistory(){
    state.activityHistory=null;state.activityError='';
    const ctx=activityContext(),key=activityStorageKey();
    if(!ctx||!key){
      state.activityError='Account identity unavailable; activity history is disabled for this session.';
      return;
    }
    try{
      state.activityHistory=activityLedger.activityParse(localStorage.getItem(key),ctx);
    }catch(err){
      // Never overwrite a damaged or mismatched journal. The user can export
      // the raw storage through browser tools before explicitly clearing it.
      state.activityError=err.message||'Local activity history is unavailable.';
    }
  }
  function storeActivityHistory(history){
    const key=activityStorageKey(),ctx=activityContext();
    if(!state.connected||!key||!ctx||!history)
      throw new Error('Connect the correct Drive account to manage activity.');
    const serialized=JSON.stringify(history);
    if(serialized.length>activityLedger.ACTIVITY_MAX_BYTES)
      throw new Error('Activity history is too large to save.');
    localStorage.setItem(key,serialized);
    state.activityHistory=history;
    state.activityError='';
  }
  function logActivity(kind,{fileId='',count=0,before,after,sheetChange,driveChange}={}){
    const ctx=activityContext();
    if(!ctx||!state.activityHistory)return false;
    const entry={id:crypto.randomUUID(),at:Date.now(),kind,status:'complete',
      fileId:String(fileId||''),count};
    if(before!==undefined)entry.before=before;
    if(after!==undefined)entry.after=after;
    if(sheetChange!==undefined)entry.sheetChange=sheetChange;
    if(driveChange!==undefined)entry.driveChange=driveChange;
    try{
      storeActivityHistory(activityLedger.activityAppend(state.activityHistory,entry,ctx));
      if(state.view==='activity')renderActivity();
      return true;
    }catch(err){
      state.activityError='Activity could not be saved on this device: '+(err.message||'Storage unavailable.');
      if(state.view==='activity')renderActivity();
      return false;
    }
  }
  function validateReviewEntry(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const description=value.description, tags=value.tags, status=value.status;
    if(typeof description!=='string'||description.length>2000||
       typeof tags!=='string'||tags.length>400||
       !['draft','deferred','reviewed'].includes(status))return null;
    if(status==='reviewed'&&!description.trim())return null;
    if(!Number.isFinite(value.updatedAt)||value.updatedAt<0||value.updatedAt>Date.now()+60000)return null;
    return {description,tags,status,updatedAt:value.updatedAt};
  }
  function parseReviewBackup(raw){
    if(typeof raw!=='string'||raw.length>MAX_REVIEW_BYTES)throw new Error('Review backup is too large.');
    let data;
    try{data=JSON.parse(raw);}catch{throw new Error('Review backup is not valid JSON.');}
    if(!data||data.schema!==1||data.account!==state.driveIdentity||
       data.sheetId!==state.config.sheetId||!Array.isArray(data.items)||
       data.items.length>MAX_REVIEW_ITEMS)throw new Error('This review backup is not for the current Drive account and inventory.');
    const next=new Map();
    for(const pair of data.items){
      if(!Array.isArray(pair)||pair.length!==2||!safeId(pair[0])||next.has(pair[0]))
        throw new Error('Review backup contains invalid or duplicate file identifiers.');
      const validated=validateReviewEntry(pair[1]);
      if(!validated)throw new Error('Review backup contains an invalid review record.');
      next.set(pair[0],validated);
    }
    return next;
  }
  function reviewPayload(map){
    return JSON.stringify({schema:1,account:state.driveIdentity,
      sheetId:state.config.sheetId,exportedAt:new Date().toISOString(),items:[...map]});
  }
  function loadReviewNotes(){
    state.reviewEdits=new Map();
    const key=reviewStorageKey();
    if(!key)return;
    try{
      const raw=localStorage.getItem(key);
      if(raw)state.reviewEdits=parseReviewBackup(raw);
      return null;
    }catch(error){
      return 'Saved reviews could not be read: '+error.message+'. Review storage was left unchanged.';
    }
  }
  function writeReviewNotes(next){
    const key=reviewStorageKey();
    if(!key)throw new Error('Connect to Google Drive before saving reviews.');
    const payload=reviewPayload(next);
    if(next.size>MAX_REVIEW_ITEMS||payload.length>MAX_REVIEW_BYTES)
      throw new Error('Review storage is full. Export a backup before making further changes.');
    try{localStorage.setItem(key,payload);}
    catch{throw new Error('Browser storage is unavailable or full. Export your review backup.');}
    state.reviewEdits=next;
  }
  function effectiveDescription(item){
    const note=state.reviewEdits.get(item.id);
    return note?note.description:item.description||'';
  }
  function effectiveTags(item){
    const note=state.reviewEdits.get(item.id);
    return note?note.tags:item.tags||'';
  }
  function reviewStage(item){
    const note=state.reviewEdits.get(item.id);
    if(note?.status==='reviewed'&&effectiveDescription(item).trim())return 'reviewed';
    if(note?.status==='deferred')return 'deferred';
    if(note?.status==='draft')return 'pending';
    const status=String(item.review||'').toLowerCase();
    const method=String(item.analysisMethod||'').toLowerCase();
    // A description, EXIF date or filename alone is not proof of inspection.
    if(!effectiveDescription(item).trim()||item.newInDrive||
       /(?:needs review|not reviewed|unreviewed|awaiting review|pending review)/.test(status)||
       /(?:^review blocked|not visually inspected|sensitive non-meme pdf)/.test(status)||
       /not visually (?:verified|reviewed|inspected)/.test(status))
      return 'pending';
    const statusVisual=/(?:visually verified|visually reviewed|visually inspected|visual review:|video preview (?:frame inspected|reviewed)|renamed.*verified|reviewed by|review complete|verified by|approved|^verified\b|^reviewed\b|direct original drive still(?:[- ]image)? (?:verification|visual verification|inspected|verified)|animated gif checked against original)/.test(status);
    // A missing EXIF capture date is not a missing visual review.
    // Manifest column AC supplies independent image/preview evidence.
    const methodVisual=/(?:actual pixels inspected|actual pixels;|original image .*visually inspected|original image pixels inspected|original image inspected|direct inspection of original pixels|original drive video sampled|preview frames decoded|original drive mp4 previewed|chatgpt visual inspection|sampled animation frames)/.test(method);
    return statusVisual||methodVisual?'source-reviewed':'pending';
  }
  function reviewCounts(){
    const counts={pending:0,deferred:0,reviewed:0,'source-reviewed':0};
    for(const item of state.images){
      if(!item.demo)counts[reviewStage(item)]++;
    }
    return counts;
  }
  function updateReviewCounts(){
    const counts=reviewCounts();
    $('reviewCount').textContent=state.connected?format(counts.pending+counts.deferred):'—';
    return counts;
  }
  function refreshReviewPresentation(){
    updateReviewCounts();
    if(state.view==='home')renderHome();
    else if(state.view==='review-inbox')reviewInboxRender();
    else if(state.view!=='health')renderGallery();
  }
  function saveCurrentReview(status,{advance=false}={}){
    const item=state.activeImage;
    if(!item||!state.connected||item.demo)return false;
    const description=$('reviewDescription').value.trim();
    const tags=$('reviewTags').value.trim();
    if(status==='reviewed'&&!description){
      $('reviewEditorStatus').textContent='Add a description before marking this item reviewed.';
      $('reviewDescription').focus();
      return false;
    }
    const nextItem=advance?nextReviewItem(item.id):null;
    const before=state.reviewEdits.get(item.id)||null;
    const next=new Map(state.reviewEdits);
    const after={description,tags,status,updatedAt:Date.now()};
    next.set(item.id,after);
    try{writeReviewNotes(next);}
    catch(error){$('reviewEditorStatus').textContent=error.message;return false;}
    const logged=logActivity('review-save',{fileId:item.id,count:1,before,after});
    state.reviewDirty=false;
    const feedback=(status==='reviewed'?'Reviewed and saved on this device.':
      status==='deferred'?'Moved to Review later.':'Draft saved on this device.')+
      (logged?' Undo is available in Activity & Undo.':' Activity history is unavailable; export a review backup.');
    refreshReviewPresentation();
    if(advance&&nextItem){
      const fresh=state.images.find(x=>x.id===nextItem.id);
      if(fresh)openImage(fresh.id);
    }else if(advance&&state.view==='review'){
      // Keep the current item visible rather than closing its details abruptly.
      populateImageDialog();
      $('reviewEditorStatus').textContent=feedback+' No other item in this review selection.';
    }else populateImageDialog();
    if(!advance)$('reviewEditorStatus').textContent=feedback;
    return true;
  }
  function nextReviewItem(id){
    if(state.view!=='review')return null;
    const queue=filterImages();
    const index=queue.findIndex(item=>item.id===id);
    return queue[index+1]||queue.find(item=>item.id!==id)||null;
  }
  function resetCurrentReview(){
    const item=state.activeImage;
    if(!item||!state.reviewEdits.has(item.id))return;
    const before=state.reviewEdits.get(item.id)||null;
    const next=new Map(state.reviewEdits);next.delete(item.id);
    try{writeReviewNotes(next);}
    catch(error){$('reviewEditorStatus').textContent=error.message;return;}
    const logged=logActivity('review-reset',{fileId:item.id,count:1,before,after:null});
    state.reviewDirty=false;
    refreshReviewPresentation();
    populateImageDialog();
    $('reviewEditorStatus').textContent='Local correction cleared. Original inventory data restored.'+
      (logged?' Undo is available in Activity & Undo.':' Activity history is unavailable.');
  }
  function exportReviewBackup(){
    if(!state.connected||!reviewStorageKey())return;
    const json=reviewPayload(state.reviewEdits);
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='image-vault-reviews-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }

  function parseChatGPTReviewBatch(raw){
    if(typeof raw!=='string'||raw.length>MAX_REVIEW_BYTES)
      throw new Error('Review batch exceeds local size limit.');
    let data;
    try{data=JSON.parse(raw);}catch{throw new Error('Review batch is not valid JSON.');}
    if(!data||data.schema!=='image-vault-review-batch-v1'||!Array.isArray(data.items)||
       !data.items.length||data.items.length>500)
      throw new Error('Expected a review batch containing 1–500 visual reviews.');
    const updates=new Map();
    for(const record of data.items){
      if(!record||!safeId(record.fileId)||typeof record.filename!=='string'||
         record.filename.length>300||typeof record.description!=='string'||
         !record.description.trim()||record.description.length>2000||
         typeof record.tags!=='string'||record.tags.length>400||
         record.status!=='reviewed'||record.reviewMethod!=='direct visual inspection'||
         updates.has(record.fileId))
        throw new Error('Review batch has a duplicate or invalid review entry.');
      updates.set(record.fileId,{
        filename:record.filename,description:record.description.trim(),
        tags:record.tags.trim(),status:'reviewed',updatedAt:Date.now()
      });
    }
    return updates;
  }
  function prepareChatGPTReviewMerge(records){
    const indexed=new Map(state.images.filter(x=>!x.demo).map(x=>[x.id,x]));
    const additions=new Map(),ignored=[];
    for(const [id,record] of records){
      const file=indexed.get(id);
      if(!file||file.name!==record.filename){
        ignored.push(record.filename+' (not found or filename changed)');
        continue;
      }
      if(state.reviewEdits.has(id)){
        ignored.push(record.filename+' (already has a personal review)');
        continue;
      }
      additions.set(id,{description:record.description,tags:record.tags,
        status:'reviewed',updatedAt:record.updatedAt});
    }
    return {additions,ignored};
  }
  async function importChatGPTReviewBatch(file){
    if(!file||!state.connected||!reviewStorageKey())return;
    if(file.size>MAX_REVIEW_BYTES)throw new Error('Review batch exceeds 2.6 MB.');
    const records=parseChatGPTReviewBatch(await file.text());
    const {additions,ignored}=prepareChatGPTReviewMerge(records);
    if(!additions.size)
      throw new Error('No matching unedited files in the current Drive index. Sync Drive or check filenames.');
    if(!confirm('Merge '+additions.size+' visually reviewed descriptions from ChatGPT into this device? '+
        ignored.length+' existing or unmatched records will be skipped. '+
        'Original Drive files, Sheets, and existing reviews will remain unchanged.'))return;
    const next=new Map(state.reviewEdits);
    for(const [id,record] of additions)next.set(id,record);
    writeReviewNotes(next);
    logActivity('review-import',{count:additions.size});
    refreshReviewPresentation();
    alertUser('Merged '+additions.size+' visual reviews from ChatGPT. '+ignored.length+
      ' skipped; previously saved reviews preserved. Originals unchanged.','success');
  }

  async function importReviewBackup(file){
    if(!file||!state.connected)return;
    if(file.size>MAX_REVIEW_BYTES)throw new Error('Review backup exceeds 2.6 MB.');
    const next=parseReviewBackup(await file.text());
    if(!confirm('Replace the '+state.reviewEdits.size+' local review records with '+next.size+
        ' records from this backup? Drive and Sheets will not be changed.'))return;
    writeReviewNotes(next);
    logActivity('review-backup',{count:next.size});
    refreshReviewPresentation();
    alertUser('Imported '+next.size+' review records for this Drive account. Originals unchanged.','success');
  }
  function openNextReviewItem(origin){
    if(!state.connected||state.view!=='review')return;
    const item=state.filtered.find(x=>!x.demo);
    if(item)openImage(item.id,origin||$('reviewStartNext'));
  }
  function startPendingReviewsFromInbox(){
    // This is an explicit local navigation action, not a Sheet approval or a
    // hidden upload. Start an unfiltered pending queue so stale gallery search
    // state cannot hide every item when entering from the Inbox.
    if(!state.connected||!reviewCounts().pending)return;
    state.reviewFilter='pending';
    state.search='';state.sort='name';state.mediaType='all';
    state.activeSavedSearch='';state.page=1;
    $('searchInput').value='';
    $('mediaTypeSelect').value='all';
    displayPage('review');
    openNextReviewItem($('reviewStartNext'));
  }
  function updateReviewQueueAction(){
    if(state.view!=='review')return;
    const count=state.filtered.length;
    const status={pending:'needs attention',deferred:'review later',
      reviewed:'reviewed locally',all:'all statuses'}[state.reviewFilter]||'review';
    const button=$('reviewStartNext');
    button.disabled=!state.connected||count===0;
    button.textContent=state.reviewFilter==='pending'?'Review next pending':'Open first item';
    $('reviewSelectionHint').textContent=state.connected?
      format(count)+' in the current '+status+' selection. Uses your active gallery filters.':
      'Connect Drive to review private media.';
  }
  function renderReviewToolbar(){
    const shown=state.view==='review';
    $('reviewToolbar').classList.toggle('hidden',!shown);
    if(!shown)return;
    const counts=updateReviewCounts();
    $('reviewQueueFilter').value=state.reviewFilter;
    const done=counts.reviewed+counts['source-reviewed'];
    const total=counts.pending+counts.deferred+done;
    $('reviewProgress').textContent=format(done)+' reviewed / '+format(total)+' items';
    $('reviewHelp').textContent=format(counts.pending)+' need visual attention · '+
      format(counts.deferred)+' deferred · '+format(counts.reviewed)+
      ' reviewed locally · '+format(counts['source-reviewed'])+
      ' source-verified. Local reviews do not write to Sheets. Missing EXIF dates and duplicate decisions are tracked separately.';
    const percent=total?Math.round(done*100/total):0;
    $('reviewCoverageLabel').textContent=total?percent+'% confirmed':'No loaded media';
    $('reviewCoverageMeter').setAttribute('aria-valuenow',String(percent));
    $('reviewCoverageFill').style.width=percent+'%';
    $('reviewPendingMetric').textContent=format(counts.pending);
    $('reviewDeferredMetric').textContent=format(counts.deferred);
    $('reviewLocalMetric').textContent=format(counts.reviewed);
    $('reviewSourceMetric').textContent=format(counts['source-reviewed']);
    document.querySelectorAll('[data-review-quick]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.reviewQuick===state.reviewFilter));
    });
  }
  function populateReviewEditor(item){
    const editor=$('reviewForm');
    editor.classList.toggle('hidden',!state.connected||!!item.demo);
    if(!state.connected||item.demo)return;
    const local=state.reviewEdits.get(item.id),status=reviewStage(item);
    $('reviewDescription').value=effectiveDescription(item);
    $('reviewTags').value=effectiveTags(item);
    $('reviewEditorNote').textContent=local?
      'Saved locally · '+status.replace('-',' ')+' · '+new Date(local.updatedAt).toLocaleString():
      'From original spreadsheet · '+status.replace('-',' ')+'. Save to create your own local review.';
    $('reviewEditorStatus').textContent='';
    const index=state.view==='review'?state.filtered.findIndex(x=>x.id===item.id):-1;
    $('reviewPosition').textContent=state.view!=='review'?'':
      index<0?'Saved as '+status.replace('-',' ')+'. This item is outside the current review selection.':
      'Item '+format(index+1)+' of '+format(state.filtered.length)+
      ' in this selection · '+status.replace('-',' ');
    $('reviewDefer').textContent=status==='deferred'?'Keep for later':'Review later';
    $('reviewReset').disabled=!local;
    state.reviewDirty=false;
  }

  /* GENERATED SMART CONTROLLER START */
  function smartStorageKey(){
    return state.driveIdentity&&state.config.sheetId?
      SMART_COLLECTIONS_STORAGE+'-'+state.driveIdentity+'-'+state.config.sheetId:'';
  }
  function allSmartCollections(){
    return [...smartEngine.SMART_BUILTINS,...state.smartCollections];
  }
  function currentSmartCollection(){
    return allSmartCollections().find(x=>x.id===state.smartCollectionId)||null;
  }
  function smartContext(item){
    return {description:effectiveDescription(item),tags:effectiveTags(item),
      favorite:state.favorites.has(item.id)};
  }
  function smartFor(item,collection=currentSmartCollection()){
    return smartEngine.smartMatch(item,collection,smartContext(item));
  }
  function loadSmartCollections(){
    state.smartCollections=[];state.smartCollectionId='';state.smartStorageHealthy=true;
    const key=smartStorageKey();if(!key)return;
    try{
      const raw=localStorage.getItem(key);
      if(raw)state.smartCollections=smartEngine.smartParseBackup(raw);
    }catch(error){
      // Bad local data is never silently overwritten.
      state.smartStorageHealthy=false;
      alertUser('Saved Smart Collections need recovery; original data is preserved: '+error.message,'error');
    }
  }
  function saveSmartCollections(next){
    const key=smartStorageKey();
    if(!key)throw new Error('Connect Drive with a verified account identity first');
    if(!state.smartStorageHealthy)throw new Error('Invalid existing collection data was not overwritten');
    if(!Array.isArray(next)||next.length>smartEngine.SMART_COLLECTION_LIMIT)
      throw new Error('At most '+smartEngine.SMART_COLLECTION_LIMIT+' custom collections');
    const names=new Set(smartEngine.SMART_BUILTINS.map(x=>smartEngine.smartText(x.name)));
    for(const x of next){
      const valid=smartEngine.smartValidateCollection(x);
      if(!valid||names.has(smartEngine.smartText(x.name)))
        throw new Error('Invalid or duplicate collection');
      names.add(smartEngine.smartText(x.name));
    }
    const raw=smartEngine.smartExportBackup(next);
    try{localStorage.setItem(key,raw);}
    catch{throw new Error('Browser storage unavailable; collection rules were not modified');}
    state.smartCollections=next;
  }
  function renderSmartCollections(){
    $('smartCollectionStatus').textContent=state.connected?
      format(state.images.length)+' current media · '+state.smartCollections.length+
        ' custom collections · membership follows Drive changes':
      'Connect Drive to evaluate rules and create private collections.';
    $('smartAddButton').disabled=!state.connected||!smartStorageKey()||!state.smartStorageHealthy;
    $('smartImportButton').disabled=!state.connected||!smartStorageKey()||!state.smartStorageHealthy;
    $('smartExportButton').disabled=!state.connected||!state.smartCollections.length;
    $('smartCollectionCards').innerHTML=allSmartCollections().map(collection=>{
      const count=state.connected?smartEngine.smartMembers(state.images,collection,smartContext).length:0;
      const custom=!collection.id.startsWith('builtin-');
      return '<article class="smart-card"><div class="smart-card-heading"><span aria-hidden="true">✦</span><div><strong>'+
        escapeHTML(collection.name)+'</strong><small>'+format(count)+' files · '+
        (custom?'Custom':'Suggested')+'</small></div></div><p>'+
        escapeHTML(smartEngine.smartExplain(collection))+'</p><div class="smart-card-actions">'+
        '<button type="button" class="btn outline" data-smart-open="'+escapeHTML(collection.id)+'">Browse</button>'+
        (custom?'<button type="button" class="btn quiet" data-smart-edit="'+escapeHTML(collection.id)+'">Edit</button>'+
          '<button type="button" class="btn quiet" data-smart-delete="'+escapeHTML(collection.id)+'">Delete</button>':'')+
        '</div></article>';
    }).join('');
    const grid=$('smartCollectionCards');
    grid.querySelectorAll('[data-smart-open]').forEach(btn=>btn.onclick=()=>{
      state.smartCollectionId=btn.dataset.smartOpen;
      state.search='';state.folder='all';state.mediaType='all';state.page=1;
      $('searchInput').value='';$('mediaTypeSelect').value='all';
      displayPage('smart-results',{reset:false});
    });
    grid.querySelectorAll('[data-smart-edit]').forEach(btn=>btn.onclick=()=>openSmartEditor(btn.dataset.smartEdit));
    grid.querySelectorAll('[data-smart-delete]').forEach(btn=>btn.onclick=()=>deleteSmartCollection(btn.dataset.smartDelete));
  }
  function renderSmartRuleRows(){
    const draft=state.smartDraft;
    if(!draft)return;
    const labels={
      text:'Text across title, description, tags and category',
      name:'Filename',description:'Description',tags:'Tags',folder:'Folder',
      category:'Category',dateAfter:'Date on/after',dateBefore:'Date on/before',
      type:'Media type',favorite:'Favorite'
    };
    $('smartRuleRows').innerHTML=draft.rules.map((rule,i)=>'<div class="smart-rule-row">'+
      '<label>Field<select class="field" data-smart-field="'+i+'">'+
      smartEngine.SMART_FIELDS.map(field=>'<option value="'+field+'"'+
        (field===rule.field?' selected':'')+'>'+labels[field]+'</option>').join('')+
      '</select></label><label>Value<input class="field" required maxlength="150" data-smart-value="'+i+
      '" value="'+escapeHTML(rule.value)+'" placeholder="'+
      (rule.field==='type'?'image, gif, video, pdf':rule.field==='favorite'?'true or false':
        rule.field.startsWith('date')?'YYYY-MM-DD':'Word or phrase')+'"></label>'+
      '<button type="button" class="btn quiet" data-smart-remove="'+i+
      '" aria-label="Remove rule '+(i+1)+'"'+(draft.rules.length<=1?' disabled':'')+'>Remove</button></div>').join('');
    const rows=$('smartRuleRows');
    rows.querySelectorAll('[data-smart-field]').forEach(sel=>sel.onchange=e=>{
      draft.rules[Number(e.target.dataset.smartField)].field=e.target.value;
      renderSmartRuleRows();
    });
    rows.querySelectorAll('[data-smart-value]').forEach(input=>input.oninput=e=>{
      draft.rules[Number(e.target.dataset.smartValue)].value=e.target.value;
    });
    rows.querySelectorAll('[data-smart-remove]').forEach(btn=>btn.onclick=()=>{
      if(draft.rules.length<=1)return;
      draft.rules.splice(Number(btn.dataset.smartRemove),1);
      renderSmartRuleRows();
    });
    $('smartAddRuleButton').disabled=draft.rules.length>=smartEngine.SMART_RULE_LIMIT;
  }
  function openSmartEditor(id=''){
    if(!state.connected||!smartStorageKey()||!state.smartStorageHealthy)return;
    const current=state.smartCollections.find(c=>c.id===id);
    state.smartDraft=current?{...current,rules:current.rules.map(x=>({...x}))}:
      {id:'',name:'',mode:'any',rules:[{field:'text',value:''}]};
    $('smartDialogTitle').textContent=current?'Edit Smart Collection':'New Smart Collection';
    $('smartName').value=state.smartDraft.name;
    $('smartMode').value=state.smartDraft.mode;
    renderSmartRuleRows();
    $('smartEditorDialog').showModal();
    $('smartName').focus();
  }
  function saveSmartEditor(event){
    event.preventDefault();
    const draft=state.smartDraft;if(!draft)return;
    const now=Date.now(),existing=state.smartCollections.find(x=>x.id===draft.id);
    let id=existing?.id||('c'+now+'_1'),suffix=1;
    while(!existing&&state.smartCollections.some(x=>x.id===id))id='c'+now+'_'+(++suffix);
    const item=smartEngine.smartValidateCollection({id,name:$('smartName').value.trim(),
      mode:$('smartMode').value,rules:draft.rules,
      createdAt:existing?.createdAt??now,updatedAt:now});
    if(!item){alertUser('Check every rule: valid date YYYY-MM-DD, type image/gif/video/pdf, or favorite true/false.','error');return;}
    const next=existing?state.smartCollections.map(x=>x.id===id?item:x):[...state.smartCollections,item];
    try{saveSmartCollections(next);}
    catch(error){alertUser(error.message,'error');return;}
    state.smartDraft=null;$('smartEditorDialog').close();
    renderSmartCollections();alertUser('Collection rules saved locally; Drive files untouched.','success');
  }
  function deleteSmartCollection(id){
    const item=state.smartCollections.find(x=>x.id===id);
    if(!item||!confirm('Delete Smart Collection "'+item.name+'"? No Drive files will be changed.'))return;
    try{saveSmartCollections(state.smartCollections.filter(x=>x.id!==id));}
    catch(error){alertUser(error.message,'error');return;}
    if(state.smartCollectionId===id)state.smartCollectionId='';
    renderSmartCollections();
  }
  function exportSmartCollections(){
    if(!state.smartCollections.length)return;
    const raw=smartEngine.smartExportBackup(state.smartCollections);
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='image-vault-smart-collections.json';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),0);
    alertUser('Exported collection rules only; private photos were not included.','success');
  }
  async function importSmartCollections(file){
    if(!state.connected||!smartStorageKey())throw new Error('Connect Drive first');
    if(!state.smartStorageHealthy)throw new Error('Existing invalid collection data was preserved');
    if(!file||file.size>smartEngine.SMART_BACKUP_LIMIT)throw new Error('Backup exceeds 100 KB');
    const imported=smartEngine.smartParseBackup(await file.text());
    const ids=new Set(state.smartCollections.map(x=>x.id));
    const names=new Set(allSmartCollections().map(x=>smartEngine.smartText(x.name)));
    const additions=[];
    for(const item of imported){
      if(ids.has(item.id)||names.has(smartEngine.smartText(item.name)))continue;
      ids.add(item.id);names.add(smartEngine.smartText(item.name));additions.push(item);
    }
    if(!additions.length){alertUser('All imported rules already exist. No changes made.');return;}
    if(state.smartCollections.length+additions.length>smartEngine.SMART_COLLECTION_LIMIT)
      throw new Error('Import would exceed the 40-collection limit');
    if(!confirm('Import '+additions.length+' new collection rules? Existing rules and Drive files remain unchanged.'))return;
    saveSmartCollections([...state.smartCollections,...additions]);
    renderSmartCollections();
    alertUser('Imported '+additions.length+' collections; skipped '+(imported.length-additions.length)+' existing.','success');
  }
  /* GENERATED SMART CONTROLLER END */
  /* GENERATED MEMORY CONTROLLER START */
  function memoryCurrentSnapshot(){
    return memoryEngine.memoryBuildTimeline(state.connected?state.images:[],{
      year:state.memoryYear,source:state.memorySource,now:new Date()
    });
  }
  function memoryOpenGroup(key){
    if(!state.connected)return;
    state.memorySelection={key,source:state.memorySource};
    state.search='';state.folder='all';state.mediaType='all';state.page=1;
    state.sort='date-desc';
    $('searchInput').value='';$('mediaTypeSelect').value='all';
    $('sortSelect').value='date-desc';
    displayPage('memory-results',{reset:false});
  }
  function memoryMonthDetail(group){
    const sources=[];
    if(group.sources.exif)sources.push(format(group.sources.exif)+' camera');
    if(group.sources.filename)sources.push(format(group.sources.filename)+' filename');
    if(group.sources['drive-upload'])sources.push(format(group.sources['drive-upload'])+' Drive-added');
    return sources.join(' · ');
  }
  function renderMemoryLane(){
    const year=$('memoryYearSelect'),source=$('memorySourceSelect');
    const stats=memoryCurrentSnapshot();
    const years=stats.years;
    year.innerHTML='<option value="all">All years</option>'+
      years.map(y=>'<option value="'+escapeHTML(y)+'">'+escapeHTML(y)+'</option>').join('');
    if(state.memoryYear!=='all'&&!years.includes(state.memoryYear))state.memoryYear='all';
    year.value=state.memoryYear;source.value=state.memorySource;
    const totals=stats.sourceCounts;
    $('memoryOverview').textContent=state.connected?
      format(stats.total)+' indexed media · '+
      format(totals.exif)+' camera dates · '+
      format(totals.filename)+' filename dates · '+
      format(totals['drive-upload'])+' Drive-added dates · '+
      format(totals.unknown)+' undated':
      'Connect Drive to browse your private media timeline.';
    const day=stats.onThisDay;
    $('memoryTodayHeading').textContent='On This Day · '+new Date().toLocaleDateString(undefined,{
      month:'long',day:'numeric'});
    $('memoryTodayCount').textContent=day.length?
      format(day.length)+' older media with a capture or filename date matching today':
      'No verified capture or filename dates on this day in past years.';
    $('memoryTodayButton').disabled=!state.connected||!day.length;
    $('memoryTodayExamples').textContent=day.slice(0,5).map(x=>
      x.evidence.day.slice(0,4)+' · '+x.item.name).join('  ·  ');
    $('memoryMonthCards').innerHTML=stats.months.length?stats.months.map(g=>
      '<article class="memory-month"><span class="memory-month-icon" aria-hidden="true">▧</span>'+
      '<div><strong>'+escapeHTML(memoryEngine.memoryMonthLabel(g.key))+'</strong>'+
      '<small>'+format(g.count)+' media · '+escapeHTML(memoryMonthDetail(g))+'</small>'+
      '<p>'+escapeHTML(g.sample.map(x=>x.name).join(' · '))+'</p></div>'+
      '<button type="button" class="btn outline" data-memory-key="'+escapeHTML(g.key)+
      '">Browse month</button></article>').join(''):
      '<p class="memory-empty">No media matches the selected year and date source.</p>';
    const unknownVisible=state.memoryYear==='all'&&stats.unknownCount>0;
    $('memoryUnknown').classList.toggle('hidden',!unknownVisible);
    $('memoryUnknownCount').textContent=format(stats.unknownCount)+' files without a usable date';
    $('memoryUnknownButton').disabled=!state.connected||!unknownVisible;
    $('memoryMonthCards').querySelectorAll('[data-memory-key]').forEach(btn=>
      btn.onclick=()=>memoryOpenGroup(btn.dataset.memoryKey));
  }
  function memorySourceLabel(item){
    const e=memoryEngine.memoryEvidence(item);
    return e.day?e.day+' · '+e.label:e.label;
  }
  function memoryTitle(){
    const key=state.memorySelection.key;
    if(key==='today')return 'On This Day';
    if(key==='unknown')return 'Unknown dates';
    return memoryEngine.memoryMonthLabel(key);
  }
  /* GENERATED MEMORY CONTROLLER END */

  // Private per-account, per-Sheet album definitions; no Google writes.
  function albumStorageKey(){
    return state.connected&&safeId(state.driveIdentity)&&state.config.sheetId?
      ALBUM_STORE+'-'+state.driveIdentity+'-'+state.config.sheetId:'';
  }
  function albumParse(raw){
    if(typeof raw!=='string'||raw.length>1800000)throw new Error('Album backup too large');
    let value;try{value=JSON.parse(raw);}catch{throw new Error('Invalid JSON');}
    if(!value||value.schema!==1||!Array.isArray(value.albums)||value.albums.length>40)
      throw new Error('Invalid album backup format');
    const ids=new Set(),names=new Set();
    return value.albums.map(a=>{
      if(!a||typeof a!=='object'||typeof a.id!=='string'||!/^a\d{13}_\d+$/.test(a.id)||
         typeof a.name!=='string'||!a.name.trim()||a.name.length>80||
         !Array.isArray(a.ids)||a.ids.length>10000||!a.ids.every(safeId)||
         a.ids.length!==new Set(a.ids).size||
         !Number.isSafeInteger(a.createdAt)||!Number.isSafeInteger(a.updatedAt)||
         a.createdAt<0||a.updatedAt<a.createdAt||a.updatedAt>Date.now()+60000||
         ids.has(a.id)||names.has(a.name.trim().toLowerCase()))
        throw new Error('Invalid or duplicate album');
      ids.add(a.id);names.add(a.name.trim().toLowerCase());
      return {id:a.id,name:a.name.trim(),ids:[...a.ids],createdAt:a.createdAt,updatedAt:a.updatedAt};
    });
  }
  function albumSave(albums){
    const key=albumStorageKey();
    if(!key||!state.albumHealthy)throw new Error('Verified account or album recovery required');
    const raw=JSON.stringify({schema:1,albums}),checked=albumParse(raw);
    try{localStorage.setItem(key,raw);}catch{throw new Error('Local storage unavailable; no changes applied');}
    state.manualAlbums=checked;
  }
  function albumLoad(){
    state.manualAlbums=[];state.manualAlbumId='';state.albumHealthy=true;
    state.albumEditId='';state.albumRefreshPending=false;
    state.bulkEnabled=false;state.bulkIds.clear();
    const key=albumStorageKey();if(!key)return;
    try{const raw=localStorage.getItem(key);if(raw)state.manualAlbums=albumParse(raw);}
    catch(error){state.albumHealthy=false;alertUser('Album data needs recovery, not overwritten: '+error.message,'error');}
  }
  function currentAlbum(){return state.manualAlbums.find(a=>a.id===state.manualAlbumId)||null;}
  function albumCards(){
    const area=$('manualCards');if(!area)return;
    const ready=!!albumStorageKey()&&state.albumHealthy;
    $('manualNew').disabled=!ready||state.manualAlbums.length>=40;
    $('manualExport').disabled=!ready||!state.manualAlbums.length;
    $('manualImport').disabled=!ready;
    $('manualStatus').textContent=state.connected?state.manualAlbums.length+' manual albums saved locally for this Drive account.':'Connect Google Drive to use private albums.';
    const known=new Set(state.images.map(x=>x.id));
    area.innerHTML=state.manualAlbums.map(a=>'<article class="smart-card"><div class="smart-card-heading"><span aria-hidden="true">▣</span><div><strong>'+
      escapeHTML(a.name)+'</strong><small>'+format(a.ids.filter(id=>known.has(id)).length)+' loaded / '+
      format(a.ids.length)+' saved IDs</small></div></div><p>Files stay in their Drive folders.</p>'+
      '<div class="smart-card-actions"><button class="btn outline" data-album-open="'+a.id+'">Browse</button>'+
      '<button class="btn quiet" type="button" data-album-rename="'+a.id+'">Rename</button>'+
      '<button class="btn quiet" data-album-delete="'+a.id+'">Delete</button></div></article>').join('')||
      '<p class="field-help">Create an album, then select files in the gallery to add them.</p>';
    area.querySelectorAll('[data-album-open]').forEach(b=>b.onclick=()=>{
      state.manualAlbumId=b.dataset.albumOpen;state.search='';state.mediaType='all';
      state.folder='all';state.page=1;$('searchInput').value='';
      displayPage('manual-results',{reset:false});
    });
    area.querySelectorAll('[data-album-rename]').forEach(b=>b.onclick=()=>albumRename(b.dataset.albumRename));
    area.querySelectorAll('[data-album-delete]').forEach(b=>b.onclick=()=>{
      const a=state.manualAlbums.find(x=>x.id===b.dataset.albumDelete);
      if(!a||!confirm('Delete local album "'+a.name+'"? No Google file changes.'))return;
      try{albumSave(state.manualAlbums.filter(x=>x.id!==a.id));}
      catch(error){alertUser(error.message,'error');return;}
      albumCards();alertUser('Album deleted locally; Drive unchanged.','success');
    });
  }
  function albumNew(){
    if(!albumStorageKey()||!state.albumHealthy||state.manualAlbums.length>=40)return;
    state.albumEditId='';$('albumTitle').textContent='New manual album';
    $('albumSaveButton').textContent='Create';$('albumName').value='';
    $('albumDialog').showModal();$('albumName').focus();
  }
  function albumRename(id){
    if(!albumStorageKey()||!state.albumHealthy)return;
    const album=state.manualAlbums.find(a=>a.id===id);if(!album)return;
    state.albumEditId=id;$('albumTitle').textContent='Rename manual album';
    $('albumSaveButton').textContent='Save name';$('albumName').value=album.name;
    $('albumDialog').showModal();$('albumName').focus();$('albumName').select();
  }
  function albumCreate(e){
    e.preventDefault();
    if(!albumStorageKey()||!state.albumHealthy)return;
    const name=$('albumName').value.trim(),editing=state.albumEditId;
    const previous=editing?state.manualAlbums.find(a=>a.id===editing):null;
    if(editing&&!previous){alertUser('Album no longer exists. No changes saved.','error');return;}
    if(!name||name.length>80||state.manualAlbums.some(a=>a.id!==editing&&
      a.name.toLocaleLowerCase()===name.toLocaleLowerCase())){
      alertUser('Choose a unique album name (1–80 characters).','error');return;
    }
    if(previous&&name===previous.name){$('albumDialog').close();return;}
    const at=Date.now();let next;
    if(previous)next=state.manualAlbums.map(a=>a.id===editing?
      {...a,name,updatedAt:Math.max(at,a.updatedAt)}:a);
    else{
      let suffix=1,id='a'+at+'_'+suffix;
      while(state.manualAlbums.some(a=>a.id===id))id='a'+at+'_'+(++suffix);
      next=[...state.manualAlbums,{id,name,ids:[],createdAt:at,updatedAt:at}];
    }
    try{albumSave(next);}catch(error){alertUser(error.message,'error');return;}
    state.albumEditId='';$('albumDialog').close();
    if(state.view==='smart')albumCards();
    else if(state.view==='manual-results')renderGallery();
    else albumBar();
    alertUser((previous?'Renamed':'Created')+' private album "'+name+'". Drive unchanged.','success');
  }
  function albumExport(){
    const raw=JSON.stringify({schema:1,albums:state.manualAlbums});
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='image-vault-manual-albums.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),0);
  }
  async function albumImport(file){
    if(!albumStorageKey()||!state.albumHealthy||!file||file.size>1800000)
      throw new Error('Verified Drive account and valid backup required');
    const found=albumParse(await file.text());
    const names=new Set(state.manualAlbums.map(a=>a.name.toLowerCase()));
    const ids=new Set(state.manualAlbums.map(a=>a.id));
    const additions=found.filter(a=>!ids.has(a.id)&&!names.has(a.name.toLowerCase()));
    if(!additions.length){alertUser('No new albums in the backup.');return;}
    if(state.manualAlbums.length+additions.length>40)throw new Error('40 album limit');
    if(!confirm('Import '+additions.length+' local albums? Drive files remain unchanged.'))return;
    albumSave([...state.manualAlbums,...additions]);albumCards();
  }
  // Phase 6: local-only individual album membership from existing media viewers.
  function albumQuickRender(kind,item){
    const prefix=kind==='peek'?'quickPeek':'detail';
    const row=$(prefix+'AlbumRow'),select=$(prefix+'AlbumSelect'),
      button=$(prefix+'AlbumAction'),status=$(prefix+'AlbumStatus');
    if(!row||!select||!button||!status)return;
    const visible=!!item&&!item.demo&&state.connected&&state.albumHealthy&&
      !!albumStorageKey()&&state.manualAlbums.length>0;
    row.classList.toggle('hidden',!visible);
    if(!visible)return;
    const chosen=select.value;
    select.replaceChildren();
    for(const album of state.manualAlbums){
      const opt=document.createElement('option');opt.value=album.id;opt.textContent=album.name;
      select.appendChild(opt);
    }
    select.value=state.manualAlbums.some(a=>a.id===chosen)?chosen:
      (state.manualAlbums.some(a=>a.id===state.manualAlbumId)?state.manualAlbumId:state.manualAlbums[0].id);
    const album=state.manualAlbums.find(a=>a.id===select.value);
    const present=album?.ids.includes(item.id);
    button.textContent=present?'Remove from album':'Add to album';button.disabled=!album;
    status.textContent=present?'Already in this private album.':'Not in this private album.';
  }
  function albumQuickUpdate(kind){
    const item=kind==='peek'?state.filtered.find(x=>x.id===state.quickPeekId):state.activeImage;
    albumQuickRender(kind,item);
  }
  function albumQuickApply(kind){
    const item=kind==='peek'?state.filtered.find(x=>x.id===state.quickPeekId):state.activeImage;
    const prefix=kind==='peek'?'quickPeek':'detail';
    const album=state.manualAlbums.find(a=>a.id===$(prefix+'AlbumSelect')?.value);
    if(!item||item.demo||!state.connected||!state.albumHealthy||!album||
       !state.images.some(x=>x.id===item.id))return;
    const members=new Set(album.ids),remove=members.has(item.id);
    if(remove)members.delete(item.id);else members.add(item.id);
    if(members.size>10000){alertUser('Maximum 10,000 entries per album.','error');return;}
    try{albumSave(state.manualAlbums.map(a=>a.id===album.id?
      {...a,ids:[...members],updatedAt:Math.max(Date.now(),a.updatedAt)}:a));}
    catch(error){alertUser(error.message,'error');return;}
    // Do not replace an open viewer while its current file falls out
    // of a manual album. Refresh that filtered gallery after close.
    if(state.view==='manual-results')state.albumRefreshPending=true;
    albumQuickRender(kind,item);
    $(prefix+'AlbumStatus').textContent=(remove?'Removed from ':'Added to ')+
      '"'+album.name+'" on this device. Drive unchanged.';
  }
  function albumRefreshOnClose(){
    if(!state.albumRefreshPending)return;
    // Quick Peek may open full details for this same file. Keep its filtered
    // context intact until the details dialog closes, including review drafts.
    if($('imageDialog')?.open)return;
    state.albumRefreshPending=false;
    if(state.view==='manual-results')renderGallery();
  }

  function albumBar(){
    const show=state.connected&&state.albumHealthy&&
      ['all','photos','memes','favorites','review','smart-results','memory-results','manual-results'].includes(state.view);
    $('bulkToggle').classList.toggle('hidden',!show);
    $('bulkToggle').textContent=state.bulkEnabled?'Done selecting':'Select files';
    $('bulkToggle').setAttribute('aria-pressed',String(state.bulkEnabled));
    $('bulkBar').classList.toggle('hidden',!show||!state.bulkEnabled);
    if(!show||!state.bulkEnabled)return;
    const live=new Set(state.images.map(x=>x.id));
    for(const id of state.bulkIds)if(!live.has(id))state.bulkIds.delete(id);
    $('bulkCount').textContent=format(state.bulkIds.size)+' selected across filters';
    const dropdown=$('bulkAlbum'),chosen=dropdown.value;
    dropdown.innerHTML='<option value="">Choose manual album…</option>'+
      state.manualAlbums.map(a=>'<option value="'+a.id+'">'+escapeHTML(a.name)+'</option>').join('');
    dropdown.value=state.manualAlbums.some(a=>a.id===chosen)?chosen:'';
    $('bulkAdd').disabled=!state.bulkIds.size||!dropdown.value;
    $('bulkRemove').classList.toggle('hidden',state.view!=='manual-results');
    $('bulkRemove').disabled=!state.bulkIds.size||!currentAlbum();
    $('bulkClear').disabled=!state.bulkIds.size;
    $('galleryGrid').querySelectorAll('[data-bulk-id]').forEach(x=>{x.checked=state.bulkIds.has(x.dataset.bulkId);});
  }
  function bulkChoose(id,checked){
    if(!state.bulkEnabled||!state.connected||!state.images.some(x=>!x.demo&&x.id===id))return;
    if(checked&&state.bulkIds.size>=10000&&!state.bulkIds.has(id)){
      alertUser('Maximum 10,000 files in one selection.','error');albumBar();return;
    }
    if(checked)state.bulkIds.add(id);else state.bulkIds.delete(id);albumBar();
  }
  function bulkSelect(all){
    const ids=all?state.filtered.map(x=>x.id):
      [...$('galleryGrid').querySelectorAll('[data-bulk-id]')].map(x=>x.dataset.bulkId);
    const next=new Set([...state.bulkIds,...ids.filter(safeId)]);
    if(next.size>10000){alertUser('Narrow your search: maximum 10,000 selected files.','error');return;}
    state.bulkIds=next;albumBar();
  }
  function bulkApply(remove=false){
    const album=remove?currentAlbum():state.manualAlbums.find(a=>a.id===$('bulkAlbum').value);
    if(!album||!state.bulkIds.size||!state.albumHealthy)return;
    const ids=new Set(album.ids);
    for(const id of state.bulkIds)if(remove)ids.delete(id);else ids.add(id);
    if(ids.size>10000){alertUser('Maximum 10,000 IDs per album.','error');return;}
    try{albumSave(state.manualAlbums.map(a=>a.id===album.id?
      {...a,ids:[...ids],updatedAt:Math.max(Date.now(),a.updatedAt)}:a));}
    catch(error){alertUser(error.message,'error');return;}
    state.bulkIds.clear();
    if(state.view==='manual-results')renderGallery();else albumBar();
    alertUser((remove?'Removed from ':'Saved to ')+album.name+' locally. Drive unchanged.','success');
  }

  function savedSearchStorageKey(){
    return state.driveIdentity&&state.config.sheetId?
      SAVED_SEARCHES_STORAGE+'-'+state.driveIdentity+'-'+state.config.sheetId:'';
  }
  function validateSavedSearch(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||
      typeof value.id!=='string'||!/^s\d{10,20}$/.test(value.id)||
      typeof value.name!=='string'||!value.name.trim()||value.name.length>80||
      typeof value.query!=='string'||value.query.length>searchEngine.SEARCH_MAX_QUERY||
      typeof value.folder!=='string'||value.folder.length>300||
      !['all','image','video','pdf'].includes(value.mediaType)||
      !['name','relevance','date-desc','date-asc','review'].includes(value.sort)||
      !Number.isFinite(value.createdAt)||value.createdAt<0||
      value.createdAt>Date.now()+60000)return null;
    return {id:value.id,name:value.name,query:value.query,folder:value.folder,
      mediaType:value.mediaType,sort:value.sort,createdAt:value.createdAt};
  }
  function loadSavedSearches(){
    state.savedSearches=[];state.activeSavedSearch='';
    const key=savedSearchStorageKey();if(!key)return;
    try{
      const raw=localStorage.getItem(key);
      if(!raw)return;
      if(raw.length>25000)throw new Error('Saved-search file exceeds limit');
      const saved=JSON.parse(raw);
      if(!Array.isArray(saved)||saved.length>MAX_SAVED_SEARCHES)throw new Error('Invalid saved-search collection');
      const ids=new Set();
      const valid=saved.map(validateSavedSearch);
      if(valid.some(x=>!x||ids.has(x.id)||!ids.add(x.id)))
        throw new Error('Invalid or duplicate saved search');
      state.savedSearches=valid;
    }catch(error){
      // Preserve the original invalid local data for manual recovery.
      alertUser('Saved searches could not be loaded: '+error.message+'. Stored data was not overwritten.','error');
    }
  }
  function storeSavedSearches(next){
    const key=savedSearchStorageKey();
    if(!key)throw new Error('Connect to Drive before saving searches');
    if(next.length>MAX_SAVED_SEARCHES||next.some(x=>!validateSavedSearch(x)))
      throw new Error('Saved-search limit or validation failed');
    const serialized=JSON.stringify(next);
    if(serialized.length>25000)throw new Error('Saved-search data too large');
    try{localStorage.setItem(key,serialized);}
    catch{throw new Error('Browser storage unavailable; export a browser backup before clearing data');}
    state.savedSearches=next;
  }
  function renderSavedSearches(){
    const select=$('savedSearchSelect');if(!select)return;
    select.innerHTML='<option value="">Saved searches</option>'+
      state.savedSearches.map(s=>'<option value="'+escapeHTML(s.id)+'">'+escapeHTML(s.name)+'</option>').join('');
    select.value=state.activeSavedSearch;
    $('saveSearchButton').disabled=!state.connected||!state.search.trim();
    $('deleteSavedSearchButton').disabled=!state.connected||
      !state.savedSearches.some(x=>x.id===state.activeSavedSearch);
  }
  function openSaveSearchDialog(){
    if(!state.connected||!state.search.trim())return;
    $('savedSearchName').value=state.search.trim().slice(0,80);
    $('saveSearchDialog').showModal();
    $('savedSearchName').focus();
  }
  function saveNamedSearch(event){
    event.preventDefault();
    const name=$('savedSearchName').value.trim();
    if(!name||name.length>80){alertUser('Choose a search name between 1 and 80 characters.','error');return;}
    if(state.savedSearches.length>=MAX_SAVED_SEARCHES){
      alertUser('You can save at most '+MAX_SAVED_SEARCHES+' searches. Delete an old search first.','error');return;
    }
    if(state.savedSearches.some(x=>x.name.toLocaleLowerCase()===name.toLocaleLowerCase())){
      alertUser('A saved search already has that name. Choose a different name.','error');return;
    }
    let createdAt=Date.now(),id='s'+createdAt;
    while(state.savedSearches.some(x=>x.id===id)){createdAt++;id='s'+createdAt;}
    const entry={id,name,query:state.search.slice(0,searchEngine.SEARCH_MAX_QUERY),
      folder:state.folder,mediaType:state.mediaType,sort:state.sort,createdAt};
    try{storeSavedSearches([...state.savedSearches,entry]);}
    catch(error){alertUser(error.message,'error');return;}
    state.activeSavedSearch=id;
    $('saveSearchDialog').close();
    renderSavedSearches();
    alertUser('Saved "'+name+'" to this device for the current Drive account.','success');
  }
  function applySavedSearch(id){
    const saved=state.savedSearches.find(x=>x.id===id);
    if(!saved)return;
    state.activeSavedSearch=saved.id;
    state.search=saved.query;
    state.folder=saved.folder==='all'||state.folders.some(x=>x.path===saved.folder)?saved.folder:'all';
    state.mediaType=saved.mediaType;
    state.sort=saved.sort;
    state.page=1;
    $('searchInput').value=state.search;
    $('mediaTypeSelect').value=state.mediaType;
    $('sortSelect').value=state.sort;
    displayPage('all',{reset:false});
  }
  function deleteSavedSearch(){
    const target=state.savedSearches.find(x=>x.id===state.activeSavedSearch);
    if(!target||!confirm('Delete saved search "'+target.name+'"? Your photos and searches are not modified.'))return;
    try{storeSavedSearches(state.savedSearches.filter(x=>x.id!==target.id));}
    catch(error){alertUser(error.message,'error');return;}
    state.activeSavedSearch='';
    renderSavedSearches();
    alertUser('Saved search deleted from this device.','success');
  }
  function readFavorites() {
    try {const f = JSON.parse(localStorage.getItem(FAVORITES_STORAGE) || '[]'); return Array.isArray(f) ? f.filter(safeId) : [];}
    catch {return [];}
  }
  function alertUser(message, type = '') {
    const el = $('alert'); el.textContent = message; el.className = `alert ${type}`;
    el.classList.remove('hidden');
  }
  function clearAlert() {$('alert').classList.add('hidden');}
  function updateStatus() {
    const status = $('connectionStatus');
    const expired = state.connected && Date.now() > state.expiry;
    status.className = 'connection-status' + (expired ? ' error' : state.connected ? ' online' : '');
    status.innerHTML = `<i></i>${expired ? 'Session expired' : state.connected ? 'Drive connected' : 'Preview mode'}`;
    $('connectButton').classList.toggle('hidden', state.connected && !expired);
    if($('homeReconnectNote'))$('homeReconnectNote').textContent=state.autoReconnectStatus||
      (state.connected?'Private Google Drive connection active.':state.autoReconnect?'Automatic reconnect enabled; Google may still need your confirmation.':'Connect Google Drive to load your private library.');
    $('disconnectButton').classList.toggle('hidden', !state.connected);
    $('heroConnectButton').classList.toggle('hidden', state.connected);
    $('allCount').textContent = state.connected ? format(state.images.length) : '—';
    updateReviewCounts();
    $('footerStatus').textContent = state.connected ? 'Private media metadata · Read-only Drive access' : 'Preview · Connect to browse private files';
    $('syncButton').classList.toggle('hidden', !state.connected);
    commandRender();
  }
  const IN_NATIVE_DESKTOP=window.__JACKS_VAULT_DESKTOP_HOST===true;
  function showSettings() {
    $('clientIdInput').value = state.config.clientId;
    $('sheetIdInput').value = state.config.sheetId;
    $('desktopSheetIdInput').value = state.config.sheetId;
    $('originText').textContent = location.origin;
    $('desktopAuthSection').hidden = true;
    $('settingsDialog').showModal();
    void checkDesktopOAuthCapability();
  }
  function saveSettings(event) {
    event.preventDefault();
    const clientId = $('clientIdInput').value.trim();
    const sheetId = $('sheetIdInput').value.trim();
    if (!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
      $('clientIdInput').setCustomValidity('Enter a Google OAuth Web application client ID.');
      $('clientIdInput').reportValidity();
      return;
    }
    if (!safeId(sheetId)) {
      $('sheetIdInput').setCustomValidity('Enter the raw spreadsheet ID, not the full URL.');
      $('sheetIdInput').reportValidity();
      return;
    }
    $('clientIdInput').setCustomValidity(''); $('sheetIdInput').setCustomValidity('');
    const changed = clientId !== state.config.clientId || sheetId !== state.config.sheetId;
    if (changed && state.connected) disconnect();
    if(changed){
      clearAutoBinding();state.autoReconnect=false;state.authEpoch++;aiCloseForAuth();aiApprovalClose();sortingCloseForAuth();
      try{localStorage.setItem(APP_PREFS_STORAGE,JSON.stringify({...readPreferences(),autoReconnect:false}));}catch{}
    }
    state.config = {clientId, sheetId};
    try {
      if ($('rememberConfig').checked) localStorage.setItem(SHELL_STORAGE, JSON.stringify(state.config));
      else localStorage.removeItem(SHELL_STORAGE);
    } catch { alertUser('Browser storage is disabled. Settings will be kept only while this tab is open.', 'error'); }
    state.tokenClient = null;
    $('settingsDialog').close();
    alertUser('Connection settings saved on this device' + ($('rememberConfig').checked ? '.' : ' for this tab only.') + ' Select Connect Drive to authorize read-only access.', 'success');
  }
  // Desktop OAuth is independent of the existing Google Identity Services
  // browser token flow. Every Desktop sign-in explicitly opens the system
  // browser; no refresh token or client secret is persisted in web storage.
  let desktopFlowId='',desktopNonce='',desktopResumePromise=null;
  let sheetWriteFlowId='',driveRenameFlowId='';
  const SHEET_WRITE_SCOPE='https://www.googleapis.com/auth/spreadsheets';
  const desktopAuthPause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function checkDesktopOAuthCapability(){
    try{
      const res=await fetch('/__vault_desktop_auth/status',{cache:'no-store'});
      if(!res.ok)throw new Error('Native desktop authorization not installed');
      const data=await res.json();
      if($('settingsDialog').open)$('desktopAuthSection').hidden=!data.available;
      const saved=data.available&&data.storesRefreshTokens&&data.savedReadOnlySession===true;
      $('desktopResumeSavedButton').classList.toggle('hidden',!saved);
      $('desktopResumeSavedButton').disabled=state.connected&&Date.now()<state.expiry;
      if(data.available){
        $('desktopSavedSessionStatus').textContent=saved?
          'Windows-encrypted read-only sign-in found. Reconnect without entering OAuth credentials; it survives UI patches and opens in either Windows launcher.':
          'No saved Windows read-only sign-in. Enable Stay signed in during your next Desktop OAuth connection.';
      }
    }catch{
      $('desktopAuthSection').hidden=true;
      $('desktopResumeSavedButton').classList.add('hidden');
    }
  }
  function saveDesktopSheetId(){
    const sheetId=$('desktopSheetIdInput').value.trim();
    if(!safeId(sheetId)){
      $('desktopAuthMessage').textContent='Enter the raw spreadsheet ID, not its full URL.';
      $('desktopSheetIdInput').focus();
      return;
    }
    if(state.connected&&state.config.sheetId!==sheetId){
      $('desktopAuthMessage').textContent='Disconnect from the current library before changing its Sheet ID.';
      return;
    }
    state.config={...state.config,sheetId};
    // Only the ID is persisted. Never persist Desktop OAuth credentials.
    try{localStorage.setItem(SHELL_STORAGE,JSON.stringify(state.config));}
    catch{$('desktopAuthMessage').textContent='Browser profile storage unavailable. ID is saved only for this session.';return;}
    $('desktopAuthMessage').textContent='Spreadsheet ID saved. Continue with your Google Desktop client credentials.';
  }
  async function desktopAuthPost(path,body){
    if(!desktopNonce){
      const res=await fetch('/__vault_update/status',{cache:'no-store'});
      if(!res.ok)throw new Error('Requires a new Windows Image Vault executable.');
      const status=await res.json();
      if(typeof status.nonce!=='string'||!status.nonce)throw new Error('Native session token unavailable.');
      desktopNonce=status.nonce;
    }
    const res=await fetch('/__vault_desktop_auth/'+path,{
      method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Vault-Nonce':desktopNonce},
      body:JSON.stringify(body)
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(data.error||'Desktop authorization returned HTTP '+res.status);
    return data;
  }
  async function cancelDesktopAuth(){
    const id=desktopFlowId;
    if(!id)return;
    desktopFlowId='';
    state.authEpoch++;aiCloseForAuth();aiApprovalClose();sortingCloseForAuth();
    state.authMode='idle';
    $('desktopAuthCancelButton').disabled=true;
    $('desktopAuthConnectButton').disabled=false;
    $('desktopAuthMessage').textContent='Desktop authorization cancelled.';
    try{await desktopAuthPost('cancel',{flowId:id});}catch{}
  }
  async function connectDesktopOAuth(){
    if(desktopFlowId)return;
    const clientId=$('desktopClientIdInput').value.trim();
    const clientSecret=$('desktopClientSecretInput').value;
    if(!/^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)){
      $('desktopAuthMessage').textContent='Enter the Desktop application OAuth client ID from Google Cloud.';
      return;
    }
    if(!safeId(state.config.sheetId)){
      $('desktopAuthMessage').textContent='Save the existing spreadsheet ID above before using desktop sign-in.';
      return;
    }
    if(state.connected){
      if(!confirm('Switch from your existing Google connection to Desktop sign-in? The current gallery will disconnect.'))return;
      disconnect();
    }
    const epoch=++state.authEpoch;
    state.authMode='desktop';
    $('desktopAuthCancelButton').disabled=true;
    $('desktopAuthConnectButton').disabled=true;
    $('desktopAuthMessage').textContent='Opening Google in your system browser…';
    let flow='';
    try{
      // The client secret is forwarded only once to the in-memory native broker.
      // Never store this string in localStorage, sessionStorage or logs.
      const start=await desktopAuthPost('start',{clientId,clientSecret,
        sheetId:state.config.sheetId,remember:String($('desktopRememberInput').checked)});
      $('desktopClientSecretInput').value='';
      flow=String(start.flowId||'');
      if(!flow)throw new Error('Native broker did not provide an authorization session.');
      if(epoch!==state.authEpoch){
        await desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
        return;
      }
      desktopFlowId=flow;
      $('desktopAuthCancelButton').disabled=false;
      $('desktopAuthMessage').textContent='Approve read-only Drive and Sheets access in your system browser, then return here.';
      // A successful Google redirect is held by the native broker until this
      // same app session consumes it. No bearer token is ever in a redirect URL.
      for(let i=0;i<160&&desktopFlowId===flow&&state.authEpoch===epoch;i++){
        await desktopAuthPause(1100);
        if(desktopFlowId!==flow||state.authEpoch!==epoch)return;
        const progress=await desktopAuthPost('poll',{flowId:flow});
        if(progress.status==='pending'||progress.status==='exchanging')continue;
        if(progress.status==='error')throw new Error(progress.message||'Google authorization failed.');
        if(progress.status!=='ready'||typeof progress.accessToken!=='string')throw new Error('Unexpected desktop authorization response.');
        desktopFlowId='';
        state.authMode='idle';
        state.authProvider='desktop';
        state.accessToken=progress.accessToken;
        state.expiry=Date.now()+Math.max(60,Number(progress.expiresIn||3600)-60)*1000;
        const warning=progress.saveWarning||'';
        if(progress.savedSession)$('desktopSavedSessionStatus').textContent=
          'Windows-encrypted read-only sign-in saved. It will survive UI patch updates.';
        if($('settingsDialog').open)$('settingsDialog').close();
        await loadLiveIndex();
        if(warning)alertUser(warning,'error');
        return;
      }
      if(desktopFlowId===flow)throw new Error('Desktop authorization timed out. Please try again.');
    }catch(error){
      if(epoch===state.authEpoch){
        $('desktopAuthMessage').textContent=error.message||'Desktop authorization failed.';
        state.authMode='idle';
      }
      if(flow)await desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
    }finally{
      $('desktopClientSecretInput').value='';
      if(desktopFlowId===flow)desktopFlowId='';
      $('desktopAuthCancelButton').disabled=true;
      $('desktopAuthConnectButton').disabled=false;
    }
  }
  async function resumeDesktopSession({silent=false,load=true,allowBrowser=false}={}){
    // Only the trusted private loopback UI may reach the nonce-guarded broker.
    // Explicitly saved Desktop read-only sessions may also resume in the
    // Windows browser launcher. Nothing here saves tokens in web storage.
    if(!IN_NATIVE_DESKTOP&&!allowBrowser)return false;
    if(state.config.sheetId&&!safeId(state.config.sheetId))return false;
    if(desktopResumePromise)return desktopResumePromise;
    const epoch=state.authEpoch,expectedSheetId=state.config.sheetId||'';
    const attempt=(async()=>{
      try{
        if(!silent){
          state.autoReconnectStatus='Restoring encrypted Windows Google sign-in…';
          updateStatus();
        }
        const data=await desktopAuthPost('resume',{sheetId:expectedSheetId});
        if(epoch!==state.authEpoch)return false;
        if(data.status!=='ready'||typeof data.accessToken!=='string')return false;
        if(!expectedSheetId){
          // Native WebView2 and browser launchers have independent localStorage.
          // Rehydrate ONLY the Sheet ID bound to a successfully refreshed
          // Windows-encrypted grant. Never copy OAuth secrets to localStorage.
          if(!safeId(data.sheetId))throw new Error('Saved Windows session has no valid inventory identifier.');
          state.config={...state.config,sheetId:data.sheetId};
          try{localStorage.setItem(SHELL_STORAGE,JSON.stringify(state.config));}catch{}
        }
        state.authProvider='desktop';
        state.accessToken=data.accessToken;
        state.expiry=Date.now()+Math.max(60,Number(data.expiresIn||3600)-60)*1000;
        state.autoReconnectStatus='';
        if(load){
          if($('settingsDialog').open)$('settingsDialog').close();
          await loadLiveIndex();
        }else updateStatus();
        return !load||state.connected;
      }catch(error){
        if(epoch!==state.authEpoch)return false;
        if(!silent){
          // Broker messages are fixed, credential-free errors. Use textContent.
          const reason=String(error?.message||'Windows reconnect was unavailable.').slice(0,340);
          state.autoReconnectStatus='Saved Windows sign-in: '+reason;
          $('desktopAuthMessage').textContent=state.autoReconnectStatus;
          updateStatus();
        }
        return false;
      }
    })();
    desktopResumePromise=attempt;
    try{return await attempt;}finally{desktopResumePromise=null;}
  }
  async function forgetDesktopSavedSession(){
    if(!IN_NATIVE_DESKTOP)return;
    if(!confirm('Forget the encrypted Google sign-in on this Windows account? This does not change Google permissions or any Drive files. You will need to authorize again next time.'))return;
    try{
      await desktopAuthPost('forget',{});
      $('desktopSavedSessionStatus').textContent='Saved Windows session cleared. Browser and gallery data are unchanged until you disconnect.';
    }catch(error){$('desktopSavedSessionStatus').textContent='Could not forget Windows sign-in: '+error.message;}
  }
  async function connect({automatic=false}={}) {
    if(IN_NATIVE_DESKTOP){
      if(!automatic){
        showSettings();
        $('desktopAuthMessage').textContent='Use Connect via system browser. Google login cannot run inside WebView2.';
      }
      return;
    }
    if(!automatic)clearAlert();
    if(state.connected&&Date.now()<state.expiry)return;
    if(!state.config.clientId||!state.config.sheetId){
      if(!automatic)showSettings();
      return;
    }
    if(!window.google?.accounts?.oauth2){
      if(!automatic)alertUser('Google sign-in is still loading. Check your connection, then select Connect Drive again.', 'error');
      return;
    }
    const binding=automatic?readAutoBinding():null;
    if(automatic&&(!state.autoReconnect||!binding))return;
    const epoch=++state.authEpoch;
    const clientId=state.config.clientId,sheetId=state.config.sheetId;
    state.authMode=automatic?'automatic':'manual';
    if(automatic){
      state.autoReconnectStatus='Checking your existing Google session…';
      updateStatus();
    }
    try{
      const client=google.accounts.oauth2.initTokenClient({
        client_id:clientId,
        scope:SCOPES,
        callback:async response=>{
          if(epoch!==state.authEpoch||state.config.clientId!==clientId||state.config.sheetId!==sheetId)return;
          state.authMode='idle';
          if(!response?.access_token){
            if(automatic){
              state.autoReconnectStatus='Google needs a manual connection. Choose Connect Drive.';
              updateStatus();
            }else alertUser('Google did not authorize access. Try Connect Drive again.','error');
            return;
          }
          state.authProvider='browser';
          state.accessToken=response.access_token;
          state.expiry=Date.now()+Math.max(60,Number(response.expires_in||3600)-60)*1000;
          if(automatic){
            let actual=null;
            try{
              const about=await googleGet('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)');
              actual=about?.user?.permissionId;
            }catch{}
            if(epoch!==state.authEpoch)return;
            if(!safeId(actual)||actual!==binding.accountId){
              state.accessToken=null;state.expiry=0;
              state.autoReconnectStatus='Google account changed or could not be verified. Choose Connect Drive manually.';
              updateStatus();
              return;
            }
          }
          await loadLiveIndex();
          if(epoch!==state.authEpoch)return;
          if(state.connected){
            state.autoReconnectStatus='';
            saveAutoBinding();
          }else if(automatic){
            state.autoReconnectStatus='Automatic connection could not load your Sheet. Choose Connect Drive.';
            updateStatus();
          }
        },
        error_callback:response=>{
          if(epoch!==state.authEpoch)return;
          state.authMode='idle';
          if(automatic){
            state.autoReconnectStatus='Google needs your confirmation. Choose Connect Drive to continue.';
            updateStatus();
          }else alertUser('Google sign-in could not open: '+(response?.type||'unknown error'),'error');
        }
      });
      state.tokenClient=client;
      // Never persist a bearer token. Previously granted sessions may be
      // recovered silently, subject to Google and browser policy.
      client.requestAccessToken({prompt:automatic?'none':''});
    }catch(error){
      if(epoch!==state.authEpoch)return;
      state.authMode='idle';
      if(automatic){
        state.autoReconnectStatus='Automatic reconnect unavailable. Choose Connect Drive.';
        updateStatus();
      }else alertUser('Connection could not start: '+(error.message||error),'error');
    }
  }
  async function tryAutoReconnect(){
    if(IN_NATIVE_DESKTOP){
      // Attempt the Windows-encrypted grant even when WebView2 localStorage
      // was reset during a launcher/profile transition. The broker will
      // return the saved Sheet binding only after a successful token refresh.
      void resumeDesktopSession();
      return;
    }
    // The browser-mode Windows launcher shares this loopback backend, but
    // originally only the native WebView2 host retried its saved session.
    // Probe safely, use it only for the already-configured inventory, and
    // fall back to the existing browser Google flow if unavailable.
    if(state.config.sheetId&&location.protocol==='http:'&&
       ['127.0.0.1','localhost'].includes(location.hostname)){
      try{
        const response=await fetch('/__vault_desktop_auth/status',{cache:'no-store'});
        if(response.ok){
          const status=await response.json();
          if(status.available===true&&status.storesRefreshTokens===true&&
             status.savedReadOnlySession===true&&!state.connected&&state.authMode==='idle'){
            if(await resumeDesktopSession({allowBrowser:true}))return;
          }
        }
      }catch{}
    }
    if(!state.autoReconnect||!readAutoBinding()||!state.config.clientId||!state.config.sheetId)return;
    if(location.protocol==='file:')return;
    let attempts=0;
    const check=()=>{
      if(state.connected||state.authMode!=='idle'||!state.autoReconnect)return;
      if(window.google?.accounts?.oauth2)connect({automatic:true});
      else if(++attempts<35)setTimeout(check,200);
      else{
        state.autoReconnectStatus='Google sign-in library did not load. Choose Connect Drive.';
        updateStatus();
      }
    };
    check();
  }
    async function googleGet(url, {blob = false, maxBytes = null, signal = undefined} = {}) {
    if(IN_NATIVE_DESKTOP&&state.authProvider==='desktop'&&state.accessToken&&Date.now()>state.expiry-15000)
      await resumeDesktopSession({silent:true,load:false});
    if (!state.accessToken || Date.now() > state.expiry) { updateStatus(); throw new Error('Your Google session expired. Choose Connect Drive to authorize again.'); }
    // Never send a Google access token to a thumbnail URL or any non-API host.
    const host = new URL(url).hostname;
    if (!['www.googleapis.com', 'sheets.googleapis.com'].includes(host)) throw new Error('Blocked non-Google API request.');
    const response = await fetch(url, {method:'GET',mode:'cors',credentials:'omit',headers:{'Authorization':`Bearer ${state.accessToken}`},cache:'no-store',referrerPolicy:'no-referrer',signal});
    if (!response.ok) {
      const detail=await response.json().catch(()=>({}));
      const reason=detail?.error?.errors?.[0]?.reason || detail?.error?.status || '';
      const temporaryQuota = response.status===403 && ['rateLimitExceeded','userRateLimitExceeded'].includes(reason);
      const retryable = temporaryQuota || response.status===429 || response.status>=500;
      let message=`Google returned HTTP ${response.status}`;
      if(response.status===401){state.expiry=0;updateStatus();message='Your Google session expired. Choose Connect Drive again.';}
      else if(temporaryQuota||response.status===429)message='Google is temporarily rate limiting requests.';
      else if(response.status===403)message='Google denied read access. Check this account and the enabled API.';
      const error=new Error(message);
      error.httpStatus=response.status;
      error.reason=reason;
      error.retryable=retryable;
      throw error;
    }
    if (!blob) return response.json();
    const headerSize = Number(response.headers.get('content-length') || 0);
    if (maxBytes && headerSize > maxBytes) {await response.body?.cancel(); throw new Error('Image is too large for a quick preview.');}
    if (!maxBytes || !response.body) {
      const data = await response.blob();
      if (maxBytes && data.size > maxBytes) throw new Error('Media is too large for a preview. Open in Drive.');
      return data;
    }
    const reader = response.body.getReader(), chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) throw new Error('Media is too large for a preview. Open in Drive.');
        chunks.push(value);
      }
    } catch (error) {await reader.cancel().catch(()=>{});throw error;}
    return new Blob(chunks, {type:response.headers.get('content-type') || 'application/octet-stream'});
  }
  /* GENERATED CATALOG 11A START */
  const catalogReconcile=(()=>{
    const CATALOG_LIMIT=10;
    const CATALOG_MAX_ROWS=50000;
    const CATALOG_FORMULAS=13;
    const CATALOG_OVERVIEW_LABELS=[
     'Files indexed','Images indexed','Other media / files',
     'Memes total files','Memes images','Jacks Photos total files','Jacks Photos images'
    ];
    function catalogId(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(value);}
    function catalogName(value){return typeof value==='string'&&value.length>0&&value.length<=255&&
     value.trim()===value&&!/[\u0000-\u001f\u007f]/.test(value)&&!value.startsWith('=');}
    function catalogMime(value){return typeof value==='string'&&(
     /^image\/(?:jpeg|png|gif|webp|heic|heif|tiff|bmp)$/i.test(value)||
     /^video\/(?:mp4|webm|quicktime|x-m4v)$/i.test(value)||
     value==='application/pdf');}
    function catalogCollection(folder){return folder.startsWith('Memes/')?'Memes':
     folder.startsWith('Jacks Photos/')?'Jacks Photos':'';}
    function catalogCandidates(inventory,folders,scanned,{verified=false}={}){
     const empty={ready:[],blocked:[],complete:false,reason:'A complete, error-free Drive discovery is required.'};
     if(!verified||!(Array.isArray(inventory)||inventory instanceof Set)||!Array.isArray(folders)||!(scanned instanceof Map)||
       scanned.size!==folders.length||!folders.length)return empty;
     const indexed=inventory instanceof Set?inventory:new Set(inventory.map(x=>x.id)),all=new Set(),ready=[],blocked=[];
     const paths=new Set(),folderIDs=new Set();
     for(const folder of folders){
      if(!catalogId(folder?.id)||typeof folder.path!=='string'||
         (!catalogCollection(folder.path)&&!['Memes','Jacks Photos'].includes(folder.path))||
         paths.has(folder.path)||folderIDs.has(folder.id)||!scanned.has(folder.path))
       return {...empty,reason:'The verified folder tree is inconsistent. Run Full rescan.'};
      paths.add(folder.path);folderIDs.add(folder.id);
      const files=scanned.get(folder.path);
      if(!Array.isArray(files))return {...empty,reason:'A folder has an incomplete Drive file listing.'};
      for(const file of files){
       if(!catalogId(file?.id)||!catalogMime(file?.mimeType))continue;
       if(all.has(file.id))return {...empty,reason:'The Drive scan lists the same file ID in multiple locations.'};
       all.add(file.id);
       if(indexed.has(file.id))continue;
       const entry={fileId:file.id,name:file.name,folder:folder.path,folderId:folder.id,
         collection:catalogCollection(folder.path),mime:file.mimeType,
         size:Number(file.size||0),modifiedTime:String(file.modifiedTime||'')};
       const reason=!entry.collection?'Media in a collection root requires an indexed folder.':
         folder.missing?'Folder is missing from the verified collection roots.':
         folder.discovered?'A new folder needs its own indexed Folders row before catalog import.':
         !catalogName(file.name)?'The Drive filename is not a safe Sheet literal.':
         !Number.isSafeInteger(entry.size)||entry.size<0?'The Drive size is invalid.':'';
       if(reason)blocked.push({...entry,reason});else ready.push(entry);
      }
     }
     ready.sort((a,b)=>a.folder.localeCompare(b.folder)||a.name.localeCompare(b.name)||a.fileId.localeCompare(b.fileId));
     blocked.sort((a,b)=>a.folder.localeCompare(b.folder)||a.name.localeCompare(b.name));
     return {ready,blocked,complete:true,reason:'Complete Drive verification; additions are proposals only.'};
    }
    function catalogDriveCheck(entry,live){
     if(!entry||!catalogId(entry.fileId)||!catalogName(entry.name)||!catalogId(entry.folderId)||
        !live||live.id!==entry.fileId||live.name!==entry.name||live.mimeType!==entry.mime||
        live.trashed!==false||!Array.isArray(live.parents)||live.parents.length!==1||
        live.parents[0]!==entry.folderId||!/^\d+$/.test(String(live.version||''))||
        !Number.isSafeInteger(Number(live.size||0))||Number(live.size||0)!==entry.size)
       return {ok:false,reason:'Drive ID, name, MIME, version, parent, size or trash status differs.'};
     return {ok:true,version:String(live.version),createdTime:String(live.createdTime||''),
       modifiedTime:String(live.modifiedTime||'')};
    }
    function catalogFormulaPlan(anchors,dashboard,required,indexRows,manifestRows,existingLast=required){
     if(!Array.isArray(anchors)||anchors.length!==CATALOG_FORMULAS||
        !Array.isArray(dashboard)||dashboard.length!==5||!Number.isSafeInteger(required)||
        required<2||required>CATALOG_MAX_ROWS)return {ok:false,reason:'Unexpected formula schema or row capacity.'};
     const ends=new Set();
     for(const [i,f] of anchors.entries()){
      if(typeof f!=='string'||!f.startsWith('=ARRAYFORMULA(IF(Manifest!D2:D')||
         i===2&&(!f.includes('Manifest!AD2:AD')||!f.includes('Manifest!C2:C'))||
         i===10&&!f.includes('Manifest!D2:D'))return {ok:false,reason:'Search Index formula anchor is missing or different.'};
      const matches=[...f.matchAll(/Manifest!([A-Z]{1,2})2:([A-Z]{1,2})(\d+)/g)];
      if(!matches.length||matches.some(m=>m[1]!==m[2]))return {ok:false,reason:'Invalid Search Index source range.'};
      for(const m of matches)ends.add(Number(m[3]));
     }
     if(ends.size!==1)return {ok:false,reason:'The Search Index has inconsistent source boundaries.'};
     const current=[...ends][0];
     if(!Number.isSafeInteger(current)||current<2||current>CATALOG_MAX_ROWS)
       return {ok:false,reason:'The Search Index boundary is invalid or too short for the existing inventory.'};
     for(const f of dashboard){
      if(typeof f!=='string'||!/^=COUNT(?:A|IF|IFS)\(/.test(f))return {ok:false,reason:'Library Dashboard formulas have changed.'};
      const hits=[...f.matchAll(/Manifest!([A-Z]{1,2})2:([A-Z]{1,2})(\d+)/g)];
      if(!hits.length||hits.some(m=>m[1]!==m[2]))return {ok:false,reason:'Dashboard formula source range is invalid.'};
     }
     const target=Math.min(CATALOG_MAX_ROWS,Math.max(required+250,Number(manifestRows)||0,
         Number(indexRows)||0,current));
     const covers=target>=required&&target<=CATALOG_MAX_ROWS;
     if(!covers)return {ok:false,reason:'The approved append exceeds the bounded Sheet capacity.'};
     const rewrite=(str)=>str.replace(/(Manifest![A-Z]{1,2}2:[A-Z]{1,2})\d+/g,'$1'+target);
     return {ok:true,target,search:anchors.map(rewrite),dashboard:dashboard.map(rewrite),
       expandManifest:target>manifestRows,expandIndex:target>indexRows,
       changedSearch:anchors.some((f,i)=>f!==rewrite(f)),
       changedDashboard:dashboard.some((f,i)=>f!==rewrite(f)),
       reason:'Existing source formulas retained; only their range endpoints may grow.'};
    }
    function catalogPlan(entries,liveFiles,source,{account,sheetId}={}){
     if(!account||!sheetId||!source||!Array.isArray(entries)||entries.length<1||
        entries.length>CATALOG_LIMIT||!Array.isArray(liveFiles)||liveFiles.length!==entries.length)
       throw new Error('Choose 1–10 missing Drive files in one verified account.');
     const seen=new Set(),rows=source.rows;
     if(!Array.isArray(rows)||!Array.isArray(source.folders)||!Array.isArray(source.anchors)||
        !Array.isArray(source.dashboard)||!Array.isArray(source.overview)||
        source.overview.length!==7||source.overview.some((x,i)=>x[0]!==CATALOG_OVERVIEW_LABELS[i]))
       throw new Error('Live Manifest, folders, formulas or Overview labels are not authoritative.');
     if(rows.length>CATALOG_MAX_ROWS||source.manifestRows>CATALOG_MAX_ROWS)throw new Error('Manifest exceeds the safe catalog size limit.');
     let last=0,blank=false;
     for(let i=0;i<rows.length;i++){
      const id=String(rows[i]?.[3]||'');
      if(id){if(!catalogId(id)||blank||seen.has(id))throw new Error('Manifest IDs contain gaps or duplicates. Manual repair required.');seen.add(id);last=i+2;}
      else blank=true;
     }
     if(last<2)throw new Error('The Manifest has no indexed file baseline.');
     const start=last+1,finish=start+entries.length-1;
     if(finish>CATALOG_MAX_ROWS)throw new Error('Manifest maximum safe row count reached.');
     if(!Array.isArray(source.destination)||source.destination.length<entries.length||
        source.destination.some(row=>Array.isArray(row)&&row.some(cell=>cell!==''&&cell!==null&&cell!==undefined)))
       throw new Error('A destination Manifest cell is occupied. Re-preview and resolve the row.');
     const formula=catalogFormulaPlan(source.anchors,source.dashboard,finish,
       source.indexRows,source.manifestRows,last);
     if(!formula.ok)throw new Error(formula.reason);
     const byFolder=new Map();
     for(const [i,row] of source.folders.entries()){
      const key=String(row?.[1]||'');
      if(key&&byFolder.has(key))throw new Error('Folders contains duplicate paths.');
      if(key)byFolder.set(key,{row:i+1,id:String(row?.[2]||'')});
     }
     const planned=[],ids=new Set();
     for(let i=0;i<entries.length;i++){
      const e=entries[i],folder=byFolder.get(e.folder);
      if(!folder||folder.id!==e.folderId||!catalogCollection(e.folder)||
         seen.has(e.fileId)||ids.has(e.fileId)||!catalogMime(e.mime))
         throw new Error('File is indexed, repeated, outside the folder catalog or has unsupported media.');
      const check=catalogDriveCheck(e,liveFiles[i]);
      if(!check.ok)throw new Error(e.name+': '+check.reason);
      ids.add(e.fileId);
      planned.push({...e,row:start+i,version:check.version,
        createdTime:check.createdTime,modifiedTime:check.modifiedTime,
        folderRow:folder.row});
     }
     return {account,sheetId,start,finish,items:planned,formula,
        overview:source.overview,baselineIDs:rows.map(r=>String(r?.[3]||'')),
        folderSnapshot:source.folders,sourceRows:source.rows,sourceFinger:JSON.stringify({
          rows:source.rows,folders:source.folders,destination:source.destination,anchors:source.anchors,
          dashboard:source.dashboard,overview:source.overview,
          indexRows:source.indexRows,manifestRows:source.manifestRows})};
    }
    function catalogEntryRow(entry){
     if(!entry||!catalogId(entry.fileId)||!catalogName(entry.name)||
        !catalogCollection(entry.folder)||!catalogMime(entry.mime))throw new Error('Invalid catalog entry.');
     const cells=Array(32).fill('');
     const write=(col,v)=>{cells[col]=v;};
     write(0,entry.collection);write(1,entry.folder);write(2,entry.name);write(3,entry.fileId);
     write(4,'https://drive.google.com/file/d/'+entry.fileId+'/view');
     write(5,entry.mime);write(6,entry.size);
     write(7,entry.createdTime);write(8,entry.modifiedTime);
     write(10,'None');write(11,'Folder name only');
     write(19,'Needs review — new Drive file indexed with owner approval; pixels not inspected');
     write(20,'Approved catalog addition only. No original media, rename, EXIF, OCR or visual review performed.');
     write(28,'Metadata from verified live Drive file; no visual inspection');
     return cells;
    }
    function catalogRequests(plan,{manifestId,indexId,dashboardId,overviewId,foldersId}={}){
     if(!plan||!Array.isArray(plan.items)||!plan.items.length||plan.items.length>CATALOG_LIMIT||
        ![manifestId,indexId,dashboardId,overviewId,foldersId].every(x=>Number.isSafeInteger(x)&&x>=0)||
        new Set([manifestId,indexId,dashboardId,overviewId,foldersId]).size!==5)
       throw new Error('Catalog update needs verified, distinct native Sheet tab IDs.');
     const cell=v=>v===''?{}:{userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:v}};
     const requests=[];
     if(plan.formula.expandManifest)requests.push({updateSheetProperties:{properties:{sheetId:manifestId,gridProperties:{rowCount:plan.formula.target}},fields:'gridProperties.rowCount'}});
     if(plan.formula.expandIndex)requests.push({updateSheetProperties:{properties:{sheetId:indexId,gridProperties:{rowCount:plan.formula.target}},fields:'gridProperties.rowCount'}});
     requests.push({updateCells:{range:{sheetId:manifestId,startRowIndex:plan.start-1,endRowIndex:plan.finish,
       startColumnIndex:0,endColumnIndex:32},rows:plan.items.map(e=>({values:catalogEntryRow(e).map(cell)})),fields:'userEnteredValue'}});
     if(plan.formula.changedSearch)requests.push({updateCells:{range:{sheetId:indexId,startRowIndex:1,endRowIndex:2,startColumnIndex:0,endColumnIndex:13},
       rows:[{values:plan.formula.search.map(f=>({userEnteredValue:{formulaValue:f}}))}],fields:'userEnteredValue'}});
     if(plan.formula.changedDashboard)requests.push({updateCells:{range:{sheetId:dashboardId,startRowIndex:2,endRowIndex:7,startColumnIndex:1,endColumnIndex:2},
       rows:plan.formula.dashboard.map(f=>({values:[{userEnteredValue:{formulaValue:f}}]})),fields:'userEnteredValue'}});
     // Restore the previously static overview counters as durable, formula-driven totals.
     const oformulas=[
      '=COUNTA(Manifest!D2:D)', '=COUNTIF(Manifest!F2:F,"image/*")',
      '=COUNTA(Manifest!D2:D)-COUNTIF(Manifest!F2:F,"image/*")',
      '=COUNTIF(Manifest!A2:A,"Memes")','=COUNTIFS(Manifest!A2:A,"Memes",Manifest!F2:F,"image/*")',
      '=COUNTIF(Manifest!A2:A,"Jacks Photos")','=COUNTIFS(Manifest!A2:A,"Jacks Photos",Manifest!F2:F,"image/*")'
     ];
     requests.push({updateCells:{range:{sheetId:overviewId,startRowIndex:9,endRowIndex:16,startColumnIndex:1,endColumnIndex:2},
       rows:oformulas.map(f=>({values:[{userEnteredValue:{formulaValue:f}}]})),fields:'userEnteredValue'}});
     const countByFolder=new Map();
     for(const row of plan.sourceRows||[]){ // supplied from fresh Manifest metadata in the guarded browser.
      const folder=String(row?.[1]||''),mime=String(row?.[5]||'');
      if(!folder||!mime)continue;
      if(!countByFolder.has(folder))countByFolder.set(folder,{total:0,images:0});
      const x=countByFolder.get(folder);x.total++;if(mime.startsWith('image/'))x.images++;
     }
     for(const item of plan.items){
      if(!countByFolder.has(item.folder))countByFolder.set(item.folder,{total:0,images:0});
      const x=countByFolder.get(item.folder);x.total++;if(item.mime.startsWith('image/'))x.images++;
     }
     const folderRows=new Map();
     for(const item of plan.items){
      const counts=countByFolder.get(item.folder);
      folderRows.set(item.folderRow,[counts.total,counts.images,counts.total-counts.images]);
     }
     for(const [row,values] of [...folderRows].sort((a,b)=>a[0]-b[0])){
      requests.push({updateCells:{range:{sheetId:foldersId,startRowIndex:row-1,endRowIndex:row,startColumnIndex:4,endColumnIndex:7},
        rows:[{values:values.map(cell)}],fields:'userEnteredValue'}});
     }
     return {requests,includeSpreadsheetInResponse:false};
    }
    return {CATALOG_LIMIT,CATALOG_MAX_ROWS,CATALOG_FORMULAS,catalogId,catalogName,catalogMime,catalogCollection,catalogCandidates,catalogDriveCheck,catalogFormulaPlan,catalogPlan,catalogEntryRow,catalogRequests};
  })();
  const CATALOG_JOURNAL_KEY='jack-vault-catalog-journal-v1';
  function catalogJournalKey(ctx){
   if(!ctx||!catalogReconcile.catalogId(ctx.account)||!catalogReconcile.catalogId(ctx.sheetId))
    throw new Error('A connected account and Sheet are required for journal storage.');
   return CATALOG_JOURNAL_KEY+'|'+ctx.account+'|'+ctx.sheetId;
  }
  function catalogContext(){return state.connected&&catalogReconcile.catalogId(state.driveIdentity)&&catalogReconcile.catalogId(state.config.sheetId)?
   {account:state.driveIdentity,sheetId:state.config.sheetId,epoch:state.authEpoch}:null;}
  function catalogLiveModel(){
   const verified=!!state.lastFullScanAt&&!state.lastFallbackScanAt&&!state.discoveryError&&
    !state.scanning&&!state.scanFailures.size&&state.syncedFolders.size===state.folderSources.length;
   const ids=state.catalogManifestIDs?.size?state.catalogManifestIDs:new Set(state.inventory.map(x=>x.id));
   return catalogReconcile.catalogCandidates(ids,state.folderSources,state.syncedFolders,{verified});
  }
  function catalogJournalSave(journal){
   if(!journal){try{localStorage.removeItem(catalogJournalKey(catalogContext()));}catch{}return;}
   // Only bounded metadata and status; no photo bytes, OAuth tokens or description text.
   const safe={version:1,account:journal.account,sheetId:journal.sheetId,status:journal.status,
    startedAt:journal.startedAt,items:journal.items.slice(0,10).map(x=>({
     fileId:x.fileId,name:x.name,row:x.row,mime:x.mime,folder:x.folder,folderId:x.folderId}))};
   const encoded=JSON.stringify(safe);
   if(encoded.length>5500)throw new Error('Catalog recovery journal exceeded its size limit.');
   localStorage.setItem(catalogJournalKey(journal),encoded);
   state.catalogJournal=safe;
  }
  function catalogJournalLoad(){
   state.catalogJournal=null;
   try{
    const ctx=catalogContext();
    if(!ctx)return;
    const raw=localStorage.getItem(catalogJournalKey(ctx));
    if(!raw)return;
    if(raw.length>5500)throw new Error('Catalog journal exceeds safe size.');
    const j=JSON.parse(raw);
    if(j.version!==1||!ctx||j.account!==ctx.account||j.sheetId!==ctx.sheetId||
       !['submitting','uncertain','synced','not-applied'].includes(j.status)||
       !Array.isArray(j.items)||!j.items.length||j.items.length>10||
       j.items.some(x=>!catalogReconcile.catalogId(x.fileId)||!Number.isSafeInteger(x.row)||
         x.row<2||!catalogReconcile.catalogName(x.name)))
      throw new Error('Journal belongs to a different account or contains invalid metadata.');
    state.catalogJournal=j;
   }catch(error){
    state.catalogMessage='Recovery journal unavailable: '+(error.message||error)+
     '. Do not repeat an uncertain import; inspect the exact Drive IDs and Sheet first.';
    state.catalogJournal={status:'uncertain',items:[],account:'',sheetId:''};
   }
  }
  function catalogClearWorkspace(){
   state.catalogSelected.clear();state.catalogPreview=null;state.catalogBusy=false;
   state.catalogMessage='';state.catalogJournal=null;
  }
  function catalogRender(){
   const model=catalogLiveModel(),ctx=catalogContext(),journal=state.catalogJournal;
   const recover=journal&&['submitting','uncertain'].includes(journal.status);
   const usable=!!ctx&&model.complete&&!state.catalogBusy&&!recover;
   const selected=[...state.catalogSelected].filter(id=>model.ready.some(x=>x.fileId===id));
   $('catalogSummary').textContent=state.catalogBusy?'Catalog operation in progress. '+state.catalogMessage:
    !model.complete?model.reason:
    model.ready.length+' unindexed file(s) eligible · '+model.blocked.length+
    ' blocked (new folders, invalid metadata or missing roots) · no automatic writes.';
   $('catalogMessage').textContent=state.catalogMessage||'A full Drive verification is required. Preview before requesting temporary Google Sheets edit permission.';
   $('catalogSelect10').disabled=!usable||!model.ready.length;
   $('catalogClear').disabled=!usable||!state.catalogSelected.size;
   $('catalogPreviewButton').disabled=!usable||!selected.length;
   $('catalogApplyButton').disabled=!usable||!state.catalogPreview;
   $('catalogRecoverButton').hidden=!recover;
   $('catalogRecoverButton').disabled=!ctx||state.catalogBusy||!journal?.items?.length;
   $('catalogJournalStatus').textContent=journal?
     'Recovery: '+journal.status+' · '+(journal.items?.length||0)+
     ' file(s). '+(recover?'Inspect Sheet read-only before trying another import.':
     journal.status==='synced'?'Independent verification completed.':'No write verified.'):
     'No catalog write history on this device.';
   const listing=model.ready.slice(0,120);
   $('catalogCandidates').innerHTML=listing.length?listing.map(e=>
    '<label class="catalog-candidate"><input type="checkbox" data-catalog-id="'+escapeHTML(e.fileId)+
    '" '+(state.catalogSelected.has(e.fileId)?'checked ':'')+(usable?'':'disabled ')+
    'aria-label="Select '+escapeHTML(e.name)+'"><span><strong>'+escapeHTML(e.name)+
    '</strong><small>'+escapeHTML(e.folder)+' · '+escapeHTML(e.mime)+
    ' · '+escapeHTML(e.fileId)+'</small></span></label>').join(''):
    '<p class="activity-empty">No eligible unindexed files in the verified folders.</p>';
   $('catalogBlocked').textContent=model.blocked.length?
     model.blocked.slice(0,5).map(x=>x.name+' ('+x.reason+')').join(' · '):'';
   $('catalogPreviewDetails').hidden=!state.catalogPreview;
   if(state.catalogPreview){
    const p=state.catalogPreview;
    $('catalogPreviewList').innerHTML=p.items.map(x=>'<li><strong>'+escapeHTML(x.name)+
     '</strong> · Manifest row '+x.row+' · '+escapeHTML(x.folder)+
     ' · visual review remains pending</li>').join('');
    $('catalogPreviewSummary').textContent='Read-only verified '+p.items.length+
     ' exact Drive file(s), empty Manifest destination rows and 13 Search Index anchors. '+
     (p.formula.changedSearch?'Search Index boundary will grow. ':'')+
     (p.formula.changedDashboard?'Dashboard range will be repaired. ':'')+
     'Folder counts and Overview totals will be reconciled. No Drive metadata or media will change.';
   }
  }
  async function catalogLiveFile(id,token){
   if(!catalogReconcile.catalogId(id))throw new Error('Invalid Drive file ID.');
   const query=new URLSearchParams({fields:'id,name,mimeType,parents,trashed,version,size,createdTime,modifiedTime',
     supportsAllDrives:'true'});
   const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?'+query;
   if(token===state.accessToken)return googleGet(url);
   const resp=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
     headers:{Authorization:'Bearer '+token}});
   if(!resp.ok)throw new Error('Drive metadata returned HTTP '+resp.status);
   return resp.json();
  }
  async function catalogReadSource(token,count){
   const sheet=encodeURIComponent(state.config.sheetId);
   const meta=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+sheet+
     '?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))',token);
   const pick=name=>{
    const hits=(meta.sheets||[]).filter(x=>x.properties?.title===name);
    if(hits.length!==1||!Number.isSafeInteger(hits[0].properties.sheetId))throw new Error('Missing or ambiguous '+name+' tab.');
    return hits[0].properties;
   };
   const tabs={manifest:pick('Manifest'),index:pick('Search Index'),
    folders:pick('Folders'),overview:pick('Overview'),dashboard:pick('Library Dashboard')};
   const size=tabs.manifest.gridProperties?.rowCount;
   if(!Number.isSafeInteger(size)||size<2||size>catalogReconcile.CATALOG_MAX_ROWS)
     throw new Error('Manifest row count exceeds the safe supported range.');
   const ranges=['Manifest!A1:B'+size,'Manifest!D1:D'+size,'Manifest!F1:F'+size,
    'Manifest!A1:AF1','Folders!A1:G'+tabs.folders.gridProperties.rowCount,
    "'Search Index'!A2:M2","'Library Dashboard'!B3:B7",'Overview!A10:B16'];
   const params=new URLSearchParams({valueRenderOption:'FORMULA'});
   ranges.forEach(x=>params.append('ranges',x));
   const data=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+sheet+
     '/values:batchGet?'+params,token);
   if(!Array.isArray(data.valueRanges)||data.valueRanges.length!==ranges.length)
     throw new Error('A required catalog source range could not be read.');
   const v=data.valueRanges.map(x=>x.values||[]);
   const header=v[3]?.[0]||[];
   if(header[2]!=='Original filename'||header[3]!=='Drive file ID'||
      header[5]!=='MIME type'||header[19]!=='Review status'||
      header[28]!=='Analysis method')
     throw new Error('Manifest schema differs; additions are blocked.');
   const rows=[];
   for(let i=1;i<Math.max(v[0].length,v[1].length,v[2].length);i++){
    const row=[];row[0]=v[0][i]?.[0]||'';row[1]=v[0][i]?.[1]||'';
    row[3]=v[1][i]?.[0]||'';row[5]=v[2][i]?.[0]||'';rows.push(row);
   }
   const last=rows.reduce((n,row,i)=>row[3]?i+2:n,1);
   const start=last+1,end=start+count-1;
   if(end>catalogReconcile.CATALOG_MAX_ROWS)throw new Error('Catalog capacity limit reached.');
   const param=new URLSearchParams({valueRenderOption:'FORMULA'});
   const tailKind=[];
   // New rows may be beyond the current grid. Never ask Google Sheets to read
   // an out-of-bounds A1 range before a separately approved grid expansion.
   if(start<=size){
    param.append('ranges','Manifest!A'+start+':AF'+Math.min(end,size));
    tailKind.push('manifest');
   }
   if(start<=tabs.index.gridProperties.rowCount){
    param.append('ranges',"'Search Index'!C"+start+':K'+
     Math.min(end,tabs.index.gridProperties.rowCount));
    tailKind.push('index');
   }
   let tailRanges=[];
   if(tailKind.length){
    const tails=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+sheet+
     '/values:batchGet?'+param,token);
    if(!Array.isArray(tails.valueRanges)||tails.valueRanges.length!==tailKind.length)
      throw new Error('Manifest destination could not be verified.');
    tailRanges=tails.valueRanges;
   }
   const tailAt=kind=>tailKind.indexOf(kind)>=0?tailRanges[tailKind.indexOf(kind)]?.values||[]:[];
   const destination=Array.from({length:count},(_,i)=>tailAt('manifest')[i]||[]);
   if(tailAt('index').some(r=>r.some(x=>x!=='')))
     throw new Error('Search Index destination already has data. Refusing to overwrite it.');
   return {tabs,rows,destination,folders:v[4],anchors:v[5][0]||[],
    dashboard:v[6].map(r=>String(r?.[0]||'')),overview:v[7],
    manifestRows:size,indexRows:tabs.index.gridProperties.rowCount};
  }
  async function catalogReadPreview(){
   const ctx=catalogContext(),model=catalogLiveModel();
   if(!ctx||!model.complete||state.catalogBusy)return;
   const entries=[...state.catalogSelected].map(id=>model.ready.find(x=>x.fileId===id));
   if(!entries.length||entries.length>catalogReconcile.CATALOG_LIMIT||entries.some(x=>!x)){
    state.catalogMessage='Choose 1–10 eligible files in the verified Drive catalog.';catalogRender();return;
   }
   state.catalogBusy=true;state.catalogPreview=null;state.catalogMessage='Read-only preflight of live Drive files and Manifest identity…';
   catalogRender();
   try{
    const lives=await Promise.all(entries.map(e=>catalogLiveFile(e.fileId,state.accessToken)));
    const source=await catalogReadSource(state.accessToken,entries.length);
    if(!catalogContext()||ctx.epoch!==state.authEpoch||ctx.sheetId!==state.config.sheetId||
       ctx.account!==state.driveIdentity)throw new Error('Account changed during preview.');
    const plan=catalogReconcile.catalogPlan(entries,lives,source,ctx);
    state.catalogPreview=plan;
    state.catalogMessage='Preview verified. No Sheet or Drive writes. Inspect the exact additions, then approve explicitly.';
   }catch(error){state.catalogMessage='Preview blocked: '+(error.message||error);}
   finally{state.catalogBusy=false;if(state.view==='health')catalogRender();}
  }
  function catalogSession(ctx){return !!ctx&&state.connected&&state.authEpoch===ctx.epoch&&
   state.driveIdentity===ctx.account&&state.config.sheetId===ctx.sheetId;}
  async function catalogVerifyRows(items,token){
   const params=new URLSearchParams({valueRenderOption:'FORMATTED_VALUE'});
   const start=items[0].row,end=items[items.length-1].row;
   params.append('ranges','Manifest!A'+start+':F'+end);
   params.append('ranges',"'Search Index'!C"+start+':K'+end);
   const sheet='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(state.config.sheetId);
   const data=await sheetWriteFetch(sheet+'/values:batchGet?'+params,token);
   if(!Array.isArray(data.valueRanges)||data.valueRanges.length!==2)return {ok:false,reason:'Read-back ranges missing.'};
   const manifest=data.valueRanges[0]?.values||[],index=data.valueRanges[1]?.values||[];
   let confirmed=0;
   for(const [i,item] of items.entries()){
    const m=manifest[i]||[],ix=index[i]||[];
    if(m[2]===item.name&&m[3]===item.fileId&&m[5]===item.mime&&
       ix[0]===item.name&&ix[8]===item.fileId)confirmed++;
   }
   return {ok:confirmed===items.length,confirmed,total:items.length,
    reason:confirmed===items.length?'Every Manifest row and formula-derived index identity verified.':
      'Only '+confirmed+'/'+items.length+' appended files verified. Do not replay this batch.'};
  }
  async function catalogVerifyAccount(token,ctx){
   const r=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{
    method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+token}});
   if(!r.ok)throw new Error('Cannot verify the temporary Sheets-write Google account.');
   const data=await r.json();
   if(data.user?.permissionId!==ctx.account)throw new Error('Temporary write grant belongs to another account.');
  }
  async function catalogApply(){
   const plan=state.catalogPreview,ctx=catalogContext();
   if(!plan||!ctx||state.catalogBusy||state.catalogJournal&&
     ['submitting','uncertain'].includes(state.catalogJournal.status))return;
   if(!confirm('Import '+plan.items.length+' newly discovered Drive file(s) into Manifest? This requires temporary broad Google Sheets edit permission. Nothing will be renamed or moved.'))return;
   state.catalogBusy=true;state.catalogMessage='Waiting for temporary Sheets write authorization…';catalogRender();
   let submitted=false;
   try{
    const token=await sheetWriteAuthorize('catalogSheetDesktop');
    if(!catalogSession(ctx)||state.view!=='health')throw new Error('Account or view changed before approval.');
    await catalogVerifyAccount(token,ctx);
    const model=catalogLiveModel();
    if(!model.complete||plan.items.some(x=>!model.ready.some(y=>y.fileId===x.fileId&&y.name===x.name&&y.folderId===x.folderId)))
     throw new Error('The full Drive scan changed. Run verification again.');
    const entries=plan.items.map(x=>model.ready.find(y=>y.fileId===x.fileId));
    const live=await Promise.all(entries.map(x=>catalogLiveFile(x.fileId,token)));
    const source=await catalogReadSource(token,entries.length);
    const next=catalogReconcile.catalogPlan(entries,live,source,ctx);
    if(next.sourceFinger!==plan.sourceFinger||next.start!==plan.start||
       next.items.some((x,i)=>x.version!==plan.items[i].version))
     throw new Error('Manifest, Drive version or formulas changed after preview. Re-preview.');
    if(!confirm('FINAL APPROVAL: append '+next.items.length+' exact file ID(s) to Manifest rows '+
      next.start+'–'+next.finish+', reconcile Search Index, Library Dashboard, Overview and affected folder counts? New files remain Needs Review. This cannot be undone by app-version rollback.'))throw new Error('Final approval cancelled. No writes sent.');
    if(!catalogSession(ctx)||state.view!=='health')throw new Error('Session changed. No writes sent.');
    // Live read immediately after final consent; Sheet does not support atomic compare-and-swap.
    const finalLive=await Promise.all(entries.map(x=>catalogLiveFile(x.fileId,token)));
    const fresh=await catalogReadSource(token,entries.length);
    const last=catalogReconcile.catalogPlan(entries,finalLive,fresh,ctx);
    if(last.sourceFinger!==next.sourceFinger||last.items.some((x,i)=>x.version!==plan.items[i].version))
     throw new Error('Another edit happened during approval. No catalog write submitted.');
    const batch=catalogReconcile.catalogRequests(last,{
      manifestId:fresh.tabs.manifest.sheetId,indexId:fresh.tabs.index.sheetId,
      foldersId:fresh.tabs.folders.sheetId,overviewId:fresh.tabs.overview.sheetId,
      dashboardId:fresh.tabs.dashboard.sheetId});
    const journal={account:ctx.account,sheetId:ctx.sheetId,status:'submitting',
      startedAt:new Date().toISOString(),items:last.items};
    catalogJournalSave(journal);
    submitted=true;state.catalogMessage='Submitting one approved Sheets transaction. Awaiting read-back…';catalogRender();
    const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(ctx.sheetId)+':batchUpdate';
    const reply=await sheetWriteFetch(url,token,{method:'POST',payload:batch});
    if(!Array.isArray(reply.replies)||reply.replies.length!==batch.requests.length)
     throw new Error('Sheets batch response was incomplete. Read-only inspection required.');
    const check=await catalogVerifyRows(last.items,token);
    if(!check.ok)throw new Error(check.reason);
    catalogJournalSave({...journal,status:'synced'});
    submitted=false; // Never downgrade a confirmed Sheet commit due to a UI/log refresh error.
    state.catalogPreview=null;state.catalogSelected.clear();
    state.catalogMessage='Verified '+last.items.length+' new Manifest record(s) and Search Index identities. Original Drive files unchanged.';
    try{
     logActivity('sheet-write',{count:last.items.length});
     await refreshSheetAndDrive();
    }catch(refreshError){
     state.catalogMessage+=' Gallery refresh could not complete; press Sync Sheet + Drive.';
    }
   }catch(error){
    if(submitted){
     const j=state.catalogJournal;
     try{catalogJournalSave({...j,status:'uncertain'});}catch{}
     state.catalogMessage='IMPORT UNCERTAIN: '+(error.message||error)+
      ' Do not submit again. Use Read-only recovery to inspect Manifest and Search Index.';
    }else state.catalogMessage='Catalog approval stopped before writing: '+(error.message||error);
   }finally{state.catalogBusy=false;if(state.view==='health')catalogRender();}
  }
  async function catalogRecover(){
   const ctx=catalogContext(),j=state.catalogJournal;
   if(!ctx||!j||!['submitting','uncertain'].includes(j.status)||!j.items?.length||state.catalogBusy)return;
   state.catalogBusy=true;state.catalogMessage='Checking the recorded exact Manifest rows and index identities without writing…';catalogRender();
   try{
    const checked=await catalogVerifyRows(j.items,state.accessToken);
    if(!catalogSession(ctx))throw new Error('Account changed during recovery.');
    if(checked.ok){
     catalogJournalSave({...j,status:'synced'});
     state.catalogMessage='Recovered: all '+checked.confirmed+' files are already indexed. No second POST was sent.';
     state.catalogSelected.clear();state.catalogPreview=null;
     await refreshSheetAndDrive();
    }else if(checked.confirmed===0){
     const source=await catalogReadSource(state.accessToken,j.items.length);
     if(source.rows.some(r=>j.items.some(x=>x.fileId===r[3])))
      throw new Error('Some identities appear at unexpected rows. Manual reconciliation required.');
     catalogJournalSave({...j,status:'not-applied'});
     state.catalogMessage='No exact rows or Drive IDs were found. Re-run full scan and preview before any new approval.';
    }else{
     state.catalogMessage='Partial or conflicting catalog state: '+checked.reason+
      ' Manual inspection required. No write was attempted.';
    }
   }catch(error){state.catalogMessage='Recovery blocked: '+(error.message||error)+'. No write attempted.';}
   finally{state.catalogBusy=false;if(state.view==='health')catalogRender();}
  }
  function catalogInitEvents(){
   $('catalogSelect10').onclick=()=>{
    const ids=catalogLiveModel().ready.slice(0,catalogReconcile.CATALOG_LIMIT);
    state.catalogSelected=new Set(ids.map(x=>x.fileId));state.catalogPreview=null;catalogRender();
   };
   $('catalogClear').onclick=()=>{state.catalogSelected.clear();state.catalogPreview=null;catalogRender();};
   $('catalogCandidates').onchange=event=>{
    const id=event.target?.dataset?.catalogId;
    if(!id||state.catalogBusy)return;
    if(event.target.checked){
     if(state.catalogSelected.size>=catalogReconcile.CATALOG_LIMIT){event.target.checked=false;return;}
     state.catalogSelected.add(id);
    }else state.catalogSelected.delete(id);
    state.catalogPreview=null;catalogRender();
   };
   $('catalogPreviewButton').onclick=catalogReadPreview;
   $('catalogApplyButton').onclick=catalogApply;
   $('catalogRecoverButton').onclick=catalogRecover;
  }
  /* GENERATED CATALOG 11A END */

  /* PHASE 11C INTEGRITY CONTROLLER START */
  function integrityIdentity(){
    const ctx=activityContext();
    return state.connected&&state.accessToken&&ctx?.account&&ctx?.sheetId&&state.snapshotLoadedAt?
      ctx.account+'|'+ctx.sheetId+'|'+state.snapshotLoadedAt:'';
  }
  function integrityReset(){
    if(state.integrityAbort)state.integrityAbort.abort();
    state.integrityAbort=null;state.integrityRunning=false;
    if(state.recoveryAbort)state.recoveryAbort.abort();
    state.recoveryAbort=null;state.recoveryBusy=false;state.recoveryPreview=null;
    state.recoveryPage=1;state.recoveryMessage='';
    state.integrityRows=[];state.integrityKey='';
    state.integrityPage=1;state.integrityMessage='';
  }
  function integrityActive(key,epoch,abort){
    return !!key&&key===integrityIdentity()&&state.authEpoch===epoch&&
      !abort.signal.aborted&&state.integrityAbort===abort;
  }
  function integrityRender(){
    const active=integrityIdentity();
    // An old Sheet snapshot or account must never be presented as current.
    if(state.integrityKey&&state.integrityKey!==active)integrityReset();
    const model=filenameIntegrity.integrityPage(state.integrityRows,{
      filter:state.integrityFilter,query:state.integrityQuery,page:state.integrityPage
    });
    state.integrityPage=model.page;
    $('integrityStart').disabled=!active||state.integrityRunning;
    $('integrityStart').textContent=state.integrityRows.length?'Resume / recheck pending':'Start live name audit';
    $('integrityCancel').disabled=!state.integrityRunning;
    $('integrityExport').disabled=!state.integrityRows.length;
    $('integritySearch').value=state.integrityQuery;
    $('integrityFilter').value=model.filter;
    $('integrityPrev').disabled=model.page<=1;
    $('integrityNext').disabled=model.page>=model.pages;
    $('integrityPageLabel').textContent=model.page+' / '+model.pages+' · '+model.total+' matching';
    const done=state.integrityRows.filter(x=>!['sheet-unverified','original-unverified'].includes(x.status)).length;
    const counts=model.counts;
    $('integritySummary').textContent=state.integrityMessage||
      (active?('Filename integrity is read-only. '+done+' of '+counts.total+
      ' records classified; '+(counts['live-verified']||0)+
      ' recorded names independently verified, '+(counts['original-unchanged']||0)+
      ' originals unchanged, '+(counts.drift||0)+' live drifts, '+
      (counts['external-rename']||0)+' outside renames and '+
      (counts.inaccessible||0)+' metadata errors.'):
      'Connect the same Google account and indexed Sheet to audit live filenames.');
    $('integrityProgress').max=Math.max(1,counts.total);
    $('integrityProgress').value=done;
    $('integrityCounts').textContent=(counts['live-verified']||0)+' verified recorded · '+
      (counts['original-unchanged']||0)+' originals unchanged · '+
      (counts['sheet-unverified']||0)+(counts['original-unverified']||0)+
      ' unverified · '+(counts.drift||0)+' drift · '+
      (counts['external-rename']||0)+' externally renamed · '+
      (counts.inaccessible||0)+' inaccessible · '+
      (counts.blocked||0)+' blocked · '+(counts.uncertain||0)+' uncertain';
    $('integrityList').innerHTML=model.items.length?
      model.items.map(x=>'<article class="integrity-item" data-integrity-status="'+escapeHTML(x.status)+'">'+
       '<strong>'+escapeHTML(x.expected)+'</strong><span class="integrity-status">'+
       escapeHTML(x.status)+'</span><small>'+escapeHTML(x.folder)+' · Manifest row '+
       escapeHTML(String(x.row))+' · '+escapeHTML(x.fileId)+'</small>'+
       (x.liveName?'<p>Live Drive: '+escapeHTML(x.liveName)+'</p>':'')+
       '<p>'+escapeHTML(x.reason)+'</p>'+
       (x.checkedAt?'<small>Checked '+escapeHTML(x.checkedAt)+'</small>':'')+'</article>').join(''):
       '<p class="activity-empty">No records match. Start a read-only audit or change the filter.</p>';
    recoveryRender();
  }
  async function integrityRun(){
    const key=integrityIdentity(),epoch=state.authEpoch;
    if(!key||state.integrityRunning)return;
    if(!state.integrityRows.length||state.integrityKey!==key){
      integrityReset();
      state.integrityKey=key;
      const folderIds=new Map(state.baseFolderSources.map(x=>[x.path,x.id]));
      state.integrityRows=filenameIntegrity.integritySource(state.inventory,state.smartJournal)
        .map(x=>({...x,folderId:folderIds.get(x.folder)||''}))
        .map(x=>x.folderId?x:{...x,status:'blocked',reason:'Indexed parent folder ID not verified; audit blocked.'});
    }
    const pending=[];
    state.integrityRows.forEach((x,i)=>{
      if(['sheet-unverified','original-unverified'].includes(x.status))pending.push(i);
    });
    if(!pending.length){
      state.integrityMessage='Read-only audit has no pending rows; no remote changes were requested.';
      integrityRender();return;
    }
    const controller=new AbortController();state.integrityAbort=controller;state.integrityRunning=true;
    state.integrityMessage='Reading exact file IDs from Drive. No Sheet or media writes.';
    integrityRender();
    let cursor=0,completed=0;
    async function worker(){
      while(cursor<pending.length&&integrityActive(key,epoch,controller)){
        const index=pending[cursor++],row=state.integrityRows[index];
        const fields=new URLSearchParams({fields:'id,name,mimeType,parents,trashed,version,modifiedTime',supportsAllDrives:'true'});
        const url='https://www.googleapis.com/drive/v3/files/'+
          encodeURIComponent(row.fileId)+'?'+fields;
        let live;
        try{live=await googleGet(url,{signal:controller.signal});}
        catch(error){if(!integrityActive(key,epoch,controller))break;
          live={error:'Live metadata request failed'};}
        if(!integrityActive(key,epoch,controller))break;
        state.integrityRows[index]=filenameIntegrity.integrityCompare(
          row,live,new Date().toISOString());
        completed++;
        if(completed%12===0&&state.view==='health')integrityRender();
      }
    }
    try{await Promise.all(Array.from({length:Math.min(4,pending.length)},()=>worker()));}
    finally{
      const valid=key===integrityIdentity()&&state.authEpoch===epoch&&state.integrityAbort===controller;
      if(valid){
        state.integrityAbort=null;state.integrityRunning=false;
        state.integrityMessage=controller.signal.aborted?
          'Audit paused: '+completed+' additional files checked. Resume uses the same in-memory snapshot.':
          'Read-only pass finished: '+completed+' additional file checks. Review statuses below; no writes performed.';
        if(state.view==='health')integrityRender();
      }
    }
  }
  function integrityCancel(){
    if(state.integrityAbort){
      state.integrityAbort.abort();
      state.integrityRunning=false;state.integrityAbort=null;
      state.integrityMessage='Audit paused. Verified results remain in memory for this account and Sheet only.';
    }
    if(state.view==='health')integrityRender();
  }
  function integrityExport(){
    if(!state.integrityRows.length)return;
    const csv=filenameIntegrity.integrityCSV(state.integrityRows);
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='jacks-image-vault-integrity-local.csv';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  /* PHASE 11C INTEGRITY CONTROLLER END */

  /* PHASE 11D RECOVERY CONTROLLER START */
  function recoveryModel(){
    // Read private visual evidence already loaded from the matching Sheet.
    const sources=state.inventory.map(x=>({...x,stage:reviewStage(x)}));
    return recoveryDesk.recoveryBuild(state.integrityRows,sources,{
      filter:state.recoveryFilter,query:state.recoveryQuery,page:state.recoveryPage
    });
  }
  function recoveryRender(){
    const model=recoveryModel(),counts=model.counts;
    state.recoveryPage=model.page;
    const connected=!!integrityIdentity()&&state.integrityKey===integrityIdentity();
    $('recoveryFilter').value=model.filter;
    $('recoverySearch').value=state.recoveryQuery;
    $('recoverySearch').disabled=!connected;
    $('recoveryFilter').disabled=!connected;
    $('recoveryExport').disabled=!connected||!state.integrityRows.length;
    $('recoveryPrev').disabled=!connected||model.page<=1;
    $('recoveryNext').disabled=!connected||model.page>=model.pages;
    $('recoveryPageLabel').textContent=model.page+' / '+model.pages+' · '+model.total+' matching';
    $('recoveryStatus').textContent=state.recoveryMessage||
      (!connected?'Run Filename Integrity on the connected account before reviewing recovery cases.':
       counts.issues+' file-integrity issue(s) · '+counts.unverified+' unchecked · '+
       counts.verified+' independently matched. No automatic repair is possible.');
    $('recoveryCounts').textContent=
      counts.issues+' integrity issues · '+counts.needsVisual+' visuals pending · '+
      counts.posterOnly+' poster-only videos · '+counts.sampledVideo+
      ' videos with sampled frames · '+counts.dateEvidence+
      ' without verified capture-date evidence (not failed visual reviews).';
    $('recoveryList').innerHTML=model.items.length?model.items.map(x=>{
      const e=escapeHTML,canCheck=connected&&!state.recoveryBusy&&!state.integrityRunning&&
        recoveryDesk.recoveryCanRecheck(x);
      const checked=!!x.checkedAt;
      const requiresReview=x.evidence.needsVisual;
      const canInspect=connected&&state.inventory.some(i=>i.id===x.fileId);
      return '<article class="recovery-card" data-recovery-status="'+e(x.status)+'">'+
       '<div class="recovery-header"><strong>'+e(x.expected)+'</strong>'+
       '<span class="integrity-status">'+e(x.status)+'</span></div>'+
       '<small>'+e(x.folder)+' · Manifest '+e(String(x.row))+' · '+e(x.fileId)+'</small>'+
       (x.liveName?'<p>Actual Drive name: '+e(x.liveName)+'</p>':'')+
       '<p>'+e(x.action.reason)+'</p>'+
       '<p class="recovery-evidence">'+e(x.evidence.label)+'</p>'+
       (checked?'<small>Last independent check: '+e(x.checkedAt)+'</small>':'')+
       '<div class="recovery-actions">'+
       (canCheck?'<button type="button" class="btn outline" data-recovery-recheck="'+e(x.fileId)+'">Fresh live recheck</button>':'')+
       (x.action.kind==='activity'&&connected?'<button type="button" class="btn outline" data-recovery-activity="'+e(x.fileId)+'">Inspect Activity &amp; Undo</button>':'')+
       (['inspect','blocked'].includes(x.action.kind)&&connected?
        '<button type="button" class="btn outline" data-recovery-naming="'+e(x.fileId)+'">Inspect guarded naming desk</button>':'')+
       (canInspect&&(requiresReview||x.action.kind==='inspect')?
         '<button type="button" class="btn outline" data-recovery-media="'+e(x.fileId)+'">Review original media</button>':'')+
       '</div></article>';
    }).join(''):
      '<p class="activity-empty">'+(connected?'No cases match this filter. The audit results remain available under All.':
       'Start the read-only filename audit above to populate recovery cases.')+'</p>';
    const p=state.recoveryPreview;
    $('recoveryVerifiedPreview').hidden=!p||!connected;
    if(p&&connected){
      $('recoveryVerifiedPreviewText').textContent=
       'Fresh read-only preflight: '+p.fileId+' · '+p.mime+' · version '+p.version+
       ' · parent '+p.folderId+' · expected "'+p.expected+'" · live "'+p.liveName+'". '+
       'Live metadata checked against the currently loaded account-bound Sheet snapshot; the Sheet was not re-read. No edit was requested. '+
       'To change a name, use the separately approved naming workflow and let it recheck the current file.';
    }
  }
  async function recoveryRecheckOne(fileId){
    const key=integrityIdentity(),epoch=state.authEpoch,ctx=activityContext();
    if(!key||state.integrityKey!==key||state.recoveryBusy||state.integrityRunning||!ctx)return;
    const index=state.integrityRows.findIndex(x=>x.fileId===fileId);
    const row=state.integrityRows[index];
    if(index<0||!recoveryDesk.recoveryCanRecheck(row))return;
    const controller=new AbortController();
    state.recoveryBusy=true;state.recoveryAbort=controller;state.recoveryPreview=null;
    state.recoveryMessage='Rechecking the exact Drive ID and live version read-only…';
    recoveryRender();
    try{
      const params=new URLSearchParams({
        fields:'id,name,mimeType,parents,trashed,version,modifiedTime',
        supportsAllDrives:'true'
      });
      const url='https://www.googleapis.com/drive/v3/files/'+
        encodeURIComponent(fileId)+'?'+params;
      let live;
      try{live=await googleGet(url,{signal:controller.signal});}
      catch(error){live={error:'Drive metadata unavailable'};}
      // No stale result may cross an account, Sheet, authorization or inventory change.
      if(controller.signal.aborted||state.authEpoch!==epoch||
         integrityIdentity()!==key||state.integrityKey!==key||
         state.recoveryAbort!==controller)return;
      const when=new Date().toISOString();
      const baseline={...row,status:row.recorded?'sheet-unverified':'original-unverified'};
      const next=filenameIntegrity.integrityCompare(baseline,live,when);
      state.integrityRows[index]=next;
      const verification=recoveryDesk.recoveryPreflight(row,live,{
        account:ctx.account,sheetId:ctx.sheetId,snapshot:state.snapshotLoadedAt
      });
      state.recoveryPreview=verification.ok?verification.plan:null;
      state.recoveryMessage=verification.ok?
        'Fresh Drive metadata verified. '+next.status+'. No write or approval implied.':
        'No repair authorized: '+verification.reason+' Result: '+next.status+'.';
    }finally{
      if(state.recoveryAbort===controller){
        state.recoveryAbort=null;state.recoveryBusy=false;
        if(state.view==='health')integrityRender();
      }
    }
  }
  function recoveryOpenNaming(fileId){
    const key=integrityIdentity();
    if(!key||state.integrityKey!==key||state.recoveryBusy||
       !state.integrityRows.some(x=>x.fileId===fileId))return;
    // Navigation only. Do not stage a rename or reuse an old preview.
    state.filenameFilter='all';
    state.filenameQuery=fileId;
    state.filenamePage=1;
    state.filenameMessage='Opened from the read-only Recovery Desk. Inspect this exact Drive ID, '+
      'but no rename has been staged or approved. Existing safeguards still apply.';
    displayPage('filename-review');
  }
  function recoveryOpenActivity(fileId){
    const key=integrityIdentity();
    if(!key||state.integrityKey!==key||state.recoveryBusy||
       !state.integrityRows.some(x=>x.fileId===fileId))return;
    state.activityFilter='all';state.activityQuery=fileId;state.activityPage=1;
    displayPage('activity');
  }
  function recoveryOpenMedia(fileId){
    const key=integrityIdentity();
    if(!key||state.integrityKey!==key||!state.inventory.some(x=>x.id===fileId))return;
    openImage(fileId);
  }
  function recoveryEvents(event){
    const button=event.target.closest('button[data-recovery-recheck],'+
      'button[data-recovery-naming],button[data-recovery-activity],button[data-recovery-media]');
    if(!button||!$('recoveryList').contains(button))return;
    const id=button.dataset.recoveryRecheck||button.dataset.recoveryNaming||
      button.dataset.recoveryActivity||button.dataset.recoveryMedia;
    if(!id||!state.integrityRows.some(x=>x.fileId===id))return;
    if(button.dataset.recoveryRecheck)void recoveryRecheckOne(id);
    else if(button.dataset.recoveryNaming)recoveryOpenNaming(id);
    else if(button.dataset.recoveryActivity)recoveryOpenActivity(id);
    else if(button.dataset.recoveryMedia)recoveryOpenMedia(id);
  }
  /* PHASE 11D RECOVERY CONTROLLER END */


  async function readSpreadsheetSnapshot() {
      const id = encodeURIComponent(state.config.sheetId);
      const ranges = ["'Search Index'!A:M", "'Manifest'!A:L", "'Folders'!A:G", "'Manifest'!T:T", "'Manifest'!AC:AC", "'Manifest'!R:R", "'Manifest'!AD:AD", "'Manifest'!V:W"];
      const params = ranges.map(x => `ranges=${encodeURIComponent(x)}`).join('&');
      const data = await googleGet(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet?${params}&valueRenderOption=FORMATTED_VALUE`);
      const index = data.valueRanges?.[0]?.values || [];
      const manifest = data.valueRanges?.[1]?.values || [];
      const folders = data.valueRanges?.[2]?.values || [];
      const reviewStatuses = data.valueRanges?.[3]?.values || [];
      const analysisMethods = data.valueRanges?.[4]?.values || [];
      const proposedFilenames = data.valueRanges?.[5]?.values || [];
      const currentFilenames = data.valueRanges?.[6]?.values || [];
      const manifestFingerprints = data.valueRanges?.[7]?.values || [];
      if ((index[0] || [])[0] !== 'Collection' || (manifest[0] || [])[0] !== 'Collection' ||
          reviewStatuses[0]?.[0] !== 'Review status' || analysisMethods[0]?.[0] !== 'Analysis method')
        throw new Error('This inventory needs Search Index and Manifest visual-review columns. No existing data was changed.');
      const byId = new Map();
      for (let row=1;row<manifest.length;row++) {
        const r=manifest[row]||[];
        if (safeId(r[3])) byId.set(r[3], {
          url:r[4]||'',mime:r[5]||'',size:Number(r[6]||0),
          review:reviewStatuses[row]?.[0]||'',analysisMethod:analysisMethods[row]?.[0]||'',
          manifestRow:row+1,manifestOriginalName:r[2]||'',
          manifestProposedName:proposedFilenames[row]?.[0]||'',
          manifestCurrentName:currentFilenames[row]?.[0]||'',
           manifestSHA:manifestFingerprints[row]?.[0]||'',manifestPHash:manifestFingerprints[row]?.[1]||'',
          filenameDate:r[9]||'',filenameDateEvidence:r[10]||'',
          driveCreatedAt:r[7]||'',driveModifiedAt:r[8]||''
        });
      }
      const images = [];
      const found = new Set();
      for (let ix=1;ix<index.length;ix++) {
        const r=index[ix]||[];
        const id = r[10]; const source = byId.get(id);
        if (!safeId(id) || !source || !supportedMedia(source.mime) || found.has(id)) continue;
        found.add(id);
        images.push(mediaContract.normalizeMediaRecord({id,collection:r[0]||'',folder:r[1]||'',name:r[2]||'Untitled image',description:r[4]||'',tags:r[5]||'',captureDate:r[7]||'',filenameDate:source.filenameDate,filenameDateEvidence:source.filenameDateEvidence,
        driveCreatedAt:source.driveCreatedAt,driveModifiedAt:source.driveModifiedAt,review:source.review||r[9]||'',analysisMethod:source.analysisMethod,confidence:r[11]||'',category:r[12]||'',mime:source.mime,size:source.size,url:linkToDrive({id}),demo:false,
          manifestRow:source.manifestRow,indexRow:ix+1,manifestOriginalName:source.manifestOriginalName,
          manifestProposedName:source.manifestProposedName,manifestCurrentName:source.manifestCurrentName,
           manifestSHA:source.manifestSHA,manifestPHash:source.manifestPHash}));
      }
      if (!images.length) throw new Error('No matching media rows were found. Check the inventory spreadsheet ID.');
      const baseFolderSources = folders.slice(1).filter(r=>safeId(r[2]) && /^((Memes)|(Jacks Photos))\//.test(r[1]||''))
        .map(r=>({path:r[1],id:r[2],indexedTotal:Number(r[4]||0),inventoryPath:r[1],discovered:false}));
    return {images,baseFolderSources,manifestIDs:new Set(byId.keys())};
  }
  async function loadLiveIndex() {
    integrityReset();
    similarityClearDrive(true);
    const authorizationEpoch=state.authEpoch;
    // Invalidate previous scans before loading a refreshed spreadsheet snapshot.
    stopScans();
    const btn = $('connectButton'); btn.disabled = true; btn.textContent = 'Reading library…';
    try {
      // Bind cached file metadata to the actual signed-in Drive account.
      // If unavailable, the app continues without using local cache.
      state.driveIdentity=null;
      try{
        const about=await googleGet('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)');
        if(safeId(about?.user?.permissionId))state.driveIdentity=about.user.permissionId;
      }catch{}
      const {images,baseFolderSources,manifestIDs}=await readSpreadsheetSnapshot();
      if(authorizationEpoch!==state.authEpoch||!state.accessToken)return;
      state.snapshotLoadedAt=new Date().toISOString();
      state.lastSyncError='';
      state.inventory=images;
      state.catalogManifestIDs=manifestIDs;
      state.baseFolderSources=baseFolderSources;
      state.folderSources=baseFolderSources.slice();
      state.libraryRoots=[];state.lastDiscoveryAt=null;state.lastFallbackScanAt=null;state.discoveryError=null;
      state.syncedFolders.clear();state.health.clear();state.scanFailures.clear();state.lastScanAt=null;state.lastFullScanAt=null;state.changeToken=null;
      clearThumbnailCache(); state.images = images; state.connected = true; state.folder = 'all'; state.page = 1;
      const reviewLoadWarning=loadReviewNotes();
      state.sheetWriteStaged.clear();state.sheetWritePreview=null;state.sheetWriteMessage='';
      state.catalogSelected.clear();state.catalogPreview=null;state.catalogBusy=false;state.catalogMessage='';
      catalogJournalLoad();
      state.reconcilePrepared=null;state.reconcileMessage='';
      state.sheetUndoPreview=null;state.sheetUndoMessage='';
      state.driveUndoPreview=null;state.driveUndoMessage='';
      state.managerFilter='all';state.managerQuery='';state.managerPage=1;
      filenameReviewReset();
      loadActivityHistory();
      loadSmartJournal();
      loadSavedSearches();
      loadSmartCollections();
       albumLoad();
      state.memoryYear='all';state.memorySource='all';state.memorySelection={key:'all',source:'all'};
      if(restoreSyncCache())mergeLiveFolders();
      buildFolderIndex(); updateStatus();
      const resumed=restoreBrowsingPosition();
      displayPage(resumed?state.view:'home',{reset:false,scroll:false});
      if(resumed)finishBrowsingRestore();
      clearAlert();
      saveAutoBinding();
      if(reviewLoadWarning)alertUser('Drive connected, but '+reviewLoadWarning,'error');
      else alertUser(`${format(images.length)} files loaded from your read-only Drive inventory. Originals unchanged.`, 'success');
      logActivity('inventory',{count:images.length});
      scheduleScans();
    } catch (error) {
      if(authorizationEpoch!==state.authEpoch)return;
      // An unsuccessful refresh must not leave the previous user's private index in memory.
      stopScans();clearThumbnailCache();
      state.inventory=[];state.catalogManifestIDs.clear();state.folderSources=[];state.baseFolderSources=[];state.libraryRoots=[];state.lastDiscoveryAt=null;state.lastFallbackScanAt=null;state.discoveryError=null;state.syncedFolders.clear();state.health.clear();state.scanFailures.clear();state.lastScanAt=null;state.changeToken=null;state.driveIdentity=null;state.lastFullScanAt=null;
      state.images=DEMO;state.connected=false;state.reviewEdits.clear();state.savedSearches=[];state.activeSavedSearch='';state.smartCollections=[];state.smartCollectionId='';state.smartStorageHealthy=true;state.manualAlbums=[];state.manualAlbumId='';state.albumHealthy=true;state.bulkEnabled=false;state.bulkIds.clear();state.reviewFilter='pending';state.folder='all';state.page=1;
      buildFolderIndex();updateStatus();render();
      alertUser(`Could not load the library: ${error.message || error}`,'error');
    }
    finally {btn.disabled = false; btn.textContent = 'Connect Drive';}
  }

  async function refreshSheetAndDrive() {
    if(!state.connected)return false;
    if(state.scanning){
      updateScanSummary('A Drive scan is in progress. Retry sync when it finishes.');
      return false;
    }
    if(state.reviewDirty){
      alertUser('Save or discard the review you are editing before syncing. Your changes are untouched.','error');
      return false;
    }
    const button=$('syncButton');
    const authEpoch=state.authEpoch,sourceSheet=state.config.sheetId,sourceAccount=state.driveIdentity;
    button.disabled=true;
    state.lastSyncAttemptAt=new Date().toISOString();
    updateScanSummary('Reloading visual review statuses from the Google Sheet…');
    let snapshot;
    try{
      // Fetch first, commit second: a Sheets error never discards a verified gallery.
      snapshot=await readSpreadsheetSnapshot();
    }catch(error){
      if(!state.connected||authEpoch!==state.authEpoch||sourceSheet!==state.config.sheetId||
         sourceAccount!==state.driveIdentity){button.disabled=false;return false;}
      state.lastSyncError='Spreadsheet refresh failed. Previous gallery and reviews retained.';
      updateScanSummary('Spreadsheet refresh failed: '+(error?.message||error)+'. Previous gallery retained.',true);
      alertUser('Could not refresh the spreadsheet: '+(error?.message||error)+'. Previous reviews were kept.','error');
      button.disabled=false;
      return false;
    }
    // A delayed Sheet request must not restore gallery data after logout or
    // overwrite a different account or spreadsheet's newer session.
    if(!state.connected||authEpoch!==state.authEpoch||sourceSheet!==state.config.sheetId||
       sourceAccount!==state.driveIdentity){button.disabled=false;return false;}
    const signature=folders=>folders.map(f=>f.path+':'+f.id).sort().join('|');
    const changedFolders=signature(snapshot.baseFolderSources)!==signature(state.baseFolderSources);
    integrityReset();
    similarityClearDrive(true);
    state.inventory=snapshot.images;
    state.catalogManifestIDs=snapshot.manifestIDs||new Set(snapshot.images.map(x=>x.id));
    state.catalogPreview=null;
    state.snapshotLoadedAt=new Date().toISOString();
    state.lastSyncError='';
    state.baseFolderSources=snapshot.baseFolderSources;
    if(state.syncedFolders.size)mergeLiveFolders();
    else{state.images=snapshot.images;buildFolderIndex();updateStatus();render();}
    alertUser('Refreshed '+format(snapshot.images.length)+' inventory entries from Google Sheets. Local reviews preserved.','success');
    updateScanSummary('Spreadsheet reviews updated. Checking read-only Drive changes…');
    button.disabled=false;
    await syncWithDrive({full:changedFolders});
    return true;
  }

  function syncCacheSignature(){
    // The cache is tied to this inventory's exact known folders.
    return (state.baseFolderSources.length?state.baseFolderSources:state.folderSources)
      .map(f=>f.path+':'+f.id).sort().join('|');
  }
  function clearLocalSyncCache(){
    try{localStorage.removeItem(SYNC_CACHE_STORAGE);}catch{}
  }
  function rememberSyncCache(){
    if(!state.driveIdentity||!state.changeToken||state.syncedFolders.size!==state.folderSources.length)return;
    // Only metadata and Drive's change cursor are stored locally. Never store
    // private file contents, Google bearer tokens or cached image bytes.
    const cache={schema:4,sheetId:state.config.sheetId,driveIdentity:state.driveIdentity,signature:syncCacheSignature(),
      savedAt:Date.now(),fullScanAt:state.lastFullScanAt,discoveredAt:state.lastDiscoveryAt,token:state.changeToken,
      roots:state.libraryRoots.map(root=>({id:root.id,path:root.path})),
      sources:state.folderSources.map(f=>({id:f.id,path:f.path,
        inventoryPath:f.inventoryPath||null,missing:!!f.missing,discovered:!!f.discovered})),
      folders:[...state.syncedFolders].map(([path,files])=>({path,files:files.map(f=>({
        id:f.id,name:f.name,mimeType:f.mimeType,size:f.size||0,modifiedTime:f.modifiedTime||''
      }))}))};
    const json=JSON.stringify(cache);
    if(json.length>MAX_SYNC_CACHE)return; // Never exhaust localStorage on huge libraries.
    try{localStorage.setItem(SYNC_CACHE_STORAGE,json);}catch{}
  }
  function restoreSyncCache(){
    let data;
    try{
      const raw=localStorage.getItem(SYNC_CACHE_STORAGE);
      if(!raw||raw.length>MAX_SYNC_CACHE)return false;
      data=JSON.parse(raw);
    }catch{return false;}
    if(!state.driveIdentity||!data||data.schema!==4||data.driveIdentity!==state.driveIdentity||
      data.sheetId!==state.config.sheetId||data.signature!==syncCacheSignature())return false;
    if(!Number.isFinite(data.savedAt)||Date.now()-data.savedAt>30*24*60*60*1000||data.savedAt>Date.now()+60*1000)return false;
    if(typeof data.token!=='string'||!data.token||data.token.length>2048||!Array.isArray(data.folders))return false;
    const verifiedAt=Date.parse(data.fullScanAt);
    if(!Number.isFinite(verifiedAt)||verifiedAt>data.savedAt+60000||verifiedAt>Date.now()+60000)return false;
    const roots=Array.isArray(data.roots)?data.roots:[];
    const sources=Array.isArray(data.sources)?data.sources:[];
    const baseline=state.baseFolderSources.length?state.baseFolderSources:state.folderSources;
    const baseIds=new Set(baseline.map(f=>f.id)),seenBase=new Set();
    const allowedPaths=new Set(),seenIds=new Set();
    if(sources.length<baseline.length||sources.length>MAX_DISCOVERED_FOLDERS+baseline.length+2)return false;
    if(roots.length>2)return false;
    if(state.baseFolderSources.length&&!roots.length)return false;
    for(const root of roots){
      if(!root||!safeId(root.id)||!['Memes','Jacks Photos'].includes(root.path))return false;
    }
    for(const source of sources){
      if(!source||!safeId(source.id)||typeof source.path!=='string'||source.path.length>300||
         !(source.path==='Memes'||source.path==='Jacks Photos'||source.path.startsWith('Memes/')||source.path.startsWith('Jacks Photos/'))||
         allowedPaths.has(source.path)||seenIds.has(source.id))return false;
      allowedPaths.add(source.path);seenIds.add(source.id);
      if(baseIds.has(source.id)){
        const base=baseline.find(f=>f.id===source.id);
        if((source.inventoryPath||null)!==(state.baseFolderSources.length?base.path:null))return false;
        seenBase.add(source.id);
      }else if(source.inventoryPath)return false;
    }
    if(seenBase.size!==baseIds.size||data.folders.length!==sources.length)return false;
    const map=new Map();
    let total=0;
    for(const entry of data.folders){
      if(!entry||!allowedPaths.has(entry.path)||map.has(entry.path)||!Array.isArray(entry.files))return false;
      const files=[];
      for(const f of entry.files){
        if(!safeId(f.id)||typeof f.name!=='string'||f.name.length>512||!supportedMedia(f.mimeType))return false;
        if(++total>20000)return false;
        files.push({id:f.id,name:f.name,mimeType:f.mimeType,size:Number(f.size)||0,modifiedTime:f.modifiedTime||''});
      }
      map.set(entry.path,files);
    }
    state.folderSources=sources.map(f=>({...f}));
    state.libraryRoots=roots.map(root=>({...root}));
    state.lastDiscoveryAt=typeof data.discoveredAt==='string'?data.discoveredAt:null;
    state.syncedFolders=map;
    state.changeToken=data.token;
    state.lastFullScanAt=new Date(verifiedAt).toISOString();
    state.lastScanAt=new Date(data.savedAt).toISOString();
    for(const folder of state.folderSources)refreshFolderHealth(folder.path);
    return true;
  }
  function refreshFolderHealth(path){
    const files=state.syncedFolders.get(path);
    if(!files)return;
    const source=state.folderSources.find(f=>f.path===path);
    const inventoryPath=source?.inventoryPath||path;
    const known=state.inventory.filter(x=>x.folder===inventoryPath);
    const knownIDs=new Set(known.map(x=>x.id)),currentIDs=new Set(files.map(x=>x.id));
    state.health.set(path,{
      folder:path,sourceCount:known.length,driveCount:files.length,
      added:files.filter(x=>!knownIDs.has(x.id)).map(x=>({id:x.id,name:x.name,mime:x.mimeType})),
      missing:known.filter(x=>!currentIDs.has(x.id)).map(x=>({id:x.id,name:x.name,mime:x.mime})),
      checkedAt:new Date().toISOString()
    });
  }
  async function startChangeCursor(signal){
    const data=await googleGet('https://www.googleapis.com/drive/v3/changes/startPageToken?fields=startPageToken&supportsAllDrives=true',{signal});
    if(typeof data.startPageToken!=='string'||!data.startPageToken)throw new Error('Google did not return a changes cursor');
    return data.startPageToken;
  }

  function stopScans() {
    if(state.scanTimer)clearInterval(state.scanTimer);
    if(state.scanDelayTimer)clearTimeout(state.scanDelayTimer);
    state.scanTimer=null;state.scanDelayTimer=null;
    state.scanGeneration++;
    state.scanController?.abort();
    state.scanController=null;
    state.scanning=false;
    $('syncButton').disabled=false;
    $('healthScanButton').disabled=false;
  }
  function scheduleScans() {
    stopScans();
    // Defer metadata scanning to give visible thumbnail requests priority.
    state.scanDelayTimer=setTimeout(()=>{
      state.scanDelayTimer=null;
      if(state.connected&&document.visibilityState!=='hidden'&&!state.lastScanAt)syncWithDrive({quiet:true});
    },12000);
    state.scanTimer=setInterval(()=>{
      if(!state.connected||document.visibilityState==='hidden'||state.scanning||Date.now()>=state.expiry)return;
      const verified=Date.parse(state.lastFullScanAt||state.lastFallbackScanAt||'');
      const due=!Number.isFinite(verified)||Date.now()-verified>=FULL_SCAN_INTERVAL;
      syncWithDrive({quiet:true,full:due});
    },SCAN_INTERVAL);
  }
  async function listKnownFolder(folder,signal) {
    const files=[], seenIDs=new Set(), seenPages=new Set();
    let pageToken='',pageCount=0,rawCount=0;
    do {
      if(signal?.aborted)throw new Error('Scan cancelled');
      if(++pageCount>40)throw new Error('Folder exceeded safe pagination limit (40 pages).');
      const q=`'${folder.id}' in parents and trashed = false`;
      const params=new URLSearchParams({
        q,fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,size,modifiedTime)',
        pageSize:'1000',supportsAllDrives:'true',includeItemsFromAllDrives:'true'
      });
      if(pageToken)params.set('pageToken',pageToken);
      const url=`https://www.googleapis.com/drive/v3/files?${params.toString()}`;
      let data,attempt=0;
      while(true) {
        try{data=await googleGet(url,{signal});break;}
        catch(error) {
          if(signal?.aborted||!error.retryable||++attempt>=4)throw error;
          // Bounded exponential backoff. Permanent 403s are never retried.
          await new Promise(resolve=>setTimeout(resolve,Math.min(2500,400*2**(attempt-1))));
        }
      }
      if(signal?.aborted)throw new Error('Scan cancelled');
      if(data.incompleteSearch)throw new Error('Google returned an incomplete folder listing; previous results retained.');
      const pageFiles=data.files||[];
      rawCount+=pageFiles.length;
      if(rawCount>20000)throw new Error('Folder scan size limit exceeded.');
      for(const f of pageFiles){
        if(safeId(f.id)&&supportedMedia(f.mimeType)&&!seenIDs.has(f.id)){
          files.push(f);seenIDs.add(f.id);
        }
      }
      const next=data.nextPageToken||'';
      if(next&&seenPages.has(next))throw new Error('Google repeated a pagination token; previous results retained.');
      if(next)seenPages.add(next);
      pageToken=next;
    }while(pageToken);
    return files;
  }

  const DRIVE_FOLDER_MIME='application/vnd.google-apps.folder';
  const displayFolderPart=name=>String(name||'Untitled folder').replaceAll('/','／')
    .split('').map(c=>c.charCodeAt(0)<32?' ':c).join('').trim().slice(0,90)||'Untitled folder';

  async function readDiscoveryMetadata(url,signal){
    let attempt=0;
    while(true){
      try{return await googleGet(url,{signal});}
      catch(error){
        if(signal?.aborted||!error.retryable||++attempt>=4)throw error;
        await new Promise(resolve=>setTimeout(resolve,Math.min(2500,350*(2**attempt))));
      }
    }
  }
  async function folderMetadata(id,signal){
    const p=new URLSearchParams({fields:'id,name,mimeType,parents,trashed',supportsAllDrives:'true'});
    return readDiscoveryMetadata('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?'+p,signal);
  }
  async function discoverLibraryRoots(signal){
    const baseline=state.baseFolderSources;
    if(!baseline.length)return [];
    const labels=[...new Set(baseline.map(f=>f.path.split('/')[0]))];
    const roots=[];
    for(const label of labels){
      const candidates=baseline.filter(f=>f.path.startsWith(label+'/'))
        .sort((a,b)=>a.path.split('/').length-b.path.split('/').length).slice(0,5);
      let found=null;
      for(const candidate of candidates){
        const segments=candidate.path.split('/');
        let cursor=candidate.id,valid=true,lastMeta=null;
        try{
          for(let i=segments.length-1;i>=0;i--){
            if(signal?.aborted)throw new Error('Discovery cancelled');
            if(!safeId(cursor)){valid=false;break;}
            const meta=await folderMetadata(cursor,signal);
            if(meta.id!==cursor||meta.mimeType!==DRIVE_FOLDER_MIME||meta.trashed||
               meta.name!==segments[i]){valid=false;break;}
            lastMeta=meta;
            if(i>0)cursor=meta.parents?.[0];
          }
        }catch(error){
          if(signal?.aborted)throw error;
          valid=false;
        }
        if(valid&&lastMeta?.name===label){found={id:lastMeta.id,path:label};break;}
      }
      if(!found)throw fullVerificationError('Could not verify the '+label+' library root from existing folder IDs.');
      roots.push(found);
    }
    return roots;
  }
  async function listFolderContents(folder,signal){
    const media=[],children=[],seenIds=new Set(),pages=new Set();
    let token='',pageCount=0,rawCount=0;
    do{
      if(signal?.aborted)throw new Error('Folder scan cancelled');
      if(++pageCount>40)throw new Error('Folder exceeded 40 Drive pages');
      const params=new URLSearchParams({
        q:"'"+folder.id+"' in parents and trashed = false",
        fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,size,modifiedTime)',
        pageSize:'1000',supportsAllDrives:'true',includeItemsFromAllDrives:'true'
      });
      if(token)params.set('pageToken',token);
      const data=await readDiscoveryMetadata('https://www.googleapis.com/drive/v3/files?'+params,signal);
      if(data.incompleteSearch||!Array.isArray(data.files))throw new Error('Drive returned an incomplete folder listing');
      rawCount+=data.files.length;
      if(rawCount>20000)throw new Error('Folder exceeded safe scan size limit');
      for(const item of data.files){
        if(!safeId(item.id)||seenIds.has(item.id))continue;
        seenIds.add(item.id);
        if(item.mimeType===DRIVE_FOLDER_MIME)children.push(item);
        else if(supportedMedia(item.mimeType))media.push(item);
      }
      const next=data.nextPageToken||'';
      if(next&&(pages.has(next)||next===token))throw new Error('Drive repeated a folder page token');
      if(next)pages.add(next);
      token=next;
    }while(token);
    return {media,children};
  }
  async function discoverFolderTree(signal){
    const roots=await discoverLibraryRoots(signal);
    const baseline=state.baseFolderSources;
    if(!roots.length)throw new Error('No library roots available for discovery');
    const byId=new Map(baseline.map(f=>[f.id,f]));
    const queue=roots.map(root=>({...root,depth:0})),seen=new Set(),pathSet=new Set();
    const sources=[],contents=new Map();
    let mediaTotal=0,completed=0;
    async function worker(){
      while(queue.length){
        if(signal?.aborted)throw new Error('Folder discovery cancelled');
        const next=queue.shift();
        if(seen.has(next.id))continue;
        seen.add(next.id);
        if(seen.size>MAX_DISCOVERED_FOLDERS)throw new Error('Folder discovery limit reached; no changes applied');
        const base=byId.get(next.id);
        const source={id:next.id,path:next.path,inventoryPath:base?.path||null,
          discovered:!base,missing:false};
        sources.push(source);pathSet.add(next.path);
        const result=await listFolderContents(next,signal);
        contents.set(next.path,result.media);
        mediaTotal+=result.media.length;
        if(mediaTotal>MAX_DISCOVERED_MEDIA)throw new Error('Library media safety limit reached; no changes applied');
        if(result.children.length&&next.depth>=MAX_DISCOVERY_DEPTH)
          throw new Error('Nested folder depth exceeds safe discovery limit');
        for(const child of result.children){
          if(seen.has(child.id)||queue.some(item=>item.id===child.id))continue;
          let path=next.path+'/'+displayFolderPart(child.name);
          if(pathSet.has(path)||queue.some(item=>item.path===path))path+=' ('+child.id.slice(-6)+')';
          queue.push({id:child.id,path,depth:next.depth+1});
          if(queue.length+seen.size>MAX_DISCOVERED_FOLDERS)
            throw new Error('Too many nested folders to scan safely');
        }
        completed++;
        updateScanSummary('Discovering collection folders… '+completed+' checked');
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    for(const original of baseline){
      if(seen.has(original.id))continue;
      let path=original.path;
      if(pathSet.has(path))path+=' (missing '+original.id.slice(-6)+')';
      pathSet.add(path);
      sources.push({...original,path,inventoryPath:original.path,missing:true,discovered:false});
      contents.set(path,[]);
    }
    return {roots,sources,contents};
  }

  function mergeLiveFolders(recentPaths=new Set()){
    const scanned=new Set(state.syncedFolders.keys());
    const scannedInventoryPaths=new Set(state.folderSources
      .filter(source=>scanned.has(source.path)).map(source=>source.inventoryPath||source.path));
    const originals=new Map(state.inventory.map(item=>[item.id,item]));
    // Live locations win even if the source folder's scan failed or was not yet completed.
    const liveIDs=new Set([...state.syncedFolders.values()].flatMap(files=>files.map(file=>file.id)));
    const combined=state.inventory.filter(item=>!scannedInventoryPaths.has(item.folder)&&!liveIDs.has(item.id));
    const usedIDs=new Set(combined.map(item=>item.id));
    // When a folder scan failed, older cached locations must not override newer
    // successful observations of moved files in another folder.
    const ordered=[...state.syncedFolders.entries()].sort((a,b)=>
      Number(recentPaths.has(b[0]))-Number(recentPaths.has(a[0])));
    for(const [path, files] of ordered){
      for(const file of files){
        // A file moved between indexed folders keeps its identity, but must get its new folder.
        if(usedIDs.has(file.id))continue;
        usedIDs.add(file.id);
        const base=originals.get(file.id);
        combined.push(mediaContract.normalizeMediaRecord(base ? {...base,folder:path,collection:folderKind(path)==='memes'?'Memes':'Jacks Photos',
          name:file.name||base.name,mime:file.mimeType||base.mime,size:Number(file.size??base.size)}
        : {id:file.id,collection:folderKind(path)==='memes'?'Memes':'Jacks Photos',folder:path,
          name:file.name||'Untitled media',description:'',tags:'',captureDate:'',review:'New in Drive',
          confidence:'',category:'',mime:file.mimeType,size:Number(file.size||0),
          url:linkToDrive(file),demo:false,newInDrive:true}));
      }
    }
    state.images=combined;
    // Do not unexpectedly jump the user back to page one during background refresh.
    buildFolderIndex();updateStatus();render();
  }
  function updateScanSummary(message,error=false){
    $('syncStatus').textContent=message;
    $('syncStatus').classList.toggle('error',error);
    commandRender();
  }
  async function listDriveChanges(token,signal){
    const changes=[],seen=new Set();
    let pageToken=token,page=0;
    while(true){
      if(signal?.aborted)throw new Error('Sync cancelled');
      if(++page>20)throw new Error('Too many changes pages. Use Full rescan.');
      if(seen.has(pageToken))throw new Error('Google repeated a changes page token.');
      seen.add(pageToken);
      const params=new URLSearchParams({
        pageToken,pageSize:'1000',includeRemoved:'true',includeItemsFromAllDrives:'true',
        supportsAllDrives:'true',
        fields:'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,mimeType,size,parents,trashed,modifiedTime))'
      });
      const data=await googleGet(`https://www.googleapis.com/drive/v3/changes?${params.toString()}`,{signal});
      if(!Array.isArray(data.changes))throw new Error('Google returned invalid changes data.');
      changes.push(...data.changes);
      if(changes.length>15000)throw new Error('Too many changes. Use Full rescan.');
      if(data.nextPageToken){pageToken=data.nextPageToken;continue;}
      if(!data.newStartPageToken)throw new Error('No updated changes cursor returned. Use Full rescan.');
      return {changes,token:data.newStartPageToken};
    }
  }
  function fullVerificationError(message){
    const error=new Error(message);
    error.needsFullScan=true;
    return error;
  }
  function syncSucceeded(message,quiet){
    state.lastSyncSuccessAt=new Date().toISOString();
    state.lastSyncError='';
    updateScanSummary(message,false);
    // Clear prior sync error banners after successfully reconciling Drive.
    if(state.syncErrorVisible){clearAlert();state.syncErrorVisible=false;}
    if(!quiet)alertUser(message,'success');
  }
  function syncFailed(message,quiet){
    // Ephemeral status only. Never keep OAuth tokens or media in local storage.
    state.lastSyncError=String(message||'Drive sync failed')
      .replace(/Bearer\s+\S+/gi,'Bearer [redacted]')
      .replace(/ya29\.[a-zA-Z0-9_-]+/g,'[redacted]').slice(0,250);
    updateScanSummary(message,true);
    if(!quiet){alertUser(message,'error');state.syncErrorVisible=true;}
  }
  async function resolveChangeFile(change,known,signal){
    let record=change.file;
    if(change.removed||record?.trashed)return {removed:true,record:null};
    if(record&&Array.isArray(record.parents))return {removed:false,record};
    // The Changes API can omit parents or the whole file resource, including
    // for unrelated files. Never let one missing parents field block deletions.
    if(!known&&(!record||(!supportedMedia(record.mimeType)&&record.mimeType!==DRIVE_FOLDER_MIME)))return {skip:true};
    const params=new URLSearchParams({
      fields:'id,name,mimeType,size,parents,trashed,modifiedTime',
      supportsAllDrives:'true'
    });
    try{
      record=await googleGet(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(change.fileId)}?${params}`,{signal});
    }catch(error){
      if(error.httpStatus===404)return {removed:true,record:null};
      // A change outside the watched folders may be inaccessible; it is not
      // evidence that any of our indexed files disappeared.
      if(!known&&error.httpStatus===403&&!error.retryable)return {skip:true};
      if(known&&error.httpStatus===403)throw fullVerificationError('A previously indexed file is no longer accessible. Verifying folder contents.');
      throw error;
    }
    if(record?.trashed)return {removed:true,record:null};
    if(!record||!Array.isArray(record.parents)){
      if(known)throw fullVerificationError('Google omitted a known file’s location. Verifying folder contents.');
      return {skip:true};
    }
    return {removed:false,record};
  }
  async function syncDriveChanges({quiet=false}={}){
    if(state.scanning||!state.connected||!state.changeToken)return;
    const generation=++state.scanGeneration,controller=new AbortController();
    const active=()=>state.connected&&state.scanGeneration===generation&&!controller.signal.aborted;
    state.lastSyncAttemptAt=new Date().toISOString();
    state.scanController=controller;state.scanning=true;
    $('syncButton').disabled=true;$('healthScanButton').disabled=true;
    let mustVerify=false;
    try{
      updateScanSummary('Checking recent Drive changes…');
      const result=await listDriveChanges(state.changeToken,controller.signal);
      if(!active())return;
      // Only reconcile monitored folders. Do not use a Drive change to mutate
      // files outside the existing, user-selected image collection roots.
      const byFolderID=new Map(state.folderSources.map(f=>[f.id,f.path]));
      const monitoredFolders=new Set([...byFolderID.keys(),...state.libraryRoots.map(r=>r.id)]);
      const staged=new Map([...state.syncedFolders].map(([path,files])=>[path,files.slice()]));
      if(staged.size!==state.folderSources.length)throw fullVerificationError('Folder baseline is incomplete.');
      const affected=new Set(), trackedIDs=new Set([...staged.values()].flatMap(files=>files.map(f=>f.id)));
      let lookups=0,ignored=0;
      for(const change of result.changes){
        if(!active())return;
        if(!safeId(change.fileId))continue;
        const id=change.fileId, known=trackedIDs.has(id);
        const folderEvent=monitoredFolders.has(id)||change.file?.mimeType===DRIVE_FOLDER_MIME;
        if(folderEvent){
          // A folder can be created, moved, renamed, or removed. Its entire
          // descendant tree needs reconciliation before the change cursor moves.
          const candidate=await resolveChangeFile(change,monitoredFolders.has(id),controller.signal);
          if(!active())return;
          if(monitoredFolders.has(id) ||
             candidate.record?.parents?.some(p=>monitoredFolders.has(p))){
            throw fullVerificationError('A library folder changed. Rediscovering nested folders.');
          }
          ignored++;continue;
        }
        if(!change.removed && !change.file?.trashed &&
            (!change.file||!Array.isArray(change.file.parents)) &&
            (known||supportedMedia(change.file?.mimeType))){
          if(++lookups>MAX_AMBIGUOUS_LOOKUPS)throw fullVerificationError('Too many ambiguous file changes to verify individually.');
        }
        const resolved=await resolveChangeFile(change,known,controller.signal);
        if(!active())return;
        if(resolved.skip){ignored++;continue;}
        // Known changes are applied to a private staged snapshot only.
        // If any request fails, the visible gallery and sync cursor remain intact.
        for(const [path,files] of staged){
          const at=files.findIndex(f=>f.id===id);
          if(at>=0){files.splice(at,1);affected.add(path);}
        }
        const record=resolved.record;
        if(!resolved.removed && record && !record.trashed && supportedMedia(record.mimeType)){
          const target=record.parents.map(parent=>byFolderID.get(parent)).find(Boolean);
          if(target){
            staged.get(target).push({
              id,name:record.name||'Untitled media',mimeType:record.mimeType,
              size:record.size||0,modifiedTime:record.modifiedTime||''
            });
            affected.add(target);
          }
        }
      }
      if(!active())return;
      state.syncedFolders=staged;
      for(const path of affected){refreshFolderHealth(path);state.scanFailures.delete(path);}
      state.changeToken=result.token;state.lastScanAt=new Date().toISOString();
      if(affected.size)mergeLiveFolders(affected);
      rememberSyncCache();
      const summary=`Checked ${result.changes.length} Drive changes · ${affected.size} indexed folders updated${ignored?` · ${ignored} unrelated changes skipped`:''} · read-only`;
      syncSucceeded(summary,quiet);
    }catch(error){
      if(!active())return;
      mustVerify=!!error.needsFullScan||[400,410].includes(error.httpStatus);
      if(mustVerify){
        // The old token is not trustworthy until a complete file-ID comparison.
        state.changeToken=null;clearLocalSyncCache();
        updateScanSummary('Incremental sync needs verification. Checking every indexed folder…');
      }else{
        syncFailed(`Drive sync incomplete: ${error.message}. Existing files kept; retry or use Full rescan.`,quiet);
      }
    }finally{
      if(active()){
        state.scanning=false;state.scanController=null;
        $('syncButton').disabled=false;$('healthScanButton').disabled=false;
        if(state.view==='health')renderHealth();
        if(state.view==='home')commandRender();
      }
    }
    if(mustVerify&&active()){
      // Recover automatically rather than leaving deleted items visible forever.
      // Failed full scans retain prior data and clearly report affected folders.
      return syncWithDrive({quiet,full:true});
    }
  }

  async function syncWithDrive({quiet=false,full=false}={}){
    if(state.scanning||!state.connected)return;
    if(state.changeToken&&!full)return syncDriveChanges({quiet});
    if(!state.folderSources.length){updateScanSummary('No indexed folder IDs found in the Folders sheet.',true);return;}
    if(Date.now()>=state.expiry){if(!quiet)updateScanSummary('Google sign-in expired. Reconnect Drive.',true);return;}
    const generation=++state.scanGeneration;
    const controller=new AbortController();
    const active=()=>state.connected&&state.scanGeneration===generation&&!controller.signal.aborted;
    state.lastSyncAttemptAt=new Date().toISOString();
    state.scanController=controller;
    state.scanning=true;
    $('syncButton').disabled=true;$('healthScanButton').disabled=true;
    const scannedPaths=new Set(),failures=[];
    state.scanFailures.clear();
    // Capture the starting cursor BEFORE scanning to avoid missing concurrent changes.
    let initialCursor=null;
    try{initialCursor=await startChangeCursor(controller.signal);}catch{initialCursor=null;}
    if(!active())return;
    // With a valid snapshot from the private Folders sheet, discover new child
    // directories under the verified library roots before scanning files.
    // Do not commit partial trees: one failed folder listing keeps the previous
    // gallery and cursor unchanged, with a clear error to retry.
    if(state.baseFolderSources.length){
      try{
        const discovery=await discoverFolderTree(controller.signal);
        if(!active())return;
        state.folderSources=discovery.sources;
        state.libraryRoots=discovery.roots;
        state.lastDiscoveryAt=new Date().toISOString();
        state.lastFallbackScanAt=null;
        state.discoveryError=null;
        state.syncedFolders=discovery.contents;
        state.health.clear();state.scanFailures.clear();
        for(const source of state.folderSources)refreshFolderHealth(source.path);
        const paths=new Set(state.folderSources.map(source=>source.path));
        mergeLiveFolders(paths);
        state.lastScanAt=new Date().toISOString();
        state.lastFullScanAt=state.lastScanAt;
        state.changeToken=initialCursor;
        if(initialCursor)rememberSyncCache();
        const added=state.images.filter(item=>item.newInDrive).length;
        const missing=[...state.health.values()].reduce((n,row)=>n+row.missing.length,0);
        const discovered=state.folderSources.filter(source=>source.discovered&&!discovery.roots.some(root=>root.id===source.id)).length;
        const message='Verified '+state.folderSources.length+' folders under '+discovery.roots.length+
          ' library roots · '+discovered+' new folders · '+added+' new media · '+missing+
          ' missing from inventory. Drive and spreadsheet unchanged.';
        syncSucceeded(message,quiet);
      }catch(error){
        if(!active())return;
        state.discoveryError=error?.message||String(error);
        if(state.libraryRoots.length){
          // Preserve a previously verified tree instead of replacing it with
          // an incomplete folder listing after a temporary Drive failure.
          syncFailed('Folder discovery incomplete: '+state.discoveryError+
            '. Previous verified gallery retained; retry Full rescan.',quiet);
        }else{
          // First-run safety fallback: refresh the existing spreadsheet folders
          // even when Google temporarily cannot resolve their parent hierarchy.
          // No new folders are claimed and no change cursor is advanced.
          try{
            const source=state.baseFolderSources.slice(),results=new Map();
            let index=0;
            async function scanKnown(){
              while(index<source.length){
                const folder=source[index++];
                const files=await listKnownFolder(folder,controller.signal);
                if(!active())return;
                results.set(folder.path,files);
              }
            }
            await Promise.all([scanKnown(),scanKnown(),scanKnown()]);
            if(!active())return;
            state.folderSources=source;
            state.syncedFolders=results;
            state.health.clear();state.scanFailures.clear();
            for(const folder of source)refreshFolderHealth(folder.path);
            mergeLiveFolders(new Set(source.map(folder=>folder.path)));
            state.lastScanAt=new Date().toISOString();
            state.lastFallbackScanAt=state.lastScanAt;
            state.lastFullScanAt=null;
            state.changeToken=null;clearLocalSyncCache();
            syncFailed('Existing indexed folders verified, but new folder discovery is unavailable: '+
              state.discoveryError+'. Full discovery can be retried.',quiet);
          }catch(fallbackError){
            if(!active())return;
            syncFailed('Folder discovery and indexed-folder verification failed: '+
              state.discoveryError+'; '+(fallbackError?.message||fallbackError)+
              '. Previous gallery retained.',quiet);
          }
        }
      }finally{
        if(active()){
          state.scanning=false;state.scanController=null;
          $('syncButton').disabled=false;$('healthScanButton').disabled=false;
          if(state.view==='health')renderHealth();
        if(state.view==='home')commandRender();
        }
      }
      return;
    }
    const folderQueue=state.folderSources.slice();
    let done=0;
    async function worker(){
      while(folderQueue.length && active()){
        const folder=folderQueue.shift();
        try{
          const files=await listKnownFolder(folder,controller.signal);
          if(!active())return;
          // A folder updates only after ALL pages completed successfully.
          state.syncedFolders.set(folder.path,files);
          scannedPaths.add(folder.path);
          refreshFolderHealth(folder.path);
        }catch(error) {
          if(!active())return;
          const message=error?.message||String(error);
          failures.push(`${folder.path}: ${message}`);
          state.scanFailures.set(folder.path,message);
        }finally{
          if(active()) {done++;updateScanSummary(`Checking Drive folders… ${done}/${state.folderSources.length}`);}
        }
      }
    }
    try{
      await Promise.all([worker(),worker(),worker()]);
      if(!active())return;
      if(scannedPaths.size){mergeLiveFolders(scannedPaths);state.lastScanAt=new Date().toISOString();}
      if(!failures.length && scannedPaths.size===state.folderSources.length){
        state.changeToken=initialCursor;
        state.lastFullScanAt=state.lastScanAt;
        if(state.changeToken)rememberSyncCache();
      }else{
        // A partial baseline cannot safely advance a changes cursor.
        state.changeToken=null;clearLocalSyncCache();
      }
      const current=[...scannedPaths].map(path=>state.health.get(path)).filter(Boolean);
      const added=current.reduce((n,f)=>n+f.added.length,0);
      const missing=current.reduce((n,f)=>n+f.missing.length,0);
      const summary=`Verified ${scannedPaths.size}/${state.folderSources.length} Drive folders · ${added} new · ${missing} missing from inventory${failures.length?` · ${failures.length} failed`:''}. Missing files are hidden from the gallery; originals unchanged.`;
      if(failures.length)syncFailed(summary,quiet);
      else syncSucceeded(summary,quiet);
    }finally{
      if(active()){
        state.scanning=false;state.scanController=null;
        $('syncButton').disabled=false;$('healthScanButton').disabled=false;
        if(state.view==='health')renderHealth();
        if(state.view==='home')commandRender();
      }
    }
  }

  function renderHealth(){
    const verified=!!state.lastFullScanAt&&state.syncedFolders.size===state.folderSources.length;
    const snapshotIDs=new Set(state.inventory.map(item=>item.id));
    const liveIDs=new Set(state.images.filter(item=>!item.demo).map(item=>item.id));
    const additions=verified?[...liveIDs].filter(id=>!snapshotIDs.has(id)).length:null;
    const missing=verified?[...snapshotIDs].filter(id=>!liveIDs.has(id)).length:null;
    $('metricSnapshot').textContent=format(state.inventory.length);
    $('metricLive').textContent=verified?format(liveIDs.size):'—';
    $('metricAdded').textContent=verified?format(additions):'—';
    $('metricMissing').textContent=verified?format(missing):'—';
    $('metricLiveNote').textContent=verified?'Verified against Drive':'Awaiting full verification';

    const newFolders=state.folderSources.filter(source=>source.discovered&&!state.libraryRoots.some(r=>r.id===source.id));
    const changedFolders=state.folderSources.filter(source=>source.inventoryPath&&source.inventoryPath!==source.path&&!source.missing);
    const missingFolders=state.folderSources.filter(source=>source.missing);
    const roots=state.libraryRoots.length?state.libraryRoots.map(root=>root.path).join(' + '):'Not verified';
    $('discoverySummary').textContent=state.discoveryError?
      'Folder discovery incomplete: '+state.discoveryError+'. Previous verified files retained.' :
      'Watched roots: '+roots+' · '+newFolders.length+' newly discovered subfolders · '+
      changedFolders.length+' renamed or relocated indexed folders · '+missingFolders.length+
      ' indexed folders no longer beneath the roots.';

    const checked=state.lastScanAt?new Date(state.lastScanAt).toLocaleString():'Never';
    const full=state.lastFullScanAt?new Date(state.lastFullScanAt).toLocaleString():'Never';
    $('healthSummary').textContent='Original spreadsheet: '+format(state.inventory.length)+' media in '+
      state.baseFolderSources.length+' indexed folders · Watched live folders: '+
      state.folderSources.length+' · Last Drive change check: '+checked+' · Last full folder verification: '+full+
      (state.scanning?' · Scan in progress…':'');

    const data=[...state.health.values()].filter(row=>!state.scanFailures.has(row.folder));
    const rows=state.folderSources.map(folder=>{
      const row=state.health.get(folder.path),failure=state.scanFailures.get(folder.path);
      const status=failure?'Scan failed: '+failure:
        !row?'Not verified':
        (folder.missing?'Folder no longer under library root · ':
         folder.discovered?'Discovered from Drive · ':
         folder.inventoryPath!==folder.path?'Moved or renamed · ':'')+
        row.added.length+' new · '+row.missing.length+' missing';
      const name=folder.path+(folder.inventoryPath&&folder.inventoryPath!==folder.path?
        ' (was '+folder.inventoryPath+')':'');
      return '<tr><td>'+escapeHTML(name)+'</td><td>'+format(row?.sourceCount??state.inventory.filter(x=>x.folder===(folder.inventoryPath||folder.path)).length)+
        '</td><td>'+(row?format(row.driveCount):'—')+'</td><td>'+escapeHTML(status)+'</td></tr>';
    });
    $('healthRows').innerHTML=rows.join('');
    const changed=data.filter(row=>row.added.length||row.missing.length);
    const lines=changed.flatMap(folder=>[
      ...folder.added.map(item=>'<li><span class="health-added">NEW</span> '+
        escapeHTML(item.name)+' <small>'+escapeHTML(folder.folder)+'</small></li>'),
      ...folder.missing.map(item=>'<li><span class="health-missing">MISSING</span> '+
        escapeHTML(item.name)+' <small>'+escapeHTML(folder.folder)+'</small></li>')
    ]);
    $('healthChanges').innerHTML=lines.length?lines.slice(0,200).join('')+
      (lines.length>200?'<li>Showing first 200 differences. Narrow your scan or export the inventory for a complete comparison.</li>':''):
      '<li>No file differences recorded in verified folders.</li>';
    catalogRender();
    integrityRender();
  }

  function clearThumbnailCache() {
    state.galleryEpoch++;
    state.thumbJobs = [];
    for (const controller of state.activeControllers) controller.abort();
    state.activeControllers.clear(); state.loadingThumbs.clear();
    for (const entry of state.thumbCache.values()) if (entry?.objectUrl) URL.revokeObjectURL(entry.src);
    state.thumbCache.clear();state.thumbCacheBytes=0;state.thumbErrors.clear();state.posterError.clear();
    videoClearStoryboard();
    if (state.observer) {state.observer.disconnect();state.observer=null;}
  }
  function disconnect() {
    integrityReset();
    similarityClearDrive(true);
    powerContextClose();
    powerPaletteClose();
    // Clear access and all in-memory image data. Favorites store IDs only on this device.
    const token = state.accessToken;
    const wasDesktop=state.authProvider==='desktop';
    if(desktopFlowId)void cancelDesktopAuth();
    if(sheetWriteFlowId){
      const flow=sheetWriteFlowId;sheetWriteFlowId='';
      void desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
    }
    if(driveRenameFlowId){
      const flow=driveRenameFlowId;driveRenameFlowId='';
      void desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
    }
    state.authEpoch++;aiCloseForAuth();aiApprovalClose();sortingCloseForAuth();
    state.authMode='idle';
    state.autoReconnect=false;
    state.autoReconnectStatus='';
    clearAutoBinding();
    try{localStorage.setItem(APP_PREFS_STORAGE,JSON.stringify({...readPreferences(),autoReconnect:false}));}catch{}
    state.accessToken = null; state.expiry=0; state.connected=false; state.tokenClient=null;state.authProvider='browser';
    saveBrowsingPosition();
    stopScans();stopVideo();similarityClearLocal();state.videoSessionEvidence.clear();renameDeskClear();
    if($('quickPeekDialog')?.open)$('quickPeekDialog').close();
    if($('compareDialog')?.open)$('compareDialog').close();
    state.quickPeekId=null;state.quickPeekReturnFocus=null;
    state.compareIds=[];state.compareReturnFocus=null;
    state.snapshotLoadedAt=null;state.lastSyncAttemptAt=null;state.lastSyncSuccessAt=null;state.lastSyncError='';
    clearBrowsingPosition();clearLocalSyncCache();state.inboxPreviewId=null;state.inboxPreviewReturnFocus=null;state.inboxFilter='all';state.inboxPage=1;state.inventory=[];state.catalogManifestIDs.clear();state.folderSources=[];state.baseFolderSources=[];state.libraryRoots=[];state.lastDiscoveryAt=null;state.lastFallbackScanAt=null;state.discoveryError=null;state.syncedFolders.clear();state.health.clear();state.scanFailures.clear();state.lastScanAt=null;state.changeToken=null;state.driveIdentity=null;state.lastFullScanAt=null;
    if (token && !wasDesktop && window.google?.accounts?.oauth2?.revoke) google.accounts.oauth2.revoke(token, () => {});
    if(wasDesktop)void desktopAuthPost('forget',{}).catch(()=>{});
    catalogClearWorkspace();
    clearThumbnailCache(); state.reviewEdits.clear();state.sheetWriteStaged.clear();state.sheetWritePreview=null;state.sheetWritePage=1;state.sheetWriteMessage='';state.reconcilePrepared=null;state.reconcileMessage='';state.managerFilter='all';state.managerQuery='';state.managerPage=1;filenameReviewReset();state.sheetUndoPreview=null;state.sheetUndoMessage='';state.driveUndoPreview=null;state.driveUndoMessage='';state.smartJournal=null;state.smartJournalError='';state.smartMessage='';state.activityHistory=null;state.activityError='';state.activityQuery='';state.activityFilter='all';state.activityPage=1;state.savedSearches=[];state.activeSavedSearch='';state.smartCollections=[];state.smartCollectionId='';state.smartStorageHealthy=true;state.manualAlbums=[];state.manualAlbumId='';state.albumHealthy=true;state.bulkEnabled=false;state.bulkIds.clear();state.memoryYear='all';state.memorySource='all';state.memorySelection={key:'all',source:'all'};state.reviewDirty=false;state.reviewFilter='pending';state.filtered=[];state.filteredById.clear();state.turboEnabled=false;state.turboStart=-1;state.turboEnd=-1;state.images=DEMO; state.folder='all'; state.page=1;buildFolderIndex(); updateStatus(); displayPage('home');
    alertUser('Disconnected. Your private images and access token have been cleared from this tab.', 'success');
  }
  function buildFolderIndex() {
    const map = new Map();
    for (const image of state.images) {
      const folder = image.folder;
      if (!map.has(folder)) map.set(folder,{path:folder,name:folderName(folder),kind:folderKind(folder),count:0,described:0});
      const record=map.get(folder);record.count++;if(image.description)record.described++;
    }
    // Make newly discovered empty albums visible in the collection picker too.
    if(state.connected){
      for(const source of state.folderSources){
        if(!source.discovered||source.missing||state.libraryRoots.some(root=>root.id===source.id)||map.has(source.path))continue;
        map.set(source.path,{path:source.path,name:folderName(source.path),kind:folderKind(source.path),count:0,described:0});
      }
    }
    state.folders = [...map.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
  }
  /* GENERATED SIMILARITY CONTROLLER START */
  function similarityClearLocal(){
    state.similarityEpoch++;
    for(const item of state.similarityLocalItems)if(item.objectUrl)URL.revokeObjectURL(item.objectUrl);
    state.similarityLocalItems=[];
    state.similarityProcessing=false;
    state.similarityProgress='';
    state.similarityError='';
    if($('similarityFiles'))$('similarityFiles').value='';
    if(state.view==='similarity')renderSimilarityLab();
  }
  function similarityCardFile(file){
    const preview=file.objectUrl?'<img src="'+escapeHTML(file.objectUrl)+'" alt="" loading="lazy">':
      '<span class="similarity-no-preview">Preview unavailable</span>';
    return '<div class="similarity-file">'+preview+'<div><strong>'+escapeHTML(file.name)+'</strong>'+
      '<small>'+escapeHTML(humanBytes(file.size))+' · '+
      escapeHTML(file.width&&file.height?file.width+' × '+file.height+' px':'Dimensions unknown')+
      '</small></div></div>';
  }
  function renderSimilarityLab(){
    $('similarityStatus').textContent=state.connected?
      'Read-only candidate scan of your current '+format(state.images.length)+' indexed files.':
      'Connect Drive to scan your private library metadata.';
    const results=similarityEngine.similarityCandidates(state.connected?state.images:[]);
    const shown=state.similarityCrossFolder?results.groups.filter(x=>x.crossFolder):results.groups;
    $('similarityCandidateCount').textContent=state.connected?
      format(results.totalGroups)+' metadata candidate groups · '+format(results.scanned)+
        ' records scanned'+(results.limited?' · capped for performance':''):
      'No Drive library connected.';
    $('similarityCandidateList').innerHTML=shown.length?shown.slice(0,60).map(group=>
      '<article class="similarity-card"><div class="similarity-card-head"><strong>'+
      escapeHTML(group.name)+'</strong><span>'+format(group.members.length)+' files · '+
      escapeHTML(humanBytes(group.size))+'</span></div>'+
      '<p>Possible duplicate only: matching filename and byte size. NOT a SHA-256 match.'+
      (group.crossFolder?' Across different folders.':'')+'</p>'+
      '<ul>'+group.members.slice(0,8).map(item=>'<li><span>'+escapeHTML(item.folder||'Unknown folder')+
        '</span> <a href="'+escapeHTML(linkToDrive(item))+'" target="_blank" rel="noopener noreferrer">'+
        escapeHTML(item.name)+'</a></li>').join('')+
      (group.members.length>8?'<li>+'+(group.members.length-8)+' more candidate files</li>':'')+
      '</ul></article>').join(''):
      '<p class="similarity-empty">No metadata candidates match this filter. That does not prove there are no visual duplicates.</p>';
    const proof=similarityEngine.similarityFingerprintAudit(similarityCurrentFingerprints());
    $('similarityFingerprintStatus').textContent=state.connected?
      format(proof.shaCount)+'/'+format(proof.eligible)+' images have SHA-256 evidence ('+
      format(proof.manifestSHA)+' recorded in Manifest, '+format(proof.sessionSHA)+
      ' verified against live Drive this session). '+format(proof.pHashCount)+
      ' Manifest first-frame pHashes. '+format(proof.missingSHA)+' SHA-256 gaps.'+
      (proof.invalidSHA||proof.invalidPHash?' Invalid stored fingerprints: '+
        (proof.invalidSHA+proof.invalidPHash)+'.':''):
      'Connect Drive to inspect fingerprint coverage.';
    const candidates=similarityEngine.similarityDriveBatchCandidates(
      state.connected?state.images:[],state.similarityDriveEvidence,state.similarityDriveErrors);
    $('similarityFingerprintList').innerHTML=
      [...proof.exactGroups.slice(0,20).map(g=>similarityFingerprintCard(g,'sha')),
        ...proof.visualGroups.slice(0,20).map(g=>similarityFingerprintCard(g,'phash'))].join('')||
      '<p class="similarity-empty">No matching recorded hashes yet. Missing evidence is not proof of unique images.</p>';
    $('similarityDriveStatus').textContent=state.similarityDriveMessage||
      ('Eligible for next read-only batch: '+format(candidates.files.length)+
      ' · unsupported GIF/AVIF: '+format(candidates.unsupported)+
      ' · oversized/unknown size: '+format(candidates.oversized)+
      ' · failed this session: '+format(state.similarityDriveErrors.size)+
      '. Session-only fingerprints are cleared on disconnect or Sheet refresh.');
    $('similarityDriveScan').disabled=!state.connected||state.similarityDriveBusy||!candidates.files.length;
    $('similarityDriveStop').disabled=!state.similarityDriveBusy;
    $('similarityDriveClear').disabled=!state.similarityDriveEvidence.size&&!state.similarityDriveErrors.size&&!state.similarityDriveBusy;
    $('similarityLocalStatus').textContent=state.similarityError||
      (state.similarityProcessing?state.similarityProgress:
      state.similarityLocalItems.length?format(state.similarityLocalItems.length)+
        ' local image files processed. All fingerprints remain in this session.':
        'Select local JPEG, PNG or WebP files to compare their actual bytes and thumbnails. No automatic Drive downloads.');
    const pairs=similarityEngine.similarityLocalPairs(state.similarityLocalItems);
    const exact=pairs.filter(x=>x.kind==='exact-sha256').length;
    const near=pairs.length-exact;
    $('similarityLocalCounts').textContent=state.similarityLocalItems.length?
      format(exact)+' SHA-256-identical pairs · '+format(near)+' visually similar pairs':'';
    $('similarityLocalResults').innerHTML=pairs.length?pairs.map(pair=>
      '<article class="similarity-card"><div class="similarity-card-head"><strong>'+
      (pair.kind==='exact-sha256'?'Exact local file match (SHA-256)':'Visually similar preview, NOT exact')+
      '</strong><span>'+escapeHTML(pair.kind==='exact-sha256'?'Same bytes':
        'dHash distance '+pair.distance+'/64')+'</span></div>'+
      '<div class="similarity-pair">'+similarityCardFile(pair.a)+similarityCardFile(pair.b)+'</div>'+
      '<p>'+escapeHTML(pair.description)+'</p></article>').join(''):
      (state.similarityLocalItems.length&&!state.similarityProcessing?
        '<p class="similarity-empty">No local matching pairs found within the conservative perceptual threshold.</p>':'');
    $('similarityClear').disabled=!state.similarityLocalItems.length&&!state.similarityProcessing;
    $('similarityFiles').disabled=state.similarityProcessing;
  }
  async function similarityScanLocal(files){
    if(state.similarityProcessing){
      state.similarityError='A comparison is already in progress. Cancel it before selecting more files.';
      renderSimilarityLab();return;
    }
    const chosen=similarityEngine.similarityValidateFiles(files);
    similarityClearLocal();
    if(!chosen.length)return;
    if(!globalThis.crypto?.subtle||typeof createImageBitmap!=='function')
      throw Error('Local comparison needs a recent Edge or Chrome with Web Crypto and image decoding.');
    state.similarityProcessing=true;
    const epoch=state.similarityEpoch;
    try{
      for(let i=0;i<chosen.length;i++){
        if(epoch!==state.similarityEpoch)return;
        const file=chosen[i];
        state.similarityProgress='Comparing '+(i+1)+' of '+chosen.length+' local images…';
        renderSimilarityLab();
        const data=await file.arrayBuffer();
        if(epoch!==state.similarityEpoch)return;
        const digest=await crypto.subtle.digest('SHA-256',data);
        if(epoch!==state.similarityEpoch)return;
        const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
        let width=0,height=0,dhash='',objectUrl='';
        let bitmap=null;
        try{
          bitmap=await createImageBitmap(file);
          if(epoch!==state.similarityEpoch)return;
          width=bitmap.width;height=bitmap.height;
          if(width>0&&height>0&&width*height<=similarityEngine.SIMILARITY_MAX_PIXELS){
            const canvas=document.createElement('canvas');
            canvas.width=9;canvas.height=8;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            if(ctx){ctx.drawImage(bitmap,0,0,9,8);
              dhash=similarityEngine.similarityDHash(ctx.getImageData(0,0,9,8));}
            objectUrl=URL.createObjectURL(file);
          }
        }catch{
          // Even when an image codec cannot be decoded, SHA-256 evidence remains valid.
        }finally{if(bitmap)bitmap.close();}
        if(epoch!==state.similarityEpoch){
          if(objectUrl)URL.revokeObjectURL(objectUrl);
          return;
        }
        state.similarityLocalItems.push({name:file.name.slice(0,200),size:file.size,
          sha256,dhash,width,height,objectUrl});
      }
    }finally{
      if(epoch===state.similarityEpoch){state.similarityProcessing=false;state.similarityProgress='';renderSimilarityLab();}
    }
  }
  function similarityCurrentFingerprints(){
    const account=state.driveIdentity,sheet=state.config.sheetId,epoch=state.authEpoch;
    return (state.connected?state.images:[]).map(item=>{
      const proof=state.similarityDriveEvidence.get(item.id);
      if(!proof||proof.name!==item.name||proof.mime!==item.mime||
        proof.size!==item.size||proof.account!==account||proof.sheet!==sheet||
        proof.epoch!==epoch)return item;
      return {...item,sessionSHA:proof.sha256,sessionDHash:proof.dhash};
    });
  }
  function similarityStopDrive(){
    state.similarityDriveEpoch++;
    state.similarityDriveAbort?.abort();
    state.similarityDriveAbort=null;
    state.similarityDriveBusy=false;
    state.similarityDriveMessage='Scan stopped. Verified session hashes retained until you clear them or disconnect.';
    if(state.view==='similarity')renderSimilarityLab();
  }
  function similarityClearDrive(silent=false){
    state.similarityDriveEpoch++;
    state.similarityDriveAbort?.abort();
    state.similarityDriveAbort=null;
    state.similarityDriveBusy=false;
    state.similarityDriveEvidence.clear();
    state.similarityDriveErrors.clear();
    state.similarityDriveMessage='';
    if(!silent&&state.view==='similarity')renderSimilarityLab();
  }
  function similarityFingerprintCard(group,type){
    const strong=type==='sha'?'Same recorded SHA-256':'Same recorded perceptual pHash';
    const evidence=type==='sha'?
      'Matching SHA-256 is a byte-identity lead. Manifest-only values have NOT been reverified from live originals.':
      'Matching first-frame pHash is only a visual-similarity candidate, never exact-byte proof.';
    return '<article class="similarity-card"><div class="similarity-card-head"><strong>'+
      strong+'</strong><span>'+format(group.count)+' files</span></div>'+
      '<p>'+evidence+(group.crossFolder?' Across folders.':'')+'</p><ul>'+
      group.members.map(item=>'<li><span>'+escapeHTML(item.hashOrigin==='live-session'?'Live verified this session':type==='sha'?'Manifest-recorded':'Manifest pHash')+
        '</span> <a href="'+escapeHTML(linkToDrive(item))+'" target="_blank" rel="noopener noreferrer">'+
        escapeHTML(item.name)+'</a></li>').join('')+
      (group.count>group.members.length?'<li>+'+(group.count-group.members.length)+' more in group</li>':'')+
      '</ul></article>';
  }
  async function similarityScanDriveNext(){
    if(!state.connected||state.similarityDriveBusy||!state.accessToken)return;
    if(!globalThis.crypto?.subtle){
      state.similarityDriveMessage='Secure browser SHA-256 hashing is unavailable.';renderSimilarityLab();return;
    }
    const batch=similarityEngine.similarityDriveBatchCandidates(
      state.images,state.similarityDriveEvidence,state.similarityDriveErrors);
    if(!batch.files.length){state.similarityDriveMessage='No eligible unscanned JPEG, PNG or WebP files remain. Inspect unsupported, oversized or failed files separately.';renderSimilarityLab();return;}
    if(!confirm('Read-only download and fingerprint up to '+batch.files.length+
      ' originals ('+humanBytes(batch.bytes)+')? Hashes stay in browser memory only. No Drive, Sheet or local-disk changes.'))return;
    const context={epoch:state.authEpoch,account:state.driveIdentity,sheet:state.config.sheetId};
    const generation=++state.similarityDriveEpoch;
    const controller=new AbortController();
    state.similarityDriveAbort=controller;
    state.similarityDriveBusy=true;
    let done=0,failed=0;
    const active=()=>state.similarityDriveEpoch===generation&&!controller.signal.aborted&&
      state.connected&&state.authEpoch===context.epoch&&
      state.driveIdentity===context.account&&state.config.sheetId===context.sheet;
    const metadataUrl=item=>'https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(item.id)+
      '?fields=id,name,mimeType,size,version,trashed&supportsAllDrives=true';
    try{
      for(const item of batch.files){
        if(!active())break;
        state.similarityDriveMessage='Read-only fingerprint '+(done+failed+1)+'/'+batch.files.length+
          ' · '+item.name.slice(0,90);
        renderSimilarityLab();
        try{
          const before=await googleGet(metadataUrl(item),{signal:controller.signal});
          if(!active())break;
          if(before.id!==item.id||before.name!==item.name||
            before.mimeType!==item.mime||Number(before.size)!==Number(item.size)||
            before.trashed===true||!before.version)
            throw Error('Live file identity differs from the indexed Sheet; sync or review drift.');
          const bytes=await googleGet('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(item.id)+
            '?alt=media&supportsAllDrives=true',{blob:true,maxBytes:similarityEngine.SIMILARITY_DRIVE_MAX_FILE_BYTES,
            signal:controller.signal});
          if(!active())break;
          if(bytes.size!==Number(item.size))throw Error('Downloaded byte length differs from indexed size.');
          const digest=await crypto.subtle.digest('SHA-256',await bytes.arrayBuffer());
          if(!active())break;
          const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
          let dhash='',bitmap=null;
          try{
            if(typeof createImageBitmap==='function'){
              bitmap=await createImageBitmap(bytes);
              if(!active())break;
              if(bitmap.width>0&&bitmap.height>0&&bitmap.width*bitmap.height<=similarityEngine.SIMILARITY_MAX_PIXELS){
                const canvas=document.createElement('canvas');canvas.width=9;canvas.height=8;
                const ctx=canvas.getContext('2d',{willReadFrequently:true});
                if(ctx){ctx.drawImage(bitmap,0,0,9,8);
                  dhash=similarityEngine.similarityDHash(ctx.getImageData(0,0,9,8));}
              }
            }
          }catch{/* SHA remains valid if decoding fails. */}
          finally{bitmap?.close?.();}
          if(!active())break;
          const after=await googleGet(metadataUrl(item),{signal:controller.signal});
          if(!active())break;
          if(after.id!==before.id||after.version!==before.version||after.name!==before.name||
             after.size!==before.size||after.mimeType!==before.mimeType||after.trashed===true)
            throw Error('Drive file changed while hashing; result discarded.');
          state.similarityDriveEvidence.set(item.id,{name:item.name,mime:item.mime,size:item.size,
            sha256,dhash,version:before.version,account:context.account,sheet:context.sheet,epoch:context.epoch});
          done++;
        }catch(error){
          if(!active())break;
          failed++;
          state.similarityDriveErrors.set(item.id,String(error?.message||error).slice(0,240));
        }
      }
    }finally{
      if(state.similarityDriveEpoch===generation){
        state.similarityDriveBusy=false;state.similarityDriveAbort=null;
        state.similarityDriveMessage=done+' verified SHA-256 fingerprints added in memory; '+
          failed+' files blocked or failed. No originals or Sheet data changed.';
        if(state.view==='similarity')renderSimilarityLab();
      }
    }
  }
  /* GENERATED SIMILARITY CONTROLLER END */
  /* GENERATED VIDEO CONTROLLER START */
  function videoSession(item){
    return state.videoSessionEvidence.get(item?.id)||{};
  }
  function videoEvidenceMessage(item){
    const e=videoLibrary.videoEvidence(item,videoSession(item));
    const source=e.origin==='manifest'?'Source: Manifest':e.origin==='session'?'Source: session-only preview':'No verified visual evidence';
    return e.label+' · '+source+' · '+e.playback+'. '+e.audio;
  }
  function videoUpdateEvidence(item){
    $('videoEvidenceStatus').textContent=item&&mediaKind(item)==='video'?videoEvidenceMessage(item):'';
    $('videoEvidenceStatus').classList.toggle('hidden',!item||mediaKind(item)!=='video');
  }
  function videoTitleInfo(item){
    const filename=String(item?.name||'Untitled video');
    const stem=filename.replace(/\.[^.]+$/,'').trim();
    const opaque=/^(?:\d{8,}(?:[\s_-]\d+)*|(?:vid|img|dsc|rdt|mov|pxl)[\s_.-]?\d{4,}.*)$/i.test(stem);
    if(!opaque){
      const clean=stem.replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();
      return {title:clean?clean.replace(/^./,c=>c.toUpperCase()):'Untitled video',
        source:'Original filename',suggested:false};
    }
    // This is only an on-screen title. It NEVER changes a Drive filename.
    // A reviewed, Windows-safe Manifest R proposal can be shown as a title.
    const sheetName=String(item?.manifestProposedName||'');
    if(sheetName&&['reviewed','source-reviewed'].includes(reviewStage(item))&&
       renameDeskEngine.renameDeskSafeName(sheetName,filename).ok){
      return {title:sheetName.replace(/\.[^.]+$/,''),
        source:'Proposed filename from Manifest!R · Drive unchanged',suggested:true};
    }
    // Existing Sheet or user-local visual notes are the sole content source.
    const description=String(effectiveDescription(item)||'').trim();
    if(!description)return {title:filename,source:'Original filename · no visual summary',suggested:false};
    const tags=String(effectiveTags(item)||'').split(',').map(x=>x.trim())
      .filter(x=>x.length>=3&&x.length<=48&&!/^(?:video|preview inspected|frame sampled|full video review needed|sampled frames|poster thumbnail only|large video|meme)$/i.test(x))
      .map(x=>x.replace(/\s+/g,' ').replace(/[\u0000-\u001f<>]/g,'').trim())
      .filter(Boolean);
    const titleCase=text=>text.replace(/\b[a-z]/g,c=>c.toUpperCase());
    const title=tags.slice(0,2).map(titleCase).join(' · ').slice(0,76);
    if(title)return {title,source:'Suggested from reviewed tags · Drive name unchanged',suggested:true};
    const excerpt=description.replace(/^(?:video(?:\s+(?:frame|preview|footage))?\s+(?:of|shows|showing)|outdoor video (?:of|showing)|vertical video (?:of|showing))\s+/i,'')
      .split(/[.!?;]/)[0].trim().split(/\s+/).slice(0,9).join(' ').slice(0,76);
    return excerpt?{title:titleCase(excerpt),source:'Suggested from description · Drive name unchanged',suggested:true}:
      {title:filename,source:'Original filename',suggested:false};
  }
  function videoCardDescription(item){
    const description=String(effectiveDescription(item)||'').trim();
    if(!description){
      return '<div class="video-library-description video-library-description-missing">'+
        '<span class="video-library-description-label">Description missing</span>'+
        '<p>No visual description recorded yet. Open video details to review.</p></div>';
    }
    const origin=state.reviewEdits.has(item.id)?'Local review note':'Google Sheet';
    const limit=600;
    const visible=description.length>limit?description.slice(0,limit)+'…':description;
    return '<div class="video-library-description">'+
      '<span class="video-library-description-label">Description · '+escapeHTML(origin)+'</span>'+
      '<p class="video-library-description-text">'+escapeHTML(visible)+'</p></div>';
  }
  function videoRenderCatalog(){
    const all=state.connected?state.images:[];
    const count=all.filter(x=>mediaKind(x)==='video').length;
    const described=all.filter(x=>mediaKind(x)==='video'&&String(effectiveDescription(x)||'').trim()).length;
    const query=String(state.videoQuery||'').trim().toLocaleLowerCase('en-US').slice(0,120);
    const matching=query?all.filter(item=>mediaKind(item)==='video'&&[
      item.name,item.folder,videoTitleInfo(item).title,effectiveDescription(item),effectiveTags(item)
    ].some(value=>String(value||'').toLocaleLowerCase('en-US').includes(query))):all;
    const listing=videoLibrary.videoList(matching,{filter:state.videoLibraryFilter,page:state.videoLibraryPage});
    state.videoLibraryPage=Math.min(listing.page,listing.pageCount);
    $('videoCatalogSummary').textContent=state.connected?
      format(count)+' video files · '+format(described)+' with descriptions · '+format(listing.total)+' match this filter · page '+
      listing.page+' of '+listing.pageCount:
      'Connect Drive to inspect videos already indexed in your private Google Sheet.';
    $('videoCatalogFilter').value=state.videoLibraryFilter;
    $('videoTitleMode').value=state.videoTitleMode;
    $('videoSearch').value=state.videoQuery;
    $('videoCatalogPrev').disabled=listing.page<=1;
    $('videoCatalogNext').disabled=listing.page>=listing.pageCount;
    $('videoCatalogList').innerHTML=listing.entries.length?listing.entries.map(item=>{
      const ev=videoLibrary.videoEvidence(item);
      const titleInfo=videoTitleInfo(item);
      const displayOriginal=state.videoTitleMode==='filename'||!titleInfo.suggested;
      const titleMarkup=displayOriginal?
        '<strong class="video-display-title">'+escapeHTML(state.videoTitleMode==='filename'?item.name:titleInfo.title)+'</strong>':
        '<strong class="video-display-title">'+escapeHTML(titleInfo.title)+'</strong>'+
        '<p class="video-original-name">Drive filename: '+escapeHTML(item.name)+'</p>'+
        '<small class="video-title-provenance">'+escapeHTML(titleInfo.source)+'</small>';
      const preview=videoLibrary.videoEligibility(item,{operation:'storyboard'});
      const reason=preview.allowed?'Storyboard available on request (12 MB max)':preview.reason;
      return '<article class="video-library-card"><div class="video-library-glyph" aria-hidden="true">▶</div>'+
        '<div class="video-library-card-body">'+titleMarkup+'<p>'+
        escapeHTML(item.folder||'Unknown folder')+'</p><small>'+escapeHTML(videoLibrary.videoFormat(item))+
        ' · '+escapeHTML(humanBytes(item.size))+'</small>'+videoCardDescription(item)+
        '<p class="video-library-evidence">'+escapeHTML(ev.label)+' · '+escapeHTML(ev.origin)+'</p>'+
        '<p class="video-library-limit">'+escapeHTML(reason)+'</p>'+
        '<div class="video-library-actions"><button type="button" class="btn outline" data-video-open="'+
        escapeHTML(item.id)+'">Open video details</button><a class="btn quiet" target="_blank" rel="noopener noreferrer" href="'+
        escapeHTML(linkToDrive(item))+'">Open in Drive</a></div></div></article>';
    }).join(''):
      '<p class="video-library-empty">No videos match this filter. No source files have been changed.</p>';
    $('videoCatalogList').querySelectorAll('[data-video-open]').forEach(btn=>
      btn.addEventListener('click',()=>{
        const item=state.images.find(x=>x.id===btn.dataset.videoOpen);
        if(!item)return;
        state.filtered=state.images.filter(x=>mediaKind(x)==='video');
        openImage(item.id,btn);
      }));
  }
  function videoClearStoryboard(){
    state.storyboardController?.abort();
    state.storyboardController=null;
    for(const frame of state.storyboardFrames)if(frame.url)URL.revokeObjectURL(frame.url);
    state.storyboardFrames=[];
    state.storyboardWorkingId=null;
    $('storyboardPanel').classList.add('hidden');
    $('storyboardFrames').innerHTML='';
    $('storyboardStatus').textContent='';
    $('storyboardButton').disabled=false;
    $('storyboardCancel').classList.add('hidden');
  }
  function videoFrameWait(video,event,signal,timeout=8000){
    return new Promise((resolve,reject)=>{
      if(signal?.aborted)return reject(new Error('Video sampling cancelled'));
      let done=false,timer;
      const finish=(error)=>{
        if(done)return;
        done=true;clearTimeout(timer);
        video.removeEventListener(event,onReady);
        video.removeEventListener('error',onError);
        signal?.removeEventListener('abort',onAbort);
        error?reject(error):resolve();
      };
      const onReady=()=>finish(),onError=()=>finish(new Error('Unsupported or malformed video content'));
      const onAbort=()=>finish(new Error('Video sampling cancelled'));
      timer=setTimeout(()=>finish(new Error('Video decoder timed out')),timeout);
      video.addEventListener(event,onReady,{once:true});
      video.addEventListener('error',onError,{once:true});
      signal?.addEventListener('abort',onAbort,{once:true});
    });
  }
  async function videoCheckSignature(source,item){
    const header=new Uint8Array(await source.slice(0,32).arrayBuffer());
    if(!videoLibrary.videoValidateSignature(header,item))
      throw new Error('The downloaded video has an invalid or unexpected MP4/WebM header. Open in Drive.');
  }
  async function videoMakeStoryboard(source,item,signal){
    await videoCheckSignature(source,item);
    if(signal.aborted)throw new Error('Video sampling cancelled');
    const mediaUrl=URL.createObjectURL(new Blob([source],{type:item.mime}));
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.preload='metadata';
    const frames=[];
    try{
      const metadata=videoFrameWait(video,'loadedmetadata',signal);
      video.src=mediaUrl;video.load();
      await metadata;
      if(!video.videoWidth||!video.videoHeight||video.videoWidth>videoLibrary.VIDEO_MAX_DIMENSION||
         video.videoHeight>videoLibrary.VIDEO_MAX_DIMENSION||
         video.videoWidth*video.videoHeight>videoLibrary.VIDEO_MAX_PIXELS)
        throw new Error('Video dimensions exceed the safe storyboard decode limit');
      const times=videoLibrary.videoStoryboardTimes(video.duration);
      const canvas=document.createElement('canvas');
      const scale=Math.min(1,320/video.videoWidth,180/video.videoHeight);
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error('Canvas video preview is unavailable');
      for(const time of times){
        if(signal.aborted)throw new Error('Video sampling cancelled');
        const seek=videoFrameWait(video,'seeked',signal);
        video.currentTime=time;
        await seek;
        if(signal.aborted)throw new Error('Video sampling cancelled');
        ctx.drawImage(video,0,0,canvas.width,canvas.height);
        const still=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.73));
        if(!still)throw new Error('Browser could not encode a storyboard frame');
        frames.push({time,blob:still,width:video.videoWidth,height:video.videoHeight});
      }
      return frames;
    }finally{
      video.pause();video.removeAttribute('src');video.load();
      URL.revokeObjectURL(mediaUrl);
    }
  }
  function videoShowStoryboard(){
    const item=state.activeImage;
    if(!item||!state.storyboardFrames.length||state.storyboardWorkingId!==item.id)return;
    $('storyboardPanel').classList.remove('hidden');
    $('storyboardStatus').textContent='Three sampled frames only · not a full video or audio review.';
    $('storyboardFrames').innerHTML=state.storyboardFrames.map((frame,i)=>
      '<figure class="video-frame"><img src="'+escapeHTML(frame.url)+'" alt="Sample '+(i+1)+
      ' from video at '+frame.time.toFixed(1)+' seconds"><figcaption>'+
      escapeHTML(frame.time.toFixed(1))+' s · '+escapeHTML(frame.width+' × '+frame.height)+
      ' px source</figcaption></figure>').join('');
  }
  async function videoGenerateStoryboard(){
    const item=state.activeImage;
    if(!item||mediaKind(item)!=='video'||item.demo||state.storyboardController)return;
    const probe=document.createElement('video');
    const canPlay=!!probe.canPlayType?.(item.mime||'');
    const eligible=videoLibrary.videoEligibility(item,{operation:'storyboard',canPlay});
    if(!eligible.allowed){$('previewDetails').textContent=eligible.reason;return;}
    videoClearStoryboard();
    const controller=new AbortController();
    state.storyboardController=controller;
    state.storyboardWorkingId=item.id;
    $('storyboardButton').disabled=true;
    $('storyboardCancel').classList.remove('hidden');
    $('storyboardPanel').classList.remove('hidden');
    $('storyboardStatus').textContent='Downloading a bounded video and sampling three frames…';
    try{
      const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(item.id)+
        '?alt=media&supportsAllDrives=true';
      const source=await googleGet(url,{blob:true,maxBytes:videoLibrary.VIDEO_STORYBOARD_MAX,signal:controller.signal});
      if(controller.signal.aborted||state.storyboardController!==controller||state.activeImage?.id!==item.id)return;
      const frames=await videoMakeStoryboard(source,item,controller.signal);
      if(controller.signal.aborted||state.storyboardController!==controller||state.activeImage?.id!==item.id)return;
      state.storyboardFrames=frames.map(x=>({...x,url:URL.createObjectURL(x.blob),blob:null}));
      const old=videoSession(item);
      state.videoSessionEvidence.set(item.id,{...old,sampledFrames:frames.length});
      videoShowStoryboard();
      videoUpdateEvidence(item);
      renderMediaDiagnostic(item);
    }catch(error){
      if(!controller.signal.aborted&&state.activeImage?.id===item.id){
        $('storyboardStatus').textContent='Could not sample this video: '+
          (error?.message||'Unknown decoder error')+'. Open in Drive instead.';
      }
    }finally{
      if(state.storyboardController===controller){
        state.storyboardController=null;
        $('storyboardButton').disabled=false;
        $('storyboardCancel').classList.add('hidden');
      }
    }
  }
  /* GENERATED VIDEO CONTROLLER END */
  /* GENERATED COMMAND CONTROLLER START */
  function pulseRender(m){
    // A partial/older UI or a lightweight test DOM must never break Drive sync.
    const actionsNode=$('pulseActions');
    if(!actionsNode||typeof actionsNode.replaceChildren!=='function')return;
    const counts=state.connected?reviewCounts():{};
    const p=commandEngine.commandPulse({
      connected:state.connected,images:state.images,
      folderCount:state.folderSources.length,syncedFolderCount:state.syncedFolders.size,
      failedFolders:state.scanFailures.size,scanning:state.scanning,
      reviewPending:counts.pending,reviewDeferred:counts.deferred,
      reviewReviewed:counts.reviewed,reviewSourceReviewed:counts['source-reviewed'],
      previewFailed:state.thumbErrors.size,activity:state.activityHistory?.items||[]
    },m);
    const fmt=x=>x===null?'—':format(x);
    $('pulseSummary').textContent=!p.connected?'Connect your private library to see its pulse.':
      p.verified?'Complete Drive comparison verified against current Sheet snapshot.':
      'Drive comparison is not yet verified. Gallery coverage figures are provisional.';
    $('pulseSummary').setAttribute('data-status',m.health);
    $('pulseCoverage').textContent=p.connected?p.descriptionCoverage+'%':'—';
    $('pulseCoverageNote').textContent=p.connected?fmt(p.described)+' of '+fmt(p.total)+
      ' gallery records. A description is not proof of visual inspection.':'Connect to see coverage.';
    $('pulseReviews').textContent=p.connected?p.reviewCoverage+'%':'—';
    $('pulseReviewsNote').textContent=p.connected?fmt(p.reviewed)+' reviewed or source-reviewed · '+
      fmt(p.pending+p.deferred)+' pending/deferred.':'Connect to inspect review evidence.';
    $('pulseDifferences').textContent=p.verified?'+'+fmt(p.added)+' / −'+fmt(p.missing):'—';
    $('pulseDifferencesNote').textContent=p.verified?
      'Differences versus Sheet; not a dated Drive change feed.':
      'Awaiting complete Drive folder verification.';
    $('pulseFolders').textContent=p.connected?fmt(p.foldersObserved)+' / '+fmt(p.folderCount):'—';
    $('pulseFoldersNote').textContent=p.connected?fmt(p.folderFailures)+
      ' folder failures. Observed folders may include restored cache.':'Connect to inspect folders.';
    $('pulseAttention').textContent=p.connected?fmt(p.bottlenecks.length):'—';
    $('pulseAttentionNote').textContent=p.connected?
      (p.bottlenecks.join(' · ')||'No priority bottlenecks detected.'):'Connect to get suggestions.';
    const list=$('pulseActions');list.replaceChildren();
    for(const a of p.actions){
      const li=document.createElement('li'),button=document.createElement('button'),note=document.createElement('small');
      button.className='pulse-action';button.type='button';button.dataset.pulseAction=a.id;
      button.textContent=a.title;note.textContent=a.note;li.append(button,note);list.append(li);
    }
    if(!p.actions.length){const li=document.createElement('li');li.textContent=
      state.scanning?'Drive scan in progress. Suggestions update on completion.':'No next action available.';list.append(li);}
    const recent=$('pulseRecent');recent.replaceChildren();
    if(!p.activity.length){const li=document.createElement('li');li.textContent='No recent actions on this device.';recent.append(li);}
    for(const e of p.activity){
      const li=document.createElement('li'),strong=document.createElement('strong'),time=document.createElement('small');
      strong.textContent=e.title;time.textContent=commandTimeLabel(e.at)+' · '+e.status;
      li.append(strong,time);recent.append(li);
    }
  }
  function commandMetrics(){
    const counts=state.connected?reviewCounts():{pending:0,deferred:0};
    const items=state.connected?state.images.map(item=>
      mediaKind(item)==='video'?{...item,videoLevel:videoLibrary.videoEvidence(item,videoSession(item)).level}:item):[];
    return commandEngine.commandCenter({
      connected:state.connected,inventory:state.inventory,images:items,
      folderCount:state.folderSources.length,syncedFolderCount:state.syncedFolders.size,
      failedFolders:state.scanFailures.size,discoveryError:state.discoveryError,
      fullVerifiedAt:state.lastFullScanAt,lastScanAt:state.lastScanAt,
      lastSuccessfulSync:state.lastSyncSuccessAt,lastAttempt:state.lastSyncAttemptAt,
      snapshotLoadedAt:state.snapshotLoadedAt,lastError:state.lastSyncError,
      expiresAt:state.expiry,now:Date.now(),scanning:state.scanning,
      reviewPending:counts.pending,reviewDeferred:counts.deferred,
      previewFailed:state.thumbErrors.size,previewQueue:state.thumbJobs.length,
      previewActive:state.runningThumbJobs
    });
  }
  function commandTimeLabel(iso){
    return iso?new Date(iso).toLocaleString():'Not yet';
  }
  function commandRender(){
    const m=commandMetrics();
    const fmt=v=>v===null?'—':format(v);
    $('commandConnection').textContent=m.label;
    $('commandConnection').setAttribute('data-status',m.health);
    $('commandSnapshot').textContent=fmt(m.snapshot);
    $('commandSnapshotNote').textContent=m.connected?
      'From your latest loaded Google Sheet · '+commandTimeLabel(m.snapshotLoadedAt):
      'Connect Google Drive to load the Sheet';
    $('commandLive').textContent=m.liveVerified?fmt(m.gallery):'—';
    $('commandLiveNote').textContent=m.liveVerified?'Full folder comparison verified · '+commandTimeLabel(m.lastFullVerification):
      'Not verified · current gallery counts may include cached metadata';
    $('commandAdded').textContent=fmt(m.added);
    $('commandMissing').textContent=fmt(m.missing);
    $('commandDifferencesNote').textContent=m.liveVerified?
      'New or absent versus Sheet snapshot; no source files changed':
      'A full Drive scan is required before showing differences';
    $('commandReviews').textContent=fmt(m.reviewPending);
    $('commandReviewsNote').textContent=m.connected?
      fmt(m.reviewDeferred)+' deferred · local approvals and Sheet evidence kept separate':
      'Connect to inspect the review queue';
    $('commandVideo').textContent=fmt(m.videos);
    $('commandVideoNote').textContent=m.video?
      fmt(m.video['full-video'])+' full-video claims · '+fmt(m.video['sampled-frames'])+
      ' sampled-frame claims · '+fmt(m.video['poster-only'])+
      ' posters · '+fmt(m.video.unverified)+' unverified. Audio not assessed.':
      'Video evidence only available after connecting';
    $('commandPreview').textContent=fmt(m.previewFailed);
    $('commandPreviewNote').textContent=m.connected?
      fmt(m.previewActive)+' loading · '+fmt(m.previewQueue)+' queued · in this browser session':
      'Browser preview diagnostics not available';
    $('commandLastSuccess').textContent=commandTimeLabel(m.lastSuccessfulSync);
    $('commandLastAttempt').textContent=commandTimeLabel(m.lastAttempt);
    $('commandLastChange').textContent=commandTimeLabel(m.lastChangeCheck);
    $('commandLastFull').textContent=commandTimeLabel(m.lastFullVerification);
    $('commandError').textContent=m.failure?'Last sync issue: '+m.failure:'';
    $('commandError').classList.toggle('hidden',!m.failure);
    $('commandSync').disabled=!m.connected||state.scanning;
    $('commandFullScan').disabled=!m.connected||state.scanning;
    $('commandReview').disabled=!m.connected;
    $('commandVideos').disabled=!m.connected;
    $('commandSimilarity').disabled=!m.connected;
    $('commandDiagnostics').disabled=!m.connected;
    pulseRender(m);
  }
  function commandOpenHelp(origin){
    state.shortcutReturnFocus=origin||document.activeElement;
    const dialog=$('shortcutsDialog');
    if(!dialog.open)dialog.showModal();
    $('shortcutsClose').focus();
  }
  function commandCloseHelp(){
    if($('shortcutsDialog').open)$('shortcutsDialog').close();
  }
  function commandShortcut(event){
    if(event.defaultPrevented)return false;
    const tag=event.target?.tagName||'';
    const editable=/^(INPUT|TEXTAREA|SELECT)$/.test(tag)||event.target?.isContentEditable;
    if(editable||document.querySelector('dialog[open]'))return false;
    if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){
      const view=({'1':'home','2':'review','3':'video-library','4':'health','5':'rename-desk'})[event.key];
      if(view){
        event.preventDefault();displayPage(view);
        return true;
      }
    }
    if(event.key==='?'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      event.preventDefault();commandOpenHelp();
      return true;
    }
    return false;
  }
  /* GENERATED COMMAND CONTROLLER END */
  /* GENERATED POWER TOOLS START */
  // Phase 9D. UI preferences contain only numeric layout values, never account data.
  const POWER_SIDEBAR_KEY='jack-vault-sidebar-width-v1';
  const POWER_COMMANDS=[
    {id:'home',label:'Command Center',description:'Return to Vault Pulse and the dashboard'},
    {id:'all',label:'All media',description:'Browse images, videos and PDFs'},
    {id:'memes',label:'Memes',description:'Open meme collections'},
    {id:'photos',label:'Photos',description:'Open photo albums'},
    {id:'video-library',label:'Video Library',description:'Open video collection'},
    {id:'favorites',label:'Favorites',description:'Browse local favorites'},
    {id:'filename-review',label:'Filename Review',description:'Evidence-backed meme, photo and video name proposals · export only'},
    {id:'manager-desk',label:'Library Desk',description:'Unified review, filename and Sheet approval workspace'},
    {id:'review-inbox',label:'Review Inbox',description:'Work through visual reviews'},
    {id:'review',label:'Needs Review',description:'Find unreviewed media'},
    {id:'rename-desk',label:'Rename Desk',description:'Preview filename suggestions, no Drive writes'},
    {id:'smart',label:'Smart Collections',description:'Open filtered collections'},
    {id:'memory',label:'Memory Lane',description:'Browse photos by date'},
    {id:'similarity',label:'Similarity Lab',description:'Compare visual similarity'},
    {id:'health',label:'Library Health',description:'Inspect sync and scanning status'},
    {id:'activity',label:'Activity and local undo',description:'Inspect this device activity'},
    {id:'sheet-write',label:'Sheet Approvals',description:'Manual review-only approval workflow'},
    {id:'preferences',label:'App preferences',description:'Themes, gallery and layout settings',kind:'dialog'},
    {id:'updates',label:'App updates',description:'Check releases and manual UI patches',kind:'dialog'},
    {id:'verify',label:'Verify Drive folders',description:'Start an explicit read-only full scan',kind:'connected'}
  ];
  let powerPaletteItems=[],powerPaletteActive=0,powerPaletteReturnFocus=null;
  let powerContextId='',powerContextReturnFocus=null;
  function powerSidebarWidth(value){
    const n=Number(value);
    if(!Number.isInteger(n)||n<200||n>360)return 244;
    return n;
  }
  function powerSidebarSet(width,persist=false){
    const next=powerSidebarWidth(width);
    document.documentElement.style.setProperty('--vault-sidebar-width',next+'px');
    const bar=$('sidebarResizer');
    if(bar)bar.setAttribute('aria-valuenow',String(next));
    if(persist)try{localStorage.setItem(POWER_SIDEBAR_KEY,String(next));}catch{}
    if(state.turboEnabled)scheduleTurboWindow();
  }
  function powerSidebarInit(){
    const bar=$('sidebarResizer');
    if(!bar)return;
    let width=244;
    try{const raw=localStorage.getItem(POWER_SIDEBAR_KEY);if(raw!==null)width=powerSidebarWidth(raw);}catch{}
    powerSidebarSet(width);
    let startX=0,startWidth=0,dragging=false;
    const move=e=>{
      if(!dragging)return;
      const next=Math.max(200,Math.min(360,Math.round(startWidth+e.clientX-startX)));
      powerSidebarSet(next);
    };
    const stop=()=>{
      if(!dragging)return;
      dragging=false;
      document.body.classList.remove('sidebar-dragging');
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',stop);
      window.removeEventListener('pointercancel',stop);
      const cur=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-sidebar-width'),10);
      powerSidebarSet(cur,true);
      if(state.turboEnabled)renderTurboWindow(true);
    };
    bar.addEventListener('pointerdown',e=>{
      if(e.button!==0||window.innerWidth<=940)return;
      e.preventDefault();
      const cur=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-sidebar-width'),10);
      startWidth=powerSidebarWidth(cur);startX=e.clientX;dragging=true;
      document.body.classList.add('sidebar-dragging');
      window.addEventListener('pointermove',move);
      window.addEventListener('pointerup',stop);
      window.addEventListener('pointercancel',stop);
    });
    bar.addEventListener('keydown',e=>{
      const cur=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-sidebar-width'),10);
      const value=powerSidebarWidth(cur);
      const next=e.key==='ArrowLeft'?Math.max(200,value-16):
        e.key==='ArrowRight'?Math.min(360,value+16):
        e.key==='Home'?200:e.key==='End'?360:null;
      if(next===null)return;
      e.preventDefault();powerSidebarSet(next,true);
    });
  }
  function powerPaletteCandidates(query){
    const q=String(query||'').toLocaleLowerCase().trim().slice(0,120);
    const staticCommands=POWER_COMMANDS.filter(c=>
      (c.kind!=='connected'||state.connected)&&
      (!q||(c.label+' '+c.description).toLocaleLowerCase().includes(q)))
      .slice(0,18).map(c=>({...c,kind:c.kind||'view'}));
    if(!state.connected||q.length<2)return staticCommands;
    const found=[];
    // Scan the already-indexed metadata, never fetch media or create a second
    // Drive index. Bound DOM work to five matching entries for 10k-item libraries.
    for(const item of state.images){
      if(found.length===5)break;
      if(item.demo||!item.id||typeof item.name!=='string')continue;
      if(item.name.toLocaleLowerCase().includes(q))
        found.push({id:item.id,label:item.name,description:item.folder||'Media file',kind:'media'});
    }
    return staticCommands.concat(found);
  }
  function powerPaletteRender(){
    const input=$('powerPaletteQuery'),list=$('powerPaletteResults');
    powerPaletteItems=powerPaletteCandidates(input.value);
    powerPaletteActive=Math.min(powerPaletteActive,Math.max(0,powerPaletteItems.length-1));
    list.replaceChildren();
    if(!powerPaletteItems.length){
      const empty=document.createElement('p');
      empty.className='power-empty';empty.textContent='No matching commands or media.';
      list.append(empty);
    }
    powerPaletteItems.forEach((item,index)=>{
      const option=document.createElement('button');
      option.type='button';option.id='power-option-'+index;
      option.className='power-option';option.setAttribute('role','option');
      option.setAttribute('aria-selected',String(index===powerPaletteActive));
      option.dataset.powerIndex=String(index);option.tabIndex=-1;
      const label=document.createElement('strong'),description=document.createElement('small');
      label.textContent=item.label;description.textContent=item.description;
      option.append(label,description);list.append(option);
    });
    input.setAttribute('aria-activedescendant',
      powerPaletteItems.length?'power-option-'+powerPaletteActive:'');
    const count=$('powerPaletteCount');
    count.textContent=powerPaletteItems.length+
      (powerPaletteItems.length===1?' result':' results')+
      ' · Enter to open · Esc to close';
  }
  function powerPaletteOpen(origin){
    const dialog=$('powerPaletteDialog');
    if(document.querySelector('dialog[open]')&&!dialog.open)return;
    powerContextClose(false);
    powerPaletteReturnFocus=origin||document.activeElement;
    $('powerPaletteQuery').value='';powerPaletteActive=0;
    if(!dialog.open)dialog.showModal();
    powerPaletteRender();$('powerPaletteQuery').focus();
  }
  function powerPaletteClose(){
    if($('powerPaletteDialog').open)$('powerPaletteDialog').close();
  }
  function powerPaletteExecute(index){
    const choice=powerPaletteItems[index];
    if(!choice)return;
    powerPaletteReturnFocus=null;
    powerPaletteClose();
    if(choice.kind==='view'){
      if(POWER_COMMANDS.some(x=>x.id===choice.id&&(!x.kind||x.kind==='view')))
        displayPage(choice.id);
    }else if(choice.kind==='dialog'){
      if(choice.id==='preferences')showPreferences();
      if(choice.id==='updates')void openUpdates();
    }else if(choice.kind==='connected'){
      if(choice.id==='verify'&&state.connected&&!state.scanning)void syncWithDrive({full:true});
    }else if(choice.kind==='media'){
      if(state.connected&&state.images.some(x=>!x.demo&&x.id===choice.id))
        openImage(choice.id,$('powerPaletteTrigger'));
    }
  }
  function powerPaletteKeys(e){
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      if(powerPaletteItems.length){
        const step=e.key==='ArrowDown'?1:-1;
        powerPaletteActive=(powerPaletteActive+step+powerPaletteItems.length)%powerPaletteItems.length;
        powerPaletteRender();
        $('power-option-'+powerPaletteActive)?.scrollIntoView({block:'nearest'});
      }
    }else if(e.key==='Enter'){
      e.preventDefault();powerPaletteExecute(powerPaletteActive);
    }else if(e.key==='Escape'){
      // Search inputs commonly consume Escape to clear their value first.
      // Dismiss the palette regardless of whether the query is empty.
      e.preventDefault();e.stopPropagation();powerPaletteClose();
    }
  }
  function powerContextClose(restore=false){
    const menu=$('tileContextMenu');
    if(!menu||menu.hidden)return;
    menu.hidden=true;powerContextId='';
    if(restore&&powerContextReturnFocus?.isConnected)powerContextReturnFocus.focus();
    powerContextReturnFocus=null;
  }
  function powerContextOpen(id,x,y,origin){
    if(!state.connected||!state.images.some(item=>!item.demo&&item.id===id))return;
    if(document.querySelector('dialog[open]'))return;
    const menu=$('tileContextMenu');
    powerContextId=id;powerContextReturnFocus=origin||document.activeElement;
    const item=state.images.find(x=>x.id===id);
    menu.querySelector('[data-context-action="favorite"]').textContent=
      state.favorites.has(id)?'Remove local favorite':'Add local favorite';
    menu.querySelector('[data-context-action="drive"]').disabled=!linkToDrive(item);
    menu.hidden=false;
    const rect=menu.getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(x,window.innerWidth-rect.width-8))+'px';
    menu.style.top=Math.max(6,Math.min(y,window.innerHeight-rect.height-8))+'px';
    menu.querySelector('[data-context-action="open"]').focus({preventScroll:true});
  }
  async function powerContextAction(action){
    const id=powerContextId;
    const origin=powerContextReturnFocus;
    const item=state.connected?state.images.find(x=>x.id===id&&!x.demo):null;
    powerContextClose();
    if(!item)return;
    switch(action){
    case 'open':openImage(id,origin||$('powerPaletteTrigger'));break;
    case 'favorite':toggleFavorite(id);renderGallery();break;
    case 'copy':
      try{
        if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText(item.name);
        alertUser('Filename copied to clipboard.','success');
      }catch{alertUser('Clipboard access unavailable. Open media details to copy the filename.','error');}
      break;
    case 'drive':{
      const url=linkToDrive(item);
      if(url)window.open(url,'_blank','noopener,noreferrer');
      break;
    }}
  }
  function powerToolsInit(){
    const trigger=$('powerPaletteTrigger'),dialog=$('powerPaletteDialog'),results=$('powerPaletteResults');
    if(!trigger||!dialog||!results)return;
    powerSidebarInit();
    trigger.addEventListener('click',()=>powerPaletteOpen(trigger));
    $('powerPaletteClose').addEventListener('click',powerPaletteClose);
    $('powerPaletteQuery').addEventListener('input',()=>{powerPaletteActive=0;powerPaletteRender();});
    $('powerPaletteQuery').addEventListener('keydown',powerPaletteKeys);
    results.addEventListener('click',e=>{
      const button=e.target.closest('button[data-power-index]');
      if(button&&results.contains(button))powerPaletteExecute(Number(button.dataset.powerIndex));
    });
    dialog.addEventListener('close',()=>{
      if(powerPaletteReturnFocus?.isConnected)powerPaletteReturnFocus.focus();
      powerPaletteReturnFocus=null;powerPaletteItems=[];
    });
    window.addEventListener('keydown',e=>{
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){
        if(document.querySelector('dialog[open]')&&!dialog.open)return;
        e.preventDefault();powerPaletteOpen(trigger);return;
      }
      if(e.key==='Escape'&&!e.defaultPrevented)powerContextClose(true);
    });
    const grid=$('galleryGrid'),menu=$('tileContextMenu');
    grid.addEventListener('contextmenu',e=>{
      const tile=e.target.closest('.image-tile');
      const button=tile?.querySelector('[data-open-image]');
      if(!button||!grid.contains(tile)||!state.connected)return;
      e.preventDefault();powerContextOpen(button.dataset.openImage,e.clientX,e.clientY,button);
    });
    grid.addEventListener('click',e=>{
      const button=e.target.closest('[data-tile-actions]');
      if(!button||!grid.contains(button))return;
      const rect=button.getBoundingClientRect();
      powerContextOpen(button.dataset.tileActions,rect.left,rect.bottom+4,button);
    });
    menu.addEventListener('click',e=>{
      const button=e.target.closest('[data-context-action]');
      if(button&&menu.contains(button))void powerContextAction(button.dataset.contextAction);
    });
    menu.addEventListener('keydown',e=>{
      const items=[...menu.querySelectorAll('[data-context-action]:not(:disabled)')];
      const index=items.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();powerContextClose(true);}
      else if(items.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
        e.preventDefault();items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
      }
    });
    document.addEventListener('pointerdown',e=>{
      if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('[data-tile-actions]'))powerContextClose();
    });
    window.addEventListener('scroll',()=>{if(!menu.contains(document.activeElement))powerContextClose();},{passive:true});
    // Deliberate wheel/touch scrolling still dismisses the menu. Programmatic
    // focus/scroll into view during keyboard or pointer activation must not.
    document.addEventListener('wheel',()=>powerContextClose(),{passive:true});
    document.addEventListener('touchmove',()=>powerContextClose(),{passive:true});
    window.addEventListener('resize',()=>powerContextClose(),{passive:true});
  }
  /* GENERATED POWER TOOLS END */
  /* GENERATED REVIEW INBOX CONTROLLER START */
  function reviewInboxInputs(){
    if(!state.connected)return [];
    return state.images.filter(item=>!item.demo).map(item=>({
      ...item,stage:reviewStage(item),description:effectiveDescription(item),tags:effectiveTags(item)
    }));
  }
  function reviewInboxCurrent(){
    return reviewInboxEngine.reviewInboxEntries(reviewInboxInputs());
  }
  function reviewInboxRender(){
    const box=$('reviewInboxList'),connected=state.connected;
    const snapshot=reviewInboxCurrent();
    const p=reviewInboxEngine.reviewInboxPage(snapshot,{
      filter:state.inboxFilter,page:state.inboxPage
    });
    state.inboxPage=p.page;
    // Existing media dialog's previous/next controls should navigate only the
    // current visible inbox batch, not a stale hidden Gallery selection.
    state.filtered=p.items.map(row=>state.images.find(item=>item.id===row.id)).filter(Boolean);
    const fmt=n=>Number(n||0).toLocaleString('en-US');
    $('reviewInboxNewCount').textContent=connected?fmt(snapshot.counts.new):'—';
    $('reviewInboxPendingCount').textContent=connected?fmt(snapshot.counts.pending):'—';
    $('reviewInboxNamingCount').textContent=connected?fmt(snapshot.counts.naming):'—';
    $('reviewInboxFilter').value=p.filter;
    $('reviewInboxFilter').disabled=!connected;
    $('reviewInboxStart').disabled=!connected||reviewCounts().pending===0;
    $('reviewInboxSummary').textContent=!connected?
      'Connect Drive to view your private review inbox. No data is public.':
      fmt(snapshot.counts.all)+' actionable records in current gallery · '+fmt(p.total)+
      ' match this filter · page '+p.page+' of '+p.pages+
      (state.scanning?' · Drive sync in progress; results provisional.':'')+
      (snapshot.truncated?' · first 20,000 records scanned.':'');
    $('reviewInboxPrev').disabled=!connected||p.page<=1;
    $('reviewInboxNext').disabled=!connected||p.page>=p.pages;
    $('reviewInboxPage').textContent=connected?p.page+' / '+p.pages:'—';
    if(!connected){
      box.innerHTML='<p class="review-inbox-empty">This is a private, read-only preview. Connect to begin.</p>';
      return;
    }
    if(!p.items.length){
      box.innerHTML='<p class="review-inbox-empty">Nothing needs attention in this filter. Run Sync Sheet + Drive to check for newer uploads.</p>';
      return;
    }
    box.innerHTML=p.items.map(entry=>{
      const label={new:'New in Drive · not indexed',pending:'Visual review needed',
        deferred:'Review later',naming:'Filename candidate'}[entry.bucket];
      const suggestion=entry.suggestion?
        '<div class="review-inbox-suggestion"><small>Tag-based suggestion · not applied</small><strong>'+
        escapeHTML(entry.suggestion)+'</strong></div>':
        '<p class="review-inbox-reason">'+escapeHTML(entry.suggestionReason)+'</p>';
      const method=entry.evidence?'<p class="review-inbox-method">Evidence: '+
        escapeHTML(entry.evidence.slice(0,170))+'</p>':'';
      return '<article class="review-inbox-item">'+
        '<div class="review-inbox-item-main"><span class="review-inbox-type">'+
        escapeHTML(mediaKind(entry))+'</span><div class="review-inbox-item-text">'+
        '<span class="review-inbox-bucket">'+escapeHTML(label)+'</span>'+
        '<h3>'+escapeHTML(entry.name)+'</h3><p>'+escapeHTML(entry.folder)+'</p>'+
        (entry.description?'<p class="review-inbox-desc">'+escapeHTML(entry.description.slice(0,230))+'</p>':'')+
        method+'</div></div>'+
        '<div class="review-inbox-side">'+suggestion+
        '<div class="review-inbox-item-actions">'+
        '<button type="button" class="btn outline" data-inbox-action="open" data-inbox-id="'+
        escapeHTML(entry.id)+'">Open for review</button>'+
        (entry.suggestion?'<button type="button" class="btn quiet" data-inbox-action="preview" data-inbox-id="'+
        escapeHTML(entry.id)+'">Preview filename</button>':'')+
        '</div></div></article>';
    }).join('');
  }
  function reviewInboxOpenFilename(id,origin){
    const inputs=reviewInboxInputs(),item=inputs.find(x=>x.id===id);
    if(!item)return;
    const entry=reviewInboxEngine.reviewInboxEntries(inputs).items.find(x=>x.id===id);
    if(!entry||!entry.suggestion)return;
    state.inboxPreviewId=id;
    state.inboxPreviewReturnFocus=origin||null;
    $('reviewInboxOldName').textContent=item.name;
    $('reviewInboxDraftName').value=entry.suggestion;
    $('reviewInboxFilenameStatus').textContent=
      'Preview only. This first PR cannot rename Drive files or write to Google Sheets.';
    const dialog=$('reviewInboxPreviewDialog');
    if(!dialog.open)dialog.showModal();
    $('reviewInboxDraftName').focus();
  }
  function reviewInboxValidateDraft(){
    const id=state.inboxPreviewId;
    const inputs=reviewInboxInputs(),item=inputs.find(x=>x.id===id);
    if(!item){
      $('reviewInboxFilenameStatus').textContent='Preview expired. Close and reopen the item.';
      return;
    }
    const result=reviewInboxEngine.reviewInboxFilenamePreview(item,
      $('reviewInboxDraftName').value,inputs);
    $('reviewInboxFilenameStatus').textContent=result.ok?
      'Valid draft. '+result.reason:
      'Cannot propose this name: '+result.reason;
  }
  function reviewInboxClosePreview(){
    if($('reviewInboxPreviewDialog').open)$('reviewInboxPreviewDialog').close();
  }
  function reviewInboxHandleItemClick(event){
    const btn=event.target.closest('button[data-inbox-action]');
    if(!btn||!$('reviewInboxList').contains(btn))return;
    const id=btn.dataset.inboxId;
    if(!reviewInboxEngine.reviewInboxId(id)||!state.connected)return;
    if(btn.dataset.inboxAction==='open')openImage(id,btn);
    else if(btn.dataset.inboxAction==='preview')reviewInboxOpenFilename(id,btn);
  }
  /* GENERATED REVIEW INBOX CONTROLLER END */
  /* GENERATED RENAME DESK CONTROLLER START */
  function renameDeskRows(){
    if(!state.connected)return [];
    return state.images.filter(item=>mediaKind(item)==='video'&&!item.demo).slice(0,1000)
      .map(item=>{
        const info=videoTitleInfo(item),evidence=videoLibrary.videoEvidence(item);
        const row=renameDeskEngine.renameDeskRow(item,info,reviewStage(item),
          evidence.label+' · '+evidence.origin);
        if(!row)return null;
        const sheetName=String(item.manifestProposedName||'');
        const useSheetName=row.eligible&&
          renameDeskEngine.renameDeskSafeName(sheetName,item.name).ok;
        return {...row,proposed:state.renameDrafts.has(item.id)?
          state.renameDrafts.get(item.id):(useSheetName?sheetName:row.proposed),
          fromSheet:useSheetName&&!state.renameDrafts.has(item.id),
          evidence:row.evidence+(useSheetName?' · Manifest!R proposal (not a Drive filename)':'')};
      }).filter(Boolean);
  }
  function renameDeskVisible(rows){
    const q=state.renameQuery.trim().toLocaleLowerCase('en-US');
    return rows.filter(row=>{
      if(state.renameFilter==='suggested'&&!row.proposed)return false;
      if(state.renameFilter==='staged'&&!state.renameStaged.has(row.id))return false;
      if(state.renameFilter==='blocked'&&row.eligible)return false;
      if(!q)return true;
      return [row.oldName,row.proposed,row.folder,row.evidence].some(value=>
        String(value).toLocaleLowerCase('en-US').includes(q));
    });
  }
  function renameDeskRender(){
    const rows=renameDeskRows(),visible=renameDeskVisible(rows),connected=state.connected;
    const library=state.images;
    const suggested=rows.filter(row=>row.proposed&&row.eligible).length;
    $('renameDeskTotal').textContent=connected?format(rows.length):'—';
    $('renameDeskSuggested').textContent=connected?format(suggested):'—';
    $('renameDeskStagedCount').textContent=connected?format(state.renameStaged.size):'—';
    $('renameDeskSearch').value=state.renameQuery;
    $('renameDeskSearch').disabled=!connected;
    $('renameDeskFilter').value=state.renameFilter;
    $('renameDeskFilter').disabled=!connected;
    $('renameDeskExport').disabled=!connected||!state.renameStaged.size;
    const pages=Math.max(1,Math.ceil(visible.length/12));
    state.renamePage=Math.max(1,Math.min(pages,state.renamePage));
    const begin=(state.renamePage-1)*12;
    const shown=visible.slice(begin,begin+12);
    $('renameDeskPrev').disabled=!connected||state.renamePage<=1;
    $('renameDeskNext').disabled=!connected||state.renamePage>=pages;
    $('renameDeskPage').textContent=state.renamePage+' / '+pages;
    $('renameDeskSummary').textContent=!connected?
      'Connect Drive to see a private video rename preview.':
      format(rows.length)+' videos indexed · '+format(suggested)+' with draft titles · '+
      format(visible.length)+' match filters · '+format(state.renameStaged.size)+
      ' staged only on this device. No Drive or Sheet writes.';
    $('renameDeskList').innerHTML=!connected?
      '<p class="rename-desk-empty">Connect Drive to prepare filename proposals.</p>':
      !shown.length?'<p class="rename-desk-empty">No video records match these filters.</p>':
      shown.map(row=>{
        const check=renameDeskEngine.renameDeskValidate(row,row.proposed,library,
          rows.filter(other=>other.id!==row.id&&state.renameStaged.has(other.id)));
        const staged=state.renameStaged.has(row.id);
        const notes=row.eligible?(check.ok?
          'Ready for review · original Drive file unchanged':check.reason):row.reason;
        const status=check.ok?'ready':'blocked';
        return '<article class="rename-desk-row" data-rename-row="'+escapeHTML(row.id)+'">'+
          '<div class="rename-desk-details"><span class="rename-desk-chip '+status+'">'+
          (check.ok?'Draft ready':'Needs attention')+'</span><h3>'+escapeHTML(row.oldName)+'</h3>'+
          '<p class="rename-desk-folder">'+escapeHTML(row.folder)+'</p>'+
          '<p class="rename-desk-evidence">Evidence: '+escapeHTML(row.evidence)+'</p>'+
          '<button class="btn quiet" type="button" data-rename-open="'+escapeHTML(row.id)+'">Inspect video</button>'+
          (row.fromSheet&&check.ok?'<button class="btn outline" type="button" data-rename-review="'+
            escapeHTML(row.id)+'">Review Sheet proposal</button>':'')+'</div>'+
          '<div class="rename-desk-edit"><label for="rename-draft-'+escapeHTML(row.id)+'">Proposed Drive filename</label>'+
          '<input class="field" id="rename-draft-'+escapeHTML(row.id)+'" type="text" maxlength="95" '+
          'data-rename-draft="'+escapeHTML(row.id)+'" value="'+escapeHTML(row.proposed)+'" '+
          (row.eligible?'':'disabled ')+'spellcheck="false">'+
          '<p class="rename-desk-validation">'+escapeHTML(notes)+'</p>'+
          '<label class="rename-desk-stage"><input type="checkbox" data-rename-stage="'+escapeHTML(row.id)+'" '+
          (staged?'checked ':'')+(check.ok?'':'disabled ')+'>'+
          ' Stage for export (does not rename)</label></div></article>';
      }).join('');
  }
  function renameDeskEvents(event){
    const target=event.target;
    if(!state.connected||!target)return;
    const id=target.dataset?.renameDraft||target.dataset?.renameStage;
    if(!safeId(id))return;
    const row=renameDeskRows().find(item=>item.id===id);
    if(!row)return;
    if(target.dataset.renameDraft){
      state.renameDrafts.set(id,target.value);
      state.renameStaged.delete(id);
      state.renamePage=Math.max(1,state.renamePage);
      renameDeskRender();
    }else if(target.dataset.renameStage){
      const all=renameDeskRows(),current=all.find(x=>x.id===id);
      const other=all.filter(x=>x.id!==id&&state.renameStaged.has(x.id));
      const result=renameDeskEngine.renameDeskValidate(current,current.proposed,state.images,other);
      if(target.checked&&result.ok&&state.renameStaged.size<25)state.renameStaged.add(id);
      else state.renameStaged.delete(id);
      renameDeskRender();
    }
  }
  function renameDeskExportSelected(){
    if(!state.connected)return;
    try{
      const rows=renameDeskRows();
      const plan=renameDeskEngine.renameDeskExport(rows,state.renameStaged,state.images,{
        account:state.driveIdentity,sheetId:state.config.sheetId
      });
      const serialized=JSON.stringify(plan,null,2);
      if(serialized.length>100000)throw new Error('Plan too large to export.');
      const url=URL.createObjectURL(new Blob([serialized],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='image-vault-video-renames-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      $('renameDeskMessage').textContent='Exported '+plan.entries.length+
        ' staged proposals. Nothing has been renamed. Approve exact files before any future Drive update.';
      logActivity('rename-plan',{count:plan.entries.length});
    }catch(error){
      $('renameDeskMessage').textContent='Cannot export: '+(error.message||'validation failed');
    }
  }
  function renameDeskClear(){
    state.renameDrafts.clear();
    state.renameStaged.clear();
    state.renameQuery='';
    state.renameFilter='all';
    state.renamePage=1;
  }
  /* GENERATED RENAME DESK CONTROLLER END */

  /* PHASE 11E EXPERIENCE CONTROLLER START */
  const EXPERIENCE_SIDEBAR_KEY='jack-vault-sidebar-icon-mode-v1';
  const EXPERIENCE_HEALTH_PANES=Object.freeze(['overview','integrity','recovery','catalog']);
  const EXPERIENCE_ROUTE_CATEGORIES=Object.freeze({
    home:'HOME',all:'LIBRARY',photos:'LIBRARY',memes:'LIBRARY',
    'video-library':'LIBRARY',favorites:'LIBRARY',
    review:'REVIEW CENTER','review-inbox':'REVIEW CENTER',
    'manager-desk':'REVIEW CENTER','filename-review':'REVIEW CENTER',
    'rename-desk':'REVIEW CENTER','sheet-write':'REVIEW CENTER',
    activity:'REVIEW CENTER',
    health:'LIBRARY HEALTH',
    smart:'TOOLS','smart-results':'TOOLS',memory:'TOOLS',
    'memory-results':'TOOLS','manual-results':'TOOLS',similarity:'TOOLS'
  });
  let experienceRestoreGroups=null;
  function experienceUpdateBreadcrumb(view){
    $('experienceBreadcrumb').textContent=EXPERIENCE_ROUTE_CATEGORIES[view]||'LIBRARY';
  }
  function experienceSetSidebarMode(compact,{persist=false}={}){
    const app=$('app'),toggle=$('experienceSidebarToggle');
    if(!app||!toggle)return;
    const prior=app.dataset.sidebarMode==='compact';
    const groups=[...document.querySelectorAll('#navigation details[data-nav-group]')];
    // Flyout menus are opened on demand in compact mode. Restore prior
    // expanded groups when returning to the full-width sidebar.
    if(compact&&!prior){
      experienceRestoreGroups=new Map(groups.map(x=>[x.dataset.navGroup,x.open]));
      groups.forEach(x=>{x.open=false;});
    }else if(!compact&&prior&&experienceRestoreGroups){
      groups.forEach(x=>{if(experienceRestoreGroups.has(x.dataset.navGroup))
        x.open=experienceRestoreGroups.get(x.dataset.navGroup);});
      experienceRestoreGroups=null;
    }
    app.dataset.sidebarMode=compact?'compact':'expanded';
    toggle.setAttribute('aria-pressed',String(compact));
    toggle.setAttribute('aria-label',compact?'Expand sidebar labels':'Collapse sidebar to icons');
    toggle.title=compact?'Expand sidebar labels':'Collapse sidebar to icons';
    toggle.querySelector('.experience-collapse-label').textContent=compact?'Expand sidebar':'Collapse sidebar';
    toggle.querySelector('span[aria-hidden]').textContent=compact?'⇥':'⇤';
    if(persist)try{localStorage.setItem(EXPERIENCE_SIDEBAR_KEY,compact?'compact':'expanded');}catch{}
  }
  function experienceSidebarInit(){
    let compact=false;
    try{compact=localStorage.getItem(EXPERIENCE_SIDEBAR_KEY)==='compact';}catch{}
    experienceSetSidebarMode(compact);
    $('experienceSidebarToggle').addEventListener('click',()=>{
      experienceSetSidebarMode($('app')?.dataset?.sidebarMode!=='compact',{persist:true});
    });
    // Only one compact menu flyout at a time; the expanded layout keeps the
    // user's existing independently-open group preferences.
    document.querySelectorAll('#navigation details[data-nav-group]').forEach(group=>{
      group.addEventListener('toggle',()=>{
        if($('app')?.dataset?.sidebarMode!=='compact'||!group.open)return;
        document.querySelectorAll('#navigation details[data-nav-group]').forEach(other=>{
          if(other!==group)other.open=false;
        });
      });
    });
    document.addEventListener('pointerdown',event=>{
      if($('app')?.dataset?.sidebarMode!=='compact'||event.target.closest('#navigation'))return;
      document.querySelectorAll('#navigation details[data-nav-group]').forEach(group=>{group.open=false;});
    });
  }
  function experienceSelectHealthPane(name,{focus=false}={}){
    const pane=EXPERIENCE_HEALTH_PANES.includes(name)?name:'overview';
    state.experienceHealthPane=pane;
    for(const button of document.querySelectorAll('[data-health-tab]')){
      const selected=button.dataset.healthTab===pane;
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex=selected?0:-1;
      if(selected&&focus)button.focus();
    }
    for(const section of document.querySelectorAll('[data-health-pane]'))
      section.hidden=section.dataset.healthPane!==pane;
  }
  function experienceHealthKeys(event){
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const buttons=[...document.querySelectorAll('#healthView [data-health-tab]')];
    const at=buttons.indexOf(event.target);if(at<0)return;
    event.preventDefault();
    let next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
      (at+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    experienceSelectHealthPane(buttons[next].dataset.healthTab,{focus:true});
  }
  function experienceInit(){
    experienceSidebarInit();
    document.querySelectorAll('#healthView [data-health-tab]').forEach(button=>{
      button.addEventListener('click',()=>experienceSelectHealthPane(button.dataset.healthTab));
      button.addEventListener('keydown',experienceHealthKeys);
    });
    $('experienceQuickSearch').onclick=()=>{
      displayPage('all');$('searchInput').focus();
    };
    $('experienceQuickReview').onclick=()=>displayPage('manager-desk');
    $('experienceQuickHealth').onclick=()=>{
      displayPage('health');experienceSelectHealthPane('overview');
    };
    $('experienceQuickTools').onclick=()=>displayPage('smart');
    experienceSelectHealthPane('overview');
    experienceUpdateBreadcrumb('home');
  }
  /* PHASE 11E EXPERIENCE CONTROLLER END */

  function setupSidebarGroups(){
    const groups=Array.from(document.querySelectorAll('#navigation details[data-nav-group]'));
    const key='jack-vault-sidebar-groups-v1';
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch{}
    if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
      for(const group of groups){
        const value=saved[group.dataset.navGroup];
        if(typeof value==='boolean')group.open=value;
      }
    }
    // A group is purely a navigation preference, not an account or media record.
    for(const group of groups){
      group.addEventListener('toggle',()=>{
        const snapshot=Object.fromEntries(groups.map(item=>[item.dataset.navGroup,item.open]));
        try{localStorage.setItem(key,JSON.stringify(snapshot));}catch{}
      });
    }
  }
  function revealSidebarGroup(view){
    const named=(view==='smart-results'||view==='manual-results')?'smart':view==='memory-results'?'memory':view;
    const item=Array.from(document.querySelectorAll('#navigation [data-view]'))
      .find(node=>node.dataset.view===named);
    const group=item?.closest('details[data-nav-group]');
    if(group&&!group.open&&$('app')?.dataset?.sidebarMode!=='compact')group.open=true;
    // Advanced links stay discoverable when visited from the command
    // palette, Home shortcuts, or another view. Only disclosure changes.
    const advanced=item?.closest('details[data-nav-subgroup]');
    if(advanced&&!advanced.open)advanced.open=true;
  }
  function displayPage(view,{reset=true,scroll=true}={}) {
    // An outstanding live-search timer must never render a hidden gallery
    // after navigation. The search value is already current in state.
    cancelSearchRender();
    powerContextClose();
    if(state.connected&&browsingView())saveBrowsingPosition();
    if(view==='home'||view==='health'||view==='smart'||view==='memory'||view==='similarity'||view==='video-library'||view==='review-inbox'||view==='rename-desk'||view==='activity'||view==='sheet-write'||view==='manager-desk'||view==='filename-review'){
      state.autoLoadObserver?.disconnect();
      state.autoLoadObserver=null;
      state.galleryRevision++;
    }
    if(view!=='activity')state.driveUndoPreview=null;
    if(view!=='sheet-write')state.reconcilePrepared=null;
    state.view=view;
    experienceUpdateBreadcrumb(view);
    if($('app')?.dataset?.sidebarMode==='compact')
      document.querySelectorAll('#navigation details[data-nav-group]').forEach(group=>{group.open=false;});
    revealSidebarGroup(view);
    if(view!=='smart-results')state.smartCollectionId='';
    if(view!=='manual-results')state.manualAlbumId='';
    if(reset){
      state.folder='all';state.folderQuery='';state.page=1;
      if($('folderSearch'))$('folderSearch').value='';
    }
    $('homeView').classList.toggle('hidden',view!=='home');
    $('galleryView').classList.toggle('hidden',view==='home'||view==='health'||view==='smart'||view==='memory'||view==='similarity'||view==='video-library'||view==='review-inbox'||view==='rename-desk'||view==='activity'||view==='sheet-write'||view==='manager-desk'||view==='filename-review');
    $('filenameReviewView').classList.toggle('hidden',view!=='filename-review');
    $('managerDeskView').classList.toggle('hidden',view!=='manager-desk');
    $('reviewInboxView').classList.toggle('hidden',view!=='review-inbox');
    $('renameDeskView').classList.toggle('hidden',view!=='rename-desk');
    $('activityView').classList.toggle('hidden',view!=='activity');
    $('sheetWriteView').classList.toggle('hidden',view!=='sheet-write');
    $('videoLibraryView').classList.toggle('hidden',view!=='video-library');
    $('similarityView').classList.toggle('hidden',view!=='similarity');
    $('memoryView').classList.toggle('hidden',view!=='memory');
    $('smartView').classList.toggle('hidden',view!=='smart');
    $('healthView').classList.toggle('hidden',view!=='health');
    const healthNav=typeof document.querySelector==='function'?
      document.querySelector('#navigation [data-view="health"]'):null;
    if(healthNav){
      const label=view==='health'?'Close Library Health and return Home':'Library Health';
      healthNav.title=label;healthNav.setAttribute('aria-label',label);
    }
    document.querySelectorAll('[data-view]').forEach(btn=>{const active=btn.dataset.view===(view==='smart-results'||view==='manual-results'?'smart':view==='memory-results'?'memory':view); btn.classList.toggle('active',active);if(active)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');});
    render();
    if(scroll)window.scrollTo({top:0,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'auto':'smooth'});
    updateScrollControls();
  }

  // One read-only in-memory crosswalk for review, suggested names and verified
  // approval history. Live Manifest changes always use the guarded desks.
  function managerDeskInputs(){
    if(!state.connected)return [];
    const videos=new Map(renameDeskRows().map(row=>[row.id,row.proposed]));
    return state.images.filter(item=>!item.demo).map(item=>{
      const stage=reviewStage(item);
      const suggestion=String(item.mime||'').startsWith('video/')?
        videos.get(item.id)||'':
        reviewInboxEngine.reviewInboxSuggest({
          ...item,stage,description:effectiveDescription(item),tags:effectiveTags(item)
        }).name;
      return {...item,stage,suggestion};
    });
  }
  function renderManagerDesk(){
    const ctx=activityContext();
    const model=managerDesk.managerDeskBuild(managerDeskInputs(),state.reviewEdits,
      state.activityHistory,ctx||{});
    const page=managerDesk.managerDeskPage(model,{
      filter:state.managerFilter,query:state.managerQuery,page:state.managerPage
    });
    state.managerPage=page.page;
    const view=$('managerDeskList');
    const metrics={managerNew:'new',managerReview:'review',
      managerApprovals:'approval',managerUndo:'undo',managerNaming:'naming'};
    for(const [id,key] of Object.entries(metrics))
      $(id).textContent=model.connected?format(model.counts[key]):'—';
    $('managerDeskSearch').value=state.managerQuery;
    $('managerDeskSearch').disabled=!model.connected;
    $('managerDeskFilter').value=state.managerFilter;
    $('managerDeskFilter').disabled=!model.connected;
    $('managerDeskPage').textContent=model.connected?page.page+' / '+page.pages:'—';
    $('managerDeskPrev').disabled=!model.connected||page.page<=1;
    $('managerDeskNext').disabled=!model.connected||page.page>=page.pages;
    $('managerDeskStatus').textContent=!model.connected?
      'Connect a verified Drive account to browse existing review and approval records.':
      format(page.total)+' matching items · '+format(model.counts.all)+
        ' unique loaded files · '+(model.truncated?'Showing only the first '+model.scanned+' records. ':
        'Current Sheet snapshot and loaded Drive records only. ')+
        'All operations remain subject to their original safeguards.';
    if(!model.connected){
      view.innerHTML='<p class="activity-empty">Your connected library workflow will appear here. Nothing is exported or changed.</p>';
      return;
    }
    if(!page.items.length){
      view.innerHTML='<p class="activity-empty">No items match these filters. Try another workflow status or filename.</p>';
      return;
    }
    view.innerHTML=page.items.map(item=>{
      const e=escapeHTML,flags=item.flags;
      const labels=[];
      if(flags.new)labels.push('New in Drive');
      if(flags.review)labels.push('Review needed');
      if(flags.approval)labels.push('Local Sheet preview eligible');
      if(flags.undo)labels.push('Undo history recorded');
      if(flags.naming)labels.push('Filename suggestion');
      if(!labels.length)labels.push('Indexed');
      const badges=labels.map(label=>'<span>'+label+'</span>').join('');
      const local=item.local;
      const action=(name,label)=>'<button type="button" class="btn outline" data-manager-action="'+
        name+'" data-manager-id="'+e(item.fileId)+'">'+label+'</button>';
      return '<article class="manager-item"><div class="manager-head"><div>'+
        '<p class="eyebrow">MANIFEST ROW '+e(item.row===null?'Not indexed':String(item.row))+'</p>'+
        '<h3>'+e(item.name)+'</h3><p>'+e(item.folder)+'</p></div>'+
        '<div class="manager-flags">'+badges+'</div></div>'+
        '<p class="manager-meta">Drive ID: '+e(item.fileId)+'</p>'+
        (item.suggestion?'<p class="manager-meta"><strong>Filename preview:</strong> '+e(item.suggestion)+
          ' (not applied)</p>':'')+
        '<details class="manager-details"><summary>Inspect exact indexed and local review values</summary>'+
        '<div class="manager-comparison"><section><h4>Indexed Sheet snapshot</h4><dl>'+
        '<dt>Description</dt><dd>'+e(item.sheet.description)+'</dd>'+
        '<dt>Tags</dt><dd>'+e(item.sheet.tags)+'</dd>'+
        '<dt>Review status</dt><dd>'+e(item.sheet.review)+'</dd></dl></section>'+
        '<section><h4>Local review, not necessarily written</h4><dl>'+
        '<dt>Description</dt><dd>'+e(local?.description||'No local edit')+'</dd>'+
        '<dt>Tags</dt><dd>'+e(local?.tags||'')+'</dd>'+
        '<dt>Status</dt><dd>'+e(local?.status||'No local review')+
        '</dd></dl></section></div></details>'+
        '<div class="manager-actions">'+action('open','Open media')+
        (flags.approval?action('approval','Preview Sheet change'):'')+
        (flags.undo?'<button type="button" class="btn outline" data-manager-action="undo" data-manager-id="'+
          e(item.fileId)+'" data-manager-undo="'+e(item.undoId)+'">Preview Sheet undo</button>':'')+
        (flags.naming?action('naming','Review filename'):'')+
        '</div></article>';
    }).join('');
  }
  function managerDeskClick(event){
    const button=event.target.closest('button[data-manager-action]');
    if(!button||!$('managerDeskList').contains(button)||!state.connected)return;
    const id=button.dataset.managerId;
    const item=state.images.find(x=>!x.demo&&x.id===id);
    if(!item)return;
    const action=button.dataset.managerAction;
    if(action==='open'){openImage(id,button);return;}
    if(action==='naming'){
      displayPage(String(item.mime||'').startsWith('video/')?'rename-desk':'review-inbox');
      return;
    }
    if(action==='approval'){
      if(!sheetApproval.sheetApprovalCandidate(item,state.reviewEdits.get(id)))return;
      displayPage('sheet-write');void sheetWritePreviewItem(id);return;
    }
    if(action==='undo'){
      const eventId=button.dataset.managerUndo;
      const history=state.activityHistory,ctx=activityContext();
      const entry=history?.items.find(x=>x.id===eventId&&x.fileId===id);
      if(!ctx||!history||!activityLedger.activityCanUndoSheet(entry,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      }).ok)return;
      displayPage('activity');void sheetUndoPreviewEntry(eventId);
    }
  }


  // Phase 10A consolidates previous dry-run suggestion engines; it never
  // calls Google write endpoints and never changes filenames.
  function filenameReviewInputs(){
    if(!state.connected)return [];
    const videos=new Map(renameDeskRows().map(row=>[row.id,row]));
    return state.images.filter(item=>!item.demo).map(item=>{
      const stage=reviewStage(item);
      const memo=String(item.mime||'').startsWith('video/')?videos.get(item.id):null;
      const meme=String(item.folder||'').startsWith('Memes/')?
        reviewInboxEngine.reviewInboxSuggest({
          ...item,stage,description:effectiveDescription(item),tags:effectiveTags(item)
        }):null;
      return {...item,stage,memeSuggestion:meme?.name||'',
        videoSuggestion:memo?.proposed||'',videoEligible:memo?.eligible===true};
    });
  }
  function filenameReviewModel(){
    const context=activityContext();
    return filenameReview.filenameReviewBuild(filenameReviewInputs(),context||{});
  }
  function filenameReviewReset(){
    state.filenameFilter='all';state.filenameQuery='';state.filenamePage=1;
    state.filenameDrafts.clear();state.filenameStaged.clear();
    state.filenameImportedQueue=[];state.filenameMessage='';
    aiSmartSelection=null;state.smartSelected.clear();state.smartPreview=null;state.smartUndoPreview=null;
    state.namingFilter='unresolved';state.namingQuery='';state.namingPage=1;
    state.renamePrepared=null;
  }
  function filenameReviewCurrent(row){
    return state.filenameDrafts.has(row.fileId)?
      state.filenameDrafts.get(row.fileId):row.proposed;
  }
  function filenameReviewStagedOthers(id,model){
    return model.rows.filter(x=>x.fileId!==id&&state.filenameStaged.has(x.fileId))
      .map(x=>({...x,proposed:filenameReviewCurrent(x)}));
  }
  function filenameReviewGuard(row,model){
    const draft=filenameReviewCurrent(row);
    const safe=filenameReview.filenameReviewValidate(row,draft,state.images,
      filenameReviewStagedOthers(row.fileId,model));
    if(safe.ok&&row.status==='conflict'&&draft===row.proposed)
      return {ok:false,reason:'This default suggestion conflicts with another proposed name. Edit it before staging.'};
    return safe;
  }
  // Phase 10F: put one reviewed Manifest R proposal into existing one-file
  // verification. Only local staging happens here, never Drive or Sheet writes.
  function filenameReviewFocusSheet(targetId=''){
    if(!state.connected||state.renameBusy)return false;
    const model=filenameReviewModel();
    const ready=model.rows.filter(row=>row.sheetProposal&&row.status==='ready'&&
      filenameReviewGuard(row,model).ok);
    const target=targetId?ready.find(row=>row.fileId===targetId):ready[0];
    if(!target){
      state.filenameMessage='No verified, conflict-free Sheet proposal is ready in the loaded inventory.';
      displayPage('filename-review');renderFilenameReview();return false;
    }
    if(state.filenameStaged.size&&
      !(state.filenameStaged.size===1&&state.filenameStaged.has(target.fileId))){
      state.filenameMessage='Another filename is staged. Finish or clear that local selection first; nothing was replaced.';
      displayPage('filename-review');renderFilenameReview();return false;
    }
    state.filenameFilter='sheet';
    state.filenameQuery=targetId?target.oldName:'';
    const candidates=model.rows.filter(row=>row.sheetProposal);
    const position=candidates.findIndex(row=>row.fileId===target.fileId);
    state.filenamePage=targetId?1:Math.floor(Math.max(0,position)/filenameReview.FILENAME_REVIEW_PAGE_SIZE)+1;
    state.filenameStaged.add(target.fileId);
    state.renamePrepared=null;
    state.filenameMessage='One reviewed Manifest R name staged locally: '+
      target.oldName+' → '+filenameReviewCurrent(target)+
      '. Inspect it and use Verify one staged Drive rename for a live preflight. No file changed.';
    displayPage('filename-review');renderFilenameReview();
    return true;
  }

  // Phase 10G: filename proposals are NOT visual review batches.
  // Imported plans are private memory-only queues for explicit one-file workflows.
  function isFilenamePlanData(data){
    return !!data&&typeof data==='object'&&(
      data.schema===filenameReview.FILENAME_REVIEW_SCHEMA&&data.kind==='review-only-filename-plan'||
      data.schema==='image-vault-rename-plan-v1'&&data.kind==='approval-review-only');
  }
  async function importFilenamePlanRaw(raw,{fromVisualImporter=false}={}){
    if(!state.connected||!activityContext())
      throw new Error('Connect the matching Google account and spreadsheet first.');
    if(state.renameBusy||state.sheetWriteBusy)
      throw new Error('Finish the existing Drive or Sheet approval first.');
    if(typeof raw!=='string'||raw.length>200000)
      throw new Error('Filename plans must be at most 200 KB.');
    let data;try{data=JSON.parse(raw);}catch{throw new Error('Filename plan is not valid JSON.');}
    const ctx=activityContext(),model=filenameReviewModel();
    const result=filenameReview.filenameReviewImportPlan(data,model,state.images,ctx);
    if(state.filenameStaged.size)
      throw new Error('Another filename is staged. Clear local staging before importing a plan.');
    if(!confirm('Import '+result.entries.length+' filename proposal(s) into a PRIVATE, one-at-a-time queue? '+
      'No Google Drive files or Sheets will be edited. Each rename and Sheet reconciliation still needs explicit approval.'))
      return false;
    if(!activityContext()||JSON.stringify(activityContext())!==JSON.stringify(ctx))
      throw new Error('Your Google account or inventory changed during import.');
    filenameReview.filenameReviewImportPlan(data,filenameReviewModel(),state.images,ctx);
    state.filenameImportedQueue=result.entries;
    state.renamePrepared=null;
    state.filenameFilter='all';state.filenameQuery='';state.filenamePage=1;
    state.filenameMessage=(fromVisualImporter?'Filename plan detected; redirected from visual review import. ':'')+
      'Imported '+result.entries.length+' proposals as a local queue. '+
      'Use Prepare next imported filename. No Drive or Sheet records changed.';
    displayPage('filename-review');renderFilenameReview();
    return true;
  }
  async function importFilenamePlanFile(file,options={}){
    if(!file)return false;
    if(file.size>200000)throw new Error('Filename plan exceeds 200 KB.');
    return importFilenamePlanRaw(await file.text(),options);
  }
  function filenameReviewNextImported(){
    if(!state.connected||state.renameBusy||!state.filenameImportedQueue.length)return false;
    if(state.filenameStaged.size){
      state.filenameMessage='An item is already staged. Finish or unstage it before preparing the next import.';
      renderFilenameReview();return false;
    }
    const item=state.filenameImportedQueue[0],model=filenameReviewModel();
    const row=model.rows.find(x=>x.fileId===item.fileId);
    const current=state.images.find(x=>x.id===item.fileId&&!x.demo);
    if(!row||!current||!row.eligible||
       !['reviewed','source-reviewed'].includes(row.stage)||
       row.row!==item.manifestRow||row.oldName!==item.oldName||
       current.name!==item.oldName||current.folder!==item.folder||current.mime!==item.mime||
       !filenameReview.filenameReviewValidate(row,item.proposed,state.images).ok){
      state.filenameMessage='The next imported name is stale or conflicts with the loaded library. '+
        'Refresh and re-export the plan; no item was staged or renamed.';
      renderFilenameReview();return false;
    }
    state.filenameDrafts.set(item.fileId,item.proposed);
    state.filenameStaged.add(item.fileId);
    state.renamePrepared=null;state.filenameFilter='all';
    state.filenameQuery=item.oldName;state.filenamePage=1;
    state.filenameMessage='Prepared 1 of '+state.filenameImportedQueue.length+' remaining imported names: '+
      item.oldName+' → '+item.proposed+
      '. Inspect it and click Verify one staged Drive rename. No file has changed.';
    displayPage('filename-review');renderFilenameReview();
    return true;
  }


  // A session-only selection and account-bound local progress journal. The
  // progress record contains NO tokens, OAuth secrets, or media bytes.
  function smartJournalKey(){
    const ctx=activityContext();
    return ctx?'jack-vault-smart-rename-v1-'+ctx.account+'-'+ctx.sheetId:'';
  }
  function loadSmartJournal(){
    state.smartJournal=null;state.smartJournalError='';
    const ctx=activityContext();
    if(!ctx)return;
    try{state.smartJournal=smartRenameQueue.smartRenameParse(localStorage.getItem(smartJournalKey()),ctx);}
    catch(error){state.smartJournalError=error.message||'Smart Rename journal unavailable.';}
  }
  function smartStoreJournal(log){
    const ctx=activityContext(),key=smartJournalKey();
    if(!ctx||!key||!state.connected||state.smartJournalError||
       !log||log.account!==ctx.account||log.sheetId!==ctx.sheetId)
      throw new Error('Cannot safely write the private rename journal for this account.');
    const text=JSON.stringify(log);
    if(text.length>smartRenameQueue.SMART_RENAME_MAX_BYTES)
      throw new Error('Private rename progress is full.');
    const raw=localStorage.getItem(key);
    if(raw?JSON.stringify(smartRenameQueue.smartRenameParse(raw,ctx))!==JSON.stringify(state.smartJournal):state.smartJournal?.entries.length!==0)
      throw Error('Rename journal changed in another window. Refresh before proceeding.');
    localStorage.setItem(key,text);
    state.smartJournal=log;
  }
  function smartMove(fileId,status,note){
    const next=smartRenameQueue.smartRenameMove(state.smartJournal,fileId,status,note);
    smartStoreJournal(next);
    if(state.view==='filename-review')renderSmartQueue();
  }
  function smartSession(ctx,epoch){
    return epoch===state.authEpoch&&state.connected&&state.view==='filename-review'&&
      state.driveIdentity===ctx.account&&state.config.sheetId===ctx.sheetId;
  }
  function smartQueueCandidatePlans(){
    const ctx=activityContext(),model=filenameReviewModel();
    const ai=aiSmartSelection;
    let candidates;
    if(ai){
      const selected=ai.batch||[{p:ai.proposal,e:null}];
      if(!ctx||state.smartSelected.size!==selected.length||selected.some(x=>!state.smartSelected.has(x.p.id))||ai.ctx.account!==ctx.account||ai.ctx.sheetId!==ctx.sheetId)
        throw Error('AI filename selection changed. Clear and stage it again.');
      const current=aiReviewRead(ctx);
      if(selected.some(x=>JSON.stringify(current.find(p=>p.id===x.p.id))!==JSON.stringify(x.p)))throw Error('AI proposal edited or deleted. Stage it again.');
      if(ai.batch){
        const evidence=aiApprovalParse(localStorage.getItem('jack-vault-ai-attestation-v1-'+ctx.account+'-'+ctx.sheetId),ctx);
        if(selected.some(x=>JSON.stringify(evidence.find(e=>e.id===x.p.id))!==JSON.stringify(x.e)))throw Error('Individual owner review changed. Stage again.');
        candidates=aiRenameBatchEntries(selected,state.images,state.folderSources,ctx,state.smartJournal.entries);
      }else{
        const p=ai.proposal;
        if(smartJournalEntry(p.id))throw Error('This file already has a rename journal record. Use recovery or undo, not a new rename.');
        const item=state.images.find(x=>x.id===p.id),parent=state.folderSources.find(x=>x.path===item?.folder&&!x.missing);
        candidates=[aiRenameCandidate(p,item,parent,ctx,state.images)];
      }
    }else candidates=smartRenameQueue.smartRenameBuild(model,state.images,
      state.smartSelected,new Map(),state.folderSources,ctx||{});
    return candidates.map(entry=>{
      const plan=driveRename.driveRenamePlan({
        fileId:entry.fileId,row:entry.manifestRow,oldName:entry.oldName,
        folder:entry.folder,mime:entry.mimeType,source:entry.source,
        eligible:true,newInDrive:false
      },entry.newName,{...ctx,folderId:entry.folderId});
      const owner=ai?.batch?.find(x=>x.p.id===entry.fileId);
      return {entry,aiProposal:owner?.p||ai?.proposal||null,aiEvidence:owner?.e||null,drivePlan:plan,reconcilePlan:{
        fileId:entry.fileId,parentId:entry.folderId,mimeType:entry.mimeType,
        oldName:entry.oldName,newName:entry.newName,manifestRow:entry.manifestRow,
        indexRow:entry.indexRow,account:ctx.account,sheetId:ctx.sheetId
      }};
    });
  }
  function aiRenameSelectionCheck(prepared,ctx,epoch){
    const p=prepared.aiProposal;if(!p)return;
    const selected=aiSmartSelection?.batch?.find(x=>x.p.id===p.id);
    if(!smartSession(ctx,epoch)||!aiSmartSelection||!state.smartSelected.has(p.id)||
       aiSmartSelection.ctx.account!==ctx.account||aiSmartSelection.ctx.sheetId!==ctx.sheetId||
       JSON.stringify(selected?.p||aiSmartSelection.proposal)!==JSON.stringify(p)||
       JSON.stringify(aiReviewRead(ctx).find(x=>x.id===p.id))!==JSON.stringify(p))
      throw Error('The approved AI proposal or account changed. No rename permitted.');
    if(prepared.aiEvidence){
      const evidence=aiApprovalParse(localStorage.getItem('jack-vault-ai-attestation-v1-'+ctx.account+'-'+ctx.sheetId),ctx).find(e=>e.id===p.id);
      if(!selected||JSON.stringify(selected.e)!==JSON.stringify(prepared.aiEvidence)||JSON.stringify(evidence)!==JSON.stringify(prepared.aiEvidence))
        throw Error('Individual filename approval was edited or revoked.');
    }
  }
  async function aiRenameRecheck(prepared,live,sheetToken,ctx,epoch){
    const p=prepared.aiProposal;if(!p)return;
    aiRenameSelectionCheck(prepared,ctx,epoch);
    const row=prepared.aiEvidence?(await aiMetadataReadExactRows([p.row],prepared.aiTabID,ctx,sheetToken))[0]:await sheetWriteReadRow(p.row,sheetToken);
    aiRenameSelectionCheck(prepared,ctx,epoch);
    if(!aiRenameBaseline(p,state.images.find(x=>x.id===p.id),live,row))
      throw Error('The inspected Drive version or Manifest metadata changed. Re-inspect before renaming.');
  }
  function smartJournalEntry(id){
    return state.smartJournal?.entries.find(x=>x.fileId===id);
  }
  function smartRecoveryPlan(entry,{reverse=false}={}){
    if(!entry||!smartRenameQueue.smartRenameValidEntry(entry))
      throw new Error('A verified local Smart Rename record is required.');
    const ctx=activityContext(),item=state.images.find(x=>x.id===entry.fileId&&!x.demo);
    const parent=state.folderSources.find(f=>f.path===entry.folder&&!f.missing);
    if(!ctx||!item||!parent||parent.id!==entry.folderId||
       item.manifestRow!==entry.manifestRow||item.indexRow!==entry.indexRow||
       item.mime!==entry.mimeType||item.folder!==entry.folder||
       item.manifestOriginalName!==entry.oldName)
      throw new Error('The Sheet index or Drive folder mapping changed. Refresh and inspect manually.');
    const oldName=reverse?entry.newName:entry.oldName;
    const newName=reverse?entry.oldName:entry.newName;
    return {fileId:entry.fileId,parentId:entry.folderId,mimeType:entry.mimeType,
      oldName,newName,manifestRow:entry.manifestRow,indexRow:entry.indexRow,
      account:ctx.account,sheetId:ctx.sheetId};
  }
  function smartQueueRenderProgress(){
    const totals=smartRenameQueue.smartRenameTotals(state.smartJournal);
    $('smartProgressSummary').textContent=state.smartJournalError?
      'Progress journal unavailable: '+state.smartJournalError+
      ' Keep the original file and inspect it before doing more writes.':
      totals.total?'Journal: '+totals.total+' recorded · '+totals.synced+
      ' synchronized · '+totals.undone+' undone · '+totals.needsSheet+
      ' needs Sheet sync · '+totals.uncertain+' uncertain · '+totals.blocked+' blocked.':
      'No rename operations recorded on this device.';
    $('smartProgressList').innerHTML=(state.smartJournal?.entries||[]).length?
      state.smartJournal.entries.slice(0,40).map(e=>{
        const status=e.status==='synced'?'Drive and Sheet verified':
          e.status==='undone'?'Verified undo complete':
          e.status==='drive-verified'?'Drive verified; Sheet pending':
          e.status==='undo-drive-verified'?'Undo verified; Sheet pending':
          /uncertain|submitting/.test(e.status)?'NEEDS MANUAL INSPECTION':e.status;
        const recover=['drive-verified','undo-drive-verified'].includes(e.status);
        const canUndo=e.status==='synced'&&
          !!state.activityHistory?.items.some(a=>a.fileId===e.fileId&&a.kind==='drive-rename'&&a.status==='complete');
        return '<article class="activity-entry"><div class="activity-entry-main">'+
          '<span class="activity-entry-type">'+escapeHTML(status)+'</span>'+
          '<h3>'+escapeHTML(e.oldName)+' → '+escapeHTML(e.newName)+'</h3>'+
          '<p>Manifest row '+e.manifestRow+' · '+escapeHTML(e.folder)+'</p>'+
          '<small>'+escapeHTML(e.note||'')+'</small></div>'+
          (recover?'<button type="button" class="btn outline" data-smart-resume="'+
             escapeHTML(e.fileId)+'" '+(state.smartBusy?'disabled':'')+'>Finish Sheet sync</button>':'')+
          (canUndo?'<button type="button" class="btn outline" data-smart-undo="'+
             escapeHTML(e.fileId)+'" '+(state.smartBusy?'disabled':'')+'>Preview undo</button>':'')+
          ((/uncertain|submitting/.test(e.status)||e.status==='blocked')?
             '<button class="btn outline" type="button" data-smart-inspect="'+escapeHTML(e.fileId)+
             '">Inspect history</button>':'')+'</article>';
      }).join(''):
      '<p class="activity-empty">No operations yet. Proposals may be selected and previewed without authorization.</p>';
    $('smartUndoPanel').hidden=!state.smartUndoPreview;
    if(state.smartUndoPreview){
      const item=state.smartUndoPreview.plan;
      $('smartUndoDetails').textContent=JSON.stringify({
        fileId:item.fileId,renameFrom:item.oldName,restoreTo:item.newName,
        manifestCell:'AD'+item.manifestRow,folderId:item.folderId,
        baselineVersion:state.smartUndoPreview.version
      },null,2);
    }
    $('smartUndoApply').disabled=state.smartBusy||!state.smartUndoPreview;
  }
  function namingCompletionModel(){
    return namingCompletion.namingCompletionBuild(state.images,filenameReviewModel(),state.smartJournal,{
      filter:state.namingFilter,query:state.namingQuery,page:state.namingPage
    });
  }
  function renderSmartQueue(){
    const connected=state.connected&&!!activityContext()&&!state.smartJournalError;
    const model=namingCompletionModel();
    state.namingPage=model.page;
    const counts=model.counts,filteredReady=namingCompletion.namingCompletionSelect(model);
    const blocked=counts.needsReview+counts.conflict+counts.blocked+counts.uncertain;
    const controlMetrics={
      namingTotal:counts.total,namingReady:counts.ready,
      namingNeedsReview:blocked,namingSheetRecorded:counts.sheetRecorded,
      namingNeedsSheet:counts.needsSheet
    };
    for(const [id,value] of Object.entries(controlMetrics))
      $(id).textContent=model.connected?format(value):'—';
    $('smartQueueSearch').value=state.namingQuery;
    $('smartQueueSearch').disabled=!connected;
    $('smartQueueFilter').value=model.filter;
    $('smartQueueFilter').disabled=!connected;
    $('smartSelect25').disabled=!!aiSmartSelection||!connected||state.smartBusy||state.renameBusy||
      state.sheetWriteBusy||filteredReady.length===0;
    $('smartClearSelected').disabled=state.smartBusy||!state.smartSelected.size;
    $('smartPreviewSelected').disabled=!connected||state.smartBusy||state.renameBusy||
      state.sheetWriteBusy||!state.smartSelected.size;
    $('smartApprove').disabled=state.smartBusy||!state.smartPreview;
    $('smartQueuePrev').disabled=!connected||model.page<=1;
    $('smartQueueNext').disabled=!connected||model.page>=model.pages;
    $('smartQueuePage').textContent=connected?
      model.page+' / '+model.pages+' · '+model.total+' match(es) · '+
      state.smartSelected.size+' selected':'—';
    $('smartQueueStatus').textContent=state.smartMessage||(aiSmartSelection?'AI filename selection: '+state.smartSelected.size+' owner-attested file(s). Preview before approval.':'')||
      (connected?counts.total+' Manifest R proposals · '+counts.ready+
        ' ready for verified preview · '+counts.sheetRecorded+
        ' already recorded in Sheet · '+blocked+' need attention. '+
        'Catalog names are not proof of live Drive names.':
        'Connect Google Drive and a verified Sheet to review filename proposals.');
    $('smartQueueList').innerHTML=model.items.length?
      model.items.map(row=>{
        const escape=escapeHTML,ready=row.status==='ready';
        const checked=state.smartSelected.has(row.fileId);
        const status=row.status==='sheet-recorded'?'SHEET-RECORDED':
          row.status==='needs-sheet'?'DRIVE VERIFIED · SHEET PENDING':
          row.status==='needs-review'?'NEEDS VISUAL REVIEW':
          row.status==='history'?'PRIOR OPERATION':row.status.toUpperCase();
        const evidence=row.evidence?' · '+row.evidence:'';
        return '<article class="naming-completion-card" data-naming-status="'+escape(row.status)+'">'+
          '<button class="tile-preview naming-thumb" type="button" data-open-image="'+escape(row.fileId)+
          '" aria-label="Inspect media for '+escape(row.name)+'">'+
          '<div class="tile-placeholder"><span class="placeholder-symbol">'+
          (row.kind==='video'?'▶':'▧')+'</span><small>Open media</small></div></button>'+
          '<div class="naming-content">'+
          '<span class="naming-status">'+escape(row.kind)+' · '+escape(status)+'</span>'+
          '<h3>'+escape(row.name)+'</h3>'+
          '<p class="naming-proposed">Suggested: '+escape(row.proposal)+'</p>'+
          '<p>Catalog original: '+escape(row.original)+'</p>'+
          '<p>'+escape(row.folder)+' · Manifest '+escape(String(row.row))+
          ' · '+escape(row.fileId)+'</p>'+
          '<p class="naming-reason">'+escape(row.reason+evidence)+'</p>'+
          (ready?'<label><input type="checkbox" data-smart-select="'+escape(row.fileId)+'" '+
          (checked?'checked ':'')+(connected&&!state.smartBusy&&!aiSmartSelection?'':'disabled ')+
          'aria-label="Select '+escape(row.name)+' for verified preview"> Select for preview</label>':'')+
          '</div></article>';
      }).join(''):
      '<p class="activity-empty">'+(connected?
        'No proposals match this filter. Choose All proposals or clear the search.':
        'Connect your Drive account and Sheet to inspect proposals.')+'</p>';
    $('smartQueuePreview').hidden=!state.smartPreview;
    if(state.smartPreview){
      $('smartPreviewSummary').textContent=state.smartPreview.entries.length+
        ' files passed live Drive identity: ID, current name, parent, canRename, version, complete folder collision checks, '+
        'Manifest/index identities and formula anchors. No remote write has been requested.';
      $('smartPreviewList').innerHTML=state.smartPreview.entries.map(x=>
        '<article class="activity-entry"><div class="activity-entry-main"><strong>'+
        escapeHTML(x.drivePlan.oldName)+' → '+escapeHTML(x.drivePlan.newName)+
        '</strong><p>Manifest AD'+x.drivePlan.manifestRow+
        ' · Drive version '+escapeHTML(x.version)+
        ' · '+escapeHTML(x.drivePlan.fileId)+(x.aiProposal?' · AI suggestion, owner-attested':'')+'</p></div></article>').join('');
    }
    smartQueueRenderProgress();
    // Reuse the existing authenticated, bounded thumbnail pipeline.
    // This never stores media or access tokens in the proposal records.
    if(state.connected&&state.view==='filename-review'){
      const byId=new Map(state.images.map(x=>[x.id,x]));
      for(const row of model.items.slice(0,8)){
        const image=byId.get(row.fileId);
        if(!image||mediaKind(image)==='pdf')continue;
        const cached=state.thumbCache.get(row.fileId);
        if(cached)paintThumb(row.fileId,cached);
        else if(!state.thumbErrors.has(row.fileId))requestThumb(image);
      }
    }
  }
  async function smartPreviewSelected(){
    if(state.smartBusy||state.renameBusy||state.sheetWriteBusy||!state.connected)return;
    const ctx=activityContext(),epoch=state.authEpoch;
    if(!ctx||!state.smartJournal||state.smartJournalError)return;
    state.smartPreview=null;state.smartUndoPreview=null;state.smartBusy=true;
    state.smartMessage=aiSmartSelection?'Validating owner-attested AI filenames…':'Validating selected Manifest R proposals…';
    renderSmartQueue();
    try{
      const plans=smartQueueCandidatePlans();
      if(plans.some(p=>smartJournalEntry(p.entry.fileId)&&smartJournalEntry(p.entry.fileId).status!=='ready'))
        throw new Error('A selected file already has a progress history; inspect it before reapplying.');
      const items=[],folderListings=new Map();
      const aiTabID=aiSmartSelection?.batch?await sheetWriteManifestID(state.accessToken):null;
      for(let i=0;i<plans.length;i++){
        const {drivePlan,reconcilePlan,entry,aiProposal,aiEvidence}=plans[i];
        if(!smartSession(ctx,epoch))throw new Error('Account or screen changed during read-only preview.');
        state.smartMessage='Read-only verification '+(i+1)+' of '+plans.length+': '+drivePlan.oldName;
        renderSmartQueue();
        // A preview may contain 25 proposals in the same folder. One complete
        // read-only sibling snapshot is sufficient for preview, while the
        // actual guarded rename rereads the folder before EACH write.
        if(!folderListings.has(entry.folderId))
          folderListings.set(entry.folderId,driveRenameLiveFolder(entry.folderId,state.accessToken));
        const [live,siblings,sheet]=await Promise.all([
          driveRenameLiveFile(entry.fileId,state.accessToken),
          folderListings.get(entry.folderId),
          reconcileReadSheet(reconcilePlan,state.accessToken)
        ]);
        const dc=driveRename.driveRenameCheck(drivePlan,live,siblings);
        const sc=filenameReconcile.reconcileSheetCheck(reconcilePlan,sheet);
        if(!dc.ok)throw new Error(drivePlan.oldName+': '+dc.reason);
        if(!sc.ok)throw new Error(drivePlan.oldName+': '+sc.reason);
        const prepared={entry,drivePlan,reconcilePlan,version:dc.version,sheet,aiProposal,aiEvidence,aiTabID};
        await aiRenameRecheck(prepared,live,state.accessToken,ctx,epoch);
        items.push(prepared);
      }
      if(!smartSession(ctx,epoch))throw new Error('Account changed during preview.');
      state.smartPreview={entries:items,ctx,epoch,selection:[...state.smartSelected]};
      state.smartMessage='All '+items.length+' records passed live read-only checks. Review the exact changes and approve the temporary Google permissions.';
    }catch(error){
      state.smartMessage='Preview blocked. No writes submitted: '+(error.message||'Verification failed.');
    }finally{
      state.smartBusy=false;
      if(state.view==='filename-review')renderSmartQueue();
    }
  }


  async function smartCheckWriteIdentity(token,account){
    const identity=await driveRenameFetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',token);
    if(identity.user?.permissionId!==account)
      throw new Error('The temporary Google authorization belongs to another Drive account.');
  }
  async function smartCheckLiveRename(item,token,{checkVersion=true,sheetToken=null,originalSheet=null}={}){
    const {entry,drivePlan,reconcilePlan,version}=item;
    const current=state.images.find(x=>x.id===entry.fileId&&!x.demo);
    const parent=state.folderSources.find(f=>f.path===entry.folder&&!f.missing);
    if(!current||current.name!==entry.oldName||
       current.manifestRow!==entry.manifestRow||
       current.indexRow!==entry.indexRow||
       current.mime!==entry.mimeType||current.folder!==entry.folder||
       parent?.id!==entry.folderId)
      throw new Error('Loaded Drive ID, original filename or Manifest row changed. Refresh the inventory.');
    const [drive,siblings,sheet]=await Promise.all([
      driveRenameLiveFile(entry.fileId,token),
      driveRenameLiveFolder(entry.folderId,token),
      reconcileReadSheet(reconcilePlan,sheetToken||token)
    ]);
    const dc=driveRename.driveRenameCheck(drivePlan,drive,siblings,
      checkVersion?{baselineVersion:version}:{});
    const sc=filenameReconcile.reconcileSheetCheck(reconcilePlan,sheet);
    if(!dc.ok)throw new Error(dc.reason);
    if(!sc.ok)throw new Error(sc.reason);
    if(originalSheet&&JSON.stringify(sheet)!==JSON.stringify(originalSheet))
      throw new Error('Source Sheet values changed since the reviewed preview.');
    return {drive,sheet};
  }
  async function smartSyncSheet(entry,plan,token,tabIds,version,{undo=false,baseline=null}={}){
    const ctx=activityContext(),epoch=state.authEpoch;
    if(!ctx||!smartSession(ctx,epoch)||plan.account!==ctx.account||plan.sheetId!==ctx.sheetId)
      throw new Error('Google account, Sheet or screen changed before synchronization.');
    const beforeStatus=undo?'undo-drive-verified':'drive-verified';
    const journal=smartJournalEntry(entry.fileId);
    if(journal?.status!==beforeStatus)
      throw new Error('A verified, unsynchronized Drive change is required before Sheet sync.');
    const [drive,sheet]=await Promise.all([
      driveRenameLiveFile(entry.fileId,token),
      reconcileReadSheet(plan,token)
    ]);
    const dc=filenameReconcile.reconcileLiveDrive(plan,drive,{baselineVersion:version});
    if(!dc.ok)throw new Error(dc.reason);
    if(baseline&&JSON.stringify(baseline)!==JSON.stringify(sheet))
      throw new Error('Sheet preview values changed while authorizing. No Sheet write was sent.');
    const currentIsVerified=filenameReconcile.reconcileVerified(plan,sheet,drive);
    if(currentIsVerified){
      // A different editor already reconciled the exact value while we were
      // paused. Independent live proof is sufficient; do NOT submit again.
      smartMove(entry.fileId,undo?'undone':'synced',
        'Already matched real Drive and formula-derived Sheet value; no Sheet POST sent.');
      return;
    }
    const sc=filenameReconcile.reconcileSheetCheck(plan,sheet);
    if(!sc.ok)throw new Error(sc.reason);
    if(!smartSession(ctx,epoch))throw new Error('Account changed just before Sheet authorization was used.');
    let submitted=false,verified=false;
    try{
      smartMove(entry.fileId,undo?'undo-sheet-submitting':'sheet-submitting',
        'Sheet AD write may be in flight. Do not retry if interrupted.');
      const request=filenameReconcile.reconcileRequests(plan,tabIds);
      submitted=true;
      const result=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+
        encodeURIComponent(ctx.sheetId)+':batchUpdate',token,{method:'POST',payload:request});
      if(!Array.isArray(result.replies)||result.replies.length!==1)
        throw new Error('Google Sheets did not confirm exactly one Manifest AD cell update.');
      const [readback,after]=await Promise.all([
        reconcileReadSheet(plan,token),
        driveRenameLiveFile(entry.fileId,token)
      ]);
      if(!filenameReconcile.reconcileVerified(plan,readback,after)||
        readback.manifestOriginal!==sheet.manifestOriginal||
        String(after.version)!==String(version))
        throw new Error('Manifest AD, Search Index formula or Drive read-back differs.');
      verified=true;
      smartMove(entry.fileId,undo?'undone':'synced',
        'Verified Manifest AD and formula-derived Search Index C against real Drive.');
      for(const list of [state.images,state.inventory]){
        const item=list.find(x=>x.id===entry.fileId);
        if(item){item.name=plan.newName;item.manifestCurrentName=plan.newName;}
      }
      if(!logActivity('sheet-name-sync',{fileId:entry.fileId,count:1}))
        state.smartMessage='Sheet synchronized, but local Activity history could not record the Sheet step.';
      buildFolderIndex();
    }catch(error){
      if(submitted&&!verified){
        try{smartMove(entry.fileId,undo?'undo-sheet-uncertain':'sheet-uncertain',
          'Sheet POST may have happened; inspect Manifest AD and Search Index C before any retry.');}catch{}
        logActivity('sheet-name-sync-unverified',{fileId:entry.fileId,count:1});
      }
      throw error;
    }
  }
  async function smartApplyOne(prepared,driveToken,sheetToken,tabIds,ctx,epoch){
    const {entry,drivePlan,reconcilePlan,version,sheet}=prepared;
    if(!smartSession(ctx,epoch))throw new Error('Google account or view changed before Drive write.');
    if(prepared.aiEvidence?!!smartJournalEntry(entry.fileId):smartJournalEntry(entry.fileId)?.status!=='ready')
      throw new Error('This file was already submitted or its progress is uncertain.');
    if(prepared.aiEvidence&&tabIds.manifestId!==prepared.aiTabID)throw Error('Manifest tab changed since preview.');
    // Authoritative checks run again immediately before EACH separate PATCH.
    const checked=await smartCheckLiveRename(prepared,driveToken,{sheetToken,originalSheet:sheet});
    await aiRenameRecheck(prepared,checked.drive,sheetToken,ctx,epoch);
    if(!smartSession(ctx,epoch))throw new Error('Account changed after live verification.');
    if(prepared.aiEvidence){
      aiRenameSelectionCheck(prepared,ctx,epoch);
      smartStoreJournal(aiRenameJournalAppend(state.smartJournal,entry,ctx,smartRenameQueue));
    }
    let submitted=false,verified=false;
    try{
      smartMove(entry.fileId,'drive-submitting',
        'Drive name-only PATCH may be in flight; never retry without inspecting the real file.');
      const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(entry.fileId)+
        '?fields=id,name,mimeType,parents,trashed,version&supportsAllDrives=true';
      submitted=true;
      const response=await driveRenameFetch(url,driveToken,{
        method:'PATCH',payload:driveRename.driveRenamePatch(drivePlan)});
      if(!driveRename.driveRenameVerified(drivePlan,response))
        throw new Error('Google Drive did not confirm the exact name-only update.');
      const readback=await driveRenameLiveFile(entry.fileId,driveToken);
      if(!driveRename.driveRenameVerified(drivePlan,readback))
        throw new Error('Drive read-back did not verify new filename and parent folder.');
      if(!smartSession(ctx,epoch))throw Error('Account or view changed during Drive readback. Inspect the original journal before retrying.');
      verified=true;
      smartMove(entry.fileId,'drive-verified','Real Drive name verified; Sheet reconciliation is pending.');
      if(!logActivity('drive-rename',{fileId:entry.fileId,count:1,
        driveChange:{fileId:entry.fileId,parentId:entry.folderId,
          beforeName:entry.oldName,afterName:entry.newName}}))
        throw new Error('Drive succeeded but private Activity undo history was unavailable. Inspect it before proceeding.');
      for(const list of [state.images,state.inventory]){
        const item=list.find(x=>x.id===entry.fileId);
        if(item)item.name=entry.newName;
      }
      state.filenameStaged.delete(entry.fileId);
      state.smartSelected.delete(entry.fileId);
      if(prepared.aiEvidence&&aiSmartSelection?.batch){
        aiSmartSelection={...aiSmartSelection,batch:aiSmartSelection.batch.filter(x=>x.p.id!==entry.fileId)};
        if(!aiSmartSelection.batch.length)aiSmartSelection=null;
      }else if(prepared.aiProposal)aiSmartSelection=null;
      state.filenameImportedQueue=state.filenameImportedQueue.filter(x=>x.fileId!==entry.fileId);
      buildFolderIndex();
      await smartSyncSheet(entry,reconcilePlan,sheetToken,tabIds,readback.version,{baseline:sheet});
    }catch(error){
      if(!smartSession(ctx,epoch))throw error;
      if(submitted&&!verified){
        try{smartMove(entry.fileId,'drive-uncertain',
          'Drive PATCH may have happened. Inspect the real file, never retry blindly.');}catch{}
        logActivity('drive-rename-unverified',{fileId:entry.fileId,count:1});
      }else if(!submitted&&smartJournalEntry(entry.fileId)?.status==='ready'){
        try{smartMove(entry.fileId,'blocked','No Drive PATCH submitted: '+String(error.message||'conflict').slice(0,220));}catch{}
      }
      throw error;
    }
  }
  async function smartApproveSelected(lockedAI=false){
    const prepared=state.smartPreview,ctx=activityContext(),epoch=state.authEpoch;
    if(state.smartBusy||state.renameBusy||state.sheetWriteBusy||!prepared||
       !ctx||!smartSession(ctx,epoch)||!state.smartJournal||state.smartJournalError)return;
    if(JSON.stringify(prepared.ctx)!==JSON.stringify(ctx)||
       JSON.stringify(prepared.selection)!==JSON.stringify([...state.smartSelected]))
      {state.smartPreview=null;state.smartMessage='Selection changed; preview again.';renderSmartQueue();return;}
    const aiBatch=prepared.entries.some(x=>x.aiEvidence);
    if(aiBatch&&(!prepared.entries.every(x=>x.aiEvidence)||prepared.entries.length>AI_RENAME_BATCH_LIMIT))throw Error('Invalid mixed AI filename batch.');
    if(aiBatch&&!lockedAI){
      try{
        if(!navigator.locks?.request)throw Error('Local locking required for AI filename approval.');
        await navigator.locks.request('jack-vault-ai-inspection',{ifAvailable:true,mode:'exclusive'},async lock=>{if(!lock)throw Error('Another AI operation is running.');await smartApproveSelected(true);});
      }catch(e){state.smartMessage=e.message;renderSmartQueue();}return;
    }
    if(!confirm('This is a REAL batch of '+prepared.entries.length+
      ' separately verified, sequential Drive renames and Manifest AD Sheet reconciliations. '+
      'Google grants broad temporary metadata and Sheet editing permission, not per-file scopes. '+
      'No credentials or tokens will be saved. Authorize both Google grants?'))return;
    state.smartBusy=true;state.renameBusy=true;state.sheetWriteBusy=true;
    state.smartMessage='Requesting temporary Drive metadata and Sheets edit authorization…';
    renderSmartQueue();
    let driveToken='',sheetToken='',approved=false;
    try{
      driveToken=await driveRenameAuthorize('smartRenameDesktop');
      sheetToken=await sheetWriteAuthorize('smartSheetDesktop');
      if(!smartSession(ctx,epoch)||state.smartPreview!==prepared)
        throw new Error('Account or preview changed while requesting Google consent.');
      await Promise.all([
        smartCheckWriteIdentity(driveToken,ctx.account),
        smartCheckWriteIdentity(sheetToken,ctx.account)
      ]);
      const tabIds=await reconcileTabIDs(sheetToken);
      if(aiBatch){
        for(const item of prepared.entries){
          aiRenameSelectionCheck(item,ctx,epoch);
          if(item.aiTabID!==tabIds.manifestId)throw Error('Manifest tab changed since preview.');
        }
        if(state.smartJournal.entries.length+prepared.entries.length>smartRenameQueue.SMART_RENAME_HISTORY_LIMIT)throw Error('Not enough journal capacity for this batch.');
      }
      if(!confirm('FINAL APPROVAL: Process '+prepared.entries.length+
        ' reviewed filenames one by one? Each Drive file receives only a name PATCH, '+
        'then one Manifest AD cell is synchronized. Search Index formulas stay untouched. '+
        'Stop on a conflict or uncertain Google response.')){
        state.smartMessage='Final approval cancelled. No Drive or Sheet write submitted.';return;
      }
      if(!smartSession(ctx,epoch)||state.smartPreview!==prepared)
        throw new Error('Account or preview changed at final confirmation.');
      // Write ahead before the first remote change, preventing silent replay
      // after browser crash or Windows update.
      const existing=aiBatch?[]:prepared.entries.filter(x=>!smartJournalEntry(x.entry.fileId));
      if(existing.length){
        smartStoreJournal(smartRenameQueue.smartRenameAppend(state.smartJournal,
          existing.map(x=>x.entry),ctx));
      }
      approved=true;
      for(let i=0;i<prepared.entries.length;i++){
        const item=prepared.entries[i];
        if(!smartSession(ctx,epoch))throw new Error('Account or view changed during the queue.');
        state.smartMessage='Processing '+(i+1)+' of '+prepared.entries.length+': '+
          item.entry.oldName+' → '+item.entry.newName;
        renderSmartQueue();
        await smartApplyOne(item,driveToken,sheetToken,tabIds,ctx,epoch);
      }
      state.smartPreview=null;
      state.smartMessage='All '+prepared.entries.length+
        ' selected Drive filenames and Manifest AD cells were independently verified. '+
        'Each file has a private undo record. No other Sheet cells were changed.';
    }catch(error){
      state.smartPreview=null;
      if(aiBatch){aiSmartSelection=null;state.smartSelected.clear();}
      state.smartMessage=(approved?'Queue STOPPED. Inspect recorded progress before retrying: ':
        'No batch writes started: ')+(error.message||'Google approval or live verification failed.');
    }finally{
      driveToken='';sheetToken='';
      state.smartBusy=false;state.renameBusy=false;state.sheetWriteBusy=false;
      if(state.view==='filename-review')renderFilenameReview();
    }
  }
  async function smartResumeSheet(fileId){
    const journal=smartJournalEntry(fileId),ctx=activityContext(),epoch=state.authEpoch;
    if(state.smartBusy||state.renameBusy||state.sheetWriteBusy||!ctx||
       !['drive-verified','undo-drive-verified'].includes(journal?.status))return;
    const undo=journal.status==='undo-drive-verified';
    let plan;
    try{plan=smartRecoveryPlan(journal,{reverse:undo});}
    catch(error){state.smartMessage='Cannot resume: '+error.message;renderSmartQueue();return;}
    if(!confirm('Verify and finish ONLY Manifest AD for '+plan.fileId+
      '? The real Drive filename will NOT be renamed again. '+
      'An uncertain Sheet POST is never retried automatically.'))return;
    state.smartBusy=true;state.sheetWriteBusy=true;
    let token='';
    try{
      token=await sheetWriteAuthorize('smartSheetDesktop');
      if(!smartSession(ctx,epoch))throw new Error('Account changed during authorization.');
      await smartCheckWriteIdentity(token,ctx.account);
      const tabIds=await reconcileTabIDs(token);
      const drive=await driveRenameLiveFile(fileId,token);
      if(!filenameReconcile.reconcileLiveDrive(plan,drive).ok)
        throw new Error('Real Drive name/version does not match recorded verified rename.');
      const sheet=await reconcileReadSheet(plan,token);
      const sc=filenameReconcile.reconcileSheetCheck(plan,sheet);
      if(!sc.ok&&!filenameReconcile.reconcileVerified(plan,sheet,drive))
        throw new Error(sc.reason);
      if(!confirm('FINAL APPROVAL: write ONLY Manifest!AD'+plan.manifestRow+
        ' to "'+plan.newName+'" after fresh verification?'))return;
      await smartSyncSheet(journal,plan,token,tabIds,drive.version,{undo});
      state.smartMessage='Recovered the pending Sheet sync for one verified Drive file. No Drive PATCH was sent.';
    }catch(error){
      state.smartMessage='Sheet recovery stopped without a blind retry: '+(error.message||'verification failed.');
    }finally{
      token='';state.smartBusy=false;state.sheetWriteBusy=false;
      if(state.view==='filename-review')renderFilenameReview();
    }
  }


  async function smartUndoPreviewEntry(fileId){
    const ctx=activityContext(),epoch=state.authEpoch;
    const journal=smartJournalEntry(fileId);
    if(state.smartBusy||state.renameBusy||state.sheetWriteBusy||!ctx||
       journal?.status!=='synced'||!state.activityHistory)return;
    state.smartBusy=true;state.smartUndoPreview=null;
    state.smartMessage='Read-only undo preview: verifying private history, Drive name and Sheet cells…';
    renderSmartQueue();
    try{
      const history=state.activityHistory;
      const activity=history.items.find(e=>e.fileId===fileId&&e.kind==='drive-rename'&&
        e.status==='complete'&&e.driveChange?.beforeName===journal.oldName&&
        e.driveChange?.afterName===journal.newName);
      const allowed=activityLedger.activityCanUndoDrive(activity,history,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      });
      if(!allowed.ok)throw new Error(allowed.reason);
      const indexed=state.images.find(x=>x.id===fileId&&!x.demo);
      if(!indexed||indexed.name!==journal.newName)
        throw new Error('This file has changed since the verified rename. Undo is blocked.');
      const plan=driveRename.driveRenameUndoPlan(activity,indexed,{
        ...ctx,folderId:journal.folderId
      });
      const reconcilePlan=smartRecoveryPlan(journal,{reverse:true});
      const [drive,siblings,sheet]=await Promise.all([
        driveRenameLiveFile(fileId,state.accessToken),
        driveRenameLiveFolder(journal.folderId,state.accessToken),
        reconcileReadSheet(reconcilePlan,state.accessToken)
      ]);
      const dc=driveRename.driveRenameCheck(plan,drive,siblings);
      const sc=filenameReconcile.reconcileSheetCheck(reconcilePlan,sheet);
      if(!dc.ok)throw new Error(dc.reason);
      if(!sc.ok)throw new Error(sc.reason);
      if(!smartSession(ctx,epoch))throw new Error('Account changed during undo preview.');
      state.smartUndoPreview={journal,activity,plan,reconcilePlan,
        sheet,version:dc.version,ctx,epoch};
      state.smartMessage='Verified safe undo for ONE file. Original-name collision and formula-backed Sheet checks passed. No write submitted.';
    }catch(error){state.smartMessage='Undo blocked: '+(error.message||'verification failed.');}
    finally{
      state.smartBusy=false;
      if(state.view==='filename-review')renderSmartQueue();
    }
  }
  async function smartUndoApply(){
    const preview=state.smartUndoPreview,ctx=activityContext(),epoch=state.authEpoch;
    if(!preview||state.smartBusy||state.renameBusy||state.sheetWriteBusy||!ctx||
       !smartSession(ctx,epoch)||preview.journal.status!=='synced')return;
    if(!confirm('UNDO ONE file? This restores its verified original Drive filename, then updates ONLY Manifest AD. '+
      'Two temporary, Google-wide metadata/Sheets grants are needed. No token will be saved.'))return;
    state.smartBusy=true;state.renameBusy=true;state.sheetWriteBusy=true;
    let driveToken='',sheetToken='',submitted=false,verified=false;
    const {journal,activity,plan,reconcilePlan,version,sheet}=preview;
    try{
      driveToken=await driveRenameAuthorize('smartRenameDesktop');
      sheetToken=await sheetWriteAuthorize('smartSheetDesktop');
      if(!smartSession(ctx,epoch)||state.smartUndoPreview!==preview||
         smartJournalEntry(journal.fileId)?.status!=='synced')
        throw new Error('Undo preview or account changed during Google authorization.');
      await Promise.all([
        smartCheckWriteIdentity(driveToken,ctx.account),
        smartCheckWriteIdentity(sheetToken,ctx.account)
      ]);
      const tabs=await reconcileTabIDs(sheetToken);
      const history=state.activityHistory,latest=history?.items.find(e=>e.id===activity.id);
      const allowed=activityLedger.activityCanUndoDrive(latest,history,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      });
      if(!allowed.ok)throw new Error('Original Activity undo became invalid: '+allowed.reason);
      const [live,siblings,liveSheet]=await Promise.all([
        driveRenameLiveFile(plan.fileId,driveToken),
        driveRenameLiveFolder(plan.folderId,driveToken),
        reconcileReadSheet(reconcilePlan,sheetToken)
      ]);
      const dc=driveRename.driveRenameCheck(plan,live,siblings,{baselineVersion:version});
      const sc=filenameReconcile.reconcileSheetCheck(reconcilePlan,liveSheet);
      if(!dc.ok)throw new Error(dc.reason);
      if(!sc.ok||JSON.stringify(liveSheet)!==JSON.stringify(sheet))
        throw new Error('Original Sheet snapshot changed; undo is blocked.');
      if(!confirm('FINAL UNDO CONFIRMATION: restore ONLY file '+plan.fileId+
        ' from "'+plan.oldName+'" to "'+plan.newName+
        '", then set Manifest AD'+plan.manifestRow+' to the restored name?'))return;
      const [fresh,names,afterSheet]=await Promise.all([
        driveRenameLiveFile(plan.fileId,driveToken),
        driveRenameLiveFolder(plan.folderId,driveToken),
        reconcileReadSheet(reconcilePlan,sheetToken)
      ]);
      const guard=driveRename.driveRenameCheck(plan,fresh,names,{baselineVersion:version});
      if(!guard.ok||JSON.stringify(afterSheet)!==JSON.stringify(sheet)||
         !smartSession(ctx,epoch)||state.smartUndoPreview!==preview)
        throw new Error('A file, Sheet or account changed during final undo confirmation.');
      smartMove(journal.fileId,'undo-drive-submitting',
        'Original-name Drive PATCH may be in flight; do not retry blindly.');
      const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(plan.fileId)+
        '?fields=id,name,mimeType,parents,trashed,version&supportsAllDrives=true';
      submitted=true;
      const response=await driveRenameFetch(url,driveToken,{
        method:'PATCH',payload:driveRename.driveRenamePatch(plan)});
      if(!driveRename.driveRenameVerified(plan,response))
        throw new Error('Google did not confirm the original restored filename.');
      const after=await driveRenameLiveFile(plan.fileId,driveToken);
      if(!driveRename.driveRenameVerified(plan,after))
        throw new Error('Independent Drive undo read-back failed. Inspect the real file.');
      verified=true;
      smartMove(journal.fileId,'undo-drive-verified',
        'Original Drive name verified; restoring Manifest AD is pending.');
      // Preserve a verified, one-time Activity undo even if Sheet sync fails.
      const marked=activityLedger.activityMarkDriveUndone(state.activityHistory,activity.id,ctx);
      const event={id:crypto.randomUUID(),at:Date.now(),kind:'drive-undo',
        status:'complete',fileId:plan.fileId,count:1};
      storeActivityHistory(activityLedger.activityAppend(marked,event,ctx));
      for(const list of [state.images,state.inventory]){
        const item=list.find(x=>x.id===plan.fileId);
        if(item)item.name=plan.newName;
      }
      state.smartUndoPreview=null;
      await smartSyncSheet(journal,reconcilePlan,sheetToken,tabs,after.version,{
        undo:true,baseline:sheet
      });
      state.smartMessage='Verified undo: original Drive filename restored and Manifest AD synchronized. Search Index formulas were preserved.';
    }catch(error){
      if(submitted&&!verified){
        try{smartMove(journal.fileId,'undo-drive-uncertain',
          'Undo PATCH may have happened; inspect the real file before attempting recovery.');}catch{}
        logActivity('drive-undo-unverified',{fileId:journal.fileId,count:1});
      }
      state.smartMessage=(submitted?
        'Undo STOPPED. Inspect recorded Drive and Sheet progress before another action: ':
        'Undo not submitted: ')+(error.message||'verification unavailable.');
    }finally{
      driveToken='';sheetToken='';
      state.smartBusy=false;state.renameBusy=false;state.sheetWriteBusy=false;
      if(state.view==='filename-review')renderFilenameReview();
    }
  }

  function renderFilenameReview(){
    renderSmartQueue();
    const model=filenameReviewModel();
    const page=filenameReview.filenameReviewPage(model,{
      filter:state.filenameFilter,query:state.filenameQuery,page:state.filenamePage,
      staged:state.filenameStaged
    });
    state.filenamePage=page.page;
    const keys={filenameReady:'ready',filenameConflicts:'conflict',
      filenameBlocked:'blocked'};
    for(const [element,key] of Object.entries(keys))
      $(element).textContent=model.connected?format(model.counts[key]):'—';
    $('filenameStaged').textContent=model.connected?format(state.filenameStaged.size):'—';
    $('filenameNextImported').disabled=state.renameBusy||!model.connected||
      !state.filenameImportedQueue.length;
    $('filenameImportStatus').textContent=state.filenameImportedQueue.length?
      state.filenameImportedQueue.length+' imported filenames remain (one approved rename at a time).':
      'No imported plan. Manifest R suggestions can be used directly without JSON.';
    $('filenameNextSheet').disabled=state.renameBusy||!model.connected||
      !model.rows.some(row=>row.sheetProposal&&row.status==='ready');
    $('filenameKinds').textContent=model.connected?
      format(model.counts.meme)+' meme items · '+format(model.counts.photo)+
      ' photos · '+format(model.counts.video)+' video items · '+
      format(model.rows.filter(row=>row.sheetProposal).length)+' Sheet proposals. No Drive renames.':
      'Connect Drive to prepare a review-only filename plan.';
    $('filenameReviewSearch').value=state.filenameQuery;
    $('filenameReviewSearch').disabled=!model.connected;
    $('filenameReviewFilter').value=state.filenameFilter;
    $('filenameReviewFilter').disabled=!model.connected;
    $('filenameReviewExport').disabled=state.renameBusy||!model.connected||!state.filenameStaged.size;
    $('filenameRenamePreview').disabled=state.renameBusy||!model.connected||state.filenameStaged.size!==1;
    $('filenameRenameApply').disabled=state.renameBusy||!state.renamePrepared;
    $('filenameClear').disabled=state.renameBusy||(!state.filenameStaged.size&&!state.filenameDrafts.size&&!state.filenameImportedQueue.length);
    $('filenameReviewStatus').textContent=!model.connected?
      'Connect a verified Drive account and inventory to review your private filenames.':
      format(page.total)+' matching proposals · '+format(model.rows.length)+
      ' opaque named media considered · '+
      (model.truncated?'Only the first '+model.scanned+' records scanned. ':
      'Using loaded Sheet and Drive metadata only. ')+
      'All staging and downloads are local.';
    $('filenameReviewMessage').textContent=state.filenameMessage||'No Drive or Sheet records have been changed.';
    $('filenameRenamePanel').hidden=!state.renamePrepared;
    if(state.renamePrepared){
      const prepared=state.renamePrepared,plan=prepared.plan;
      $('filenameRenameBefore').textContent=JSON.stringify({
        fileId:plan.fileId,folderId:plan.folderId,manifestRow:plan.manifestRow,
        filename:plan.oldName,version:prepared.version
      },null,2);
      $('filenameRenameAfter').textContent=JSON.stringify({
        fileId:plan.fileId,filename:plan.newName,change:'Google Drive file name only'
      },null,2);
    }
    $('filenameReviewPrev').disabled=!model.connected||page.page<=1;
    $('filenameReviewNext').disabled=!model.connected||page.page>=page.pages;
    $('filenameReviewPage').textContent=model.connected?page.page+' / '+page.pages:'—';
    const container=$('filenameReviewList');
    if(!model.connected){
      container.innerHTML='<p class="activity-empty">Connect Google Drive to see evidence-backed naming proposals.</p>';
      return;
    }
    if(!page.items.length){
      container.innerHTML='<p class="activity-empty">No filename proposals match. Change your filters or verify more review evidence.</p>';
      return;
    }
    container.innerHTML=page.items.map(row=>{
      const escape=escapeHTML,proposal=filenameReviewCurrent(row);
      const check=filenameReviewGuard(row,model);
      const selected=state.filenameStaged.has(row.fileId);
      const kind=row.kind==='photo'?'Photo':row.kind==='video'?'Video':'Meme';
      const error=!check.ok&&row.eligible;
      const canStage=row.eligible&&check.ok;
      const input='<label class="filename-card-draft" for="filename-input-'+escape(row.fileId)+'">'+
        'Proposed filename (editable)<input class="field" type="text" maxlength="96"'+
        ' id="filename-input-'+escape(row.fileId)+'" data-filename-input="'+escape(row.fileId)+'"'+
        ' value="'+escape(proposal)+'" '+(row.eligible?'':'disabled')+'></label>';
      return '<article class="filename-card" data-status="'+escape(row.status)+'">'+
        '<div class="filename-card-head"><div><span class="filename-card-kind">'+kind+
        '</span><h3>'+escape(row.oldName)+'</h3>'+
        '<p class="filename-card-meta">'+escape(row.folder)+'</p></div>'+
        '<span class="filename-card-status">'+escape(row.status.toUpperCase())+'</span></div>'+
        '<p class="filename-card-meta">Drive ID '+escape(row.fileId)+' · Manifest row '+
        escape(row.row===null?'Not indexed':String(row.row))+'</p>'+
        '<div class="filename-card-evidence"><strong>Evidence:</strong> '+
        escape(row.source||'Insufficient reviewed source')+
        (row.captureTime?'<small>Recorded camera time: '+escape(row.captureTime)+'</small>':'')+
        (row.sheetProposal?'<small>From reviewed Manifest R. Actual Drive name unchanged.</small>':'')+
         '<small>'+escape(row.reason)+'</small></div>'+
        input+'<div class="filename-card-actions">'+
        '<label><input type="checkbox" data-filename-stage="'+escape(row.fileId)+'" '+
        (selected?'checked ':'')+(canStage?'':'disabled ')+' aria-label="Stage proposal for '+escape(row.oldName)+'">Stage for export</label>'+
        '<button class="btn outline" type="button" data-filename-open="'+escape(row.fileId)+'">Inspect media</button></div>'+
        '<p class="filename-card-reason" data-error="'+(error?'true':'false')+'">'+
        escape(!row.eligible?row.reason:check.reason)+'</p></article>';
    }).join('');
  }
  function filenameReviewChange(event){
    const input=event.target.closest('input[data-filename-input]');
    const stage=event.target.closest('input[data-filename-stage]');
    if(!input&&!stage)return;
    const id=(input||stage).dataset.filenameInput||(input||stage).dataset.filenameStage;
    const model=filenameReviewModel(),row=model.rows.find(x=>x.fileId===id);
    if(!row||!state.connected||state.renameBusy)return;
    state.renamePrepared=null;
    if(input){
      state.filenameDrafts.set(id,input.value);
      state.filenameStaged.delete(id);
      state.filenameMessage='Draft updated locally. Stage again after the validation check.';
    }else if(stage){
      const guard=filenameReviewGuard(row,model);
      if(stage.checked&&guard.ok&&state.filenameStaged.size<filenameReview.FILENAME_REVIEW_BATCH_LIMIT){
        state.filenameStaged.add(id);
        state.filenameMessage='Staged one reviewed proposal locally. No Google file changed.';
      }else{
        state.filenameStaged.delete(id);
        state.filenameMessage=stage.checked?
          (guard.ok?'At most 25 filenames per exported plan.':guard.reason):
          'Proposal removed from local staging.';
      }
    }
    renderFilenameReview();
  }
  function filenameReviewExportSelected(){
    const model=filenameReviewModel(),context=activityContext();
    if(!model.connected||!context)return;
    try{
      const plan=filenameReview.filenameReviewExport(model,state.filenameStaged,
        state.filenameDrafts,state.images,context);
      const json=JSON.stringify(plan,null,2);
      if(json.length>150000)throw new Error('Private filename plan exceeds 150 KB safety limit.');
      const uri=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=uri;link.download='image-vault-filename-review-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(uri),10000);
      state.filenameMessage='Exported '+plan.entries.length+
        ' reviewed proposal(s). This is NOT a Drive rename approval; no files were modified.';
      logActivity('rename-plan',{count:plan.entries.length});
    }catch(error){
      state.filenameMessage='Plan was not exported: '+(error.message||'validation failed');
    }
    renderFilenameReview();
  }


  // Drive metadata grants are requested on-demand, never stored in the
  // encrypted Windows READ-ONLY sign-in or browser persistent storage.
  async function driveRenameAuthorize(credentialPrefix='filenameRenameDesktop'){
    if(!['filenameRenameDesktop','activityDriveUndoDesktop','smartRenameDesktop'].includes(credentialPrefix))
      throw new Error('Unsupported metadata authorization form.');
    // Both the WebView2 host and the Windows browser launcher can rely on
    // the native saved desktop session, never the embedded Google OAuth UI.
    if(IN_NATIVE_DESKTOP||state.authProvider==='desktop'){
      const clientId=$(credentialPrefix+'Client').value.trim();
      const clientSecret=$(credentialPrefix+'Secret').value;
      $(credentialPrefix+'Secret').value='';
      let start;
      try{
        start=await desktopAuthPost('rename-start',{
          sheetId:state.config.sheetId,clientId,clientSecret
        });
      }catch(error){
        if(/404|not found/i.test(String(error.message||'')))
          throw new Error('Install the COMPLETE v2.1.29 Windows desktop bundle to enable new native rename authorization. A UI-only patch cannot add this protected endpoint.');
        throw error;
      }
      const flow=String(start.flowId||'');
      if(!flow)throw new Error('The native broker did not start a Drive rename authorization.');
      driveRenameFlowId=flow;
      const epoch=state.authEpoch;
      try{
        for(let i=0;i<150;i++){
          if(epoch!==state.authEpoch)throw new Error('Google account changed during rename authorization.');
          await desktopAuthPause(1100);
          const progress=await desktopAuthPost('poll',{flowId:flow});
          if(progress.status==='pending'||progress.status==='exchanging')continue;
          if(progress.status==='error')throw new Error(progress.message||'Google declined metadata authorization.');
          if(progress.status==='ready'&&progress.renameScope===true&&typeof progress.accessToken==='string')
            return progress.accessToken;
          throw new Error('A temporary Drive metadata grant was not confirmed.');
        }
        throw new Error('Temporary Drive authorization timed out.');
      }finally{
        if(driveRenameFlowId===flow)driveRenameFlowId='';
        await desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
      }
    }
    if(!window.google?.accounts?.oauth2||!state.config.clientId)
      throw new Error('A connected browser Google OAuth client is required.');
    return new Promise((resolve,reject)=>{
      try{
        const client=google.accounts.oauth2.initTokenClient({
          client_id:state.config.clientId,
          scope:driveRename.DRIVE_RENAME_SCOPE+' https://www.googleapis.com/auth/drive.readonly',
          callback:result=>{
            const scopes=String(result?.scope||'').split(/\s+/);
            if(!result?.access_token||!scopes.includes(driveRename.DRIVE_RENAME_SCOPE)||
               !scopes.includes('https://www.googleapis.com/auth/drive.readonly')){
              reject(new Error('Temporary Google Drive metadata permission was not approved.'));return;
            }
            resolve(result.access_token);
          },
          error_callback:()=>reject(new Error('Temporary Drive metadata authorization was cancelled.'))
        });
        client.requestAccessToken({prompt:'consent'});
      }catch(error){reject(error);}
    });
  }
  async function driveRenameFetch(url,token,{method='GET',payload}={}){
    const base='https://www.googleapis.com/drive/v3/';
    if(!url.startsWith(base)||!token||!['GET','PATCH'].includes(method)||
       method==='PATCH'&&(!url.includes('/files/')||
         !payload||Object.keys(payload).length!==1||typeof payload.name!=='string'))
      throw new Error('Unsupported Drive metadata request.');
    const headers={Authorization:'Bearer '+token};
    if(method==='PATCH')headers['Content-Type']='application/json';
    const res=await fetch(url,{method,mode:'cors',credentials:'omit',cache:'no-store',
      referrerPolicy:'no-referrer',headers,
      ...(method==='PATCH'?{body:JSON.stringify(payload)}:{})});
    if(!res.ok)throw new Error('Google Drive returned HTTP '+res.status+
      '. Inspect the actual Drive file and Google OAuth permissions before proceeding.');
    return res.json();
  }
  async function driveRenameLiveFile(id,token){
    if(!driveRename.driveRenameID(id))throw new Error('Invalid Drive file ID.');
    const query=new URLSearchParams({fields:'id,name,mimeType,size,parents,trashed,version,capabilities(canRename)',
      supportsAllDrives:'true'});
    return driveRenameFetch('https://www.googleapis.com/drive/v3/files/'+
      encodeURIComponent(id)+'?'+query,token);
  }
  async function driveRenameLiveFolder(parentId,token){
    if(!driveRename.driveRenameID(parentId))throw new Error('Invalid Drive folder ID.');
    const contents=[],seen=new Set();
    let cursor='';
    for(let page=0;page<10;page++){
      const params=new URLSearchParams({q:"'"+parentId+"' in parents and trashed = false",
        fields:'nextPageToken,files(id,name,trashed)',pageSize:'1000',
        supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
      if(cursor)params.set('pageToken',cursor);
      const batch=await driveRenameFetch('https://www.googleapis.com/drive/v3/files?'+params,token);
      if(!Array.isArray(batch.files))throw new Error('Drive did not return the folder file listing.');
      for(const item of batch.files){
        if(!driveRename.driveRenameID(item.id)||seen.has(item.id)||
          typeof item.name!=='string'||item.trashed!==false)
          throw new Error('Folder listing is inconsistent or unverified.');
        seen.add(item.id);contents.push(item);
        if(contents.length>driveRename.DRIVE_RENAME_MAX_FOLDER)
          throw new Error('Folder has too many files to verify safely.');
      }
      if(!batch.nextPageToken)return contents;
      if(typeof batch.nextPageToken!=='string'||batch.nextPageToken===cursor)
        throw new Error('Folder listing cannot be fully verified.');
      cursor=batch.nextPageToken;
    }
    throw new Error('Folder contains too many pages. No rename permitted without full verification.');
  }
  function driveRenameStagedPlan(){
    if(state.filenameStaged.size!==1)return null;
    const id=[...state.filenameStaged][0];
    const model=filenameReviewModel(),entry=model.rows.find(row=>row.fileId===id);
    if(!entry||!filenameReviewGuard(entry,model).ok)return null;
    const item=state.images.find(x=>x.id===id&&!x.demo);
    const parent=state.folderSources.find(f=>f.path===item?.folder&&!f.missing);
    const ctx=activityContext();
    if(!ctx||!parent||!driveRename.driveRenameID(parent.id))
      throw new Error('Exact Drive parent folder is not verified. Run Verify Drive folders before renaming.');
    return driveRename.driveRenamePlan(entry,filenameReviewCurrent(entry),{
      account:ctx.account,sheetId:ctx.sheetId,folderId:parent.id
    });
  }
  function driveRenameSessionMatches(plan,epoch){
    return epoch===state.authEpoch&&state.connected&&state.driveIdentity===plan.account&&
      state.config.sheetId===plan.sheetId&&state.view==='filename-review';
  }
  async function driveRenamePreview(){
    if(state.renameBusy||!state.connected||state.filenameStaged.size!==1)return;
    state.renamePrepared=null;state.renameBusy=true;
    const epoch=state.authEpoch;
    state.filenameMessage='Reading the exact Drive file and all names in its real parent folder…';
    renderFilenameReview();
    try{
      const plan=driveRenameStagedPlan();
      if(!plan)throw new Error('Stage exactly one valid, reviewed filename before previewing a rename.');
      const file=await driveRenameLiveFile(plan.fileId,state.accessToken);
      const siblings=await driveRenameLiveFolder(plan.folderId,state.accessToken);
      const check=driveRename.driveRenameCheck(plan,file,siblings);
      if(!check.ok)throw new Error(check.reason);
      if(!driveRenameSessionMatches(plan,epoch))return;
      state.renamePrepared={plan,version:check.version};
      state.filenameMessage='Live preflight passed. Review the change and Google-wide metadata permission before authorization. No file has changed.';
    }catch(error){
      if(epoch===state.authEpoch)state.filenameMessage='Cannot prepare Drive rename: '+(error.message||'Live metadata unavailable.');
    }finally{
      state.renameBusy=false;
      if(state.view==='filename-review')renderFilenameReview();
    }
  }
  async function driveRenameApply(){
    const prepared=state.renamePrepared;
    if(state.renameBusy||!prepared||!state.connected)return;
    const {plan,version}=prepared,epoch=state.authEpoch;
    if(!driveRenameSessionMatches(plan,epoch))return;
    const current=driveRenameStagedPlan();
    if(!current||JSON.stringify(current)!==JSON.stringify(plan)){
      state.renamePrepared=null;state.filenameMessage='The locally reviewed proposal changed. Preview again.';
      renderFilenameReview();return;
    }
    if(!confirm('This requests Google-wide, restricted Drive METADATA edit permission, not a per-file grant. '+
      'The app will only rename ONE selected file. The temporary token is never saved. Continue?'))return;
    state.renameBusy=true;
    state.filenameMessage='Waiting for a separate, temporary Google Drive metadata authorization…';
    renderFilenameReview();
    let submitted=false,verified=false;
    try{
      let writeToken=await driveRenameAuthorize();
      try{
        if(!driveRenameSessionMatches(plan,epoch))throw new Error('Account or workspace changed before a rename.');
        const identity=await driveRenameFetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',writeToken);
        if(identity.user?.permissionId!==plan.account)
          throw new Error('Google write grant belongs to another Drive account.');
        const indexed=state.images.find(x=>x.id===plan.fileId&&!x.demo);
        if(!indexed||indexed.name!==plan.oldName||indexed.mime!==plan.mimeType||
           indexed.folder!==plan.folder||indexed.manifestRow!==plan.manifestRow)
          throw new Error('The indexed original filename or Manifest mapping changed.');
        const live=await driveRenameLiveFile(plan.fileId,writeToken);
        const siblings=await driveRenameLiveFolder(plan.folderId,writeToken);
        const guard=driveRename.driveRenameCheck(plan,live,siblings,{baselineVersion:version});
        if(!guard.ok)throw new Error(guard.reason);
        if(!confirm('FINAL CONFIRMATION: Rename ONLY Drive file '+plan.fileId+
          ' from "'+plan.oldName+'" to "'+plan.newName+'"? Google Sheets will NOT be updated.')) {
          state.filenameMessage='Final approval cancelled. No rename was submitted.';
          return;
        }
        // User interaction may have introduced a source collision. Recheck.
        const fresh=await driveRenameLiveFile(plan.fileId,writeToken);
        const freshNames=await driveRenameLiveFolder(plan.folderId,writeToken);
        const finalCheck=driveRename.driveRenameCheck(plan,fresh,freshNames,{baselineVersion:version});
        if(!finalCheck.ok)throw new Error('Drive changed during approval: '+finalCheck.reason);
        if(!driveRenameSessionMatches(plan,epoch)||state.renamePrepared!==prepared||
           state.filenameStaged.size!==1||!state.filenameStaged.has(plan.fileId))
          throw new Error('Account, staged selection or rename preview changed before submission.');
        const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(plan.fileId)+
          '?fields=id,name,mimeType,parents,trashed,version&supportsAllDrives=true';
        submitted=true;
        const result=await driveRenameFetch(url,writeToken,{
          method:'PATCH',payload:driveRename.driveRenamePatch(plan)});
        if(!driveRename.driveRenameVerified(plan,result))
          throw new Error('Drive response did not confirm the exact file and new name.');
        const after=await driveRenameLiveFile(plan.fileId,writeToken);
        if(!driveRename.driveRenameVerified(plan,after))
          throw new Error('Drive read-back differs. Inspect the real file before another action.');
        verified=true;
        if(!driveRenameSessionMatches(plan,epoch))return;
        for(const list of [state.images,state.inventory]){
          const match=list.find(x=>x.id===plan.fileId);
          if(match)match.name=plan.newName;
        }
        let logged=true;
        try{
          const saved=logActivity('drive-rename',{fileId:plan.fileId,count:1,
            driveChange:{fileId:plan.fileId,parentId:plan.folderId,
              beforeName:plan.oldName,afterName:plan.newName}});
          if(!saved)logged=false;
        }catch{logged=false;}
        state.filenameDrafts.delete(plan.fileId);
        state.filenameStaged.delete(plan.fileId);
        state.filenameImportedQueue=state.filenameImportedQueue.filter(x=>x.fileId!==plan.fileId);
        state.renamePrepared=null;
        state.filenameMessage='Verified Drive rename: '+plan.oldName+' → '+plan.newName+
          '. No file contents, parents or Sheet cells changed. Next: Sheet Approvals → Reconcile in Manifest AD. '+
          state.filenameImportedQueue.length+' imported proposals remain.'+
          (logged?'':' WARNING: local audit could not be saved.');
        buildFolderIndex();
      }finally{writeToken='';}
    }catch(error){
      if(epoch===state.authEpoch){
        state.filenameMessage=(submitted?
          'RENAME MAY HAVE HAPPENED. Do not retry without inspecting the real Drive file: ':
          'No rename submitted: ')+(error.message||'Google request was not verified.');
        if(submitted&&!verified){
          state.renamePrepared=null;
          logActivity('drive-rename-unverified',{fileId:plan.fileId,count:1});
        }
      }
    }finally{
      state.renameBusy=false;
      if(state.view==='filename-review')renderFilenameReview();
    }
  }

  // Phase 9B-2 approval desk: the only Google Sheets write route in this UI.
  // All other browsing, thumbnail and sync code remains GET-only.
  function sheetWriteCandidates(){
    if(!state.connected||!state.driveIdentity)return [];
    return state.images.filter(item=>
      sheetApproval.sheetApprovalCandidate(item,state.reviewEdits.get(item.id)));
  }

  // Phase 10D: reconcile ONLY a verified Drive-history filename into the
  // two exact C cells feeding the private Manifest and Search Index.
  // This is independent from Sheet M/N/T review approvals.
  function reconcileCandidates(){
    const ctx=activityContext(),history=state.activityHistory;
    if(!state.connected||!ctx||!history)return [];
    return state.images.filter(x=>!x.demo).flatMap(item=>{
      const parent=state.folderSources.find(x=>x.path===item.folder&&!x.missing);
      const plan=parent&&filenameReconcile.reconcileDraft(history,item,{...ctx,parentId:parent.id});
      return plan?[plan]:[];
    }).slice(0,120);
  }
  async function reconcileReadSheet(plan,token){
    if(!plan||!filenameReconcile.reconcileID(plan.fileId)||
       !Number.isSafeInteger(plan.manifestRow)||!Number.isSafeInteger(plan.indexRow))
      throw new Error('Exact Manifest and Search Index rows are required.');
    const endpoint='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(plan.sheetId)+'/values:batchGet?';
    const displayed=["'Manifest'!C"+plan.manifestRow,"'Manifest'!D"+plan.manifestRow,
      "'Manifest'!AD"+plan.manifestRow,"'Search Index'!C"+plan.indexRow,
      "'Search Index'!K"+plan.indexRow];
    const params=new URLSearchParams({valueRenderOption:'FORMATTED_VALUE'});
    displayed.forEach(range=>params.append('ranges',range));
    const formulaParams=new URLSearchParams({valueRenderOption:'FORMULA'});
    ["'Search Index'!C2","'Search Index'!K2","'Manifest'!AD"+plan.manifestRow]
      .forEach(range=>formulaParams.append('ranges',range));
    const [live,anchors]=await Promise.all([
      sheetWriteFetch(endpoint+params,token),sheetWriteFetch(endpoint+formulaParams,token)
    ]);
    if(!Array.isArray(live.valueRanges)||live.valueRanges.length!==5||
       !Array.isArray(anchors.valueRanges)||anchors.valueRanges.length!==3)
      throw new Error('The two Sheet identities and formula-derived filename could not be read.');
    const values=ranges=>ranges.map(range=>String(range.values?.[0]?.[0]??''));
    const [manifestOriginal,manifestId,manifestCurrent,indexName,indexId]=values(live.valueRanges);
    const [indexFormula,idFormula,currentEntered]=values(anchors.valueRanges);
    const formulaIntact=indexFormula.startsWith('=ARRAYFORMULA(')&&
      indexFormula.includes('Manifest!D2:D')&&
      indexFormula.includes('Manifest!AD2:AD')&&
      indexFormula.includes('Manifest!C2:C')&&
      idFormula.startsWith('=ARRAYFORMULA(')&&idFormula.includes('Manifest!D2:D');
    return {manifestOriginal,manifestId,manifestCurrent,indexName,indexId,
      formulaIntact,currentIsFormula:currentEntered.startsWith('=')};
  }
  async function reconcileTabIDs(token){
    const data=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+
      encodeURIComponent(state.config.sheetId)+'?fields=sheets(properties(sheetId,title))',token);
    const match=title=>(data.sheets||[]).filter(x=>x.properties?.title===title)
      .map(x=>x.properties.sheetId);
    const [manifestId]=match('Manifest'),[indexId]=match('Search Index');
    if(match('Manifest').length!==1||match('Search Index').length!==1||
       !Number.isSafeInteger(manifestId)||!Number.isSafeInteger(indexId)||manifestId===indexId)
      throw new Error('Two distinct verified Manifest and Search Index tabs are required.');
    return {manifestId,indexId};
  }
  function reconcileContextMatches(plan,epoch){
    return epoch===state.authEpoch&&state.connected&&state.view==='sheet-write'&&
      state.driveIdentity===plan.account&&state.config.sheetId===plan.sheetId;
  }
  function renderReconcile(){
    const active=state.connected&&!!state.activityHistory&&!!state.driveIdentity;
    const plans=reconcileCandidates();
    $('reconcileCount').textContent=active?plans.length+' recent verified Drive filenames':'Connect Drive to inspect recent rename history.';
    $('reconcileStatus').textContent=state.reconcileMessage||'Read-only preview first. No automatic Sheet writes.';
    $('reconcileList').innerHTML=!plans.length?
      '<p class="activity-empty">'+(active?'No eligible verified Drive rename history on this device. Stage/rename a file first.':'Connect a Google Drive account and its Sheet.')+'</p>':
      plans.map(plan=>'<article class="activity-entry"><div class="activity-entry-main">'+
        '<span class="activity-entry-type">VERIFIED '+escapeHTML(plan.originKind.toUpperCase())+'</span>'+
        '<h3>'+escapeHTML(plan.oldName)+' → '+escapeHTML(plan.newName)+'</h3>'+
        '<p>'+escapeHTML(plan.folder)+' · Manifest row '+escapeHTML(String(plan.manifestRow))+
        ' · Search Index row '+escapeHTML(String(plan.indexRow))+'</p></div>'+
        '<button type="button" class="btn outline" data-reconcile-preview="'+escapeHTML(plan.fileId)+'" '+
        (state.sheetWriteBusy||state.renameBusy?'disabled':'')+'>Check live filename indexes</button></article>').join('');
    const prepared=state.reconcilePrepared;
    $('reconcilePreview').hidden=!prepared;
    $('reconcileApply').disabled=state.sheetWriteBusy||state.renameBusy||!prepared;
    if(prepared){
      const plan=prepared.plan;
      $('reconcileBefore').textContent=JSON.stringify({
        fileId:plan.fileId,manifestRow:plan.manifestRow,indexRow:plan.indexRow,
        originalFilename:prepared.sheet.manifestOriginal,
        currentFilenameOverride:prepared.sheet.manifestCurrent,
        formulaDerivedIndexName:prepared.sheet.indexName
      },null,2);
      $('reconcileAfter').textContent=JSON.stringify({
        fileId:plan.fileId,verifiedDriveFilename:plan.newName,
        onlyEditedCell:'Manifest!AD'+plan.manifestRow,
        formulaDerivedSearchIndex:'Search Index!C'+plan.indexRow,
        driveVersion:prepared.version
      },null,2);
    }
  }
  async function reconcilePreviewFile(id){
    if(state.sheetWriteBusy||state.renameBusy||!state.connected||!state.activityHistory)return;
    state.reconcilePrepared=null;state.sheetWriteBusy=true;
    state.reconcileMessage='Reading the actual Drive file and both exact Sheet filename rows…';
    renderSheetWrite();
    const epoch=state.authEpoch;
    try{
      const plan=reconcileCandidates().find(x=>x.fileId===id);
      if(!plan)throw new Error('No matching verified Drive history and Sheet indexes are loaded.');
      const [drive,sheet]=await Promise.all([
        driveRenameLiveFile(plan.fileId,state.accessToken),reconcileReadSheet(plan,state.accessToken)
      ]);
      const driveCheck=filenameReconcile.reconcileLiveDrive(plan,drive);
      const sheetCheck=filenameReconcile.reconcileSheetCheck(plan,sheet);
      if(!driveCheck.ok)throw new Error(driveCheck.reason);
      if(!sheetCheck.ok)throw new Error(sheetCheck.reason);
      if(!reconcileContextMatches(plan,epoch))return;
      const latest=reconcileCandidates().find(x=>x.fileId===plan.fileId);
      if(!latest||JSON.stringify(latest)!==JSON.stringify(plan))
        throw new Error('Verified history or index row mapping changed. Start a new preview.');
      state.reconcilePrepared={plan,sheet,version:driveCheck.version};
      state.reconcileMessage='Read-only verification passed. Only Manifest AD would change. Search Index C is formula-derived and remains protected. Review the exact values before permission.';
    }catch(error){
      if(epoch===state.authEpoch)state.reconcileMessage='Cannot reconcile: '+(error.message||'Live verification failed.');
    }finally{
      state.sheetWriteBusy=false;
      if(state.view==='sheet-write')renderSheetWrite();
    }
  }
  async function reconcileApply(){
    const prepared=state.reconcilePrepared;
    if(!prepared||state.sheetWriteBusy||state.renameBusy||!state.connected)return;
    const {plan,version}=prepared,epoch=state.authEpoch;
    if(!reconcileContextMatches(plan,epoch))return;
    const latest=reconcileCandidates().find(x=>x.fileId===plan.fileId);
    if(!latest||JSON.stringify(latest)!==JSON.stringify(plan)){
      state.reconcilePrepared=null;state.reconcileMessage='History or Sheet row mapping changed. Preview again.';
      renderSheetWrite();return;
    }
    if(!confirm('Authorize TEMPORARY Google Sheets edit permission to reconcile ONE previously renamed Drive file? '+
      'Google permission is broader than this one cell, but Image Vault will write ONLY Manifest column AD. Search Index column C is formula-derived and will NOT be written. Continue?'))return;
    state.sheetWriteBusy=true;
    state.reconcileMessage='Waiting for temporary Google Sheets edit authorization…';
    renderSheetWrite();
    let submitted=false,verified=false,writeToken='';
    try{
      writeToken=await sheetWriteAuthorize();
      if(!reconcileContextMatches(plan,epoch)||state.reconcilePrepared!==prepared)
        throw new Error('Account or reconciliation workspace changed before permission.');
      const identity=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{
        method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{Authorization:'Bearer '+writeToken}
      });
      if(!identity.ok||(await identity.json()).user?.permissionId!==plan.account)
        throw new Error('Temporary Sheets write token belongs to a different Google account.');
      const tabIDs=await reconcileTabIDs(writeToken);
      const validate=async()=>{
        if(!reconcileContextMatches(plan,epoch)||state.reconcilePrepared!==prepared||
          JSON.stringify(reconcileCandidates().find(x=>x.fileId===plan.fileId))!==JSON.stringify(plan))
          throw new Error('Verified Drive history or row mapping changed during approval.');
        const [drive,sheet]=await Promise.all([
          driveRenameLiveFile(plan.fileId,writeToken),reconcileReadSheet(plan,writeToken)
        ]);
        const dc=filenameReconcile.reconcileLiveDrive(plan,drive,{baselineVersion:version});
        const sc=filenameReconcile.reconcileSheetCheck(plan,sheet);
        if(!dc.ok)throw new Error(dc.reason);
        if(!sc.ok)throw new Error(sc.reason);
        if(JSON.stringify(sheet)!==JSON.stringify(prepared.sheet))
          throw new Error('Sheet preview values changed after the live comparison.');
      };
      await validate();
      if(!confirm('FINAL CONFIRMATION: For Drive file '+plan.fileId+
        ', write ONLY Manifest!AD'+plan.manifestRow+' (Search Index!C'+plan.indexRow+' updates via its existing formula)'+
        ' from "'+plan.oldName+'" to the verified Drive filename "'+plan.newName+'"? No Drive files will be changed.'))
        throw new Error('Final consent cancelled. Nothing was submitted.');
      await validate();
      const payload=filenameReconcile.reconcileRequests(plan,tabIDs);
      submitted=true;
      const response=await sheetWriteFetch('https://sheets.googleapis.com/v4/spreadsheets/'+
        encodeURIComponent(plan.sheetId)+':batchUpdate',writeToken,{method:'POST',payload});
      if(!Array.isArray(response.replies)||response.replies.length!==1)
        throw new Error('Google did not confirm the one Manifest AD cell update.');
      const [sheet,drive]=await Promise.all([
        reconcileReadSheet(plan,writeToken),driveRenameLiveFile(plan.fileId,writeToken)
      ]);
      if(!filenameReconcile.reconcileVerified(plan,sheet,drive)||
         sheet.manifestOriginal!==prepared.sheet.manifestOriginal||
         String(drive.version)!==version)
        throw new Error('Post-write Sheet or Drive read-back differed. Inspect both tabs manually.');
      verified=true;
      if(!reconcileContextMatches(plan,epoch))return;
      for(const arr of [state.images,state.inventory]){
        const item=arr.find(x=>x.id===plan.fileId);
        if(item){
          item.name=plan.newName;
          item.manifestCurrentName=plan.newName;
        }
      }
      state.reconcilePrepared=null;
      const logged=logActivity('sheet-name-sync',{fileId:plan.fileId,count:1});
      state.reconcileMessage='Verified: Manifest AD now matches Drive and Search Index C recalculated from its original formula. '+
        'No formula cells, other Sheet data, or Drive files were changed.'+
        (logged?'':' WARNING: local history could not be saved.');
      buildFolderIndex();
    }catch(error){
      if(epoch===state.authEpoch){
        state.reconcileMessage=(submitted?
          'SHEET UPDATE MAY HAVE HAPPENED. Inspect Manifest AD, the formula-derived Search Index C, and Drive; do not retry blindly: ':
          'No Sheet update submitted: ')+(error.message||'Unverified Google Sheet response.');
        if(submitted&&!verified){
          state.reconcilePrepared=null;
          logActivity('sheet-name-sync-unverified',{fileId:plan.fileId,count:1});
        }
      }
    }finally{
      writeToken='';
      state.sheetWriteBusy=false;
      if(state.view==='sheet-write')renderSheetWrite();
    }
  }

  function renderSheetWrite(){
    const connected=state.connected&&!!state.driveIdentity;
    const candidates=sheetWriteCandidates();
    const pages=Math.max(1,Math.ceil(candidates.length/12));
    state.sheetWritePage=Math.min(pages,Math.max(1,state.sheetWritePage));
    $('sheetWritePage').textContent=connected?state.sheetWritePage+' / '+pages:'—';
    $('sheetWritePrev').disabled=!connected||state.sheetWriteBusy||state.sheetWritePage<=1;
    $('sheetWriteNext').disabled=!connected||state.sheetWriteBusy||state.sheetWritePage>=pages;
    $('sheetWriteStatus').textContent=!connected?
      'Connect a verified Drive account to prepare locally reviewed items.':
      candidates.length+' eligible local reviews · '+state.sheetWriteStaged.size+
      ' staged. Google Drive files and original Sheet values are still unchanged.';
    $('sheetWriteApplyStatus').textContent=state.sheetWriteMessage;
    $('sheetWriteClear').disabled=state.sheetWriteBusy||!state.sheetWriteStaged.size;
    $('sheetWriteApply').disabled=state.sheetWriteBusy||!connected||!state.sheetWriteStaged.size;
    const shown=candidates.slice((state.sheetWritePage-1)*12,state.sheetWritePage*12);
    $('sheetWriteList').innerHTML=!shown.length?
      '<p class="activity-empty">'+(connected?
        'No eligible local reviews on this page. Open Needs review and approve an item locally first.':
        'Connect your Google account before preparing a Sheet approval.')+'</p>':
      shown.map(item=>{
        const staged=state.sheetWriteStaged.has(item.id);
        return '<article class="activity-entry"><div class="activity-entry-main">'+
          '<span class="activity-entry-type">LOCAL REVIEW · MANIFEST ROW '+escapeHTML(String(item.manifestRow))+'</span>'+
          '<h3>'+escapeHTML(item.name)+'</h3><p>'+escapeHTML(item.folder||'')+'</p>'+
          '<p>'+escapeHTML(item.id)+'</p></div>'+
          '<button class="btn outline" type="button" data-sheet-preview="'+escapeHTML(item.id)+'" '+
          (state.sheetWriteBusy?'disabled':'')+'>'+(staged?'Refresh preview':'Preview Sheet change')+'</button></article>';
      }).join('');
    $('sheetWriteCurrentPreview').hidden=!state.sheetWritePreview;
    if(state.sheetWritePreview){
      const plan=state.sheetWritePreview;
      $('sheetWriteBefore').textContent=JSON.stringify({
        fileId:plan.fileId,row:plan.row,description:plan.before.description,
        tags:plan.before.tags,review:plan.before.review
      },null,2);
      $('sheetWriteAfter').textContent=JSON.stringify({
        fileId:plan.fileId,row:plan.row,description:plan.after.description,
        tags:plan.after.tags,review:plan.after.review
      },null,2);
      $('sheetWriteStage').disabled=state.sheetWriteBusy;
    }
    renderReconcile();
    $('sheetWriteStaged').innerHTML=!state.sheetWriteStaged.size?
      '<p class="activity-empty">No staged changes. Preview a local review to prepare one.</p>':
      [...state.sheetWriteStaged.values()].map(plan=>
        '<article class="activity-entry"><div class="activity-entry-main">'+
        '<span class="activity-entry-type">'+(plan.aiEvidence?'AI · OWNER ATTESTED · ':'EXPLICITLY STAGED · ')+'SHEET ROW '+escapeHTML(String(plan.row))+'</span>'+
        '<h3>'+escapeHTML(plan.name)+'</h3><p>Before: '+escapeHTML(plan.before.description)+' / '+escapeHTML(plan.before.tags)+'</p>'+
        '<p>After: '+escapeHTML(plan.after.description)+' / '+escapeHTML(plan.after.tags)+'</p></div>'+
        '<button class="btn quiet" type="button" data-sheet-remove="'+escapeHTML(plan.fileId)+'" '+
        (state.sheetWriteBusy?'disabled':'')+'>Unstage</button></article>'
      ).join('');
  }
  async function sheetWriteFetch(url,token,{method='GET',payload}={}){
    if(!token||!url.startsWith('https://sheets.googleapis.com/v4/spreadsheets/'))
      throw new Error('Invalid Sheet request or missing separate authorization.');
    const response=await fetch(url,{
      method,mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},
      ...(payload?{body:JSON.stringify(payload)}:{})
    });
    if(!response.ok)throw new Error('Google Sheets API returned HTTP '+response.status+'. Refresh and check permissions before retrying.');
    return response.json();
  }
  async function sheetWriteReadRow(row,token){
    if(!Number.isSafeInteger(row)||row<2||row>100000)
      throw new Error('Invalid Manifest row.');
    const ranges=['Manifest!D'+row,'Manifest!M'+row,'Manifest!N'+row,'Manifest!T'+row];
    const params=new URLSearchParams({valueRenderOption:'FORMULA'});
    ranges.forEach(range=>params.append('ranges',range));
    const url='https://sheets.googleapis.com/v4/spreadsheets/'+
      encodeURIComponent(state.config.sheetId)+'/values:batchGet?'+params;
    const data=await sheetWriteFetch(url,token);
    if(!Array.isArray(data.valueRanges)||data.valueRanges.length!==4)
      throw new Error('Manifest fields could not be read for this review.');
    const values=data.valueRanges.map(range=>String(range.values?.[0]?.[0]??''));
    return {fileId:values[0],description:values[1],tags:values[2],review:values[3]};
  }
  async function sheetWriteManifestID(token){
    const url='https://sheets.googleapis.com/v4/spreadsheets/'+
      encodeURIComponent(state.config.sheetId)+'?fields=sheets(properties(sheetId,title))';
    const data=await sheetWriteFetch(url,token);
    const matches=(data.sheets||[]).filter(x=>x.properties?.title==='Manifest');
    if(matches.length!==1||!Number.isSafeInteger(matches[0].properties.sheetId))
      throw new Error('The configured spreadsheet lacks one unambiguous Manifest tab.');
    return matches[0].properties.sheetId;
  }
  async function sheetWritePreviewItem(id){
    if(state.sheetWriteBusy||!state.connected)return;
    if([...state.sheetWriteStaged.values()].some(p=>p.aiEvidence)){state.sheetWriteMessage='Finish or clear the AI metadata batch before staging ordinary reviews.';renderSheetWrite();return;}
    const item=state.images.find(x=>x.id===id);
    const note=state.reviewEdits.get(id);
    if(!sheetApproval.sheetApprovalCandidate(item,note))return;
    const ctx={account:state.driveIdentity,sheetId:state.config.sheetId};
    const epoch=state.authEpoch;
    state.sheetWritePreview=null;
    state.sheetWriteMessage='Reading the exact live Manifest cells for this file…';
    renderSheetWrite();
    try{
      const live=await sheetWriteReadRow(item.manifestRow,state.accessToken);
      if(epoch!==state.authEpoch||!state.connected||state.config.sheetId!==ctx.sheetId||
        state.driveIdentity!==ctx.account)return;
      const plan=sheetApproval.sheetApprovalDraft(item,note,live,ctx);
      state.sheetWritePreview=plan;
      state.sheetWriteMessage='Live row confirmed. Inspect the full before-and-after values before staging.';
    }catch(error){state.sheetWriteMessage='Cannot prepare review: '+error.message;}
    renderSheetWrite();
  }
  function sheetWriteStagePreview(){
    const plan=state.sheetWritePreview;
    if(!plan||!state.connected||state.sheetWriteBusy)return;
    if([...state.sheetWriteStaged.values()].some(p=>p.aiEvidence)){state.sheetWriteMessage='Finish or clear the AI metadata batch first.';renderSheetWrite();return;}
    const note=state.reviewEdits.get(plan.fileId);
    const guard=sheetApproval.sheetApprovalCheck(plan,plan.before,note,{
      account:state.driveIdentity,sheetId:state.config.sheetId});
    if(!guard.ok){state.sheetWriteMessage=guard.reason;state.sheetWritePreview=null;renderSheetWrite();return;}
    if(state.sheetWriteStaged.size>=sheetApproval.SHEET_APPROVAL_LIMIT&&!state.sheetWriteStaged.has(plan.fileId)){
      state.sheetWriteMessage='At most 10 reviews per approval batch.';renderSheetWrite();return;
    }
    state.sheetWriteStaged.set(plan.fileId,plan);
    state.sheetWritePreview=null;
    state.sheetWriteMessage='Staged locally. No Google Sheet cells changed.';
    renderSheetWrite();
  }
  async function sheetWriteAuthorize(credentialPrefix='sheetWriteDesktop'){
    if(!['sheetWriteDesktop','smartSheetDesktop','catalogSheetDesktop'].includes(credentialPrefix))
      throw new Error('Invalid Sheet authorization form.');
    if(IN_NATIVE_DESKTOP){
      const clientId=$(credentialPrefix+'Client').value.trim();
      const clientSecret=$(credentialPrefix+'Secret').value;
      $(credentialPrefix+'Secret').value='';
      const start=await desktopAuthPost('write-start',{
        sheetId:state.config.sheetId,clientId,clientSecret
      });
      const flow=String(start.flowId||'');
      if(!flow)throw new Error('Desktop Google consent session could not start.');
      sheetWriteFlowId=flow;
      const epoch=state.authEpoch;
      try{
        for(let i=0;i<150;i++){
          if(epoch!==state.authEpoch)throw new Error('Connection changed during authorization.');
          await desktopAuthPause(1100);
          const result=await desktopAuthPost('poll',{flowId:flow});
          if(result.status==='pending'||result.status==='exchanging')continue;
          if(result.status==='error')throw new Error(result.message||'Sheet authorization was declined.');
          if(result.status==='ready'&&result.writeScope===true&&typeof result.accessToken==='string')
            return result.accessToken;
          throw new Error('Google did not return an approved Sheet-write grant.');
        }
        throw new Error('Sheet write authorization timed out.');
      }finally{
        if(sheetWriteFlowId===flow)sheetWriteFlowId='';
        await desktopAuthPost('cancel',{flowId:flow}).catch(()=>{});
      }
    }
    if(!window.google?.accounts?.oauth2||!state.config.clientId)
      throw new Error('Connect your browser Google OAuth client before requesting Sheet write permission.');
    return new Promise((resolve,reject)=>{
      try{
        const client=google.accounts.oauth2.initTokenClient({
          client_id:state.config.clientId,
          scope:SHEET_WRITE_SCOPE+' https://www.googleapis.com/auth/drive.readonly',
          callback:result=>{
            if(!result?.access_token){reject(new Error('Google denied Sheet write permission.'));return;}
            const scopes=String(result.scope||'').split(/\s+/);
            if(!scopes.includes(SHEET_WRITE_SCOPE)||!scopes.includes('https://www.googleapis.com/auth/drive.readonly')){
              reject(new Error('Required temporary write and identity scopes were not granted.'));return;
            }
            resolve(result.access_token);
          },
          error_callback:()=>reject(new Error('Google Sheet write authorization was cancelled.'))
        });
        client.requestAccessToken({prompt:'consent'});
      }catch(error){reject(error);}
    });
  }
  async function sheetWriteApply(lockedAI=false){
    const plans=[...state.sheetWriteStaged.values()];
    if(state.sheetWriteBusy||!state.connected||!state.driveIdentity||
      !plans.length||plans.length>sheetApproval.SHEET_APPROVAL_LIMIT)return;
    const ctx={account:state.driveIdentity,sheetId:state.config.sheetId};
    const ai=plans.some(p=>p.aiEvidence);
    if(ai&&(state.renameBusy||state.smartBusy)){state.sheetWriteMessage='Finish the active rename operation first.';renderSheetWrite();return;}
    if(ai&&!plans.every(p=>p.aiEvidence)){state.sheetWriteMessage='AI and ordinary metadata batches must remain separate.';renderSheetWrite();return;}
    if(ai&&!lockedAI){
      try{
        if(!navigator.locks?.request)throw Error('Local locking required for AI metadata approval.');
        await navigator.locks.request('jack-vault-ai-inspection',{ifAvailable:true,mode:'exclusive'},async lock=>{if(!lock)throw Error('Another AI operation is running.');await sheetWriteApply(true);});
      }catch(e){state.sheetWriteMessage=e.message;renderSheetWrite();}return;
    }
    if(!confirm('Authorize a TEMPORARY Google Sheets edit grant for '+plans.length+
      ' explicitly staged review(s)? Google grants access to Sheets broadly, but Image Vault will write ONLY Manifest columns M, N and T in the configured inventory after another confirmation.'))return;
    const epoch=state.authEpoch;
    state.sheetWriteBusy=true;
    state.sheetWriteMessage='Waiting for separate Google Sheets edit authorization…';
    renderSheetWrite();
    let submitted=false,receipt=null;
    try{
      if(ai){aiMetadataReady(ctx,plans);for(const plan of plans)aiMetadataCheckPlan(plan,ctx,epoch);}
      // A verified approval gets a separate, bounded undo record for EACH
      // exact Manifest row. Reject unsafe/oversized snapshots before any POST.
      const undoSnapshots=plans.map(plan=>sheetApproval.sheetUndoSnapshot(plan));
      const writeToken=await sheetWriteAuthorize();
      if(epoch!==state.authEpoch||!state.connected||state.driveIdentity!==ctx.account||
        state.config.sheetId!==ctx.sheetId||state.view!=='sheet-write')
        throw new Error('Connection or workspace changed before approval. No write was sent.');
      const identityResponse=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{
        method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{Authorization:'Bearer '+writeToken}
      });
      if(!identityResponse.ok)throw new Error('Could not verify the Google account holding the temporary write token.');
      const identity=await identityResponse.json();
      if(identity.user?.permissionId!==ctx.account)
        throw new Error('Write authorization belongs to a different Google account. No changes were sent.');
      const tabID=await sheetWriteManifestID(writeToken);
      state.sheetWriteMessage='Checking exact Drive IDs and live Sheet values before writing…';
      renderSheetWrite();
      for(const plan of plans){
        const item=state.images.find(x=>x.id===plan.fileId);
        if(!item||item.manifestRow!==plan.row)
          throw new Error('Manifest row mapping changed for '+plan.name+'. Re-stage from the live inventory.');
        const live=ai?(await aiMetadataReadExactRows([plan.row],tabID,ctx,writeToken))[0]:await sheetWriteReadRow(plan.row,writeToken);
        const note=ai?await aiMetadataCheckLive(plan,live,ctx,epoch):state.reviewEdits.get(plan.fileId);
        const result=sheetApproval.sheetApprovalCheck(plan,live,note,ctx);
        if(!result.ok)throw new Error(plan.name+': '+result.reason);
      }
      if(epoch!==state.authEpoch||!state.connected||state.view!=='sheet-write')
        throw new Error('Approval context changed. No write was sent.');
      if(!confirm('Final confirmation: write '+plans.length+' exact review(s) into Manifest M/N/T of Sheet '+
        ctx.sheetId+'? These Google Sheet edits are NOT reversed by app rollback.'))throw new Error('Final approval cancelled. Nothing was written.');
      // Confirmation can remain open while another collaborator edits. Re-read
      // once more immediately before submitting. Sheets has no atomic CAS.
      for(const plan of plans){
        const live=ai?(await aiMetadataReadExactRows([plan.row],tabID,ctx,writeToken))[0]:await sheetWriteReadRow(plan.row,writeToken);
        const note=ai?await aiMetadataCheckLive(plan,live,ctx,epoch):state.reviewEdits.get(plan.fileId);
        const check=sheetApproval.sheetApprovalCheck(plan,live,note,ctx);
        if(!check.ok)throw new Error('Changed during confirmation: '+plan.name+' · '+check.reason);
      }
      if(epoch!==state.authEpoch||!state.connected||state.driveIdentity!==ctx.account||
         state.config.sheetId!==ctx.sheetId)throw new Error('Connection changed after confirmation.');
      const update=ai?aiMetadataRequests(plans,tabID,sheetApproval):sheetApproval.sheetApprovalRequests(plans,tabID);
      if(ai){
        for(const plan of plans)aiMetadataCheckPlan(plan,ctx,epoch);
        receipt={id:crypto.randomUUID(),status:'pending',at:Date.now(),tabID,changes:undoSnapshots};
        aiMetadataStoreReceipts(ctx,[...aiMetadataReady(ctx,plans),receipt]);
      }
      const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(ctx.sheetId)+':batchUpdate';
      // Once a request leaves this app, even a network error cannot prove the
      // server did not commit. Never automatically retry an uncertain batch.
      submitted=true;
      const result=await sheetWriteFetch(url,writeToken,{method:'POST',payload:update});
      if(!Array.isArray(result.replies)||result.replies.length!==update.requests.length)
        throw new Error('Google did not confirm all update requests; inspect the Sheet before retrying.');
      const exactReadback=ai?await aiMetadataReadExactRows(plans.map(p=>p.row),tabID,ctx,writeToken):null;
      for(const [index,plan] of plans.entries()){
        const live=ai?exactReadback[index]:await sheetWriteReadRow(plan.row,writeToken);
        if(live.fileId!==plan.fileId||
          live.description!==plan.after.description||
          live.tags!==plan.after.tags||live.review!==plan.after.review)
          throw new Error('Read-back verification differed for '+plan.name+'. Inspect the live Manifest before retrying.');
      }
      if(epoch!==state.authEpoch||!state.connected||state.driveIdentity!==ctx.account||state.config.sheetId!==ctx.sheetId)return;
      for(const plan of plans){
        for(const arr of [state.images,state.inventory]){
          const item=arr.find(x=>x.id===plan.fileId);
          if(item){item.description=plan.after.description;item.tags=plan.after.tags;item.review=plan.after.review;}
        }
        state.sheetWriteStaged.delete(plan.fileId);
      }
      let recorded=0;
      for(let i=0;i<plans.length;i++){
        const plan=plans[i];
        if(logActivity('sheet-write',{fileId:plan.fileId,count:1,sheetChange:undoSnapshots[i]}))recorded++;
      }
      if(ai){
        aiMetadataStoreReceipts(ctx,aiMetadataReceipts(ctx).map(r=>r.id===receipt.id?{...r,status:'verified'}:r));
      }
      state.sheetWritePreview=null;
      state.sheetWriteMessage='Verified '+plans.length+' approved review(s) in the live Manifest. '+
        (recorded===plans.length?'Each row has a private, conflict-checked Sheet undo record.':
         'WARNING: '+(plans.length-recorded)+' undo record(s) could not be saved locally. Export your data before closing.')+
        ' Drive originals remain untouched.';
      updateReviewCounts();
    }catch(error){
      if(epoch===state.authEpoch){
        state.sheetWriteMessage=(submitted?
          'WRITE MAY HAVE OCCURRED; verification incomplete. Inspect the live Manifest before attempting any retry: ':
          'Nothing was submitted by this attempt: ')+(error.message||'Unexpected error');
        if(submitted)logActivity('sheet-write-unverified',{count:plans.length});
      }
    }finally{
      state.sheetWriteBusy=false;
      if(state.view==='sheet-write')renderSheetWrite();
    }
  }
  function activityTitle(kind){
    return {
      'inventory':'Read-only inventory loaded',
      'review-save':'Local review saved',
      'review-reset':'Local review reset',
      'review-import':'Visual review batch imported',
      'review-backup':'Private review backup imported',
      'rename-plan':'Unapplied rename plan exported',
      'rename-clear':'Rename staging cleared',
      'undo-review':'Local review change reversed',
      'sheet-write':'Approved Sheet reviews verified',
      'sheet-undo':'Approved Sheet review restored',
      'sheet-undo-unverified':'Sheet undo outcome requires manual check',
      'drive-rename':'Drive filename changed and verified',
      'drive-rename-unverified':'Drive rename outcome requires manual check',
      'drive-undo':'Original Drive filename restored and verified',
      'drive-undo-unverified':'Drive rename undo requires manual inspection',
      'sheet-name-sync':'Both Sheet filename indexes verified against Drive',
      'sheet-name-sync-unverified':'Sheet filename reconciliation requires manual inspection',
      'sheet-write-unverified':'Sheet write requires manual verification'
    }[kind]||'Local activity';
  }
  function renderActivity(){
    const active=state.connected&&!!state.activityHistory;
    const history=state.activityHistory||activityLedger.activityEmpty('offline','offline');
    const page=activityLedger.activityPage(history,{
      filter:state.activityFilter,query:state.activityQuery,page:state.activityPage,pageSize:12
    });
    state.activityPage=page.page;
    const ctx=activityContext();
    const currentUndo=state.sheetUndoPreview;
    const driveUndo=state.driveUndoPreview;
    $('activityDriveUndoPanel').hidden=!driveUndo;
    $('activityDriveUndoStatus').textContent=state.driveUndoMessage;
    $('activityDriveUndoApply').disabled=state.renameBusy||state.sheetWriteBusy||!active||!driveUndo;
    if(driveUndo){
      const plan=driveUndo.plan;
      $('activityDriveUndoApplied').textContent=JSON.stringify({fileId:plan.fileId,name:plan.oldName,folder:plan.folder,version:driveUndo.version},null,2);
      $('activityDriveUndoOriginal').textContent=JSON.stringify({fileId:plan.fileId,name:plan.newName,folder:plan.folder},null,2);
    }
    $('activitySheetUndoPanel').hidden=!currentUndo;
    $('activitySheetUndoStatus').textContent=state.sheetUndoMessage;
    $('activitySheetUndoApply').disabled=state.sheetWriteBusy||!active||!currentUndo;
    if(currentUndo){
      const change=currentUndo.change;
      $('activitySheetUndoApplied').textContent=JSON.stringify({
        fileId:change.fileId,row:change.row,...change.after
      },null,2);
      $('activitySheetUndoOriginal').textContent=JSON.stringify({
        fileId:change.fileId,row:change.row,...change.before
      },null,2);
    }
    const undoable=active?history.items.filter(entry=>activityLedger.activityCanUndo(
      entry,state.reviewEdits.get(entry.fileId)||null,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      }).ok).length:0;
    $('activityTotal').textContent=active?format(history.items.length):'—';
    $('activityUndoable').textContent=active?format(undoable):'—';
    const driveUndoable=active?history.items.filter(entry=>activityLedger.activityCanUndoDrive(
      entry,history,{...ctx,entryAccount:history.account,entrySheetId:history.sheetId}
    ).ok).length:0;
    $('activityDriveUndoable').textContent=active?format(driveUndoable):'—';
    $('activityFilter').value=state.activityFilter;
    $('activityQuery').value=state.activityQuery;
    $('activityExport').disabled=!active||!history.items.length;
    $('activityClear').disabled=state.sheetWriteBusy||state.renameBusy||!state.connected||!activityStorageKey();
    $('activityPrev').disabled=!active||page.page<=1;
    $('activityNext').disabled=!active||page.page>=page.pages;
    $('activityPage').textContent=active?page.page+' / '+page.pages:'—';
    $('activityStatus').textContent=!state.connected?
      'Connect Drive to see private activity on this device.':
      state.activityError?state.activityError:
      !active?'History is not available for this account.':
      page.count+' matching activities · '+history.items.length+' recorded locally. '+
        (history.items.some(e=>['drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified'].includes(e.kind))?
          'Drive filename operations are recorded in this private history.':
          history.items.some(e=>['sheet-write','sheet-write-unverified'].includes(e.kind))?
          'Approved Sheet edits are recorded here. Drive originals remain unchanged.':
          'Nothing has been written to Google Drive or Sheets.');
    if(!active){
      $('activityList').innerHTML='<p class="activity-empty">No account-specific activity available. Your local review notes remain untouched.</p>';
      return;
    }
    if(!page.items.length){
      $('activityList').innerHTML='<p class="activity-empty">No activity matches this filter yet. Saving a local review or exporting a rename plan will appear here.</p>';
      return;
    }
    const byId=new Map(state.images.filter(item=>!item.demo).map(item=>[item.id,item]));
    $('activityList').innerHTML=page.items.map(entry=>{
      const current=state.reviewEdits.get(entry.fileId)||null;
      const guard=activityLedger.activityCanUndo(entry,current,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      });
      const remoteGuard=activityLedger.activityCanUndoSheet(entry,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      });
      const driveGuard=activityLedger.activityCanUndoDrive(entry,history,{
        ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
      });
      const media=byId.get(entry.fileId);
      const label=media?media.name:(entry.fileId?'Media not in current inventory':'');
      const type=['review-save','review-reset','undo-review'].includes(entry.kind)?'LOCAL REVIEW':
        ['review-import','review-backup'].includes(entry.kind)?'REVIEW IMPORT':
        ['rename-plan','rename-clear'].includes(entry.kind)?'FILENAME PLANNING':
        ['sheet-write','sheet-write-unverified','sheet-undo','sheet-undo-unverified'].includes(entry.kind)?'SHEET APPROVAL':
        ['sheet-name-sync','sheet-name-sync-unverified'].includes(entry.kind)?'SHEET FILENAME':
        ['drive-rename','drive-rename-unverified','drive-undo','drive-undo-unverified'].includes(entry.kind)?'DRIVE FILENAME':'INVENTORY READ';
      const count=entry.count>1?' · '+entry.count+' records':'';
      const date=new Date(entry.at).toLocaleString();
      const status=entry.status==='undone'?' · already undone':
        !guard.ok&&['review-save','review-reset'].includes(entry.kind)?
          ' · undo unavailable if newer edits exist':'';
      return '<article class="activity-entry" data-activity-id="'+escapeHTML(entry.id)+'">'+
        '<div class="activity-entry-main"><span class="activity-entry-type">'+escapeHTML(type)+'</span>'+
        '<h3>'+escapeHTML(activityTitle(entry.kind))+'</h3>'+
        '<p>'+escapeHTML(date+count+status)+'</p>'+
        (label?'<p>'+escapeHTML(label)+'</p>':'')+
        '</div>'+
        (guard.ok?'<button class="btn outline" type="button" data-activity-undo="'+escapeHTML(entry.id)+'">Undo local review</button>':'')+
        (remoteGuard.ok?'<button class="btn outline" type="button" data-sheet-undo-preview="'+escapeHTML(entry.id)+'">Preview Sheet undo</button>':'')+
        (driveGuard.ok?'<button class="btn outline" type="button" data-drive-undo-preview="'+escapeHTML(entry.id)+'">Preview Drive rename undo</button>':'')+
        '</article>';
    }).join('');
  }

  function driveUndoSessionMatches(plan,epoch){
    return epoch===state.authEpoch&&state.connected&&state.driveIdentity===plan.account&&
      state.config.sheetId===plan.sheetId&&state.view==='activity';
  }
  function driveUndoHistoryPlan(entry,ctx){
    const item=state.images.find(x=>!x.demo&&x.id===entry?.fileId);
    const parent=state.folderSources.find(f=>f.path===item?.folder&&!f.missing);
    if(!item||!parent||!driveRename.driveRenameID(parent.id))
      throw new Error('Indexed media or its verified parent folder is missing. Run Verify Drive folders.');
    return driveRename.driveRenameUndoPlan(entry,item,{...ctx,folderId:parent.id});
  }
  async function driveUndoPreviewEntry(id){
    if(state.renameBusy||state.sheetWriteBusy||!state.connected||!state.activityHistory)return;
    const ctx=activityContext(),history=state.activityHistory,epoch=state.authEpoch;
    const entry=history.items.find(e=>e.id===id);
    const allowed=activityLedger.activityCanUndoDrive(entry,history,{
      ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
    });
    state.driveUndoPreview=null;
    if(!allowed.ok){state.driveUndoMessage='Undo blocked: '+allowed.reason;renderActivity();return;}
    state.renameBusy=true;
    state.driveUndoMessage='Read-only preflight: checking this exact Drive file, version and every sibling filename…';
    renderActivity();
    try{
      const plan=driveUndoHistoryPlan(entry,ctx);
      const live=await driveRenameLiveFile(plan.fileId,state.accessToken);
      const siblings=await driveRenameLiveFolder(plan.folderId,state.accessToken);
      const check=driveRename.driveRenameCheck(plan,live,siblings);
      if(!check.ok)throw new Error(check.reason);
      if(!driveUndoSessionMatches(plan,epoch))return;
      const current=state.activityHistory?.items.find(e=>e.id===id);
      if(current!==entry||!activityLedger.activityCanUndoDrive(current,state.activityHistory,{
        ...ctx,entryAccount:state.activityHistory.account,entrySheetId:state.activityHistory.sheetId
      }).ok)throw new Error('The verified rename history changed. Preview again.');
      state.driveUndoPreview={activityId:id,entry,plan,version:check.version};
      state.driveUndoMessage='Live Drive check passed. Only this one original filename can be restored, with separate permission and two confirmations. Nothing has been submitted.';
    }catch(error){
      if(epoch===state.authEpoch)state.driveUndoMessage='Undo blocked: '+(error.message||'Cannot verify current Drive metadata.');
    }finally{
      state.renameBusy=false;
      if(state.view==='activity')renderActivity();
    }
  }
  async function driveUndoApply(){
    const preview=state.driveUndoPreview;
    if(!preview||state.renameBusy||state.sheetWriteBusy||!state.connected)return;
    const {entry,plan,version}=preview,ctx=activityContext(),epoch=state.authEpoch;
    if(!ctx||!driveUndoSessionMatches(plan,epoch))return;
    const history=state.activityHistory;
    if(history?.items.find(e=>e.id===preview.activityId)!==entry||
       !activityLedger.activityCanUndoDrive(entry,history,{
         ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
       }).ok){
      state.driveUndoPreview=null;state.driveUndoMessage='Rename history changed. Start a new read-only preview.';
      renderActivity();return;
    }
    if(!confirm('Restoring ONE Drive filename requests a TEMPORARY, restricted account-wide Drive METADATA permission. '+
      'The edit token is never saved. Continue to Google consent?'))return;
    state.renameBusy=true;
    state.driveUndoMessage='Waiting for independent, temporary Drive metadata authorization…';
    renderActivity();
    let submitted=false,verified=false,writeToken='';
    try{
      writeToken=await driveRenameAuthorize('activityDriveUndoDesktop');
      if(!driveUndoSessionMatches(plan,epoch)||state.driveUndoPreview!==preview)
        throw new Error('Account or undo preview changed before authorization.');
      const identity=await driveRenameFetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',writeToken);
      if(identity.user?.permissionId!==ctx.account)
        throw new Error('The temporary write grant belongs to another Drive account.');
      const latest=state.activityHistory?.items.find(e=>e.id===preview.activityId);
      const latestHistory=state.activityHistory;
      if(latest!==entry||!activityLedger.activityCanUndoDrive(latest,latestHistory,{
        ...ctx,entryAccount:latestHistory.account,entrySheetId:latestHistory.sheetId
      }).ok||JSON.stringify(driveUndoHistoryPlan(entry,ctx))!==JSON.stringify(plan))
        throw new Error('History, indexed media or folder changed before undo.');
      const live=await driveRenameLiveFile(plan.fileId,writeToken);
      const siblings=await driveRenameLiveFolder(plan.folderId,writeToken);
      const check=driveRename.driveRenameCheck(plan,live,siblings,{baselineVersion:version});
      if(!check.ok)throw new Error(check.reason);
      if(!confirm('FINAL CONFIRMATION: Restore ONLY Drive file '+plan.fileId+
        ' from "'+plan.oldName+'" to its recorded original "'+plan.newName+
        '"? The Sheet and file contents will NOT be changed.')) {
        state.driveUndoMessage='Final confirmation cancelled. No undo was submitted.';
        return;
      }
      const fresh=await driveRenameLiveFile(plan.fileId,writeToken);
      const names=await driveRenameLiveFolder(plan.folderId,writeToken);
      const guard=driveRename.driveRenameCheck(plan,fresh,names,{baselineVersion:version});
      if(!guard.ok)throw new Error('Drive changed during confirmation: '+guard.reason);
      if(!driveUndoSessionMatches(plan,epoch)||state.driveUndoPreview!==preview||
         state.activityHistory?.items.find(e=>e.id===preview.activityId)!==entry||
         !activityLedger.activityCanUndoDrive(entry,state.activityHistory,{
           ...ctx,entryAccount:state.activityHistory.account,entrySheetId:state.activityHistory.sheetId
         }).ok||JSON.stringify(driveUndoHistoryPlan(entry,ctx))!==JSON.stringify(plan))
        throw new Error('Account, history or folder changed before submission.');
      const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(plan.fileId)+
        '?fields=id,name,mimeType,parents,trashed,version&supportsAllDrives=true';
      submitted=true;
      const response=await driveRenameFetch(url,writeToken,{
        method:'PATCH',payload:driveRename.driveRenamePatch(plan)});
      if(!driveRename.driveRenameVerified(plan,response))
        throw new Error('Google did not confirm the exact restored filename.');
      const after=await driveRenameLiveFile(plan.fileId,writeToken);
      if(!driveRename.driveRenameVerified(plan,after))
        throw new Error('Drive read-back does not match the original filename. Inspect the actual file.');
      verified=true;
      if(!driveUndoSessionMatches(plan,epoch))return;
      for(const list of [state.images,state.inventory]){
        const item=list.find(x=>x.id===plan.fileId);
        if(item)item.name=plan.newName;
      }
      let journalSaved=true;
      try{
        const marked=activityLedger.activityMarkDriveUndone(state.activityHistory,preview.activityId,ctx);
        const event={id:crypto.randomUUID(),at:Date.now(),kind:'drive-undo',
          status:'complete',fileId:plan.fileId,count:1};
        storeActivityHistory(activityLedger.activityAppend(marked,event,ctx));
      }catch{journalSaved=false;}
      state.driveUndoPreview=null;
      state.driveUndoMessage='Verified: original filename restored for ONE Drive file. No folder, contents or Sheet cells changed. '+
        'Reindex your Sheet separately if its filename is stale.'+
        (journalSaved?'':' WARNING: this device could not save the undo history; inspect and export it.');
      buildFolderIndex();
    }catch(error){
      if(epoch===state.authEpoch){
        state.driveUndoMessage=(submitted?
          'UNDO MAY HAVE HAPPENED. Inspect the real Drive file; do not retry blindly: ':
          'No undo submitted: ')+(error.message||'Google Drive metadata could not be verified.');
        if(submitted&&!verified){
          state.driveUndoPreview=null;
          logActivity('drive-undo-unverified',{fileId:plan.fileId,count:1});
        }
      }
    }finally{
      writeToken='';
      state.renameBusy=false;
      if(state.view==='activity')renderActivity();
    }
  }

  // Remote Manifest undo is a separate, explicit, row-at-a-time operation.
  // Old aggregate-only activity events have no snapshots and are NOT undoable.
  async function sheetUndoPreviewEntry(id){
    if(state.sheetWriteBusy||!state.connected||!state.activityHistory)return;
    const ctx=activityContext(),history=state.activityHistory;
    const entry=history.items.find(e=>e.id===id);
    const allowed=activityLedger.activityCanUndoSheet(entry,{
      ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
    });
    state.sheetUndoPreview=null;
    if(!allowed.ok){state.sheetUndoMessage=allowed.reason;renderActivity();return;}
    const change=entry.sheetChange;
    const item=state.images.find(x=>!x.demo&&x.id===change.fileId);
    if(!item||item.manifestRow!==change.row){
      state.sheetUndoMessage='The indexed Manifest row mapping changed. Restore is blocked.';
      renderActivity();return;
    }
    const epoch=state.authEpoch;
    state.sheetUndoMessage='Read-only preflight: checking exact current Manifest values…';
    renderActivity();
    try{
      const live=await sheetWriteReadRow(change.row,state.accessToken);
      if(epoch!==state.authEpoch||!state.connected||state.driveIdentity!==ctx.account||
         state.config.sheetId!==ctx.sheetId)return;
      const check=sheetApproval.sheetUndoCheck(change,live);
      if(!check.ok)throw new Error(check.reason);
      state.sheetUndoPreview={activityId:id,change,account:ctx.account,sheetId:ctx.sheetId};
      state.sheetUndoMessage='This individual row still matches the verified approval. '+
        'Preview the exact original values. No Sheet changes have been submitted.';
    }catch(error){
      state.sheetUndoMessage='Undo blocked: '+(error.message||'Cannot verify the live Manifest row.');
    }
    renderActivity();
  }
  async function sheetUndoApply(){
    const preview=state.sheetUndoPreview;
    if(!preview||state.sheetWriteBusy||!state.connected||state.view!=='activity')return;
    const ctx=activityContext(),epoch=state.authEpoch;
    if(!ctx||ctx.account!==preview.account||ctx.sheetId!==preview.sheetId)return;
    const entry=state.activityHistory?.items.find(e=>e.id===preview.activityId);
    const current=activityLedger.activityCanUndoSheet(entry,{
      ...ctx,entryAccount:state.activityHistory.account,entrySheetId:state.activityHistory.sheetId
    });
    if(!current.ok||entry.sheetChange!==preview.change){
      state.sheetUndoPreview=null;state.sheetUndoMessage='Undo record changed. Preview the live row again.';
      renderActivity();return;
    }
    if(!confirm('Request a TEMPORARY Google Sheets edit grant to restore the previous values of ONE verified Manifest row? '+
      'This is a real Sheet write, not an app-version rollback. Other rows will remain unchanged.'))return;
    state.sheetWriteBusy=true;
    state.sheetUndoMessage='Waiting for separate Google Sheets edit authorization…';
    renderActivity();
    let submitted=false,verified=false;
    const change=preview.change;
    try{
      const writeToken=await sheetWriteAuthorize();
      if(epoch!==state.authEpoch||!state.connected||state.view!=='activity'||
        state.driveIdentity!==ctx.account||state.config.sheetId!==ctx.sheetId)
        throw new Error('The account or workspace changed before undo. No write was submitted.');
      const identity=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId)',{
        method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{Authorization:'Bearer '+writeToken}
      });
      if(!identity.ok||(await identity.json()).user?.permissionId!==ctx.account)
        throw new Error('The temporary write token does not match this Drive account.');
      const item=state.images.find(x=>!x.demo&&x.id===change.fileId);
      if(!item||item.manifestRow!==change.row)
        throw new Error('The source Manifest row mapping changed.');
      const latest=state.activityHistory?.items.find(e=>e.id===preview.activityId);
      const eligible=activityLedger.activityCanUndoSheet(latest,{
        ...ctx,entryAccount:state.activityHistory.account,entrySheetId:state.activityHistory.sheetId
      });
      if(!eligible.ok||latest.sheetChange!==change)
        throw new Error('The verified approval history changed. Preview again.');
      const tabID=await sheetWriteManifestID(writeToken);
      const live=await sheetWriteReadRow(change.row,writeToken);
      const check=sheetApproval.sheetUndoCheck(change,live);
      if(!check.ok)throw new Error(check.reason);
      if(!confirm('FINAL CONFIRMATION: restore original Manifest M/N/T values for Drive ID '+
        change.fileId+' on row '+change.row+'? Concurrent Sheet edits cannot be prevented atomically.'))
        throw new Error('Final confirmation cancelled. No undo was submitted.');
      // Re-read after the user confirmation to limit, not eliminate, TOCTOU.
      const fresh=await sheetWriteReadRow(change.row,writeToken);
      const guard=sheetApproval.sheetUndoCheck(change,fresh);
      if(!guard.ok)throw new Error('Changed during confirmation: '+guard.reason);
      if(epoch!==state.authEpoch||!state.connected||state.view!=='activity'||
        state.driveIdentity!==ctx.account||state.config.sheetId!==ctx.sheetId)
        throw new Error('Account or workspace changed after confirmation.');
      const payload=sheetApproval.sheetUndoRequests(change,tabID);
      const url='https://sheets.googleapis.com/v4/spreadsheets/'+
        encodeURIComponent(ctx.sheetId)+':batchUpdate';
      // Once submitted, an ambiguous API response is NOT safe to auto-retry.
      submitted=true;
      const result=await sheetWriteFetch(url,writeToken,{method:'POST',payload});
      if(!Array.isArray(result.replies)||result.replies.length!==payload.requests.length)
        throw new Error('Google did not confirm all three updated cells.');
      const applied=await sheetWriteReadRow(change.row,writeToken);
      if(applied.fileId!==change.fileId||
        ['description','tags','review'].some(k=>applied[k]!==change.before[k]))
        throw new Error('The read-back differs from the original values. Inspect the Sheet manually.');
      verified=true;
      if(epoch!==state.authEpoch||!state.connected)return;
      for(const arr of [state.images,state.inventory]){
        const item=arr.find(x=>x.id===change.fileId);
        if(item){
          item.description=change.before.description;
          item.tags=change.before.tags;
          item.review=change.before.review;
        }
      }
      let journalSaved=true;
      try{
        const history=state.activityHistory;
        const marked=activityLedger.activityMarkSheetUndone(history,preview.activityId,ctx);
        const event={id:crypto.randomUUID(),at:Date.now(),kind:'sheet-undo',
          status:'complete',fileId:change.fileId,count:1};
        storeActivityHistory(activityLedger.activityAppend(marked,event,ctx));
      }catch{journalSaved=false;}
      state.sheetUndoPreview=null;
      state.sheetUndoMessage=journalSaved?
        'Verified: original Manifest M/N/T values restored for this one row. Other rows and Drive originals unchanged.':
        'Manifest undo was verified, but this device could not save the undo history. Check or export your activity data.';
      updateReviewCounts();
    }catch(error){
      if(epoch===state.authEpoch){
        state.sheetUndoMessage=(submitted?
          'UNDO MAY HAVE OCCURRED; read-back was incomplete. Inspect the live Manifest; do not retry blindly: ':
          'Nothing was submitted by this attempt: ')+(error.message||'Unexpected error.');
        if(submitted&&!verified){
          state.sheetUndoPreview=null; // Force a new read-only preview; never retry a submitted request.
          logActivity('sheet-undo-unverified',{fileId:change.fileId,count:1});
        }
      }
    }finally{
      state.sheetWriteBusy=false;
      if(state.view==='activity')renderActivity();
    }
  }
  function undoActivityReview(id){
    if(!state.connected||!state.activityHistory)return;
    const ctx=activityContext(),history=state.activityHistory;
    const entry=history.items.find(event=>event.id===id);
    const current=entry?state.reviewEdits.get(entry.fileId)||null:null;
    const guard=activityLedger.activityCanUndo(entry,current,{
      ...ctx,entryAccount:history.account,entrySheetId:history.sheetId
    });
    if(!guard.ok){
      $('activityStatus').textContent=guard.reason;
      renderActivity();
      return;
    }
    if(!confirm('Undo this LOCAL review edit on this device? Only the previous personal review note will be restored. Google Drive files, Sheets and application updates remain unchanged.'))return;
    const next=new Map(state.reviewEdits);
    if(entry.before===null)next.delete(entry.fileId);
    else next.set(entry.fileId,{...entry.before});
    try{writeReviewNotes(next);}
    catch(err){$('activityStatus').textContent='Undo failed: '+err.message;return;}
    try{
      const marked=activityLedger.activityMarkUndone(history,id,ctx);
      const event={id:crypto.randomUUID(),at:Date.now(),kind:'undo-review',
        status:'complete',fileId:entry.fileId,count:1};
      storeActivityHistory(activityLedger.activityAppend(marked,event,ctx));
    }catch(err){
      state.activityError='Local review restored, but activity history could not be updated. Export a review backup. '+err.message;
    }
    if(state.activeImage?.id===entry.fileId)populateImageDialog();
    state.reviewDirty=false;
    updateReviewCounts();
    renderActivity();
  }
  function exportActivityHistory(){
    if(!state.connected||!state.activityHistory||!state.activityHistory.items.length)return;
    if(!confirm('Export private activity history? It includes original and edited LOCAL review descriptions, tags, timestamps and file IDs. Store the JSON securely.'))return;
    const serialized=JSON.stringify(state.activityHistory,null,2);
    const url=URL.createObjectURL(new Blob([serialized],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='image-vault-private-activity-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  function clearActivityHistory(){
    const ctx=activityContext(),key=activityStorageKey();
    if(state.sheetWriteBusy||state.renameBusy||!ctx||!key||!state.connected)return;
    if(!confirm('Permanently clear activity history on THIS device for the connected account and Sheet? This removes local undo records, but NOT your saved review notes, Drive files, spreadsheet, or app-update rollback.'))return;
    try{
      localStorage.removeItem(key);
      state.activityHistory=activityLedger.activityEmpty(ctx.account,ctx.sheetId);
      state.sheetUndoPreview=null;state.sheetUndoMessage='';
      state.driveUndoPreview=null;state.driveUndoMessage='';
      state.activityError='';state.activityPage=1;renderActivity();
    }catch(err){$('activityStatus').textContent='Could not clear local activity: '+err.message;}
  }
  function render() {if(state.view==='filename-review')renderFilenameReview();else if(state.view==='manager-desk')renderManagerDesk();else if(state.view==='home')renderHome();else if(state.view==='health')renderHealth();else if(state.view==='smart'){renderSmartCollections();albumCards();}else if(state.view==='memory')renderMemoryLane();else if(state.view==='similarity')renderSimilarityLab();else if(state.view==='video-library')videoRenderCatalog();else if(state.view==='review-inbox')reviewInboxRender();else if(state.view==='rename-desk')renameDeskRender();else if(state.view==='activity')renderActivity();else if(state.view==='sheet-write')renderSheetWrite();else renderGallery();}
  function renderHome() {
    const count = key => state.connected ? format(key) : '—';
    $('statImages').textContent=count(state.inventory.length);
    $('statMemes').textContent=count(state.images.filter(x=>folderKind(x.folder)==='memes').length);
    $('statPhotos').textContent=count(state.images.filter(x=>folderKind(x.folder)==='photos').length);
    $('statDescribed').textContent=count(state.images.filter(x=>!!effectiveDescription(x).trim()).length);
    const files=state.connected?state.images.filter(x=>!x.demo):[];
    const described=files.filter(x=>!!effectiveDescription(x).trim()).length;
    const videos=files.filter(x=>mediaKind(x)==='video').length;
    const reviews=state.connected?reviewCounts():null;
    const total=files.length;
    const coverage=total?Math.round(100*described/total):0;
    $('homeCoveragePercent').textContent=state.connected?coverage+'%':'—';
    $('homeCoverageBar').style.width=(state.connected?coverage:0)+'%';
    $('homeCoverageProgress').setAttribute('aria-valuenow',String(state.connected?coverage:0));
    $('homeCoverageSummary').textContent=state.connected?
      format(described)+' of '+format(total)+' loaded files have descriptions. This is not a full verification measure.':
      'Connect to see coverage based on the current Sheet and Drive gallery.';
    $('homeVideoCount').textContent=count(videos);
    $('homeFolderCount').textContent=count(state.folders.length);
    $('homeFavoriteCount').textContent=count(files.filter(x=>state.favorites.has(x.id)).length);
    $('homeNeedReview').textContent=count((reviews?.pending||0)+(reviews?.deferred||0));
    $('homeLiveness').textContent=state.connected?'● Drive linked · read-only browsing':'○ Private preview';

    commandRender();
    // Featured collections are selected from the private inventory at runtime.
    // Never bake personal folder names into a public GitHub application bundle.
    const featured = state.connected ? [
      ...state.folders.filter(f=>f.kind==='memes').slice(0,2),
      ...state.folders.filter(f=>f.kind==='photos').slice(0,2)
    ] : [
      {path:'Preview/Memes',name:'Meme collections',kind:'memes',count:0},
      {path:'Preview/Photos',name:'Photo albums',kind:'photos',count:0},
      {path:'Preview/Explore',name:'Discover',kind:'memes',count:0},
      {path:'Preview/Favorites',name:'Favorites',kind:'photos',count:0}
    ];
    $('featuredCollections').innerHTML = featured.map(folder=>{
      const style=folderStyle(folder.path);
      return `<button class="collection-card" data-collection="${escapeHTML(folder.path)}" type="button"><div class="collection-art ${style.kind}"><span>${escapeHTML(style.icon)}</span></div><div class="collection-content"><strong>${escapeHTML(folder.name)} ↗</strong><small>${state.connected ? `${format(folder.count)} media files` : 'Connect Drive to browse'}</small></div></button>`;
    }).join('');
    $('featuredCollections').querySelectorAll('[data-collection]').forEach(btn=>btn.addEventListener('click',()=>{
      const folder=state.folders.find(f=>f.path===btn.dataset.collection);
      displayPage(folder ? folder.kind : 'all'); if(folder){state.folder=folder.path;renderGallery();}
    }));
  }
  function filterImages() {
    const parsed=searchEngine.parseSearchQuery(state.search);
    // Build membership once. Large manual albums can contain 10,000 file IDs,
    // so checking an array for every Drive media file would be quadratic.
    const manualIds=state.view==='manual-results'?
      new Set(currentAlbum()?.ids||[]):null;
    const scored=[];
    for(const image of state.images){
      const kind=folderKind(image.folder);
      if(state.view==='memes'&&kind!=='memes')continue;
      if(state.view==='photos'&&kind!=='photos')continue;
      if(state.view==='favorites'&&!state.favorites.has(image.id))continue;
      if(state.view==='review'){
        const stage=reviewStage(image);
        if(state.reviewFilter==='pending'&&stage!=='pending')continue;
        if(state.reviewFilter==='deferred'&&stage!=='deferred')continue;
        if(state.reviewFilter==='reviewed'&&stage!=='reviewed')continue;
      }
      if(state.view==='smart-results'&&!smartFor(image).matched)continue;
      if(manualIds&&!manualIds.has(image.id))continue;
      if(state.view==='memory-results'&&!memoryEngine.memoryMatches(image,state.memorySelection,new Date()))continue;
      if(state.folder!=='all'&&image.folder!==state.folder)continue;
      if(state.mediaType!=='all'&&mediaKind(image)!==state.mediaType)continue;
      const displayName=galleryFilenameInfo(image);
      const rank=searchEngine.searchRank(image,parsed,{
        description:effectiveDescription(image),tags:effectiveTags(image),
        suggestedName:displayName.suggested?displayName.name:'',
        favorite:state.favorites.has(image.id),review:reviewStage(image)
      });
      if(rank!==null)scored.push({image,rank});
    }
    scored.sort((a,b)=>{
      if(state.sort==='relevance'&&state.search.trim())return b.rank-a.rank||
        a.image.name.localeCompare(b.image.name)||a.image.id.localeCompare(b.image.id);
      if(state.sort==='date-desc')return String(state.view==='memory-results'?memoryEngine.memoryEvidence(b.image).day:b.image.captureDate||'').localeCompare(String(state.view==='memory-results'?memoryEngine.memoryEvidence(a.image).day:a.image.captureDate||''))||
        a.image.name.localeCompare(b.image.name);
      if(state.sort==='date-asc')return String(state.view==='memory-results'?memoryEngine.memoryEvidence(a.image).day||'9999':a.image.captureDate||'9999').localeCompare(String(state.view==='memory-results'?memoryEngine.memoryEvidence(b.image).day||'9999':b.image.captureDate||'9999'))||
        a.image.name.localeCompare(b.image.name);
      if(state.sort==='review')return Number(!!b.image.description)-Number(!!a.image.description)||
        a.image.name.localeCompare(b.image.name);
      return a.image.name.localeCompare(b.image.name)||a.image.id.localeCompare(b.image.id);
    });
    return scored.map(x=>x.image);
  }
  function galleryTitle() {if(state.view==='manual-results')return currentAlbum()?.name||'Manual Album';if(state.view==='memory-results')return memoryTitle();if(state.view==='smart-results')return currentSmartCollection()?.name||'Smart Collection';return ({all:'All media',memes:'Meme gallery',photos:'Photo archive',favorites:'Your favorites',review:'Needs review'})[state.view]||'Gallery';}
  function virtualGalleryAvailable(){
    const grid=$('galleryGrid');
    return state.filtered.length>turboGallery.threshold &&
      typeof grid?.getBoundingClientRect==='function' &&
      typeof window.innerHeight==='number' &&
      typeof getComputedStyle==='function';
  }
  function pruneThumbnailQueue(items){
    const ids=new Set(items.map(item=>item.id));
    if(state.activeImage)ids.add(state.activeImage.id);
    state.thumbJobs=state.thumbJobs.filter(job=>{
      if(ids.has(job.id))return true;
      if(state.loadingThumbs.get(job.id)===job)state.loadingThumbs.delete(job.id);
      return false;
    });
  }
  function renderTurboWindow(force=false){
    if(!state.turboEnabled)return false;
    const grid=$('galleryGrid');
    const layout=getComputedStyle(grid);
    const columns=state.layout==='list'?1:
      Math.max(1,String(layout.gridTemplateColumns||'').split(/\s+/).filter(Boolean).length);
    const gap=Number.parseFloat(layout.rowGap)||0;
    const rowHeight=turboGallery.rowHeight(state.layout,state.density);
    const plan=turboGallery.plan({
      loaded:state.renderedCount,columns,
      offset:Math.max(0,-grid.getBoundingClientRect().top),
      viewport:window.innerHeight,rowHeight,gap
    });
    if(!force&&plan.start===state.turboStart&&plan.end===state.turboEnd)return true;
    // Move focus to a stable landmark if virtualizing would remove the
    // currently focused tile. No interactive tile is left dangling in the DOM.
    const focused=document.activeElement;
    const focusTile=focused?.closest?.('.image-tile');
    if(focusTile&&grid.contains(focusTile)){
      const id=focusTile.querySelector('[data-open-image]')?.dataset.openImage;
      const index=id==null?-1:state.filtered.findIndex(item=>item.id===id);
      if(index>=0&&(index<plan.start||index>=plan.end)){
        grid.setAttribute('tabindex','-1');
        grid.focus({preventScroll:true});
      }
    }
    state.observer?.disconnect();
    const top=plan.top?'<div class="gallery-virtual-spacer" aria-hidden="true" style="height:'+plan.top+'px"></div>':'';
    const bottom=plan.bottom?'<div class="gallery-virtual-spacer" aria-hidden="true" style="height:'+plan.bottom+'px"></div>':'';
    const mounted=state.filtered.slice(plan.start,plan.end);
    grid.innerHTML=top+mounted.map(tileHTML).join('')+bottom;
    state.turboStart=plan.start;state.turboEnd=plan.end;
    bindGalleryTileEvents(grid.querySelectorAll('[data-open-image]'),grid.querySelectorAll('[data-favorite]'));
    pruneThumbnailQueue(mounted);
    observeThumbs();
    updatePreviewStats();
    return true;
  }
  function scheduleTurboWindow(){
    if(!state.turboEnabled||state.turboScrollScheduled||!['all','memes','photos','favorites','review','smart-results','memory-results','manual-results'].includes(state.view))return;
    state.turboScrollScheduled=true;
    const schedule=typeof window.requestAnimationFrame==='function'?window.requestAnimationFrame.bind(window):
      callback=>setTimeout(callback,16);
    schedule(()=>{
      state.turboScrollScheduled=false;
      if(state.turboEnabled)renderTurboWindow();
    });
  }
  function bindGalleryTileEvents(previews,hearts){
    for(const btn of previews)btn.addEventListener('click',()=>openImage(btn.dataset.openImage,btn));
    $('galleryGrid').querySelectorAll('[data-bulk-id]').forEach(x=>x.onchange=()=>bulkChoose(x.dataset.bulkId,x.checked));
    for(const btn of hearts)btn.addEventListener('click',e=>{
      e.preventDefault();favoriteAction(btn.dataset.favorite,{origin:btn});
    });
    const grid=$('galleryGrid');
    if(typeof grid?.querySelectorAll==='function')
      for(const btn of grid.querySelectorAll('[data-compare-image]'))
        btn.addEventListener('click',()=>toggleCompareSelection(btn.dataset.compareImage));
  }
  function updateLoadMoreArea(){
    state.autoLoadObserver?.disconnect();
    state.autoLoadObserver=null;
    const area=$('loadMoreArea');
    const remaining=state.filtered.length-state.renderedCount;
    if(remaining<=0){
      area.innerHTML=state.filtered.length?'<span class="autoload-complete">End of collection</span>':'';
      return;
    }
    if(!state.autoLoad||!('IntersectionObserver' in window)){
      area.innerHTML=`<button class="btn outline" id="loadMoreButton" type="button">Load more · ${format(remaining)} remaining</button>`;
      $('loadMoreButton').onclick=appendGalleryBatch;
      return;
    }
    const revision=state.galleryRevision;
    area.innerHTML=`<div id="autoLoadSentinel" class="autoload-sentinel" aria-hidden="true"></div><span class="autoload-progress">Showing ${format(state.renderedCount)} of ${format(state.filtered.length)} · more appear as you scroll</span>`;
    state.autoLoadObserver=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)||state.autoLoadPending||revision!==state.galleryRevision)return;
      if(document.visibilityState==='hidden'||state.view==='home'||state.view==='health')return;
      state.autoLoadPending=true;
      // One batch per tick. Do not aggressively queue every remaining image.
      setTimeout(()=>{
        state.autoLoadPending=false;
        if(revision!==state.galleryRevision||!state.autoLoad||state.view==='home'||state.view==='health')return;
        appendGalleryBatch();
      },80);
    },{rootMargin:'500px 0px'});
    state.autoLoadObserver.observe($('autoLoadSentinel'));
  }
  function restoreLoadMoreFocus(fromButton){
    if(!fromButton)return;
    // Updating the load-more area replaces the previous button in the DOM.
    // Keep keyboard users on the next button, or at the results when finished.
    const next=$('loadMoreButton')||$('galleryGrid');
    if(next.id==='galleryGrid')next.setAttribute('tabindex','-1');
    next.focus({preventScroll:true});
  }
  function appendGalleryBatch(){
    const fromButton=document.activeElement?.id==='loadMoreButton';
    if(state.renderedCount>=state.filtered.length)return false;
    const previous=state.renderedCount;
    const next=Math.min(previous+state.pageSize,state.filtered.length);
    const added=state.filtered.slice(previous,next);
    state.renderedCount=next;
    state.page=Math.max(1,Math.ceil(next/state.pageSize));
    if(state.turboEnabled){
      renderTurboWindow(true);
      $('browseProgress').textContent=`Showing ${format(next)} of ${format(state.filtered.length)}`;
      scheduleBrowseSave();
      updateLoadMoreArea();
      restoreLoadMoreFocus(fromButton);
      return true;
    }
    $('galleryGrid').insertAdjacentHTML('beforeend',added.map(tileHTML).join(''));
    $('browseProgress').textContent=`Showing ${format(next)} of ${format(state.filtered.length)}`;
    scheduleBrowseSave();
    const previews=[...$('galleryGrid').querySelectorAll('[data-open-image]')].slice(previous);
    const hearts=[...$('galleryGrid').querySelectorAll('[data-favorite]')].slice(previous);
    bindGalleryTileEvents(previews,hearts);
    // Newly appended rows can already be visible. Schedule them now rather
    // than waiting for the next asynchronous IntersectionObserver callback.
    enqueueViewportThumbs(previews);
    if(state.observer)for(const btn of previews)state.observer.observe(btn);
    updateLoadMoreArea();
    restoreLoadMoreFocus(fromButton);
    updatePreviewStats();
    return true;
  }
  // Phase 9: changes to folder *search text* only rebuild the small picker.
  // They must not reset the gallery DOM, virtual window or thumbnail queue.
  function renderFolderPicker(){
  const available=state.folders.filter(f=>state.view==='all'||state.view==='review'||state.view==='favorites'||f.kind===state.view);
      const query=state.folderQuery.trim().toLocaleLowerCase();
      const matched=available.filter(f=>!query||f.path.toLocaleLowerCase().includes(query));
      // Preserve the selected option even while typing an unrelated query.
      const selected=available.find(f=>f.path===state.folder);
      const options=selected&&!matched.some(f=>f.path===selected.path)?[selected,...matched]:matched;
      $('folderSelect').innerHTML='<option value="all">All collections</option>'+
        options.map(f=>`<option value="${escapeHTML(f.path)}">${escapeHTML(f.name)} (${format(f.count)})</option>`).join('');
      $('folderSelect').value=state.folder;
      $('folderPickerCount').textContent=query?`${matched.length} collections found`:`${available.length} collections`;
  }
  function cancelSearchRender(){
    if(state.searchRenderTimer!==null){
      clearTimeout(state.searchRenderTimer);
      state.searchRenderTimer=null;
    }
  }
  // Keep the live input and search state current immediately, while the
  // expensive gallery sort/virtual repaint runs once after typing settles.
  function updateSearchInput(value){
    const query=String(value).slice(0,searchEngine.SEARCH_MAX_QUERY);
    if($('searchInput').value!==query)$('searchInput').value=query;
    if(query===state.search)return false;
    if(query.trim()&&!state.search.trim()&&state.sort==='name')state.sort='relevance';
    if(!query.trim()&&state.sort==='relevance')state.sort='name';
    state.search=query;state.activeSavedSearch='';state.page=1;
    return true;
  }
  function scheduleSearchRender(){
    cancelSearchRender();
    state.searchRenderTimer=setTimeout(()=>{
      state.searchRenderTimer=null;
      if(!$('galleryView')?.classList?.contains('hidden'))renderGallery();
    },125);
  }
  function renderGallery() {
    cancelSearchRender();
    state.galleryRevision++;
    state.autoLoadObserver?.disconnect();state.autoLoadObserver=null;
    state.autoLoadPending=false;
    const title=galleryTitle();$('galleryTitle').textContent=title;
    $('backSmartCollections').classList.toggle('hidden',state.view!=='smart-results');
    $('backManual').classList.toggle('hidden',state.view!=='manual-results');
    $('backMemoryLane').classList.toggle('hidden',state.view!=='memory-results');
    renderReviewToolbar();
    $('galleryEyebrow').textContent=state.connected?'YOUR PRIVATE LIBRARY':'DESIGN PREVIEW';
    $('galleryDescription').textContent=state.connected ?
      state.view==='memory-results'?'Timeline grouped by evidence: EXIF, filename-derived, or Drive-added (not necessarily captured). No files moved.':
      state.view==='smart-results'?'Virtual collection · '+smartEngine.smartExplain(currentSmartCollection())+'. Original Drive files stay put.':
      state.view==='manual-results'?'Private hand-picked album. Files stay in their original Drive folders.':
      state.view==='review'?'Only unresolved visual reviews appear here. Missing EXIF dates and duplicate decisions remain separate in your Sheet.':
      'Search the current Drive library. Visible previews queue immediately; nearby rows preload as you scroll.' :
      'Connect Google Drive to load your real collections and thumbnails.';
    $('galleryGrid').classList.toggle('list',state.layout==='list');
    $('galleryGrid').dataset.density=state.density;
    const densityIndex=Math.max(0,GALLERY_DENSITIES.indexOf(state.density));
    $('densityRange').value=String(densityIndex);
    $('densityRange').setAttribute('aria-valuetext',GALLERY_DENSITY_LABELS[densityIndex]);
    $('densityValue').textContent=GALLERY_DENSITY_LABELS[densityIndex];
    $('sortSelect').value=state.sort;
    $('mediaTypeSelect').value=state.mediaType;
    renderSavedSearches();
    const parsedSearch=searchEngine.parseSearchQuery(state.search);
    $('searchHelp').textContent=parsedSearch.errors.length?parsedSearch.errors.join(' · '):
      'Search tips: "exact phrase" · tag:cat · type:video · folder:"Memes/Cats" · after:2025-01-01';
    $('searchHelp').classList.toggle('error',parsedSearch.errors.length>0);
    // Keep actionable search parse errors visible even when optional filters
    // are normally tucked into the gallery's secondary-controls drawer.
    if(parsedSearch.errors.length&&$('galleryAdvanced'))$('galleryAdvanced').open=true;
    $('layoutButton').textContent=state.layout==='grid'?'☷':'▦';
    $('layoutButton').setAttribute('aria-label',state.layout==='grid'?'Switch to list view':'Switch to grid view');
    $('layoutButton').title=state.layout==='grid'?'Switch to list view':'Switch to grid view';
    renderFolderPicker();
    renderActiveGalleryFilters();
    state.filtered=filterImages();
    updateReviewQueueAction();
    const items=state.filtered.slice(0,state.page*state.pageSize);
    state.filteredById=new Map(state.filtered.map(item=>[item.id,item]));
    state.renderedCount=items.length;
    state.turboEnabled=virtualGalleryAvailable();
    state.turboStart=-1;state.turboEnd=-1;
    $('galleryGrid').classList.toggle('turbo',state.turboEnabled);
    $('resultCount').textContent=`${format(state.filtered.length)} ${state.connected?'files':'samples'}`;
    $('browseProgress').textContent=`Showing ${format(items.length)} of ${format(state.filtered.length)}`;
    const notice=$('galleryNotice');notice.classList.toggle('hidden',state.connected);
    if(!state.connected) notice.textContent='Preview mode only. No private photo or file IDs are bundled with this application.';
    // Cancel queued work for images no longer on screen instead of wasting API quota.
    if(!state.turboEnabled)pruneThumbnailQueue(items);
    if(!items.length){$('galleryGrid').innerHTML=`<div class="empty-state"><span>⌕</span><strong>${state.view==='review'&&state.reviewFilter==='pending'?'All caught up!':'No media found'}</strong><p>${state.view==='favorites'?'Favorite an image in its detail view to collect it here.':state.view==='review'?'Try another review status, or narrow the search.':'Try another search or collection, or connect your Drive.'}</p></div>`;}
    else if(state.turboEnabled)renderTurboWindow(true);
    else $('galleryGrid').innerHTML=items.map(tileHTML).join('');
    if(!state.turboEnabled){
      bindGalleryTileEvents(
        $('galleryGrid').querySelectorAll('[data-open-image]'),
        $('galleryGrid').querySelectorAll('[data-favorite]')
      );
      observeThumbs();
    }
    updateLoadMoreArea();
    updatePreviewStats();
    renderCompareBar();
    albumBar();
    scheduleBrowseSave();
  }
  // Phase 2: summarize active filters without exposing or mutating private
  // data. Text nodes are used for arbitrary user-entered queries and paths.
  function renderActiveGalleryFilters(){
    const filters=[];
    if(state.search.trim())filters.push(['search','Search: '+state.search.trim()]);
    if(state.mediaType!=='all')filters.push(['type','Type: '+({image:'Images',video:'Videos',pdf:'PDFs'}[state.mediaType]||state.mediaType)]);
    if(state.folder!=='all')filters.push(['folder','Collection: '+folderName(state.folder)]);
    if(state.sort!=='name'&&!(state.sort==='relevance'&&state.search.trim())){
      const labels={relevance:'Best match','date-desc':'Newest capture','date-asc':'Oldest capture',review:'Reviewed first'};
      filters.push(['sort','Sort: '+(labels[state.sort]||'Custom')]);
    }
    const chips=$('activeFilterChips');
    // Older embedded/test document shims may not implement full DOM mutation
    // methods. Filter chips are supplemental; never block gallery rendering.
    if(!chips||typeof chips.replaceChildren!=='function')return;
    chips.replaceChildren();
    for(const [key,label] of filters){
      const button=document.createElement('button');button.type='button';
      button.className='active-filter-chip';button.dataset.clearFilter=key;
      button.setAttribute('aria-label','Remove '+label+' filter');
      button.title='Remove '+label+' filter';
      const name=document.createElement('span');name.textContent=label;
      const cross=document.createElement('span');cross.textContent='×';cross.setAttribute('aria-hidden','true');
      button.append(name,cross);chips.appendChild(button);
    }
    $('activeFilterBar').classList.toggle('hidden',!filters.length);
  }
  function clearActiveGalleryFilter(key){
    if(key==='all'){
      state.search='';state.mediaType='all';state.folder='all';state.sort='name';
      state.folderQuery='';$('folderSearch').value='';
    }else if(key==='search'){
      state.search='';if(state.sort==='relevance')state.sort='name';
    }else if(key==='type')state.mediaType='all';
    else if(key==='folder')state.folder='all';
    else if(key==='sort')state.sort=state.search.trim()?'relevance':'name';
    else return;
    state.activeSavedSearch='';state.page=1;
    $('searchInput').value=state.search;
    $('mediaTypeSelect').value=state.mediaType;
    renderGallery();
  }
  function updateTilePreviewState(id,mode,message){
    for(const button of document.querySelectorAll('#galleryGrid [data-open-image]')){
      if(button.dataset.openImage!==id)continue;
      button.dataset.previewState=mode;
      const small=button.querySelector('.tile-placeholder small');
      if(small&&message!==undefined)small.textContent=message;
      if(mode==='unavailable'&&small)small.title=String(state.thumbErrors.get(id)||'Preview unavailable');
      else if(small)small.removeAttribute('title');
    }
  }
  function updatePreviewStats() {
    const visible=(state.turboEnabled?
      state.filtered.slice(state.turboStart,state.turboEnd):
      state.filtered.slice(0,state.page*state.pageSize)).filter(x=>mediaKind(x)!=='pdf');
    const cached=visible.filter(x=>state.thumbCache.has(x.id)&&!state.thumbErrors.has(x.id)).length;
    const failed=visible.filter(x=>state.thumbErrors.has(x.id)).length;
    const queued=visible.filter(x=>state.loadingThumbs.has(x.id)).length;
    $('previewStatus').textContent=state.connected ?
      `${cached} of ${visible.length} thumbnails available${queued?` · ${queued} loading/queued`:''}${failed?` · ${failed} unavailable`:''}` : '';
    $('retryFailedButton').classList.toggle('hidden',!state.connected||!failed);
  }
  // Sheet proposals are visible immediately after a read-only Sync, but
  // NEVER replace the real Drive name without a verified rename operation.
  function galleryFilenameInfo(item) {
    const original=String(item?.name||'Untitled media');
    const proposed=String(item?.manifestProposedName||'').trim();
    if(!state.connected||item?.demo||item?.newInDrive||!proposed||
       !filenameReview.filenameReviewValidName(proposed,original).ok)
      return {name:original,original,suggested:false,reviewed:false};
    const reviewed=['reviewed','source-reviewed'].includes(reviewStage(item));
    return {name:proposed,original,suggested:true,reviewed};
  }
  function tileHTML(item) {
    const style=folderStyle(item.folder),favorite=state.favorites.has(item.id),kind=mediaKind(item);
    const date=item.captureDate?item.captureDate.slice(0,10):folderName(item.folder);
    const error=state.thumbErrors.get(item.id),description=effectiveDescription(item);
    const status=reviewStage(item),note=state.reviewEdits.get(item.id);
    const display=galleryFilenameInfo(item);
    const previewState=item.demo?'sample':kind==='pdf'?'document':error?'unavailable':
      state.loadingThumbs.has(item.id)?'queued':'waiting';
    const badge=item.demo?'SAMPLE':status==='reviewed'?'REVIEWED':status==='deferred'?'LATER':
      status==='pending'?'NEEDS REVIEW':kind==='video'?(item.mime==='video/webm'?'WEBM':'VIDEO'):
      kind==='pdf'?'PDF':isGIF(item)?'GIF':'DESCRIBED';
    const badgeClass=(status==='reviewed'||status==='source-reviewed')&&!item.demo?'reviewed':
      status==='deferred'?'deferred':'';
    const why=state.view==='smart-results'?smartFor(item).reasons.join(' · '):'';
    const when=state.view==='memory-results'?memorySourceLabel(item):'';
    return `<article class="image-tile"><button class="tile-preview" type="button" data-preview-state="${previewState}" data-open-image="${escapeHTML(item.id)}" aria-label="View ${escapeHTML(display.name)}"><div class="tile-placeholder"><span class="placeholder-symbol">${kind==='video'?'▶':kind==='pdf'?'▤':escapeHTML(style.icon)}</span><small>${item.demo?'Design preview':kind==='pdf'?'PDF document':error?(kind==='video'?'Select ▶ to play · no thumbnail':'Preview unavailable · open for retry'):state.loadingThumbs.has(item.id)?'Queued for preview…':'Waiting for preview…'}</small></div><span class="tile-badge ${badgeClass}">${badge}</span></button><div class="tile-info"><div class="tile-title" title="${escapeHTML(display.name)}">${escapeHTML(display.name)}</div>${display.suggested?`<p class="tile-proposal-note">${display.reviewed?"Suggested name":"Suggestion awaiting review"} · Drive: ${escapeHTML(display.original)}</p>`:""}<p class="tile-description">${escapeHTML(description||'No verified visual description yet')}</p>${why?'<p class="smart-why">Why here: '+escapeHTML(why)+'</p>':''}${when?'<p class="memory-provenance">'+escapeHTML(when)+'</p>':''}<div class="tile-footer"><span class="folder-label" title="${escapeHTML(item.folder)}">${escapeHTML(date)}${note?' · Edited locally':''}</span>${state.bulkEnabled&&state.connected?`<label class="tile-bulk"><input type="checkbox" data-bulk-id="${escapeHTML(item.id)}" aria-label="Select ${escapeHTML(display.name)} for album" ${state.bulkIds.has(item.id)?'checked':''}>Select</label>`:''}<button type="button" class="tile-compare" data-compare-image="${escapeHTML(item.id)}" aria-label="Add ${escapeHTML(display.name)} to comparison" aria-pressed="${state.compareIds.includes(item.id)}" title="Compare cached previews without changing files"><svg class="vault-icon" aria-hidden="true"><use href="#vicon-similar"></use></svg><span>${state.compareIds.includes(item.id)?'Selected':'Compare'}</span></button><button type="button" class="tile-more" data-tile-actions="${escapeHTML(item.id)}" aria-label="More actions for ${escapeHTML(item.name)}" title="Read-only file actions">⋯</button><button type="button" class="tiny-heart ${favorite?'on':''}" data-favorite="${escapeHTML(item.id)}" aria-label="${favorite?'Remove from':'Add to'} favorites" title="Saved only on this device">${favorite?'♥':'♡'}</button></div></div></article>`;
  }
  const THUMB_PRELOAD_MARGIN=320;
  function enqueueViewportThumbs(tiles){
    if(!state.connected||!state.accessToken||document.visibilityState==='hidden')return;
    const height=Number(window.innerHeight)||document.documentElement?.clientHeight||0;
    const width=Number(window.innerWidth)||document.documentElement?.clientWidth||0;
    if(height<=0||width<=0)return;
    const visible=[],near=[];
    // A fresh gallery is already laid out synchronously. Queue *every*
    // on-screen tile now; do not wait for a scroll or an observer frame.
    // The running worker pool is still capped at eight metadata requests,
    // and video poster extraction remains strictly one-at-a-time.
    for(const tile of tiles){
      if(!tile?.isConnected||typeof tile.getBoundingClientRect!=='function')continue;
      const rect=tile.getBoundingClientRect();
      if(rect.width<=0||rect.height<=0||rect.right<=0||rect.left>=width)continue;
      if(rect.bottom>0&&rect.top<height)visible.push(tile);
      else if(rect.bottom>-THUMB_PRELOAD_MARGIN&&rect.top<height+THUMB_PRELOAD_MARGIN)
        near.push(tile);
    }
    // Add near-viewport work behind on-screen work. Push visible IDs to
    // the front in reverse DOM order so the final queue is top-to-bottom,
    // without losing priorities when the user scrolls into a new row.
    for(const tile of near){
      const id=tile.dataset.openImage,item=state.filteredById.get(id);
      if(item&&!state.thumbErrors.has(id)&&!state.thumbCache.has(id))
        requestThumb(item,{deferPump:true});
    }
    for(let i=visible.length-1;i>=0;i--){
      const id=visible[i].dataset.openImage,item=state.filteredById.get(id);
      if(item&&!state.thumbErrors.has(id)&&!state.thumbCache.has(id))
        requestThumb(item,{priority:true,deferPump:true});
    }
    pumpThumbJobs();
  }
  function scheduleViewportThumbs(){
    if(state.viewportThumbScheduled||!state.connected||!state.accessToken||
       !['all','memes','photos','favorites','review','smart-results','memory-results','manual-results'].includes(state.view))return;
    state.viewportThumbScheduled=true;
    const schedule=typeof window.requestAnimationFrame==='function'?
      window.requestAnimationFrame.bind(window):callback=>setTimeout(callback,16);
    schedule(()=>{
      state.viewportThumbScheduled=false;
      if(!state.connected||!state.accessToken)return;
      enqueueViewportThumbs($('galleryGrid').querySelectorAll('[data-open-image]'));
    });
  }
  function observeThumbs() {
    state.observer?.disconnect();
    state.observer=null;
    if(!state.connected||!state.accessToken)return;
    const all=[...$('galleryGrid').querySelectorAll('[data-open-image]')];
    for(const btn of all){
      const entry=state.thumbCache.get(btn.dataset.openImage);
      if(entry)paintThumb(btn.dataset.openImage,entry);
    }
    enqueueViewportThumbs(all);
    if(!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      const intersecting=entries.filter(entry=>entry.isIntersecting);
      if(!intersecting.length)return;
      for(const entry of intersecting)observer.unobserve(entry.target);
      // Query the *current* mounted cards: autoload can append new tiles
      // after the observer was created, without rebuilding the gallery.
      enqueueViewportThumbs($('galleryGrid').querySelectorAll('[data-open-image]'));
    },{rootMargin:THUMB_PRELOAD_MARGIN+'px 0px'});
    state.observer=observer;
    for(const btn of all){
      const id=btn.dataset.openImage;
      if(!state.thumbCache.has(id)&&!state.thumbErrors.has(id))observer.observe(btn);
    }
  }
  function evictThumb(id){
    const existing=state.thumbCache.get(id);
    if(!existing)return;
    state.thumbCache.delete(id);
    state.thumbCacheBytes=Math.max(0,state.thumbCacheBytes-(Number(existing.bytes)||0));
    if(existing.objectUrl)URL.revokeObjectURL(existing.src);
  }
  function requestThumb(item,{priority=false,mediaOnly=false,force=false,deferPump=false}={}) {
    if(!state.connected || item.demo || !state.accessToken || mediaKind(item)==='pdf')return;
    if(force){state.thumbErrors.delete(item.id);evictThumb(item.id);}
    if(!mediaOnly&&state.thumbCache.has(item.id)){
      const cached=state.thumbCache.get(item.id);
      state.thumbCache.delete(item.id);state.thumbCache.set(item.id,cached);
      paintThumb(item.id,cached);return;
    }
    const existing=state.loadingThumbs.get(item.id);
    if(existing){if(priority){const i=state.thumbJobs.indexOf(existing);if(i>=0){state.thumbJobs.splice(i,1);state.thumbJobs.unshift(existing);}}return;}
    if(!force&&state.thumbErrors.has(item.id))return;
    const job={id:item.id,item,token:state.accessToken,mediaOnly,controller:new AbortController()};
    state.loadingThumbs.set(item.id,job);
    updateTilePreviewState(item.id,'queued','Queued for preview…');
    if(priority)state.thumbJobs.unshift(job);else state.thumbJobs.push(job);
    if(!deferPump)pumpThumbJobs();
  }
  function putThumb(id,entry){
    evictThumb(id);
    const bytes=Math.max(0,Number(entry.bytes)||0);
    state.thumbCache.set(id,entry);
    state.thumbCacheBytes+=bytes;
    while(state.thumbCache.size>96||state.thumbCacheBytes>state.maxThumbCacheBytes){
      const first=state.thumbCache.keys().next().value;
      if(first===undefined)break;
      evictThumb(first);
    }
    paintThumb(id,state.thumbCache.get(id)||null);updatePreviewStats();
  }
  function pumpThumbJobs() {
    while(state.runningThumbJobs<state.maxConcurrentThumbs && state.thumbJobs.length){
      // Only decode one auto-generated video poster at a time. Let ordinary
      // still-image thumbnail work proceed while a video frame is decoding.
      const idx=state.thumbJobs.findIndex(j=>!j.mediaOnly||mediaKind(j.item)!=='video'||state.runningVideoPosterJobs<1);
      if(idx<0)break;
      const job=state.thumbJobs.splice(idx,1)[0];
      if(job.token!==state.accessToken){state.loadingThumbs.delete(job.id);continue;}
      const videoPoster=job.mediaOnly&&mediaKind(job.item)==='video';
      if(videoPoster)state.runningVideoPosterJobs++;
      state.runningThumbJobs++;state.activeControllers.add(job.controller);
      updateTilePreviewState(job.id,'loading','Loading thumbnail…');
      const timeout=setTimeout(()=>job.controller.abort('timeout'),job.mediaOnly?18000:12000);
      (job.mediaOnly?loadMediaThumb(job.item,job.controller.signal):loadThumb(job.item,job.controller.signal)).then(entry=>{
        if(job.token===state.accessToken&&state.connected) {state.thumbErrors.delete(job.id);putThumb(job.id,entry);}
        else if(entry?.objectUrl) URL.revokeObjectURL(entry.src);
      }).catch(err=>{
        if(job.controller.signal.aborted&&job.controller.signal.reason!=='timeout')return;
        if(!job.mediaOnly){requestFallbackAfterJob(job,err);return;}
        const reason=err?.message||'Image could not be previewed';state.thumbErrors.set(job.id,reason);paintThumb(job.id,null);updatePreviewStats();
      }).finally(()=>{
        clearTimeout(timeout);
        state.runningThumbJobs=Math.max(0,state.runningThumbJobs-1);
        if(videoPoster)state.runningVideoPosterJobs=Math.max(0,state.runningVideoPosterJobs-1);
        state.activeControllers.delete(job.controller);
        if(state.loadingThumbs.get(job.id)===job)state.loadingThumbs.delete(job.id);
        pumpThumbJobs();
      });
    }
  }
  function requestFallbackAfterJob(job,error){
    // Queue fallback only after this job completes; it must not download all originals at once.
    state.loadingThumbs.delete(job.id);
    if(mediaKind(job.item)==='video') {
      // Drive often omits thumbnailLink for small native MP4/WebM files.
      // Try decoding one first frame from the verified original instead of
      // permanently leaving a blank tile. The main gallery observer already
      // scopes this work to visible cards; budget is 5 MiB and one video
      // decoder at a time, with a cancelable 18-second job timeout.
      if(['video/mp4','video/webm'].includes(job.item.mime) &&
         Number.isSafeInteger(job.item.size) && job.item.size>0 &&
         job.item.size<=MAX_AUTO_VIDEO_POSTER && job.token===state.accessToken &&
         (!job.controller.signal.aborted||job.controller.signal.reason==='timeout')) {
        queueMicrotask(()=>requestThumb(job.item,{priority:state.activeImage?.id===job.id,mediaOnly:true}));
      }else {
        state.thumbErrors.set(job.id,job.item.size>MAX_AUTO_VIDEO_POSTER?
          'Video is too large for an automatic poster (5 MiB limit). Play it or choose Generate thumbnail in details.':
          `Drive provided no video poster (${error?.message||'unknown reason'}). Open the video to play.`);
        paintThumb(job.id,null);
      }
      return;
    }
    if(job.token===state.accessToken&&(!job.controller.signal.aborted||job.controller.signal.reason==='timeout')) {
      queueMicrotask(()=>requestThumb(job.item,{priority:!!state.activeImage&&state.activeImage.id===job.id,mediaOnly:true}));
    } else if(error)state.thumbErrors.set(job.id,String(error.message||error));
  }
  function safeThumbLink(link) {
    try {const u=new URL(link);const host=u.hostname.toLowerCase();
      return u.protocol==='https:' && (host==='drive.google.com'||host==='googleusercontent.com'||host.endsWith('.googleusercontent.com')||host==='ggpht.com'||host.endsWith('.ggpht.com')) ? u.href : null;
    } catch {return null;}
  }
  async function loadThumb(item,signal) {
    const base=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}`;
    const meta=await googleGet(`${base}?fields=id,mimeType,size,thumbnailLink,capabilities(canDownload)&supportsAllDrives=true`,{signal});
    if(meta.capabilities?.canDownload===false)throw new Error('File owner disabled downloads');
    const src=safeThumbLink(meta.thumbnailLink);
    if(!src)throw new Error('No browser-compatible Google thumbnail link');
    // <img> uses Google's short-lived signed thumbnail URL. Do not send OAuth bearer headers to it.
    return {src,objectUrl:false,kind:'signed'};
  }
  async function loadMediaThumb(item,signal) {
    const video=mediaKind(item)==='video';
    const limit=video?MAX_AUTO_VIDEO_POSTER:7*1024*1024;
    if(!Number.isSafeInteger(item.size)||item.size<=0||item.size>limit)
      throw new Error(video?'Video exceeds the 5 MiB safe automatic poster limit':'Image exceeds the 7 MiB preview fallback limit');
    if(video&&!['video/mp4','video/webm'].includes(item.mime))
      throw new Error('Automatic video posters are currently supported for MP4/WebM');
    const url=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media&supportsAllDrives=true`;
    const blob=await googleGet(url,{blob:true,maxBytes:limit,signal});
    if(video){
      if(signal?.aborted)throw new Error('Poster generation was cancelled');
      // Uses the browser's actual decoder, not an unreliable file-header
      // heuristic. Generates one JPEG and immediately revokes the temporary
      // full-video URL after extraction (videoFrameBlob finally block).
      const jpeg=await videoFrameBlob(blob,item.mime,signal);
      if(signal?.aborted)throw new Error('Poster generation was cancelled');
      return {src:URL.createObjectURL(jpeg),objectUrl:true,kind:'generated',bytes:jpeg.size};
    }
    if(!blob.type.startsWith('image/')&&!item.mime.startsWith('image/'))throw new Error('Not an image');
    if(item.mime==='image/gif')return {src:URL.createObjectURL(blob),objectUrl:true,kind:'media',bytes:blob.size};
    try {
      const bitmap=await createImageBitmap(blob);
      const scale=Math.min(1,440/bitmap.width,440/bitmap.height);
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
      const output=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.77));
      const preview=output||blob;
      return {src:URL.createObjectURL(preview),objectUrl:true,kind:'media',bytes:preview.size};
    } catch {return {src:URL.createObjectURL(blob),objectUrl:true,kind:'media',bytes:blob.size};}
  }
  function handleSignedImageFailure(id) {
    const item=state.images.find(x=>x.id===id), entry=state.thumbCache.get(id);
    if(!item||entry?.kind!=='signed')return;
    evictThumb(id);
    const text='Google thumbnail unavailable. Trying a small authenticated preview…';
    for(const btn of document.querySelectorAll('[data-open-image]'))if(btn.dataset.openImage===id){const small=btn.querySelector('.tile-placeholder small');if(small)small.textContent=text;}
    if(mediaKind(item)==='image')requestThumb(item,{priority:state.activeImage?.id===id,mediaOnly:true});
    else if(mediaKind(item)==='video'&&['video/mp4','video/webm'].includes(item.mime)&&
      Number.isSafeInteger(item.size)&&item.size>0&&item.size<=MAX_AUTO_VIDEO_POSTER){
      requestThumb(item,{priority:state.activeImage?.id===id,mediaOnly:true});
    } else {
      state.thumbErrors.set(id,'Google video poster unavailable. Open the media details to play or generate a poster.');
      paintThumb(id,null);
    }
  }
  function paintThumb(id,entry) {
    for(const btn of document.querySelectorAll('[data-open-image]')) {
      if(btn.dataset.openImage!==id)continue;
      const small=btn.querySelector('.tile-placeholder small');
      if(!entry){
        const error=state.thumbErrors.get(id);
        btn.dataset.previewState=error?'unavailable':'waiting';
        const kind=mediaKind(state.images.find(x=>x.id===id)||{});
        if(small){
          small.textContent=error?(kind==='video'?'No poster · open to play':'Preview unavailable · open to retry'):'Waiting for preview…';
          if(error)small.title=String(error);else small.removeAttribute('title');
        }
        btn.querySelector('img')?.remove();
        continue;
      }
      let img=btn.querySelector('img');
      if(!img){img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';btn.appendChild(img);}
      img.classList.remove('ready');
      btn.dataset.previewState='loading';
      const timer=setTimeout(()=>{if(img.isConnected&&!img.classList.contains('ready')) {
        if(entry.kind==='signed')handleSignedImageFailure(id);
        else {state.thumbErrors.set(id,'Preview timed out');paintThumb(id,null);}
      }},12000);
      img.onload=()=>{clearTimeout(timer);if(!img.isConnected)return;
        img.classList.add('ready');btn.dataset.previewState='ready';if(small)small.textContent='';
      };
      img.onerror=()=>{clearTimeout(timer);img.classList.remove('ready');
        if(entry.kind==='signed')handleSignedImageFailure(id);
        else {state.thumbErrors.set(id,'Browser could not display image');paintThumb(id,null);}
      };
      img.src=entry.src;
      if(small)small.textContent='Loading thumbnail…';
    }
    if(state.activeImage?.id===id)renderModalPicture();
    if(state.quickPeekId===id&&$('quickPeekDialog')?.open)renderQuickPeek();
    updatePreviewStats();
  }
  function toggleFavorite(id) {
    if(!safeId(id))return;
    if(state.favorites.has(id))state.favorites.delete(id);else state.favorites.add(id);
    try {localStorage.setItem(FAVORITES_STORAGE,JSON.stringify([...state.favorites]));}
    catch {/* Browser storage may be disabled. */}
    if(state.activeImage?.id===id)updateFavoriteButton();
  }
  // Phase 8: a favorite click should never discard the entire gallery's
  // thumbnail nodes or lose its keyboard focus when membership is unchanged.
  // Favorites views, Smart Collections, and searches may depend on this
  // flag and must still recalculate the complete result set.
  function favoriteAction(id,{origin=null}={}){
    if(!safeId(id))return;
    toggleFavorite(id);
    const stableView=['all','memes','photos','review','memory-results',
      'manual-results'].includes(state.view)&&!state.search.trim();
    if(stableView){
      const favorite=state.favorites.has(id);
      for(const button of $('galleryGrid').querySelectorAll('[data-favorite]')){
        if(button.dataset.favorite!==id)continue;
        button.classList.toggle('on',favorite);
        button.textContent=favorite?'♥':'♡';
        button.setAttribute('aria-label',favorite?'Remove from favorites':'Add to favorites');
      }
      return;
    }
    renderGallery();
    // The full viewer may have been opened from a tile that was replaced.
    // Relink its return target when the same file is still displayed.
    const grid=$('galleryGrid');
    const findById=selector=>[...grid.querySelectorAll(selector)].find(btn=>
      (btn.dataset.favorite||btn.dataset.openImage)===id);
    if(state.returnFocus&&!state.returnFocus.isConnected){
      state.returnFocus=findById('[data-open-image]')||grid;
      if(state.returnFocus===grid)grid.setAttribute('tabindex','-1');
    }
    if(origin){
      const replacement=findById('[data-favorite]')||grid;
      if(replacement===grid)grid.setAttribute('tabindex','-1');
      replacement.focus({preventScroll:true});
    }
  }
  // Phase 4: ephemeral selection, limited to two IDs in the currently
  // loaded account. Nothing is persisted, uploaded, renamed or deleted.
  function renderCompareBar(){
    const bar=$('galleryCompareBar');
    if(!bar?.classList)return; // Optional in minimal DOM stress harnesses.
    state.compareIds=state.compareIds.filter(id=>state.images.some(item=>item.id===id)).slice(0,2);
    const count=state.compareIds.length;
    bar.classList.toggle('hidden',count===0);
    $('galleryCompareCount').textContent=count+' of 2 selected';
    $('galleryCompareHint').textContent=count===2?
      'Ready to compare cached previews side by side.':
      'Select another file using Compare on its gallery tile.';
    $('galleryCompareOpen').disabled=count!==2;
    const grid=$('galleryGrid');
    if(typeof grid?.querySelectorAll!=='function')return;
    for(const button of grid.querySelectorAll('[data-compare-image]')){
      if(!button?.dataset||typeof button.setAttribute!=='function')continue;
      const selected=state.compareIds.includes(button.dataset.compareImage);
      button.setAttribute('aria-pressed',String(selected));
      button.disabled=count===2&&!selected;
      const label=button.querySelector('span');if(label)label.textContent=selected?'Selected':'Compare';
    }
  }
  function toggleCompareSelection(id){
    if(!state.images.some(item=>item.id===id))return;
    const index=state.compareIds.indexOf(id);
    if(index>=0)state.compareIds.splice(index,1);
    else if(state.compareIds.length<2)state.compareIds.push(id);
    else {
      $('galleryCompareHint').textContent='Two already selected. Remove one to choose a different file.';
      return;
    }
    renderCompareBar();
    if($('quickPeekDialog')?.open&&state.quickPeekId===id)renderQuickPeek();
  }
  function clearCompareSelection(){
    state.compareIds=[];
    renderCompareBar();
    if($('compareDialog')?.open)$('compareDialog').close();
    if($('quickPeekDialog')?.open)renderQuickPeek();
  }
  function mediaPreviewPlaceholder(stage,message,kind){
    const div=document.createElement('div');div.className='quick-peek-placeholder';
    const symbol=document.createElement('span');symbol.setAttribute('aria-hidden','true');
    symbol.textContent=kind==='video'?'▶':kind==='pdf'?'▤':'▧';
    const heading=document.createElement('strong');
    heading.textContent=kind==='video'?'Video poster':kind==='pdf'?'PDF document':'Thumbnail preview';
    const p=document.createElement('p');p.textContent=message;
    div.append(symbol,heading,p);stage.replaceChildren(div);
  }
  function renderCachedPreview(stage,item){
    const kind=mediaKind(item),entry=state.thumbCache.get(item.id);
    if(!entry?.src){
      const error=state.thumbErrors.get(item.id);
      mediaPreviewPlaceholder(stage,error?'Preview unavailable. Open full details to retry.':
        kind==='video'?'No cached video poster. Open full details to play.':
        kind==='pdf'?'Open the PDF in Google Drive.':
        'Waiting for a standard gallery thumbnail.',kind);
      return !!entry;
    }
    const img=document.createElement('img');img.alt='Cached preview of '+item.name;
    img.decoding='async';img.loading='eager';
    img.addEventListener('error',()=>{
      if(img.isConnected)mediaPreviewPlaceholder(stage,'Cached preview could not be displayed. Open full details to retry.',kind);
    });
    stage.replaceChildren(img);
    img.src=entry.src;
    return true;
  }
  function renderQuickPeek(){
    const item=state.filtered.find(x=>x.id===state.quickPeekId);
    if(!item||!$('quickPeekDialog')?.open)return;
    const index=state.filtered.findIndex(x=>x.id===item.id);
    $('quickPeekTitle').textContent=item.name;
    $('quickPeekMeta').textContent=mediaKind(item).toUpperCase()+
      ' · '+item.folder+' · '+(index+1)+' of '+state.filtered.length;
    $('quickPeekStatus').textContent='Standard bounded thumbnails only. Video playback and full resolution are available in the full viewer.';
    $('quickPeekPrev').disabled=index<=0;
    $('quickPeekNext').disabled=index>=state.filtered.length-1;
    $('quickPeekCompare').textContent=state.compareIds.includes(item.id)?'Remove from compare':'Add to compare';
    $('quickPeekCompare').disabled=!state.compareIds.includes(item.id)&&state.compareIds.length>=2;
    renderCachedPreview($('quickPeekStage'),item);
    albumQuickRender('peek',item);
  }
  function openQuickPeek(id,origin){
    if(!state.filtered.some(item=>item.id===id)||$('imageDialog')?.open||
       $('compareDialog')?.open)return;
    state.quickPeekId=id;state.quickPeekReturnFocus=origin||document.activeElement;
    if(!$('quickPeekDialog').open)$('quickPeekDialog').showModal();
    renderQuickPeek();
    const item=state.filtered.find(x=>x.id===id);
    // This is the same eight-worker thumbnail queue as an ordinary explicit
    // detail open, not a second fetcher or automatic original download.
    if(state.connected&&item)requestThumb(item,{priority:true});
  }
  function stepQuickPeek(direction){
    const index=state.filtered.findIndex(item=>item.id===state.quickPeekId);
    const next=state.filtered[index+direction];
    if(index<0||!next)return;
    state.quickPeekId=next.id;renderQuickPeek();
    if(state.connected)requestThumb(next,{priority:true});
  }
  function quickPeekOpenDetails(){
    const id=state.quickPeekId,origin=state.quickPeekReturnFocus;
    state.quickPeekReturnFocus=null;
    if($('quickPeekDialog').open)$('quickPeekDialog').close();
    if(id)openImage(id,origin);
  }
  function renderCompareDialog(){
    const ids=state.compareIds.filter(id=>state.images.some(item=>item.id===id));
    if(ids.length!==2){if($('compareDialog').open)$('compareDialog').close();return;}
    const box=$('compareVisuals');box.replaceChildren();
    for(const id of ids){
      const item=state.images.find(x=>x.id===id);
      const pane=document.createElement('article');pane.className='compare-pane';
      const stage=document.createElement('div');stage.className='compare-pane-preview';
      renderCachedPreview(stage,item);
      const details=document.createElement('div');details.className='compare-pane-details';
      const title=document.createElement('strong');title.textContent=item.name;
      const meta=document.createElement('p');meta.textContent=mediaKind(item).toUpperCase()+' · '+item.folder;
      const description=document.createElement('p');
      description.textContent=effectiveDescription(item)||'No verified visual description available.';
      const button=document.createElement('button');button.className='btn outline';
      button.type='button';button.textContent='Open full details';
      button.addEventListener('click',()=>compareOpenDetails(id));
      details.append(title,meta,description,button);
      pane.append(stage,details);box.appendChild(pane);
    }
    $('compareStatus').textContent='Two cached previews. No originals fetched and no files modified.';
  }
  function openCompareDialog(origin){
    if(state.compareIds.length!==2)return;
    state.compareReturnFocus=origin||document.activeElement;
    if(!$('compareDialog').open)$('compareDialog').showModal();
    renderCompareDialog();
  }
  function compareOpenDetails(id){
    if(!state.images.some(item=>item.id===id))return;
    const origin=state.compareReturnFocus;state.compareReturnFocus=null;
    if($('compareDialog').open)$('compareDialog').close();
    // A saved comparison may outlive a gallery filter; move to All media
    // only when needed to ensure the existing viewer can find this file.
    if(!state.filtered.some(item=>item.id===id)){
      state.search='';state.sort='name';state.mediaType='all';state.folder='all';state.activeSavedSearch='';
      $('searchInput').value='';displayPage('all');
    }
    openImage(id,origin);
  }
  function openImage(id,origin) {
    const item=state.filtered.find(x=>x.id===id);if(!item)return;
    stopVideo();state.returnFocus=origin||null;state.activeImage=item;
    populateImageDialog();
    if(!$('imageDialog').open)$('imageDialog').showModal();
    if(state.connected)requestThumb(item,{priority:true});
  }
  function populateImageDialog() {
    const item=state.activeImage;if(!item)return;
    $('modalLocation').textContent=item.folder;
    $('modalCollection').textContent=item.collection.toUpperCase();
    $('modalTitle').textContent=item.name;
    $('modalDescription').textContent=effectiveDescription(item)||'This image has no verified description yet.';
    const fields=[['Tags',effectiveTags(item)||'Not indexed'],['Capture date',item.captureDate||'Unknown or unverified'],
       ['Memory Lane date',memorySourceLabel(item)],
      ['Local review',reviewStage(item).replace('-',' ')],
      ['Source review',item.review||'Not reviewed'],['Source confidence',item.confidence||'Not provided']];
    $('modalMeta').innerHTML=fields.map(([key,val])=>`<dt>${escapeHTML(key)}</dt><dd>${escapeHTML(val)}</dd>`).join('');
    const link=$('openDriveLink');link.href=linkToDrive(item)||'#';link.classList.toggle('hidden',!linkToDrive(item));
    $('favoriteImage').disabled=item.demo;updateFavoriteButton();
    albumQuickRender('detail',item);
    populateReviewEditor(item);
    videoUpdateEvidence(item);
    $('storyboardButton').classList.toggle('hidden',item.demo||mediaKind(item)!=='video');
    const playable=mediaKind(item)==='video'||isGIF(item);
    $('playVideoButton').classList.toggle('hidden',!playable||item.demo);
    $('playVideoButton').textContent=isGIF(item)?'▶ Play GIF animation':'▶ Play video';
    $('viewOriginalButton').classList.toggle('hidden',item.demo||!state.connected||!['image/jpeg','image/png','image/webp'].includes(item.mime));
    renderModalPicture();
  }
  function renderModalPicture() {
    const item=state.activeImage;if(!item)return;
    const entry=state.thumbCache.get(item.id);
    const style=folderStyle(item.folder), error=state.thumbErrors.get(item.id), kind=mediaKind(item);
    $('retryPreview').classList.toggle('hidden',item.demo||!error||kind==='pdf');
    $('generatePosterButton').classList.toggle('hidden',item.demo||kind!=='video');
    $('generatePosterButton').disabled=!!state.posterController||
      !videoLibrary.videoEligibility(item,{operation:'storyboard',canPlay:!!document.createElement('video').canPlayType?.(item.mime||'')}).allowed||!state.connected;
    $('generatePosterButton').title=item.size>MAX_POSTER_VIDEO?'12 MB thumbnail limit':'Create a local preview frame without modifying the original';
    const diagnostic=kind==='video'||isGIF(item)||!!error;
    $('mediaDiagnostics').classList.toggle('hidden',!diagnostic);
    if(diagnostic)renderMediaDiagnostic(item);
    if(state.playingMediaId===item.id && (state.videoObjectUrl||state.videoStreamId)) return; // Preserve live playback and original-image zoom.
    $('previewDetails').textContent=kind==='video' ? `Video · ${humanBytes(item.size)} · larger clips stream securely using the updated Windows launcher.` : isGIF(item)? `GIF · ${humanBytes(item.size)} · select ▶ to play; larger animations stream on demand.` : kind==='pdf' ? 'PDF document · use Open in Drive' : error ? error : (entry ? 'Drive preview' : 'Waiting for Google preview…');
    const poster=entry?`<img src="${escapeHTML(entry.src)}" alt="${escapeHTML(item.description||item.name)}">`:`<div class="tile-placeholder"><span class="placeholder-symbol">${kind==='video'?'▶':kind==='pdf'?'▤':escapeHTML(style.icon)}</span><small>${kind==='video'?'Video preview available on demand':kind==='pdf'?'Open in Drive to view the document':item.demo?'Design preview':error?'Preview unavailable; use Retry or Open in Drive':'Preview loading…'}</small></div>`;
    const playable=!item.demo&&(kind==='video'||isGIF(item));
    const oversized=kind==='video'&&item.size>videoLibrary.VIDEO_STREAM_MAX || isGIF(item)&&item.size>256*1024*1024;
    if(playable)setMediaPlaybackState(oversized?'error':'ready',oversized?'Open in Drive':'Ready to play',item.id);
    else $('mediaPlaybackState').hidden=true;
    const drive=oversized?linkToDrive(item):'';
    const label=isGIF(item)?'Play GIF animation':'Play video';
    const affordance=!playable?'':oversized&&drive?
      `<a class="media-play-overlay media-play-external" href="${escapeHTML(drive)}" target="_blank" rel="noopener noreferrer" aria-label="Open large media in Google Drive"><span class="media-play-icon" aria-hidden="true">↗</span><span>Open in Drive</span></a>`:
      `<button class="media-play-overlay" id="modalPlayOverlay" type="button" aria-label="${label}"><span class="media-play-icon" aria-hidden="true">▶</span><span class="media-play-label">${oversized?'Preview unavailable':label}</span></button>`;
    const hint=!playable?'':`<p class="media-play-hint" id="modalPlayHint" role="status" aria-live="polite">${oversized?'Larger than the in-app preview limit. Open in Drive for playback.':'Select ▶ to load and play the private media preview.'}</p>`;
    $('modalPicture').innerHTML=playable?
      `<div class="media-preview-stage">${poster}${affordance}${hint}</div>`:poster;
    $('modalPlayOverlay')?.addEventListener('click',()=>void playVideo());
    const tools=['playVideoButton','viewOriginalButton','retryPreview','generatePosterButton','storyboardButton','storyboardCancel'];
    $('mediaToolstrip').classList.toggle('hidden',tools.every(id=>$(id).classList.contains('hidden')));
    const pic=$('modalPicture').querySelector('img');
    if(pic)pic.onerror=()=>{if(entry?.kind==='signed')handleSignedImageFailure(item.id);else{state.thumbErrors.set(item.id,'Image format not supported by browser');paintThumb(item.id,null);}};
  }
  function updateFavoriteButton(){const on=state.favorites.has(state.activeImage?.id);$('favoriteImage').textContent=on?'♥ Favorited':'♡ Favorite';}
  function stopVideo(){
    state.videoController?.abort();state.videoController=null;
    state.posterController?.abort();state.posterController=null;
    videoClearStoryboard();
    $('generatePosterButton').disabled=false;
    const el=$('modalPicture').querySelector('video');if(el)el.pause();
    if(state.videoObjectUrl)URL.revokeObjectURL(state.videoObjectUrl);
    if(state.videoStreamId){const id=state.videoStreamId;state.videoStreamId='';void nativeMediaStop(id);}
    state.videoLastRenew=0;
    state.videoObjectUrl=null;
    state.playingMediaId=null;
    // Closing or stepping away while a download is pending must not leave
    // the Play button disabled for the next image.
    $('playVideoButton').disabled=false;
  }
  function renderMediaDiagnostic(item){
    const reason=state.posterError.get(item.id)||state.thumbErrors.get(item.id)||'';
    const entry=state.thumbCache.get(item.id);
    const label=entry?(entry.kind==='generated'?'Locally generated still':entry.kind==='signed'?'Google Drive thumbnail':'Authenticated image'):'Unavailable';
    $('mediaDiagnostics').textContent=`Format: ${item.mime||'Unknown'} · Size: ${humanBytes(item.size)} · Thumbnail: ${label}${reason?' · Note: '+reason:''}`;
    if(mediaKind(item)==='video')videoUpdateEvidence(item);
  }
  async function videoFrameBlob(source,mime,signal){
    // Extract one frame with the browser's decoder. The original file is never modified.
    const mediaUrl=URL.createObjectURL(new Blob([source],{type:mime||'video/mp4'}));
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.preload='auto';
    try{
      await new Promise((resolve,reject)=>{
        let done=false;
        const finish=(error)=>{
          if(done)return;
          done=true;clearTimeout(timer);
          video.removeEventListener('loadeddata',onLoaded);
          video.removeEventListener('error',onError);
          signal?.removeEventListener('abort',onAbort);
          if(error)reject(error);else resolve();
        };
        const onLoaded=()=>video.videoWidth&&video.videoHeight ?
          finish():finish(new Error('Video contains no usable picture'));
        const onError=()=>finish(new Error('This video format cannot produce a thumbnail in your browser'));
        const onAbort=()=>finish(new Error('Thumbnail generation cancelled'));
        const timer=setTimeout(()=>finish(new Error('Frame extraction timed out')),9000);
        video.addEventListener('loadeddata',onLoaded,{once:true});
        video.addEventListener('error',onError,{once:true});
        signal?.addEventListener('abort',onAbort,{once:true});
        video.src=mediaUrl;
        video.load();
      });
      if(signal?.aborted)throw new Error('Thumbnail generation cancelled');
      const scale=Math.min(1,440/video.videoWidth,440/video.videoHeight);
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error('Canvas rendering unavailable');
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      const still=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.78));
      if(!still)throw new Error('Image encoding failed');
      return still;
    }finally{
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(mediaUrl);
    }
  }
  async function generateVideoThumbnail(){
    const item=state.activeImage;
    if(!item||mediaKind(item)!=='video'||item.demo||state.posterController)return;
    if(item.size>MAX_POSTER_VIDEO){
      $('previewDetails').textContent='This clip exceeds the 12 MB thumbnail limit. You can still play it normally.';
      return;
    }
    const controller=new AbortController();
    state.posterController=controller;state.posterWorkingId=item.id;
    $('generatePosterButton').disabled=true;
    $('previewDetails').textContent='Creating a video thumbnail on this device…';
    try{
      const url=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media&supportsAllDrives=true`;
      const source=await googleGet(url,{blob:true,maxBytes:MAX_POSTER_VIDEO,signal:controller.signal});
      await videoCheckSignature(source,item);
      if(controller.signal.aborted||state.posterController!==controller||state.activeImage?.id!==item.id)return;
      const jpeg=await videoFrameBlob(source,item.mime,controller.signal);
      if(controller.signal.aborted||state.posterController!==controller||state.activeImage?.id!==item.id)return;
      const src=URL.createObjectURL(jpeg);
      state.thumbErrors.delete(item.id);state.posterError.delete(item.id);
      putThumb(item.id,{src,objectUrl:true,kind:'generated',bytes:jpeg.size});
      const previous=videoSession(item);
      state.videoSessionEvidence.set(item.id,{...previous,poster:true});
      videoUpdateEvidence(item);
      $('previewDetails').textContent='Preview frame saved in memory for this session. Original video unchanged.';
    }catch(error){
      if(!controller.signal.aborted&&state.activeImage?.id===item.id){
        const reason=error?.message||'Thumbnail decoding failed';
        state.posterError.set(item.id,reason);
        $('previewDetails').textContent=`Could not generate thumbnail: ${reason}. The video can still play.`;
        renderMediaDiagnostic(item);
      }
    }finally{
      if(state.posterController===controller){
        state.posterController=null;state.posterWorkingId=null;
        $('generatePosterButton').disabled=false;
      }
    }
  }
async function nativeMediaPost(route,body,signal){
    if(!desktopNonce){
      const response=await fetch('/__vault_update/status',{cache:'no-store',credentials:'omit',signal});
      if(!response.ok)throw new Error('Secure streaming requires the v2.1.45 Windows executable.');
      const status=await response.json();
      if(typeof status.nonce!=='string'||!status.nonce)throw new Error('Native session token unavailable.');
      desktopNonce=status.nonce;
    }
    const response=await fetch('/__vault_media/'+route,{method:'POST',cache:'no-store',credentials:'omit',signal,
      headers:{'Content-Type':'application/json','X-Vault-Nonce':desktopNonce},body:JSON.stringify(body)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(String(result.error||'Native media server unavailable').slice(0,240));
    return result;
  }
  async function nativeMediaStart(item,mode,signal){
    const epoch=state.authEpoch,account=state.driveIdentity,sheet=state.config.sheetId;
    const response=await fetch('/__vault_media/status',{cache:'no-store',credentials:'omit',signal});
    if(!response.ok)throw new Error('Large media streaming requires the v2.1.45 Windows executable, not a UI-only patch.');
    const cap=await response.json();
    const max=Number(mode==='video'?cap.maxVideoBytes:cap.maxImageBytes);
    if(!cap.available||!cap.streaming||!Number.isSafeInteger(item.size)||item.size<=0||item.size>max)
      throw new Error('This file is not eligible for safe native streaming.');
    if(state.authProvider==='desktop'&&Date.now()>state.expiry-15000)
      await resumeDesktopSession({silent:true,load:false,allowBrowser:true});
    if(!state.connected||epoch!==state.authEpoch||account!==state.driveIdentity||
       sheet!==state.config.sheetId||!state.accessToken||Date.now()>state.expiry)
      throw new Error('The Google sign-in changed or expired. Please reconnect.');
    const ticket=await nativeMediaPost('start',{driveId:item.id,mime:item.mime,size:item.size,
      mode,accessToken:state.accessToken},signal);
    if(!/^[0-9a-f]{48}$/.test(String(ticket.id||''))||
       ticket.url!=='/__vault_media/stream/'+ticket.id||
       ticket.mime!==item.mime||Number(ticket.size)!==Number(item.size))
      throw new Error('Unexpected native playback ticket.');
    if(signal?.aborted||epoch!==state.authEpoch||account!==state.driveIdentity||
      sheet!==state.config.sheetId){
      void nativeMediaStop(ticket.id);
      throw new Error('Streaming cancelled or account changed.');
    }
    return ticket;
  }
  async function nativeMediaStop(id){
    if(!/^[0-9a-f]{48}$/.test(String(id||'')))return;
    try{await nativeMediaPost('stop',{id});}catch{/* Host also expires unused tickets. */}
  }
  async function nativeMediaRenew(id){
    if(id!==state.videoStreamId||!state.connected)return;
    if(state.authProvider==='desktop'&&Date.now()>state.expiry-90000)
      await resumeDesktopSession({silent:true,load:false,allowBrowser:true});
    if(Date.now()>state.expiry||!state.accessToken)throw new Error('Google sign-in expired.');
    await nativeMediaPost('renew',{id,accessToken:state.accessToken});
  }
  // Playback feedback is derived from HTMLMediaElement events, never from a
  // guessed decoder or network progress. It is scoped to the active item.
  function setMediaPlaybackState(status,label,id){
    if(id&&state.activeImage?.id!==id)return;
    const el=$('mediaPlaybackState');if(!el||!el.dataset)return;
    el.hidden=false;el.dataset.status=status;el.textContent=label;
  }
  function bindVideoPlaybackState(video,item){
    // The status is supplemental. Older lightweight host/test media elements
    // without DOM event APIs must still play through the original path.
    if(typeof video?.addEventListener!=='function')return;
    const set=(status,label)=>{
      if(state.activeImage?.id!==item.id||state.playingMediaId!==item.id||!video.isConnected)return;
      setMediaPlaybackState(status,label,item.id);
    };
    video.addEventListener('loadedmetadata',()=>set('ready','Video ready'));
    video.addEventListener('waiting',()=>set('buffering','Buffering video…'));
    video.addEventListener('stalled',()=>set('buffering','Waiting for video data…'));
    video.addEventListener('seeking',()=>set('seeking','Seeking…'));
    video.addEventListener('seeked',()=>set(video.paused?'paused':'playing',video.paused?'Paused':'Playing'));
    video.addEventListener('playing',()=>set('playing','Playing'));
    video.addEventListener('pause',()=>{if(!video.ended)set('paused','Paused');});
    video.addEventListener('ended',()=>set('ready','Playback finished'));
    video.addEventListener('error',()=>set('error','Video cannot be played here'));
  }
  function nativeMediaShowPlayer(item,ticket,clip){
    state.videoStreamId=ticket.id;state.playingMediaId=item.id;state.videoLastRenew=Date.now();
    $('modalPicture').innerHTML='';
    if(!clip){
      const img=document.createElement('img');img.alt=item.description||item.name;
      img.onerror=()=>{if(state.playingMediaId===item.id)$('previewDetails').textContent='GIF decoder or stream failed. Open in Drive.';};
      img.src=ticket.url;$('modalPicture').appendChild(img);
      $('previewDetails').textContent='Large GIF streaming on demand. Closing this viewer stops it.';
      setMediaPlaybackState('playing','Animation streaming',item.id);
      return;
    }
    const video=document.createElement('video');
    video.controls=true;video.playsInline=true;video.preload='metadata';
    video.setAttribute('aria-label',item.name);
    bindVideoPlaybackState(video,item);
    video.onerror=()=>{if(state.playingMediaId===item.id)
      $('previewDetails').textContent='Streaming interrupted by network, permissions or codec. Retry Play or open in Drive.';};
    video.onended=()=>{
      if(state.playingMediaId!==item.id)return;
      state.videoSessionEvidence.set(item.id,{...videoSession(item),playbackEnded:true});
      videoUpdateEvidence(item);
    };
    video.ontimeupdate=()=>{
      if(state.videoStreamId!==ticket.id||Date.now()-state.videoLastRenew<20*60*1000)return;
      state.videoLastRenew=Date.now();
      void nativeMediaRenew(ticket.id).catch(error=>{
        if(state.videoStreamId===ticket.id)$('previewDetails').textContent='Stream may need Google sign-in: '+error.message;
      });
    };
    video.src=ticket.url;$('modalPicture').appendChild(video);
    setMediaPlaybackState('loading','Connecting to private stream…',item.id);
    $('previewDetails').textContent='Secure Drive streaming. Pause and seek without downloading the entire video.';
    video.onloadedmetadata=()=>{
      if(state.videoStreamId===ticket.id)
        $('previewDetails').textContent='Video metadata decoded. Use ▶, pause or seek controls.';
    };
    video.play().catch(()=>{
      if(state.videoStreamId===ticket.id){
        $('previewDetails').textContent='Playback could not start automatically. Press ▶ or open in Drive.';
        setMediaPlaybackState('paused','Press play to start',item.id);
      }
    });
  }
  async function viewOriginalImage(){
    const item=state.activeImage;
    if(!item||item.demo||!state.connected||!['image/jpeg','image/png','image/webp'].includes(item.mime))return;
    if(!Number.isSafeInteger(item.size)||item.size<=0||item.size>256*1024*1024){
      $('previewDetails').textContent='Image exceeds the 256 MiB safe original-view limit. Open in Drive.';return;
    }
    stopVideo();
    const controller=new AbortController();state.videoController=controller;
    const button=$('viewOriginalButton');button.disabled=true;
    $('previewDetails').textContent='Opening private full-resolution image…';
    let url='',ticketId='',objectUrl='';
    try{
      try{
        const ticket=await nativeMediaStart(item,'image',controller.signal);
        ticketId=ticket.id;url=ticket.url;
      }catch(error){
        if(!String(error.message||'').includes('v2.1.45 Windows executable')||item.size>64*1024*1024)throw error;
        const source='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(item.id)+
          '?alt=media&supportsAllDrives=true';
        const blob=await googleGet(source,{blob:true,maxBytes:64*1024*1024,signal:controller.signal});
        if(blob.size!==item.size)throw new Error('Drive media size changed.');
        objectUrl=URL.createObjectURL(new Blob([blob],{type:item.mime}));url=objectUrl;
      }
      if(controller.signal.aborted||state.videoController!==controller||state.activeImage?.id!==item.id){
        if(ticketId)void nativeMediaStop(ticketId);
        if(objectUrl)URL.revokeObjectURL(objectUrl);
        return;
      }
      state.videoStreamId=ticketId;state.videoObjectUrl=objectUrl||null;state.playingMediaId=item.id;
      const stage=document.createElement('div');stage.className='original-view-stage';
      const toolbar=document.createElement('div');toolbar.className='original-view-controls';
      const viewport=document.createElement('div');viewport.className='original-view-viewport';
      const img=document.createElement('img');img.alt=item.description||item.name;img.decoding='async';
      let zoom=1;
      const apply=(next)=>{
        zoom=Math.max(1,Math.min(4,next));
        img.style.maxWidth=zoom===1?'100%':'none';
        img.style.maxHeight=zoom===1?'70vh':'none';
        img.style.width=zoom===1?'auto':(zoom*100)+'%';
      };
      for(const [label,delta] of [['−',-0.5],['Fit',0],['+',0.5]]){
        const button=document.createElement('button');
        button.type='button';button.className='btn outline';button.textContent=label;
        button.setAttribute('aria-label',delta===0?'Fit original image':delta>0?'Zoom in':'Zoom out');
        button.onclick=()=>apply(delta===0?1:zoom+delta);
        toolbar.appendChild(button);
      }
      img.onload=()=>{if(state.playingMediaId===item.id)
        $('previewDetails').textContent='Original '+img.naturalWidth+' × '+img.naturalHeight+' · zoom up to 4×. Drive unchanged.';};
      img.onerror=()=>{if(state.playingMediaId===item.id)
        $('previewDetails').textContent='Full-resolution image could not be decoded here. Open in Drive.';};
      viewport.appendChild(img);stage.appendChild(toolbar);stage.appendChild(viewport);
      $('modalPicture').innerHTML='';$('modalPicture').appendChild(stage);
      img.src=url;
    }catch(error){
      if(ticketId)void nativeMediaStop(ticketId);
      if(objectUrl)URL.revokeObjectURL(objectUrl);
      if(!controller.signal.aborted&&state.activeImage?.id===item.id)
        $('previewDetails').textContent='Full resolution unavailable: '+error.message+'. Open in Drive.';
    }finally{button.disabled=false;}
  }
  function modalPlayFeedback(message,{busy=false}={}){
    const hint=$('modalPlayHint'),button=$('modalPlayOverlay');
    if(hint)hint.textContent=message;
    if(button){
      button.disabled=busy;
      button.classList.toggle('is-loading',busy);
      const label=button.querySelector('.media-play-label');
      if(label)label.textContent=busy?'Loading…':'Play again';
    }
  }
  async function playVideo(blobOnly=false){
    const item=state.activeImage;
    // A media error can race the original Play click's finally block.
    // Only a deliberate one-time fallback may bypass the busy button.
    if($('playVideoButton').disabled&&blobOnly!==true)return;
    if(!item)return;
    const gif=isGIF(item),clip=mediaKind(item)==='video';
    if(!gif&&!clip)return;
    const maxBytes=gif?MAX_GIF_PREVIEW:MAX_VIDEO_PREVIEW;
    const large=item.size>maxBytes;
    if(clip&&!videoLibrary.videoStreamEligibility(item).allowed){
      const message=videoLibrary.videoStreamEligibility(item).reason;
      $('previewDetails').textContent=message;modalPlayFeedback(message);
      setMediaPlaybackState('error','Cannot play this file',item.id);return;
    }
    if(gif&&(!Number.isSafeInteger(item.size)||item.size<=0||item.size>256*1024*1024)){
      const message='GIF exceeds the 256 MiB safe streaming limit. Open in Drive.';
      $('previewDetails').textContent=message;modalPlayFeedback(message);
      setMediaPlaybackState('error','Open in Drive',item.id);return;
    }
    // Attempt decoding instead of rejecting a container-only canPlayType() result.
    stopVideo();
    const controller=new AbortController();state.videoController=controller;
    const button=$('playVideoButton');button.disabled=true;
    const loading=gif?'Loading animated GIF…':'Loading private video preview…';
    setMediaPlaybackState('loading',loading,item.id);
    $('previewDetails').textContent=loading;
    modalPlayFeedback(loading,{busy:true});
    try{
      // Stream every video, including tiny MP4/WebM clips. On a legacy host,
      // or when a small stream cannot decode, use one bounded Blob fallback.
      if((clip||large)&&blobOnly!==true){
        let ticket;
        try{
          ticket=await nativeMediaStart(item,gif?'image':'video',controller.signal);
        }catch(error){
          if(large)throw error;
          ticket=null;
        }
        if(ticket){
          if(state.videoController!==controller||controller.signal.aborted||
             state.activeImage?.id!==item.id){
            void nativeMediaStop(ticket.id);return;
          }
          nativeMediaShowPlayer(item,ticket,clip);
          if(clip&&!large){
            const video=$('modalPicture').querySelector('video');
            if(video)video.onerror=()=>{
              if(state.videoController!==controller||controller.signal.aborted||
                 state.videoStreamId!==ticket.id||state.activeImage?.id!==item.id)return;
              $('previewDetails').textContent='Local streaming failed. Retrying a small authenticated preview…';
              // Only one fallback; its Blob path cannot re-enter streaming.
              void playVideo(true);
            };
          }
          return;
        }
      }
      if(large)throw new Error('Large media requires the updated Windows launcher.');
      const url=`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media&supportsAllDrives=true`;
      const source=await googleGet(url,{blob:true,maxBytes,signal:controller.signal});
      // The previous hard-coded MP4 ftyp offset rejected valid videos with
      // different leading boxes. Browser decoding, not a heuristic, decides.
      // Live Drive bytes may be newer than a stale Sheet size. The bounded
      // authenticated response is safe to decode even if catalog metadata drifts.
      if(state.videoController!==controller||state.activeImage?.id!==item.id||controller.signal.aborted)return;
      // Drive sometimes returns application/octet-stream. The inventory's verified
      // MIME tells the browser how to decode this private, in-memory file.
      const media=new Blob([source],{type:gif?'image/gif':item.mime});
      if(media.size>maxBytes)throw new Error('Media exceeds preview size limit.');
      const objectUrl=URL.createObjectURL(media);
      state.videoObjectUrl=objectUrl;state.playingMediaId=item.id;
      $('modalPicture').innerHTML='';
      if(gif){
        const img=document.createElement('img');
        img.alt=item.description||item.name;
        img.onerror=()=>{
          if(state.playingMediaId===item.id)$('previewDetails').textContent='Animated GIF could not be decoded. Open in Drive instead.';
        };
        img.src=objectUrl;
        $('modalPicture').appendChild(img);
        $('previewDetails').textContent='Animated GIF loaded locally. Close this viewer to free its memory.';
        setMediaPlaybackState('playing','Animation loaded',item.id);
      }else{
        const video=document.createElement('video');
        video.controls=true;video.playsInline=true;video.autoplay=false;video.preload='metadata';
        video.setAttribute('aria-label',item.name);
        bindVideoPlaybackState(video,item);
        video.onerror=()=>{
          if(state.playingMediaId===item.id){
            const code=video.error?.code;
            const reason=code===2?'The browser could not read the video.':
              code===3?'The video decoder rejected its content.':
              code===4?'The video codec or format is unsupported here.':
              'The video could not be opened.';
            $('previewDetails').textContent=reason+' Open in Drive or try a compatible file.';
          }
        };
        video.onended=()=>{
          if(state.playingMediaId!==item.id)return;
          state.videoSessionEvidence.set(item.id,{...videoSession(item),playbackEnded:true});
          videoUpdateEvidence(item);
        };
        video.onloadedmetadata=()=>{
          if(state.playingMediaId===item.id)
            $('previewDetails').textContent='Video metadata decoded. Use the player to pause, play or seek.';
        };
        video.src=objectUrl;
        $('modalPicture').appendChild(video);
        $('previewDetails').textContent='Opening small video in the decoder…';
        // A browser may reject autoplay once the authenticated download finishes.
        video.play().catch(()=>{
          if(state.playingMediaId===item.id){
            $('previewDetails').textContent='Video ready. Press ▶ in the player to start playback.';
            setMediaPlaybackState('paused','Press play to start',item.id);
          }
        });
      }
    }catch(error){
      if(!controller.signal.aborted && state.activeImage?.id===item.id){
        const message=`Cannot preview ${gif?'GIF':'video'}: ${error.message}. Open in Drive or retry.`;
        $('previewDetails').textContent=message;
        modalPlayFeedback(message);
        setMediaPlaybackState('error','Playback failed · retry or open in Drive',item.id);
      }
    }finally{
      if(state.videoController===controller){
        button.disabled=false;
        if(!state.videoObjectUrl&&!state.videoStreamId){
          const overlay=$('modalPlayOverlay');
          if(overlay){
            overlay.disabled=false;
            overlay.classList.remove('is-loading');
          }
        }
      }
    }
  }
  function stepImage(direction) {
    if(!state.activeImage)return;
    if(state.reviewDirty&&!confirm('Discard unsaved changes to this review?'))return;
    state.reviewDirty=false;
    const at=state.filtered.findIndex(x=>x.id===state.activeImage.id);const next=state.filtered[at+direction];
    if(next){stopVideo();state.activeImage=next;populateImageDialog();if(state.connected)requestThumb(next,{priority:true});}
  }
  function closeImage(){
    if(state.reviewDirty&&!confirm('Discard unsaved review changes?'))return;
    state.reviewDirty=false;stopVideo();
    if($('imageDialog').open)$('imageDialog').close();
    state.activeImage=null;
    // Run synchronously on the explicit Close action so album counts are
    // correct before the queued native dialog close event is dispatched.
    albumRefreshOnClose();
    if(state.returnFocus?.isConnected)state.returnFocus.focus();
  }
  async function installApp(){
    const dialog=$('installDialog');
    if(!dialog.open)dialog.showModal();
    $('winInstallSection').hidden=true;
    $('winInstallButton').disabled=true;
    try{
      const response=await fetch('/__vault_windows/status',{cache:'no-store'});
      if(!response.ok)throw new Error('Not a native Windows launcher');
      const status=await response.json();
      if(!status.available||!dialog.open)return;
      $('winInstallSection').hidden=false;
      $('winInstallButton').disabled=false;
      $('winInstallStatus').textContent=status.installedHere?
        'You are running a versioned Windows launcher. Set up again to repair or refresh its shortcuts.':
        'Windows will ask you to confirm. A versioned app copy and shortcuts will be created only if you choose Yes.';
    }catch{
      // Web previews and older EXEs have no native shortcut API.
      $('winInstallSection').hidden=true;
    }
  }
  function installBrowserApp(){
    if(!state.installPrompt){
      $('installBrowserStatus').textContent='Use your Edge or Chrome menu to install. The local Windows launcher must remain running.';
      return;
    }
    const prompt=state.installPrompt;state.installPrompt=null;
    prompt.prompt();
    prompt.userChoice?.catch(()=>{});
    if($('installDialog').open)$('installDialog').close();
  }
  async function installWindowsShortcuts(){
    const button=$('winInstallButton'),status=$('winInstallStatus');
    button.disabled=true;status.textContent='Waiting for your Windows confirmation…';
    try{
      if(!state.updater?.nonce && !await getUpdateStatus())
        throw new Error('This requires the current native Windows EXE, not a UI-only patch.');
      const result=await updateRequest('/__vault_windows/install',{body:'{}'});
      status.textContent=result.message||'Windows shortcuts installed.';
    }catch(error){
      status.textContent=error.message||'Windows setup failed.';
    }finally{button.disabled=false;}
  }
  function showUpdateMessage(message,error=false){const el=$('updateStatusMessage');el.textContent=message;el.classList.toggle('error',error);}
  function updateRepoValue(){return $('updateRepo').value.trim();}
  function validRepo(repo){return /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)&&!repo.includes('..');}
  function publicReleasesURL(repo){
    return validRepo(repo)?'https://github.com/'+repo+'/releases/latest':'';
  }
  function vettedReleaseURL(repo, value){
    if(!validRepo(repo)||typeof value!=='string')return '';
    try{
      const url=new URL(value);
      if(url.protocol!=='https:'||url.hostname!=='github.com'||url.username||url.password||
         url.search||url.hash)return '';
      const prefix='/'+repo.toLowerCase()+'/releases/';
      const path=url.pathname.toLowerCase();
      if(path===prefix+'latest')return url.href;
      if(!path.startsWith(prefix+'tag/'))return '';
      const tag=url.pathname.slice((prefix+'tag/').length);
      return /^v?\d+\.\d+\.\d+$/.test(tag)?url.href:'';
    }catch{return '';}
  }
  const OFFICIAL_NATIVE_REPO='zackadoorie-cpu/jacks-image-vault';
  function nativeVersionCompare(a,b){
    const parts=v=>/^v?\d+\.\d+\.\d+$/.test(String(v||''))?String(v).replace(/^v/,'').split('.').map(x=>x.replace(/^0+(?=\d)/,'')):null;
    const x=parts(a),y=parts(b);if(!x||!y)return null;
    for(let i=0;i<3;i++){if(x[i].length!==y[i].length)return x[i].length>y[i].length?1:-1;if(x[i]!==y[i])return x[i]>y[i]?1:-1;}
    return 0;
  }
  function nativeAssetLink(repo,tag,value,bundle=false){
    if(String(repo).toLowerCase()!==OFFICIAL_NATIVE_REPO||nativeVersionCompare(tag,tag)!==0)return '';
    const version=String(tag).replace(/^v/,''),name=bundle?'Jacks_Image_Vault_Desktop_Bundle_v'+version+'.zip':'Jacks_Image_Vault_'+version+'.exe';
    const expected='https://github.com/'+OFFICIAL_NATIVE_REPO+'/releases/download/'+tag+'/'+name;
    return value===expected?expected:'';
  }
  function nativeSetLink(id,url){const e=$(id);if(!e)return;e.hidden=!url;if(url)e.href=url;else e.removeAttribute('href');}
  function renderNativeVersions(status){
    const e=$('nativeEngineVersion'),w=$('nativeVersionWarning');if(!e||!w)return;
    const native=status?.builtinVersion,ui=status?.version;
    e.textContent=nativeVersionCompare(native,native)===0?'v'+String(native).replace(/^v/,''):'Unknown';
    w.textContent=nativeVersionCompare(ui,native)===1?'UI is newer than the native engine. Native features may not work until you install the matching Windows executable.':nativeVersionCompare(ui,native)===null?'Native version could not be verified.':'Native engine and gallery UI are aligned.';
  }
  function renderNativeRelease(repo,data){
    const e=$('nativeReleaseStatus'),btn=$('stageNativeButton');if(!e||!btn)return;
    const native=data?.nativeVersion||state.updater?.builtinVersion;
    const newer=data&&String(repo).toLowerCase()===OFFICIAL_NATIVE_REPO&&nativeVersionCompare(data.releaseVersion,native)===1;
    nativeSetLink('nativeExeLink',data?nativeAssetLink(repo,data.releaseVersion,data.nativeDownloadURL):'');
    nativeSetLink('nativeBundleLink',data?nativeAssetLink(repo,data.releaseVersion,data.desktopBundleURL,true):'');
    btn.disabled=!(newer&&data.nativeStageAvailable===true&&nativeAssetLink(repo,data.releaseVersion,data.nativeDownloadURL));
    e.textContent=newer?'Windows engine update '+data.releaseVersion+' available, even if the UI is current. '+(data.nativeStageAvailable?'Stage the standalone EXE or download the desktop bundle.':'Use the official release page to download the full bundle or EXE.'):'No newer official Windows engine confirmed. Check GitHub for updates.';
    return !!newer;
  }
  async function stageNativeUpdate(){
    const data=state.remoteRelease,repo=updateRepoValue(),button=$('stageNativeButton');
    if(!data||!data.nativeStageAvailable||!nativeAssetLink(repo,data.releaseVersion,data.nativeDownloadURL))return;
    if(!confirm('Download and verify the official standalone Windows EXE '+data.releaseVersion+'? It will not be launched or replace your current executable.'))return;
    button.disabled=true;$('nativeStageStatus').textContent='Downloading and verifying SHA-256…';
    try{
      const result=await updateRequest('/__vault_update/stage-native',{body:JSON.stringify({Version:data.releaseVersion})});
      $('nativeStageStatus').textContent=result.message+' Path: '+result.path;
    }catch(e){$('nativeStageStatus').textContent='Native staging failed: '+e.message+' Use the official release link.';}
    finally{renderNativeRelease(repo,state.remoteRelease);}
  }
  function setManualReleaseLink(repo, value){
    const link=$('manualReleaseLink');
    if(!link)return;
    const safe=vettedReleaseURL(repo,value);
    link.hidden=!safe;
    if(safe)link.href=safe;else link.removeAttribute('href');
  }
  async function getUpdateStatus(){
    try {
      const res=await fetch('/__vault_update/status',{cache:'no-store'});
      if(!res.ok)throw new Error('Update engine unavailable');
      const status=await res.json();state.updater=status;renderNativeVersions(status);
      $('appVersion').textContent=`v${status.version.replace(/^v/,'')} · ${status.source}`;
      $('rollbackButton').disabled=!status.canRollback;
      $('resetButton').disabled=status.source==='built-in';
      showUpdateMessage(status.warning||status.notice||'Ready. Install a local patch or check your GitHub releases.',!!status.warning);
      return status;
    }catch{
      showUpdateMessage('Update controls work only with the new Windows v2 EXE.',true);
      $('appVersion').textContent='No native updater';renderNativeVersions(null);return null;
    }
  }
  async function openUpdates(){
    $('updateRepo').value=state.updateRepo;
    setManualReleaseLink(state.updateRepo,publicReleasesURL(state.updateRepo));
    renderNativeRelease(state.updateRepo,null);
    $('updatesDialog').showModal();await getUpdateStatus();
  }
  function saveUpdateRepo(){
    const repo=updateRepoValue();
    if(repo&&!validRepo(repo)){showUpdateMessage('Enter a GitHub repository as owner/repo.',true);return false;}
    state.updateRepo=repo;state.remoteRelease=null;$('githubInstallButton').disabled=true;renderNativeRelease(repo,null);
    setManualReleaseLink(repo,publicReleasesURL(repo));
    try {if(repo)localStorage.setItem(REPO_STORAGE,repo);else localStorage.removeItem(REPO_STORAGE);localStorage.removeItem(UPDATE_CHECK_STORAGE);}
    catch {showUpdateMessage('Browser storage unavailable; repository saved only until reload.',true);return false;}
    showUpdateMessage(repo?'Repository saved. Updates are checked once per day, and installation is always your choice.':'GitHub repository cleared. Local ZIP patches still work.');return true;
  }
  async function checkGithub({automatic=false}={}){
    const repo=automatic?state.updateRepo:updateRepoValue();
    if(!validRepo(repo)){
      if(!automatic)showUpdateMessage('Enter a public GitHub repository as owner/repo first.',true);
      return;
    }
    const btn=$('updateCheckButton');
    btn.disabled=true;
    $('githubInstallButton').disabled=true;
    state.remoteRelease=null;renderNativeRelease(repo,null);
    // Manual recovery must remain visible even if native discovery fails.
    setManualReleaseLink(repo,publicReleasesURL(repo));
    try{
      const res=await fetch('/__vault_update/check?repo='+encodeURIComponent(repo),{cache:'no-store'});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||('GitHub returned HTTP '+res.status));
      state.remoteRelease=data;
      const nativeNewer=renderNativeRelease(repo,data);
      setManualReleaseLink(repo,data.releaseURL||publicReleasesURL(repo));
      const unlisted=data.lookupSource==='public-release-page'&&!data.patchListed;
      $('releaseStatus').textContent=!data.hasPatch?
        'Latest release '+data.releaseVersion+' does not contain a confirmed ZIP patch.':
        'Latest release: '+data.releaseVersion+'. '+
        (nativeNewer?'A newer Windows engine is available.':data.available?'A newer UI patch was found.':'No newer UI patch found.')+
        (unlisted?' Public release-page fallback: the ZIP was not independently listed.':'');
      $('githubInstallButton').disabled=!data.available;
      if(data.available||nativeNewer){
        $('updatesButton').classList.add('update-available');
        $('updatesButton').title='Update '+data.releaseVersion+' available';
      }else{
        $('updatesButton').classList.remove('update-available');
      }
      showUpdateMessage(nativeNewer?'Native engine update '+data.releaseVersion+' available. Install the full Windows release, not just a UI patch.':data.available?
        'Update '+data.releaseVersion+' found.'+
        (unlisted?' ZIP availability is unconfirmed; installation will validate it.':'')+
        ' You can also download it manually.':
        'No newer GitHub patch detected. The manual releases link remains available.');
      try{localStorage.setItem(UPDATE_CHECK_STORAGE,String(Date.now()));}catch{}
    }catch(error){
      state.remoteRelease=null;renderNativeRelease(repo,null);
      $('githubInstallButton').disabled=true;
      $('releaseStatus').textContent='Automatic release discovery is unavailable. Open public releases and choose the ZIP under Assets.';
      if(!automatic)showUpdateMessage('GitHub check failed: '+error.message+'. Manual ZIP installation is still available.',true);
    }finally{btn.disabled=false;}
  }
  async function updateRequest(path,{body,contentType='application/json'}={}){
    if(!state.updater?.nonce)throw new Error('The Windows updater is not available.');
    const res=await fetch(path,{method:'POST',headers:{'X-Vault-Nonce':state.updater.nonce,'Content-Type':contentType},body,cache:'no-store'});
    let data;try{data=await res.json();}catch{throw new Error(`Updater returned HTTP ${res.status}`);}
    if(!res.ok)throw new Error(data.error||`Updater returned HTTP ${res.status}`);
    return data;
  }
  async function reloadAfterPatch(){
    showUpdateMessage('Patch installed. Reloading the new version…');
    try{const reg=await navigator.serviceWorker?.getRegistration();await reg?.update();}catch{}
    location.reload();
  }
  async function installGithub(){
    const repo=updateRepoValue();
    if(!validRepo(repo)||!state.remoteRelease?.available){showUpdateMessage('Check the latest release first.',true);return;}
    if(!confirm(`Install the UI-only patch ${state.remoteRelease.releaseVersion}? This does not update the native Windows engine. Your Google Drive files will not be changed.`))return;
    $('githubInstallButton').disabled=true;showUpdateMessage('Downloading, checking SHA-256 hashes and installing…');
    try{await updateRequest('/__vault_update/install-github',{body:JSON.stringify({repo})});await reloadAfterPatch();}
    catch(error){showUpdateMessage(`Update failed: ${error.message}. If GitHub blocks automated downloads, use the release link below to download the ZIP, then choose Verify & install ZIP.`,true);$('githubInstallButton').disabled=false;}
  }
  async function installLocalPatch(){
    const file=$('localPatchFile').files?.[0];
    if(!file){showUpdateMessage('Select a patch .zip file first.',true);return;}
    if(file.size>14*1024*1024){showUpdateMessage('Patch ZIP exceeds 14 MB safety limit.',true);return;}
    if(!confirm(`Verify and install ${file.name}? Only app interface files can be updated. No Drive images will be touched.`))return;
    const btn=$('localInstallButton');btn.disabled=true;showUpdateMessage('Checking patch file names, version and SHA-256 hashes…');
    try{await updateRequest('/__vault_update/install-local',{body:file,contentType:'application/zip'});await reloadAfterPatch();}
    catch(error){showUpdateMessage(`Local patch rejected: ${error.message}`,true);btn.disabled=false;}
  }
  async function recoveryAction(kind){
    const label=kind==='rollback'?'restore the previous version':'restore the built-in v2.0.0 UI';
    if(!confirm(`Do you want to ${label}? Your OAuth settings and images are not changed.`))return;
    try{await updateRequest(`/__vault_update/${kind}`,{body:'{}'});await reloadAfterPatch();}
    catch(error){showUpdateMessage(`Recovery failed: ${error.message}`,true);}
  }
  function autoCheckOnStartup(){
    if(!state.updateRepo)return;
    let last=0;try{last=Number(localStorage.getItem(UPDATE_CHECK_STORAGE)||0);}catch{}
    if(Date.now()-last<24*60*60*1000)return;
    // Passive check only; never install or run release code without user confirmation.
    setTimeout(()=>getUpdateStatus().then(ok=>{if(ok)checkGithub({automatic:true});}),2200);
  }
  function initEvents() {
    setupSidebarGroups();
    experienceInit();
    $('recoveryFilter').onchange=e=>{state.recoveryFilter=e.target.value;state.recoveryPage=1;recoveryRender();};
    $('recoverySearch').oninput=e=>{state.recoveryQuery=e.target.value.slice(0,120);state.recoveryPage=1;recoveryRender();};
    $('recoveryPrev').onclick=()=>{state.recoveryPage=Math.max(1,state.recoveryPage-1);recoveryRender();};
    $('recoveryNext').onclick=()=>{state.recoveryPage++;recoveryRender();};
    $('recoveryExport').onclick=integrityExport;
    $('recoveryList').onclick=recoveryEvents;
    $('integrityStart').onclick=()=>void integrityRun();
    $('integrityCancel').onclick=integrityCancel;
    $('integrityExport').onclick=integrityExport;
    $('integrityFilter').onchange=e=>{state.integrityFilter=e.target.value;state.integrityPage=1;integrityRender();};
    $('integritySearch').oninput=e=>{state.integrityQuery=e.target.value.slice(0,120);state.integrityPage=1;integrityRender();};
    $('integrityPrev').onclick=()=>{state.integrityPage=Math.max(1,state.integrityPage-1);integrityRender();};
    $('integrityNext').onclick=()=>{state.integrityPage++;integrityRender();};
    document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{
      // Library Health is a standalone workspace, not an accordion. A second
      // click on its selected sidebar icon closes it and returns Home.
      const target=btn.dataset.view;
      displayPage(target==='health'&&state.view==='health'?'home':target);
    });
    $('managerDeskSearch').oninput=event=>{
      state.managerQuery=event.target.value.slice(0,120);
      state.managerPage=1;renderManagerDesk();
    };
    $('managerDeskFilter').onchange=event=>{
      state.managerFilter=event.target.value;
      state.managerPage=1;renderManagerDesk();
    };
    $('managerDeskPrev').onclick=()=>{
      state.managerPage=Math.max(1,state.managerPage-1);renderManagerDesk();
    };
    $('managerDeskNext').onclick=()=>{
      state.managerPage++;renderManagerDesk();
    };
    $('managerDeskList').addEventListener('click',managerDeskClick);
    $('filenameReviewSearch').oninput=event=>{
      state.filenameQuery=event.target.value.slice(0,120);
      state.filenamePage=1;renderFilenameReview();
    };
    $('filenameReviewFilter').onchange=event=>{
      state.filenameFilter=event.target.value;
      state.filenamePage=1;renderFilenameReview();
    };
    $('filenameReviewPrev').onclick=()=>{
      state.filenamePage=Math.max(1,state.filenamePage-1);renderFilenameReview();
    };
    $('filenameReviewNext').onclick=()=>{
      state.filenamePage++;renderFilenameReview();
    };
    $('filenameReviewList').addEventListener('change',filenameReviewChange);
    $('filenameReviewList').addEventListener('click',event=>{
      const b=event.target.closest('button[data-filename-open]');
      if(b&&$('filenameReviewList').contains(b)&&state.connected)openImage(b.dataset.filenameOpen,b);
    });
    $('filenameReviewExport').onclick=filenameReviewExportSelected;
    $('filenamePlanImport').onclick=()=>$('filenamePlanImportFile').click();
    $('filenamePlanImportFile').onchange=async event=>{
      const file=event.target.files?.[0];if(!file)return;
      try{await importFilenamePlanFile(file);}
      catch(error){state.filenameMessage='Filename plan import failed: '+error.message;renderFilenameReview();}
      finally{event.target.value='';}
    };
    $('filenameNextImported').onclick=filenameReviewNextImported;
    $('filenameNextSheet').onclick=()=>filenameReviewFocusSheet();
    $('smartQueueSearch').oninput=event=>{
      state.namingQuery=event.target.value.slice(0,120);
      state.namingPage=1;renderSmartQueue();
    };
    $('smartQueueFilter').onchange=event=>{
      if(!namingCompletion.NAMING_COMPLETION_FILTERS.includes(event.target.value))return;
      state.namingFilter=event.target.value;state.namingPage=1;renderSmartQueue();
    };
    $('smartQueuePrev').onclick=()=>{
      state.namingPage=Math.max(1,state.namingPage-1);renderSmartQueue();
    };
    $('smartQueueNext').onclick=()=>{
      state.namingPage++;renderSmartQueue();
    };
    $('smartSelect25').onclick=()=>{
      if(state.smartBusy||state.renameBusy||state.sheetWriteBusy)return;
      if(aiSmartSelection)return;
      state.smartSelected=new Set(namingCompletion.namingCompletionSelect(namingCompletionModel()));
      state.smartPreview=null;state.smartUndoPreview=null;
      state.smartMessage=state.smartSelected.size+
        ' ready Manifest R proposals selected from this filter. Live Drive and Sheet preview is required before approval.';
      renderSmartQueue();
    };
    $('smartClearSelected').onclick=()=>{
      if(state.smartBusy)return;
      aiSmartSelection=null;state.smartSelected.clear();state.smartPreview=null;state.smartUndoPreview=null;
      state.smartMessage='Selection cleared. The private progress and undo journal was retained.';
      renderSmartQueue();
    };
    $('smartQueueList').onclick=event=>{
      const button=event.target.closest('button[data-open-image]');
      if(button&&$('smartQueueList').contains(button)&&state.connected)
        openImage(button.dataset.openImage,button);
    };
    $('smartQueueList').onchange=event=>{
      const input=event.target.closest('input[data-smart-select]');
      if(!input||state.smartBusy||aiSmartSelection)return;
      const id=input.dataset.smartSelect;
      if(input.checked){
        if(state.smartSelected.size>=smartRenameQueue.SMART_RENAME_LIMIT){
          input.checked=false;
          state.smartMessage='Select at most 25 reviewed names per approval session.';
          renderSmartQueue();return;
        }
        state.smartSelected.add(id);
      }else state.smartSelected.delete(id);
      state.smartPreview=null;state.smartUndoPreview=null;
      state.smartMessage=state.smartSelected.size+' proposals selected. Preview and approve explicitly.';
      renderSmartQueue();
    };
    $('smartPreviewSelected').onclick=()=>void smartPreviewSelected();
    $('smartApprove').onclick=()=>void smartApproveSelected();
    $('smartUndoApply').onclick=()=>void smartUndoApply();
    $('smartProgressList').onclick=event=>{
      const resume=event.target.closest('button[data-smart-resume]');
      if(resume){void smartResumeSheet(resume.dataset.smartResume);return;}
      const undo=event.target.closest('button[data-smart-undo]');
      if(undo){void smartUndoPreviewEntry(undo.dataset.smartUndo);return;}
      const inspect=event.target.closest('button[data-smart-inspect]');
      if(inspect){
        state.activityFilter='writes';state.activityQuery=inspect.dataset.smartInspect;state.activityPage=1;
        displayPage('activity');return;
      }
    };
    $('filenameOpenReconcile').onclick=()=>displayPage('sheet-write');
    $('filenameRenamePreview').onclick=()=>void driveRenamePreview();
    $('filenameRenameApply').onclick=()=>void driveRenameApply();
    $('filenameClear').onclick=()=>{
      if(state.renameBusy)return;
      filenameReviewReset();renderFilenameReview();
      $('filenameReviewMessage').textContent='Local staging and drafts cleared. No Drive content changed.';
    };
    $('filenameOpenManager').onclick=()=>displayPage('manager-desk');
    $('managerOpenInbox').onclick=()=>displayPage('review-inbox');
    $('managerOpenRename').onclick=()=>displayPage('rename-desk');
    $('managerOpenApproval').onclick=()=>displayPage('sheet-write');
    $('managerOpenActivity').onclick=()=>displayPage('activity');
    $('sheetWriteList').onclick=event=>{
      const button=event.target.closest('button[data-sheet-preview]');
      if(button&&$('sheetWriteList').contains(button))void sheetWritePreviewItem(button.dataset.sheetPreview);
    };
    $('sheetWriteStage').onclick=sheetWriteStagePreview;
    $('sheetWriteStaged').onclick=event=>{
      const button=event.target.closest('button[data-sheet-remove]');
      if(!button||state.sheetWriteBusy)return;
      state.sheetWriteStaged.delete(button.dataset.sheetRemove);
      state.sheetWriteMessage='Review unstaged. No Google Sheet changes made.';
      renderSheetWrite();
    };
    $('sheetWritePrev').onclick=()=>{state.sheetWritePage=Math.max(1,state.sheetWritePage-1);renderSheetWrite();};
    $('sheetWriteNext').onclick=()=>{state.sheetWritePage++;renderSheetWrite();};
    $('sheetWriteClear').onclick=()=>{
      if(state.sheetWriteBusy)return;
      state.sheetWriteStaged.clear();state.sheetWritePreview=null;
      state.sheetWriteMessage='Staged changes cleared without writing to Google Sheets.';
      renderSheetWrite();
    };
    $('pulseActions').addEventListener('click',event=>{
      const button=event.target.closest('button[data-pulse-action]');
      if(!button||!$('pulseActions').contains(button))return;
      switch(button.dataset.pulseAction){
      case 'connect':$('connectButton').click();break;
      case 'verify':if(state.connected&&!state.scanning)void syncWithDrive({full:true});break;
      case 'health':displayPage('health');break;
      case 'reviews':displayPage('review-inbox');break;
      case 'gallery':displayPage('all');break;
      case 'collections':displayPage('smart');break;
      }
    });
    $('sheetWriteApply').onclick=()=>void sheetWriteApply();
    $('reconcileList').onclick=event=>{
      const button=event.target.closest('button[data-reconcile-preview]');
      if(button&&$('reconcileList').contains(button))void reconcilePreviewFile(button.dataset.reconcilePreview);
    };
    $('reconcileApply').onclick=()=>void reconcileApply();
    $('sheetWriteOpenReview').onclick=()=>displayPage('review');
    $('sheetWriteOpenActivity').onclick=()=>displayPage('activity');
    $('activityFilter').onchange=event=>{
      state.activityFilter=event.target.value;state.activityPage=1;renderActivity();
    };
    $('activityQuery').oninput=event=>{
      state.activityQuery=event.target.value.slice(0,120);state.activityPage=1;renderActivity();
    };
    $('activityPrev').onclick=()=>{state.activityPage=Math.max(1,state.activityPage-1);renderActivity();};
    $('activityNext').onclick=()=>{state.activityPage++;renderActivity();};
    $('activityList').onclick=event=>{
      const drive=event.target.closest('button[data-drive-undo-preview]');
      if(drive&&$('activityList').contains(drive)){
        void driveUndoPreviewEntry(drive.dataset.driveUndoPreview);return;
      }
      const remote=event.target.closest('button[data-sheet-undo-preview]');
      if(remote&&$('activityList').contains(remote)){
        void sheetUndoPreviewEntry(remote.dataset.sheetUndoPreview);return;
      }
      const button=event.target.closest('button[data-activity-undo]');
      if(button&&$('activityList').contains(button))undoActivityReview(button.dataset.activityUndo);
    };
    $('activitySheetUndoApply').onclick=()=>void sheetUndoApply();
    $('activityDriveUndoApply').onclick=()=>void driveUndoApply();
    $('activityExport').onclick=exportActivityHistory;
    $('activityClear').onclick=clearActivityHistory;
    $('activityOpenInbox').onclick=()=>displayPage('review-inbox');
    $('activityOpenRenames').onclick=()=>displayPage('rename-desk');
    $('activityOpenUpdates').onclick=()=>$('updatesButton').click();
    $('renameDeskSearch').oninput=event=>{
      state.renameQuery=event.target.value.slice(0,120);state.renamePage=1;renameDeskRender();
    };
    $('renameDeskFilter').onchange=event=>{
      if(!['all','suggested','staged','blocked'].includes(event.target.value))return;
      state.renameFilter=event.target.value;state.renamePage=1;renameDeskRender();
    };
    $('renameDeskPrev').onclick=()=>{state.renamePage=Math.max(1,state.renamePage-1);renameDeskRender();};
    $('renameDeskNext').onclick=()=>{state.renamePage++;renameDeskRender();};
    $('renameDeskExport').onclick=renameDeskExportSelected;
    $('renameDeskClear').onclick=()=>{
      const count=state.renameStaged.size;
      renameDeskClear();renameDeskRender();$('renameDeskMessage').textContent='Staging cleared on this device.';
      if(count)logActivity('rename-clear',{count});
    };
    $('renameDeskList').addEventListener('change',renameDeskEvents);
    $('renameDeskList').addEventListener('click',event=>{
      const review=event.target.closest('button[data-rename-review]');
      if(review&&$('renameDeskList').contains(review)&&safeId(review.dataset.renameReview)){
        filenameReviewFocusSheet(review.dataset.renameReview);return;
      }
      const button=event.target.closest('button[data-rename-open]');
      if(button&&$('renameDeskList').contains(button)&&safeId(button.dataset.renameOpen))
        openImage(button.dataset.renameOpen,button);
    });
    $('videoOpenRenameDesk').onclick=()=>displayPage('rename-desk');
    $('settingsButton').onclick=showPreferences;
    $('sidebarPreferences').onclick=showPreferences;
    $('sidebarSettings').onclick=showSettings;
    $('preferencesClose').onclick=cancelPreferences;
    $('preferencesCancel').onclick=cancelPreferences;
    $('preferencesDialog').addEventListener('cancel',()=>applyVaultTheme(state.theme));
    $('prefTheme').onchange=event=>applyVaultTheme(event.target.value);
    document.querySelectorAll('button[data-palette]').forEach(button=>{
      button.onclick=()=>{
        if(!VAULT_THEMES.includes(button.dataset.palette))return;
        $('prefTheme').value=button.dataset.palette;
        applyVaultTheme(button.dataset.palette);
      };
    });
    $('preferencesForm').onsubmit=savePreferences;
    $('clearBrowseHistory').onclick=()=>{
      clearBrowsingPosition();
      $('clearBrowseHistory').textContent='Saved position cleared ✓';
      setTimeout(()=>$('clearBrowseHistory').textContent='Forget saved browsing position',1800);
    };
    $('preferencesConnection').onclick=()=>{
      cancelPreferences();
      showSettings();
    };
    $('updatesButton').onclick=openUpdates;$('sidebarUpdates').onclick=openUpdates;
    $('updatesClose').onclick=()=>$('updatesDialog').close();
    $('saveRepoButton').onclick=saveUpdateRepo;$('updateCheckButton').onclick=()=>checkGithub();
    $('githubInstallButton').onclick=installGithub;$('localInstallButton').onclick=installLocalPatch;
    if($('stageNativeButton'))$('stageNativeButton').onclick=stageNativeUpdate;
    $('rollbackButton').onclick=()=>recoveryAction('rollback');$('resetButton').onclick=()=>recoveryAction('reset');
    $('settingsClose').onclick=()=>$('settingsDialog').close();$('cancelSettings').onclick=()=>$('settingsDialog').close();
    $('clientIdInput').oninput=()=>$('clientIdInput').setCustomValidity('');
    $('sheetIdInput').oninput=()=>$('sheetIdInput').setCustomValidity('');
    $('settingsForm').onsubmit=saveSettings;
    $('desktopAuthConnectButton').onclick=connectDesktopOAuth;
    $('desktopResumeSavedButton').onclick=async()=>{
      const button=$('desktopResumeSavedButton');
      button.disabled=true;
      try{await resumeDesktopSession({allowBrowser:true});}
      finally{button.disabled=state.connected&&Date.now()<state.expiry;}
    };
    $('desktopForgetSavedButton').onclick=forgetDesktopSavedSession;
    $('desktopSaveSheetButton').onclick=saveDesktopSheetId;
    $('desktopAuthCancelButton').onclick=()=>void cancelDesktopAuth();
    $('settingsDialog').addEventListener('close',()=>{if(desktopFlowId)void cancelDesktopAuth();});
    $('connectButton').onclick=()=>connect();$('heroConnectButton').onclick=()=>connect();$('disconnectButton').onclick=disconnect;
    $('installButton').onclick=installApp;
    $('winInstallButton').onclick=installWindowsShortcuts;
    $('installBrowserButton').onclick=installBrowserApp;
    $('installClose').onclick=()=>$('installDialog').close();
    $('installOkay').onclick=()=>$('installDialog').close();
    $('exploreButton').onclick=()=>displayPage('all');$('seeAllButton').onclick=()=>displayPage('all');
    $('homeActionReview').onclick=()=>displayPage('review-inbox');
    $('homeActionVideos').onclick=()=>displayPage('video-library');
    $('homeActionFilenameReview').onclick=()=>displayPage('filename-review');
    $('homeActionDesk').onclick=()=>displayPage('manager-desk');
    $('homeActionRename').onclick=()=>displayPage('rename-desk');
    $('homeActionCollections').onclick=()=>displayPage('smart');
    $('homeActionHealth').onclick=()=>displayPage('health');
    $('commandSync').onclick=()=>refreshSheetAndDrive();
    $('commandFullScan').onclick=()=>syncWithDrive({full:true});
    $('commandReview').onclick=()=>displayPage('review');
    $('commandVideos').onclick=()=>displayPage('video-library');
    $('commandSimilarity').onclick=()=>displayPage('similarity');
    $('commandDiagnostics').onclick=()=>displayPage('health');
    $('reviewInboxFilter').onchange=event=>{
      if(!reviewInboxEngine.REVIEW_INBOX_FILTERS.includes(event.target.value))return;
      state.inboxFilter=event.target.value;state.inboxPage=1;reviewInboxRender();
    };
    $('reviewInboxPrev').onclick=()=>{state.inboxPage=Math.max(1,state.inboxPage-1);reviewInboxRender();};
    $('reviewInboxNext').onclick=()=>{state.inboxPage++;reviewInboxRender();};
    $('reviewInboxList').onclick=reviewInboxHandleItemClick;
    $('reviewInboxStart').onclick=startPendingReviewsFromInbox;
    $('reviewStartNext').onclick=()=>openNextReviewItem($('reviewStartNext'));
    document.querySelectorAll('[data-review-quick]').forEach(button=>{
      button.onclick=()=>{
        const filter=button.dataset.reviewQuick;
        if(!['pending','deferred','reviewed'].includes(filter))return;
        state.reviewFilter=filter;state.page=1;renderGallery();
      };
    });
    $('reviewInboxDraftCheck').onclick=reviewInboxValidateDraft;
    $('reviewInboxDraftCancel').onclick=reviewInboxClosePreview;
    $('reviewInboxPreviewDialog').addEventListener('close',()=>{
      if(state.inboxPreviewReturnFocus?.isConnected)state.inboxPreviewReturnFocus.focus();
      state.inboxPreviewReturnFocus=null;
      state.inboxPreviewId=null;
    });
    $('shortcutHelpButton').onclick=()=>commandOpenHelp($('shortcutHelpButton'));
    $('shortcutsClose').onclick=commandCloseHelp;
    // The help dialog intentionally has exactly one focusable control.
    // Keep Tab inside it even on Chromium builds that briefly focus browser chrome.
    $('shortcutsDialog').addEventListener('keydown',event=>{
      if(event.key==='Tab'){event.preventDefault();$('shortcutsClose').focus();}
    });
    $('shortcutsDialog').addEventListener('close',()=>{
      if(state.shortcutReturnFocus?.isConnected)state.shortcutReturnFocus.focus();
      state.shortcutReturnFocus=null;
    });
    $('backSmartCollections').onclick=()=>displayPage('smart');
    $('backManual').onclick=()=>displayPage('smart');
    $('manualNew').onclick=albumNew;
    $('manualHeadingLink').onclick=()=>{
      displayPage('smart');
      $('manualAlbumsHeading').scrollIntoView({block:'start',behavior:'instant'});
      $('manualNew').focus({preventScroll:true});
    };
    $('manualForm').onsubmit=albumCreate;
    $('albumDialog').addEventListener('close',()=>{state.albumEditId='';});
    for(const kind of ['peek','detail']){
      const prefix=kind==='peek'?'quickPeek':'detail';
      $(prefix+'AlbumSelect').onchange=()=>albumQuickUpdate(kind);
      $(prefix+'AlbumAction').onclick=()=>albumQuickApply(kind);
    }
    $('manualCancel').onclick=()=>$('albumDialog').close();
    $('manualExport').onclick=albumExport;
    $('manualImport').onclick=()=>$('manualImportFile').click();
    $('manualImportFile').onchange=async e=>{
      const f=e.target.files?.[0];if(!f)return;
      try{await albumImport(f);}catch(error){alertUser('Album import failed: '+error.message,'error');}
      finally{e.target.value='';}
    };
    $('bulkToggle').onclick=()=>{state.bulkEnabled=!state.bulkEnabled;if(!state.bulkEnabled)state.bulkIds.clear();renderGallery();};
    $('bulkDisplayed').onclick=()=>bulkSelect(false);
    $('bulkAll').onclick=()=>bulkSelect(true);
    $('bulkClear').onclick=()=>{state.bulkIds.clear();albumBar();};
    $('bulkAlbum').onchange=albumBar;
    $('bulkAdd').onclick=()=>bulkApply(false);
    $('bulkRemove').onclick=()=>bulkApply(true);
    $('bulkNew').onclick=albumNew;
    $('backMemoryLane').onclick=()=>displayPage('memory',{reset:false});
    $('memoryYearSelect').onchange=e=>{state.memoryYear=e.target.value;renderMemoryLane();scheduleBrowseSave();};
    $('memorySourceSelect').onchange=e=>{state.memorySource=e.target.value;renderMemoryLane();scheduleBrowseSave();};
    $('memoryTodayButton').onclick=()=>memoryOpenGroup('today');
    $('memoryUnknownButton').onclick=()=>memoryOpenGroup('unknown');
    $('videoSearch').oninput=event=>{
      state.videoQuery=event.target.value.slice(0,120);
      state.videoLibraryPage=1;
      videoRenderCatalog();
    };
    $('videoCatalogFilter').onchange=event=>{
      if(!['all','unverified','reviewed','oversized'].includes(event.target.value))return;
      state.videoLibraryFilter=event.target.value;state.videoLibraryPage=1;videoRenderCatalog();
    };
    $('videoTitleMode').onchange=event=>{
      if(!['title','filename'].includes(event.target.value))return;
      state.videoTitleMode=event.target.value;
      videoRenderCatalog();
    };
    $('videoCatalogPrev').onclick=()=>{state.videoLibraryPage=Math.max(1,state.videoLibraryPage-1);videoRenderCatalog();};
    $('videoCatalogNext').onclick=()=>{state.videoLibraryPage++;videoRenderCatalog();};
    $('storyboardButton').onclick=videoGenerateStoryboard;
    $('storyboardCancel').onclick=videoClearStoryboard;
    $('similarityCrossFolder').onchange=event=>{state.similarityCrossFolder=!!event.target.checked;renderSimilarityLab();};
    $('similarityClear').onclick=similarityClearLocal;
    $('similarityDriveScan').onclick=()=>void similarityScanDriveNext();
    $('similarityDriveStop').onclick=similarityStopDrive;
    $('similarityDriveClear').onclick=()=>{if(confirm('Clear all live fingerprint evidence from this session?'))similarityClearDrive();};
    $('similarityFiles').onchange=async event=>{
      try{await similarityScanLocal(event.target.files);}
      catch(error){state.similarityError=error.message||'Local comparison failed';state.similarityProcessing=false;renderSimilarityLab();}
    };
    $('smartAddButton').onclick=()=>openSmartEditor();
    $('smartAddRuleButton').onclick=()=>{
      if(!state.smartDraft||state.smartDraft.rules.length>=smartEngine.SMART_RULE_LIMIT)return;
      state.smartDraft.rules.push({field:'text',value:''});renderSmartRuleRows();
    };
    $('smartEditorForm').onsubmit=saveSmartEditor;
    $('smartEditorCancel').onclick=()=>{$('smartEditorDialog').close();state.smartDraft=null;};
    $('smartEditorDialog').addEventListener('close',()=>{state.smartDraft=null;});
    $('smartImportButton').onclick=()=>$('smartImportFile').click();
    $('smartImportFile').onchange=async event=>{
      const file=event.target.files?.[0];if(!file)return;
      try{await importSmartCollections(file);}
      catch(error){alertUser('Smart Collection import failed: '+error.message,'error');}
      finally{event.target.value='';}
    };
    $('smartExportButton').onclick=exportSmartCollections;
    let searchComposing=false;
    $('searchInput').addEventListener('compositionstart',()=>{
      searchComposing=true;cancelSearchRender();
    });
    $('searchInput').addEventListener('compositionend',event=>{
      searchComposing=false;
      updateSearchInput(event.target.value);
      renderGallery(); // one final IME result, never intermediate fragments
    });
    $('searchInput').oninput=event=>{
      const changed=updateSearchInput(event.target.value);
      if(changed&&!searchComposing){
        if(!state.search.trim())renderGallery(); // clear is immediate
        else scheduleSearchRender();
      }
    };
    $('searchInput').onkeydown=event=>{
      if(event.key==='Enter'&&!searchComposing){
        event.preventDefault();updateSearchInput(event.target.value);
        if(state.searchRenderTimer!==null)renderGallery();
      }else if(event.key==='Escape'&&!searchComposing&&event.target.value){
        event.preventDefault();event.target.value='';
        updateSearchInput('');renderGallery();
      }
    };
    $('searchInput').addEventListener('search',event=>{
      if(searchComposing)return;
      const changed=updateSearchInput(event.target.value);
      if(changed||state.searchRenderTimer!==null)renderGallery();
    });
    $('saveSearchButton').onclick=openSaveSearchDialog;
    $('savedSearchSelect').onchange=event=>applySavedSearch(event.target.value);
    $('deleteSavedSearchButton').onclick=deleteSavedSearch;
    $('saveSearchForm').onsubmit=saveNamedSearch;
    $('saveSearchCancel').onclick=()=>$('saveSearchDialog').close();
    $('mediaTypeSelect').onchange=event=>{state.mediaType=event.target.value;state.activeSavedSearch='';state.page=1;renderGallery();};
    $('activeFilterChips').onclick=event=>{
      const chip=event.target.closest('[data-clear-filter]');
      if(chip)clearActiveGalleryFilter(chip.dataset.clearFilter);
    };
    $('clearGalleryFilters').onclick=()=>clearActiveGalleryFilter('all');
    $('folderSearch').oninput=event=>{state.folderQuery=event.target.value;renderFolderPicker();};
    $('folderSelect').onchange=event=>{state.folder=event.target.value;state.activeSavedSearch='';state.page=1;renderGallery();};
    $('reviewQueueFilter').onchange=event=>{
      if(!['pending','deferred','reviewed','all'].includes(event.target.value))return;
      state.reviewFilter=event.target.value;state.page=1;renderGallery();
    };
    $('reviewDescription').oninput=()=>{state.reviewDirty=true;};
    $('reviewTags').oninput=()=>{state.reviewDirty=true;};
    $('reviewForm').onsubmit=event=>{event.preventDefault();saveCurrentReview('reviewed',{advance:true});};
    $('reviewSaveDraft').onclick=()=>saveCurrentReview('draft');
    $('reviewDefer').onclick=()=>saveCurrentReview('deferred',{advance:true});
    $('reviewReset').onclick=resetCurrentReview;
    $('reviewExport').onclick=exportReviewBackup;
    $('reviewBatchImport').onclick=()=>$('reviewBatchImportFile').click();
    $('reviewBatchImportFile').onchange=async event=>{
      const file=event.target.files?.[0];
      if(!file)return;
      try{
        if(file.size>MAX_REVIEW_BYTES)throw new Error('JSON import exceeds the local size limit.');
        const raw=await file.text();let parsed;
        try{parsed=JSON.parse(raw);}catch{throw new Error('Import JSON is invalid.');}
        if(isFilenamePlanData(parsed))await importFilenamePlanRaw(raw,{fromVisualImporter:true});
        else await importChatGPTReviewBatch(file);
      }catch(error){alertUser('JSON import failed: '+error.message+
        ' Filename plans belong in Filename Review; visual batches contain inspected descriptions.','error');}
      finally{event.target.value='';}
    };
    $('reviewImport').onclick=()=>$('reviewImportFile').click();
    $('reviewImportFile').onchange=async event=>{
      const file=event.target.files?.[0];
      if(!file)return;
      try{await importReviewBackup(file);}
      catch(error){alertUser('Review import failed: '+error.message,'error');}
      finally{event.target.value='';}
    };
    $('densityRange').addEventListener('input',event=>{
      const position=Number(event.target.value),density=GALLERY_DENSITIES[position];
      if(!density||density===state.density)return;
      state.density=density;
      $('densityValue').textContent=GALLERY_DENSITY_LABELS[position];
      event.target.setAttribute('aria-valuetext',GALLERY_DENSITY_LABELS[position]);
      try{localStorage.setItem(DENSITY_STORAGE,density);}catch{}
      // Dragging across steps can trigger several inputs within a frame.
      // Schedule one gallery reflow without replacing the slider itself.
      if(state.densityRenderScheduled)return;
      state.densityRenderScheduled=true;
      const frame=typeof window.requestAnimationFrame==='function'?
        window.requestAnimationFrame.bind(window):callback=>setTimeout(callback,16);
      frame(()=>{
        state.densityRenderScheduled=false;
        if(['all','memes','photos','favorites','review','smart-results','memory-results','manual-results'].includes(state.view))
          renderGallery();
      });
    });
    $('syncButton').onclick=()=>refreshSheetAndDrive();
    $('healthScanButton').onclick=()=>syncWithDrive({full:true});
    catalogInitEvents();
    $('clearSyncCacheButton').onclick=()=>{
      clearLocalSyncCache();
      updateScanSummary('Local scan cache cleared. The next sign-in will perform a full read-only scan.');
    };
    $('sortSelect').onchange=event=>{state.sort=event.target.value;state.activeSavedSearch='';renderGallery();};
    $('layoutButton').onclick=()=>{state.layout=state.layout==='grid'?'list':'grid';renderGallery();};
    $('closeImage').onclick=closeImage;$('prevImage').onclick=()=>stepImage(-1);$('nextImage').onclick=()=>stepImage(1);
    $('galleryCompareOpen').onclick=()=>openCompareDialog($('galleryCompareOpen'));
    $('galleryCompareClear').onclick=clearCompareSelection;
    $('quickPeekPrev').onclick=()=>stepQuickPeek(-1);
    $('quickPeekNext').onclick=()=>stepQuickPeek(1);
    $('quickPeekClose').onclick=()=>$('quickPeekDialog').close();
    $('quickPeekCompare').onclick=()=>{if(state.quickPeekId)toggleCompareSelection(state.quickPeekId);};
    $('quickPeekDetails').onclick=quickPeekOpenDetails;
    $('compareClose').onclick=()=>$('compareDialog').close();
    $('compareClear').onclick=clearCompareSelection;
    $('quickPeekDialog').addEventListener('close',()=>{
      state.quickPeekId=null;
      albumRefreshOnClose();
      if(state.quickPeekReturnFocus?.isConnected)state.quickPeekReturnFocus.focus();
      state.quickPeekReturnFocus=null;
    });
    $('compareDialog').addEventListener('close',()=>{
      if(state.compareReturnFocus?.isConnected)state.compareReturnFocus.focus();
      state.compareReturnFocus=null;
    });
    $('playVideoButton').onclick=playVideo;
    $('viewOriginalButton').onclick=()=>void viewOriginalImage();
    $('generatePosterButton').onclick=generateVideoThumbnail;
    $('favoriteImage').onclick=()=>{if(!state.activeImage?.demo)favoriteAction(state.activeImage.id);};
    $('retryPreview').onclick=()=>{if(state.activeImage){requestThumb(state.activeImage,{priority:true,force:true});renderModalPicture();}};
    $('retryFailedButton').onclick=()=>{const visible=state.turboEnabled?state.filtered.slice(state.turboStart,state.turboEnd):state.filtered.slice(0,state.page*state.pageSize);for(const item of visible){if(state.thumbErrors.has(item.id))requestThumb(item,{force:true});}updatePreviewStats();};
    $('imageDialog').addEventListener('cancel',event=>{
      if(state.reviewDirty&&!confirm('Discard unsaved review changes?'))event.preventDefault();
      else state.reviewDirty=false;
    });
    $('imageDialog').addEventListener('close',()=>{state.reviewDirty=false;stopVideo();state.activeImage=null;albumRefreshOnClose();if(state.returnFocus?.isConnected)state.returnFocus.focus();});
    $('backToTop').onclick=()=>window.scrollTo({top:0,behavior:
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'instant':'smooth'});
    window.addEventListener('scroll',()=>{
      updateScrollControls();
      scheduleBrowseSave();
      scheduleTurboWindow();
      scheduleViewportThumbs();
    },{passive:true});
    window.addEventListener('resize',()=>{
      if(state.turboEnabled)renderTurboWindow(true);
      scheduleViewportThumbs();
    },{passive:true});
    window.addEventListener('pagehide',saveBrowsingPosition);
    window.addEventListener('keydown',event=>{
      if($('quickPeekDialog').open){
        if(event.key==='ArrowLeft'){event.preventDefault();stepQuickPeek(-1);}
        if(event.key==='ArrowRight'){event.preventDefault();stepQuickPeek(1);}
        return;
      }
      if($('compareDialog').open)return;
      if($('imageDialog').open){
        const tag=event.target?.tagName||'';
        if(/^(INPUT|TEXTAREA|SELECT)$/.test(tag)||event.target?.isContentEditable)return;
        if(event.key==='ArrowLeft'){event.preventDefault();stepImage(-1);}
        if(event.key==='ArrowRight'){event.preventDefault();stepImage(1);}
        return;
      }
      if(commandShortcut(event))return;
      if(document.querySelector('dialog[open]'))return;
      if((event.code==='Space'||event.key===' ')&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
        const preview=event.target?.closest?.('#galleryGrid [data-open-image]');
        if(preview&&$('galleryGrid')?.contains?.(preview)){
          event.preventDefault();openQuickPeek(preview.dataset.openImage,preview);return;
        }
      }
      if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)){
        event.preventDefault();if(state.view==='home')displayPage('all');$('searchInput').focus();
      }
    });
    window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();state.installPrompt=event;});
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState==='visible'&&state.connected&&!state.scanning&&state.lastScanAt&&Date.now()-new Date(state.lastScanAt).getTime()>SCAN_INTERVAL&&Date.now()<state.expiry)syncWithDrive({quiet:true});
    });
    window.addEventListener('appinstalled',()=>{state.installPrompt=null;alertUser('Image Vault installed. You can launch it from your Windows Start menu or taskbar.', 'success');});
  }
  // A browser process can outlive an --app window. A heartbeat tracks the
  // actual open document, allowing the native Windows launcher to release
  // localhost only after the LAST document closes. Never store its nonce.
  function startNativeWindowLifecycle(){
    if(!['localhost','127.0.0.1'].includes(location.hostname)||
       !globalThis.crypto?.randomUUID)return;
    const id=crypto.randomUUID();
    let nonce='',joined=false,closed=false,busy=false,interval=null;
    const send=async(route,keepalive=false)=>{
      if(!nonce)return false;
      const response=await fetch('/__vault_window/'+route,{
        method:'POST',cache:'no-store',keepalive,
        headers:{'Content-Type':'application/json','X-Vault-Nonce':nonce},
        body:JSON.stringify({id})
      });
      return response.ok;
    };
    const heartbeat=async()=>{
      if(closed||busy)return;
      busy=true;
      try{
        if(!nonce){
          const statusResponse=await fetch('/__vault_update/status',{cache:'no-store'});
          if(!statusResponse.ok)return;
          const status=await statusResponse.json();
          if(typeof status.nonce!=='string'||!status.nonce)return;
          nonce=status.nonce;
        }
        joined=await send('heartbeat');
        if(!joined)nonce='';
      }catch{joined=false;}
      finally{busy=false;}
    };
    const start=()=>{
      closed=false;
      if(interval!==null)clearInterval(interval);
      interval=setInterval(heartbeat,18000);
      void heartbeat();
    };
    window.addEventListener('pagehide',()=>{
      closed=true;
      if(interval!==null){clearInterval(interval);interval=null;}
      if(joined&&nonce){
        // keepalive is permitted to finish during a normal window close.
        void send('leave',true).catch(()=>{});
      }
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)start();});
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState==='visible'&&!closed)void heartbeat();
    });
    start();
  }
  // Phase 3.0C first slice: local proposals, never a cloud write grant.
  const AI_REVIEW_LIMIT=100, AI_REVIEW_BYTES=500000;
  const AI_REVIEW_CATEGORIES=['illustration','photograph','comic','screenshot','document','other'];
  let aiCloseForAuth=()=>{};
  function aiReviewText(v,max,required=false){
    if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)||(required&&!v.trim()))throw Error('Invalid AI proposal text.');
    return v;
  }
  function aiReviewID(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(v);}
  function aiReviewRow(row){return Number.isSafeInteger(row)&&row>=2&&row<=100000;}
  function aiReviewName(name,original){
    const ext=s=>(/\.(?:jpe?g|png|webp)$/i.exec(s||'')||[''])[0].toLowerCase();
    if(!ext(original)||ext(name)!==ext(original)||name.length>96||name.trim()!==name||
       !/^[A-Za-z0-9][A-Za-z0-9_-]*\.[A-Za-z]+$/.test(name)||
       /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(name))throw Error('Use a Windows-safe filename, up to 96 characters, with the original extension.');
    return name;
  }
  function aiReviewNormalize(p){
    if(!p||!aiReviewID(p.id)||!aiReviewRow(p.row)||!['image/jpeg','image/png','image/webp'].includes(p.mime)||
       !Number.isSafeInteger(p.size)||p.size<1||p.size>20*1024*1024||
       typeof p.version!=='string'||!/^\d{1,30}$/.test(p.version)||
       !Number.isSafeInteger(p.at)||p.at<1||!['gemini-3.1-flash-lite','gemini-3.5-flash-lite'].includes(p.model))
      throw Error('Invalid AI proposal identity.');
    const original=aiReviewText(p.original,300,true),folder=aiReviewText(p.folder,1000);
    const before=p.before;
    if(!before||before.fileId!==p.id)throw Error('Invalid Manifest baseline.');
    const baseline={fileId:p.id,description:aiReviewText(before.description,2000),tags:aiReviewText(before.tags,400),review:aiReviewText(before.review,500)};
    if([baseline.description,baseline.tags,baseline.review].some(x=>x.startsWith('=')))throw Error('Manifest formula targets cannot be staged.');
    let note=null;
    if(p.note!==null){
      const n=p.note;
      if(!n||!['draft','deferred','reviewed'].includes(n.status)||!Number.isSafeInteger(n.updatedAt)||n.updatedAt<0)throw Error('Invalid local review baseline.');
      note={description:aiReviewText(n.description,2000),tags:aiReviewText(n.tags,400),status:n.status,updatedAt:n.updatedAt};
    }
    if(!AI_REVIEW_CATEGORIES.includes(p.category))throw Error('Invalid AI category.');
    return {id:p.id,row:p.row,original,folder,mime:p.mime,size:p.size,version:p.version,at:p.at,model:p.model,before:baseline,note,
      filename:aiReviewName(aiReviewText(p.filename,96,true),original),description:aiReviewText(p.description,2000,true),
      tags:aiReviewText(p.tags,400),category:p.category};
  }
  function aiReviewParse(raw,ctx){
    if(!ctx||!aiReviewID(ctx.account)||!aiReviewID(ctx.sheetId))throw Error('Connect the verified Drive account and inventory first.');
    if(raw===null||raw==='')return [];
    if(typeof raw!=='string'||raw.length>AI_REVIEW_BYTES)throw Error('AI proposal storage is too large.');
    let obj;try{obj=JSON.parse(raw)}catch{throw Error('Saved AI proposals are unreadable; storage was not changed.');}
    if(!obj||obj.schema!==1||obj.account!==ctx.account||obj.sheetId!==ctx.sheetId||!Array.isArray(obj.items)||obj.items.length>AI_REVIEW_LIMIT)throw Error('AI proposals do not match this workspace.');
    const items=obj.items.map(aiReviewNormalize);
    if(new Set(items.map(x=>x.id)).size!==items.length)throw Error('Duplicate AI proposal IDs.');
    return items;
  }
  function aiReviewPayload(items,ctx){
    const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,items:items.map(aiReviewNormalize)});
    aiReviewParse(raw,ctx);return raw;
  }
  function aiReviewMatches(p,item,live,row,note){
    if(!item||item.demo||item.newInDrive||item.id!==p.id||item.manifestRow!==p.row||item.name!==p.original||item.folder!==p.folder||item.mime!==p.mime||item.size!==p.size)return false;
    if(!live||live.id!==p.id||live.name!==p.original||live.mimeType!==p.mime||Number(live.size)!==p.size||String(live.version)!==p.version||live.trashed!==false)return false;
    if(!row||['fileId','description','tags','review'].some(k=>row[k]!==p.before[k]))return false;
    const n=p.note;
    if(!n||!note)return !n&&!note;
    return ['description','tags','status','updatedAt'].every(k=>n[k]===note[k]);
  }
  // AI names enter Smart Rename as a separate, explicitly attested source.
  let aiSmartSelection=null;
  function aiRenameCandidate(p,item,parent,ctx,items){
    p=aiReviewNormalize(p);
    if(!ctx||!aiReviewID(ctx.account)||!aiReviewID(ctx.sheetId)||!item||item.demo||item.newInDrive||
       item.id!==p.id||item.name!==p.original||item.folder!==p.folder||item.mime!==p.mime||item.size!==p.size||
       item.manifestRow!==p.row||!aiReviewRow(item.indexRow)||!parent||parent.missing||parent.path!==p.folder||!aiReviewID(parent.id)||
       item.manifestOriginalName!==p.original||(item.manifestCurrentName&&item.manifestCurrentName!==p.original)||
       !smartRenameQueue.smartRenameValidName(p.original))
      throw Error('AI filename requires unchanged indexed original, exact Drive parent and stable Manifest/Search Index rows.');
    const check=filenameReview.filenameReviewValidName(p.filename,p.original);
    if(!check.ok)throw Error(check.reason);
    const key=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('en-US');
    if(items.some(x=>x.id!==p.id&&key(x.folder)===key(p.folder)&&key(x.name)===key(p.filename)))
      throw Error('A loaded file already has the proposed name in this folder.');
    return {fileId:p.id,oldName:p.original,newName:p.filename,folder:p.folder,folderId:parent.id,mimeType:p.mime,
      manifestRow:p.row,indexRow:item.indexRow,account:ctx.account,sheetId:ctx.sheetId,source:'Gemini suggestion · owner-attested'};
  }
  const AI_RENAME_BATCH_LIMIT=5;
  function aiRenameBatchEntries(batch,items,folders,ctx,journal){
    if(!Array.isArray(batch)||!batch.length||batch.length>AI_RENAME_BATCH_LIMIT)throw Error('Select 1–5 individually reviewed filename-only proposals.');
    const ids=new Set(),rows=new Set(),indexRows=new Set(),names=new Set();
    return batch.map(({p,e})=>{
      const item=items.find(x=>x.id===p?.id);
      if(!p||!e||e.id!==p.id||e.snapshot!==aiApprovalSnapshot(p)||aiApprovalStatus(p,item,e)!=='attested')throw Error('Current individual filename review required.');
      const fields=aiApprovalEvidence(p,e.fields,e.at).fields;
      if(!fields.filename||fields.description||fields.tags)throw Error('Select filename only; metadata approval is separate.');
      const parents=folders.filter(x=>x.path===item?.folder&&!x.missing);
      if(parents.length!==1)throw Error('Ambiguous Drive parent.');
      const entry=aiRenameCandidate(p,item,parents[0],ctx,items);
      const name=entry.folderId+'\0'+entry.newName.normalize('NFKC').toLocaleLowerCase('en-US');
      if(ids.has(entry.fileId)||rows.has(entry.manifestRow)||indexRows.has(entry.indexRow)||names.has(name))throw Error('Duplicate target ID, Manifest/index row or destination name.');
      if(journal.some(x=>x.fileId===entry.fileId))throw Error('A selected file has prior rename progress. Use recovery or undo.');
      ids.add(entry.fileId);rows.add(entry.manifestRow);indexRows.add(entry.indexRow);names.add(name);
      return entry;
    });
  }
  function aiRenameJournalAppend(log,entry,ctx,queue){
    if(!log||!Array.isArray(log.entries)||log.entries.length>=queue.SMART_RENAME_HISTORY_LIMIT)throw Error('Rename journal is full; existing recovery records will not be dropped.');
    const next=queue.smartRenameAppend(log,[entry],ctx);
    if(log.entries.some(old=>!next.entries.some(x=>JSON.stringify(x)===JSON.stringify(old))))throw Error('Rename journal would discard earlier recovery records.');
    return next;
  }
  function aiRenameBaseline(p,item,live,row){
    // Metadata review is independent of naming. Local note edits are allowed;
    // the exact Drive version and inspected Manifest baseline are not.
    return aiReviewMatches(p,item,live,row,p.note);
  }
  // Bulk AI uses the existing native reservation cap and the same proposal store.
  const AI_BULK_SIZES=[5,10,25,50,100];
  const AI_BULK_RESERVE=6300000; // nanoUSD: upper preflight estimate, not actual charges
  function aiBulkEligible(i){
    if(!i||i.demo||i.newInDrive||!aiReviewID(i.id)||!aiReviewRow(i.manifestRow)||
       !Number.isSafeInteger(i.size)||i.size<1||i.size>20*1024*1024||typeof i.name!=='string'||typeof i.folder!=='string')return false;
    const ext=(/\.[^.]+$/.exec(i.name)||[''])[0].toLowerCase();
    return (i.mime==='image/jpeg'&&['.jpg','.jpeg'].includes(ext))||
      (i.mime==='image/png'&&ext==='.png')||(i.mime==='image/webp'&&ext==='.webp');
  }
  function aiBulkPlan(items,proposals,{scope='pending',filter='',size=10}={}){
    if(!AI_BULK_SIZES.includes(size)||!['pending','missing','all'].includes(scope)||!Array.isArray(items)||!Array.isArray(proposals))
      throw Error('Invalid bulk scan settings.');
    const seen=new Set(proposals.map(p=>p.id)),query=String(filter).trim().toLowerCase();
    const capacity=Math.max(0,AI_REVIEW_LIMIT-proposals.length),result=[];
    let eligible=0;
    for(const i of items){
      if(!aiBulkEligible(i)||seen.has(i.id))continue;
      if(query&&!String(i.name+' '+i.folder).toLowerCase().includes(query))continue;
      if(scope==='pending'&&i.stage!=='pending')continue;
      if(scope==='missing'&&i.hasDescription&&i.hasTags)continue;
      seen.add(i.id);eligible++;
      if(result.length<Math.min(size,capacity))result.push({id:i.id,name:i.name,folder:i.folder,mime:i.mime,size:i.size,row:i.manifestRow});
    }
    return {items:result,eligible,capacity};
  }
  function aiBulkBudget(status,count,model){
    if(!status||status.configured!==true||status.model!==model||
       !Number.isSafeInteger(status.spentNanoUSD)||status.spentNanoUSD<0||
       !Number.isSafeInteger(status.capNanoUSD)||status.capNanoUSD!==8000000000||
       !Number.isSafeInteger(count)||count<1||count>100)
      throw Error('AI configuration or budget changed; preview again.');
    if(count*AI_BULK_RESERVE>status.capNanoUSD-status.spentNanoUSD)
      throw Error('Not enough estimated budget for this batch. Choose fewer images.');
    return count*AI_BULK_RESERVE;
  }
  async function aiBulkSequential(items,{active,cancelled,inspect,onProgress}){
    let saved=0,failed=null;
    for(const item of items){
      if(!active()||cancelled())break;
      onProgress({saved,current:item,total:items.length});
      try{await inspect(item);saved++;}
      catch(e){failed={id:item.id,name:item.name,message:String(e.message||e)};break;}
      onProgress({saved,current:null,total:items.length});
    }
    return {saved,failed,stopped:saved<items.length&&!failed};
  }
  // Owner attestations bind to the exact proposal fields and source snapshot.
  // They are local review evidence, not a Sheet approval or completed write.
  const AI_APPROVAL_SIZES=[5,10,25];
  function aiApprovalSnapshot(p){
    const q=aiReviewNormalize(p);
    return JSON.stringify([q.id,q.row,q.original,q.folder,q.mime,q.size,q.version,q.at,q.model,
      q.before,q.note,q.filename,q.description,q.tags,q.category]);
  }
  function aiApprovalParse(raw,ctx){
    if(!ctx||!aiReviewID(ctx.account)||!aiReviewID(ctx.sheetId))throw Error('Invalid AI review workspace.');
    if(raw===null)return [];
    if(typeof raw!=='string'||raw.length>1000000)throw Error('AI review evidence exceeds its storage limit.');
    let obj;try{obj=JSON.parse(raw);}catch{throw Error('AI review evidence is unreadable; not modified.');}
    if(!obj||obj.schema!==1||obj.account!==ctx.account||obj.sheetId!==ctx.sheetId||!Array.isArray(obj.items)||obj.items.length>100)
      throw Error('AI review evidence belongs to a different or invalid workspace.');
    const seen=new Set();
    return obj.items.map(a=>{
      if(!a||!aiReviewID(a.id)||seen.has(a.id)||typeof a.snapshot!=='string'||a.snapshot.length>10000||
         !Number.isSafeInteger(a.at)||a.at<=0||!a.fields||!['filename','description','tags'].every(k=>typeof a.fields[k]==='boolean')||
         !Object.values(a.fields).some(x=>x===true))throw Error('Invalid or duplicate owner review evidence.');
      const fields={filename:a.fields.filename,description:a.fields.description,tags:a.fields.tags};
      if(!Object.values(fields).some(Boolean))throw Error('No fields selected.');
      seen.add(a.id);return {id:a.id,snapshot:a.snapshot,at:a.at,fields};
    });
  }
  function aiApprovalEvidence(p,fields,at){
    const q=aiReviewNormalize(p);
    if(!Number.isSafeInteger(at)||at<=0||!fields||!['filename','description','tags'].every(k=>typeof fields[k]==='boolean'))
      throw Error('Invalid owner review.');
    const selected={filename:fields.filename,description:fields.description,tags:fields.tags};
    if(!Object.values(selected).some(Boolean))throw Error('Choose at least one field to review.');
    if(selected.filename&&q.filename===q.original)throw Error('Proposed filename is unchanged. Deselect filename.');
    if(selected.description&&q.description.startsWith('=')||selected.tags&&q.tags.startsWith('='))throw Error('Formula-like text cannot enter the existing reversible metadata workflow.');
    return {id:q.id,snapshot:aiApprovalSnapshot(q),at,fields:selected};
  }
  function aiApprovalStatus(p,item,evidence){
    if(!item||item.demo||item.newInDrive||item.id!==p.id||item.manifestRow!==p.row)return 'blocked';
    if(item.name!==p.original||item.folder!==p.folder||item.mime!==p.mime||item.size!==p.size)return 'stale';
    if(!evidence)return 'pending';
    return evidence.snapshot===aiApprovalSnapshot(p)?'attested':'stale';
  }
  function aiApprovalBatch(proposals,evidence,selected,size,items){
    if(!AI_APPROVAL_SIZES.includes(size)||!Array.isArray(selected)||!selected.length||selected.length>size||new Set(selected).size!==selected.length)
      throw Error('Select distinct proposals within the selected batch limit.');
    const rows=new Set(),names=new Set();
    return selected.map(id=>{
      const p=proposals.find(x=>x.id===id),e=evidence.find(x=>x.id===id),item=items.find(x=>x.id===id);
      if(!p||!e||aiApprovalStatus(p,item,e)!=='attested')throw Error('Every selected proposal must have current individual owner review evidence.');
      if(rows.has(p.row))throw Error('Two proposals target the same Manifest row.');
      rows.add(p.row);
      const f=aiApprovalEvidence(p,e.fields,e.at).fields;
      if(f.filename){
        const key=p.folder.normalize('NFKC').toLowerCase()+'\0'+p.filename.normalize('NFKC').toLowerCase();
        if(names.has(key)||items.some(x=>x.id!==p.id&&String(x.folder).normalize('NFKC').toLowerCase()===p.folder.normalize('NFKC').toLowerCase()&&String(x.name).normalize('NFKC').toLowerCase()===p.filename.normalize('NFKC').toLowerCase()))throw Error('Proposed filename collision.');
        names.add(key);
      }
      return {p,e,fields:f};
    });
  }
  // AI metadata plans do not modify the ordinary local review note or rename.
  function aiMetadataDraft(p,e,item,ctx,approval){
    const q=aiReviewNormalize(p);
    if(!e||e.id!==q.id||e.snapshot!==aiApprovalSnapshot(q)||aiApprovalStatus(q,item,e)!=='attested')throw Error('Current individual review evidence required.');
    const fields=aiApprovalEvidence(q,e.fields,e.at).fields;
    if(fields.filename)throw Error('Select metadata only for this batch. Filename approval is separate.');
    if(!fields.description&&!fields.tags)throw Error('No metadata selected.');
    const description=fields.description?q.description:q.before.description;
    const tags=fields.tags?q.tags:q.before.tags;
    if(description!==description.trim()||tags!==tags.trim()||!description||[description,tags].some(v=>v.startsWith('=')))throw Error('Exact reversible metadata is required; review whitespace or formula-like text manually.');
    if(q.note&&(q.note.status!=='reviewed'||q.note.description!==description||q.note.tags!==tags))throw Error('Existing local review would hide the new metadata. Resolve it in the human review editor first.');
    const note={description,tags,status:'reviewed',updatedAt:e.at};
    const plan=approval.sheetApprovalDraft(item,note,q.before,ctx);
    return {...plan,aiEvidence:{id:e.id,snapshot:e.snapshot,at:e.at,fields},aiNote:note};
  }
  function aiMetadataPlans(batch,items,ctx,approval){
    if(!Array.isArray(batch)||batch.length<1||batch.length>10)throw Error('Choose 1–10 individually reviewed metadata proposals.');
    const rows=new Set(),ids=new Set();
    return batch.map(({p,e})=>{
      if(!p||rows.has(p.row)||ids.has(p.id))throw Error('Duplicate Manifest row or Drive ID.');
      rows.add(p.row);ids.add(p.id);
      return aiMetadataDraft(p,e,items.find(i=>i.id===p.id),ctx,approval);
    });
  }
  function aiMetadataRequests(plans,tabID,approval){
    const update=approval.sheetApprovalRequests(plans,tabID);
    const byRow=new Map(plans.map(p=>[p.row-1,p]));
    const columns={12:'description',13:'tags',19:'review'};
    if(byRow.size!==plans.length)throw Error('Duplicate metadata row.');
    const requests=update.requests.filter(r=>{
      const start=r.updateCells.start,p=byRow.get(start.rowIndex),key=columns[start.columnIndex];
      if(!p||!key)throw Error('Unexpected metadata target.');
      return p.before[key]!==p.after[key];
    });
    if(!requests.length)throw Error('No metadata changes.');
    return {...update,requests};
  }
  function aiMetadataReceiptParse(raw,ctx){
    if(raw===null)return [];
    if(typeof raw!=='string'||raw.length>1000000)throw Error('AI metadata receipt storage exceeds its limit.');
    let o;try{o=JSON.parse(raw);}catch{throw Error('AI metadata receipts unreadable; not modified.');}
    if(!o||o.schema!==1||o.account!==ctx.account||o.sheetId!==ctx.sheetId||!Array.isArray(o.items)||o.items.length>100)throw Error('Invalid AI metadata receipt workspace.');
    const seen=new Set();
    return o.items.map(r=>{
      if(!r||typeof r.id!=='string'||!/^[a-f0-9-]{36}$/.test(r.id)||seen.has(r.id)||!['pending','verified','matched-after','matched-before'].includes(r.status)||!Number.isSafeInteger(r.at)||r.at<1||!Array.isArray(r.changes)||r.changes.length<1||r.changes.length>10)throw Error('Invalid AI metadata receipt.');
      seen.add(r.id);
      const ids=new Set(),rows=new Set();
      const changes=r.changes.map(c=>{
        if(!c||!aiReviewID(c.fileId)||!aiReviewRow(c.row)||ids.has(c.fileId)||rows.has(c.row))throw Error('Invalid receipt row.');
        ids.add(c.fileId);rows.add(c.row);
        const clean={fileId:c.fileId,row:c.row,before:{},after:{}};
        for(const side of ['before','after'])for(const k of ['description','tags','review']){
          const v=aiReviewText(c[side]?.[k],8192);
          if(v.startsWith('='))throw Error('Unsafe receipt value.');
          clean[side][k]=v;
        }
        return clean;
      });
      if(!Number.isSafeInteger(r.tabID)||r.tabID<0)throw Error('Receipt needs its exact Manifest tab ID.');
      const resolved=r.status==='matched-after'||r.status==='matched-before';
      if(resolved&&(!Number.isSafeInteger(r.resolvedAt)||r.resolvedAt<r.at))throw Error('Invalid recovery timestamp.');
      return {id:r.id,status:r.status,at:r.at,tabID:r.tabID,changes,...(resolved?{resolvedAt:r.resolvedAt}:{})};
    });
  }
  // Typed user-entered values prevent numeric/boolean/formula coercion from
  // accidentally passing a text-only approval or recovery comparison.
  function aiMetadataGridRows(data,rows,tabID){
    if(!Number.isSafeInteger(tabID)||tabID<0||!Array.isArray(rows)||!rows.length||rows.length>10||new Set(rows).size!==rows.length||rows.some(r=>!aiReviewRow(r)))throw Error('Invalid exact metadata row request.');
    if(!Array.isArray(data?.sheets)||data.sheets.length!==1)throw Error('Manifest tab could not be uniquely verified.');
    const tab=data.sheets[0];
    if(tab.properties?.title!=='Manifest'||tab.properties?.sheetId!==tabID||!Array.isArray(tab.data)||tab.data.length!==rows.length)throw Error('Manifest tab or ranges changed.');
    const out=new Map();
    for(const g of tab.data){
      const row=g.startRow+1;
      if(!rows.includes(row)||out.has(row)||g.startColumn!==3||!Array.isArray(g.rowData)||g.rowData.length!==1||!Array.isArray(g.rowData[0].values)||g.rowData[0].values.length>17)throw Error('Manifest grid coordinates changed.');
      const cells=g.rowData[0].values;
      const textAt=i=>{
        const v=cells[i]?.userEnteredValue;
        if(v===undefined||v===null||Object.keys(v).length===0)return '';
        if(Object.keys(v).length!==1||typeof v.stringValue!=='string'||v.stringValue.startsWith('='))throw Error('Non-text or formula-like Manifest value; manual verification required.');
        return v.stringValue;
      };
      out.set(row,{fileId:textAt(0),description:textAt(9),tags:textAt(10),review:textAt(16)});
    }
    return rows.map(r=>out.get(r));
  }
  function aiMetadataObserve(receipt,live){
    if(!receipt||receipt.status!=='pending'||!Array.isArray(live)||live.length!==receipt.changes.length)throw Error('Incomplete pending receipt observation.');
    const fields=['description','tags','review'];
    const rows=receipt.changes.map((c,i)=>{
      const r=live[i];
      const valid=r&&r.fileId===c.fileId&&fields.every(k=>typeof r[k]==='string'&&!r[k].startsWith('='));
      const before=valid&&fields.every(k=>r[k]===c.before[k]),after=valid&&fields.every(k=>r[k]===c.after[k]);
      const status=before&&after?'conflict':after?'after':before?'before':'conflict';
      return {row:c.row,fileId:c.fileId,status,live:r||null,before:c.before,after:c.after};
    });
    return {status:rows.every(r=>r.status==='after')?'matched-after':rows.every(r=>r.status==='before')?'matched-before':'conflict',rows};
  }
  function aiMetadataResolve(receipt,first,second,at){
    if(!first||!second||first.status==='conflict'||JSON.stringify(first)!==JSON.stringify(second)||!Number.isSafeInteger(at)||at<receipt.at)throw Error('Observation changed or contains conflicts. Receipt remains pending.');
    if(!['matched-before','matched-after'].includes(first.status)||receipt.status!=='pending')throw Error('Invalid receipt recovery.');
    return {...receipt,status:first.status,resolvedAt:at};
  }
  function aiMetadataRequireFreshEvidence(receipts,plans){
    for(const p of plans)for(const r of receipts){
      if(r.status==='matched-before'&&r.changes.some(c=>c.fileId===p.fileId)&&p.aiEvidence.at<=r.resolvedAt)throw Error('A recovered unchanged row requires fresh individual review evidence before another approval.');
    }
  }
  function aiReviewWorkspace(){
    const ctx=state.connected?activityContext():null;
    if(!ctx||!aiReviewID(ctx.account)||!aiReviewID(ctx.sheetId))throw Error('Connect the verified Drive account and inventory first.');
    return ctx;
  }
  function aiReviewKey(ctx){return 'jack-vault-ai-proposals-v1-'+ctx.account+'-'+ctx.sheetId;}
  function aiReviewRead(ctx){return aiReviewParse(localStorage.getItem(aiReviewKey(ctx)),ctx);}
  function aiReviewWrite(ctx,items){
    const current=aiReviewWorkspace();
    if(current.account!==ctx.account||current.sheetId!==ctx.sheetId)throw Error('Workspace changed.');
    const raw=aiReviewPayload(items,ctx);
    try{localStorage.setItem(aiReviewKey(ctx),raw);}catch{throw Error('AI proposal storage unavailable or full. Export existing proposals first.');}
  }
  function aiReviewUpsert(ctx,p,replace=false){
    const items=aiReviewRead(ctx),i=items.findIndex(x=>x.id===p.id);
    if(i>=0&&!replace)throw Error('A proposal already exists. Delete it explicitly before re-inspecting.');
    if(i>=0)items[i]=p;else{if(items.length>=AI_REVIEW_LIMIT)throw Error('AI proposal inbox is full (100). Export or delete entries first.');items.push(p);}
    aiReviewWrite(ctx,items);
  }

  async function aiMetadataReadExactRows(rows,tabID,ctx,token){
    const params=new URLSearchParams({includeGridData:'true',fields:'sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue)))'});
    rows.forEach(row=>params.append('ranges',"'Manifest'!D"+row+':T'+row));
    const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(ctx.sheetId)+'?'+params;
    return aiMetadataGridRows(await sheetWriteFetch(url,token),rows,tabID);
  }
  async function aiMetadataObserveReceipt(receipt,ctx,check){
    check();
    const live=await aiMetadataReadExactRows(receipt.changes.map(c=>c.row),receipt.tabID,ctx,state.accessToken);
    check();
    if(JSON.stringify(aiMetadataReceipts(ctx).find(r=>r.id===receipt.id))!==JSON.stringify(receipt))throw Error('Receipt changed in another window. Reload recovery.');
    return aiMetadataObserve(receipt,live);
  }
  function aiMetadataReceipts(ctx){return aiMetadataReceiptParse(localStorage.getItem('jack-vault-ai-meta-receipts-v1-'+ctx.account+'-'+ctx.sheetId),ctx);}
  function aiMetadataStoreReceipts(ctx,items){
    const now=aiReviewWorkspace();
    if(now.account!==ctx.account||now.sheetId!==ctx.sheetId)throw Error('Metadata receipt workspace changed.');
    const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,items});
    aiMetadataReceiptParse(raw,ctx);
    localStorage.setItem('jack-vault-ai-meta-receipts-v1-'+ctx.account+'-'+ctx.sheetId,raw);
  }
  function aiMetadataReady(ctx,plans=[]){
    const items=aiMetadataReceipts(ctx);
    if(items.some(r=>r.status==='pending'))throw Error('An earlier AI metadata write needs recovery. Open AI Review → Metadata receipt recovery; no further AI batch is allowed.');
    if(items.length>=100)throw Error('AI metadata receipt history full. Export it; no automatic history deletion.');
    aiMetadataRequireFreshEvidence(items,plans);
    return items;
  }
  function aiMetadataCheckContext(ctx,epoch){
    if(epoch!==state.authEpoch||!state.connected||state.driveIdentity!==ctx.account||state.config.sheetId!==ctx.sheetId||state.view!=='sheet-write')throw Error('AI metadata approval context changed.');
  }
  function aiMetadataCheckPlan(plan,ctx,epoch){
    aiMetadataCheckContext(ctx,epoch);
    const p=aiReviewRead(ctx).find(x=>x.id===plan.fileId);
    const e=aiApprovalParse(localStorage.getItem('jack-vault-ai-attestation-v1-'+ctx.account+'-'+ctx.sheetId),ctx).find(x=>x.id===plan.fileId);
    if(!p||!e)throw Error('AI proposal or owner evidence missing.');
    const item=state.images.find(x=>x.id===plan.fileId);
    const expected=aiMetadataDraft(p,e,item,ctx,sheetApproval);
    if(JSON.stringify(expected)!==JSON.stringify(plan))throw Error('AI proposal, evidence or staged values changed.');
    const raw=localStorage.getItem(reviewStorageKey()),stored=raw===null?new Map():parseReviewBackup(raw);
    const n=stored.get(p.id)||null;
    const equalNote=(a,b)=>!a||!b?!a&&!b:['description','tags','status','updatedAt'].every(k=>a[k]===b[k]);
    if(!equalNote(n,p.note)||!equalNote(state.reviewEdits.get(p.id)||null,p.note))throw Error('Local review changed after AI inspection.');
    if(JSON.stringify(state.sheetWriteStaged.get(plan.fileId))!==JSON.stringify(plan))throw Error('Staged AI metadata changed.');
    return {p,item,n};
  }
  async function aiMetadataCheckLive(plan,row,ctx,epoch){
    const {p,item,n}=aiMetadataCheckPlan(plan,ctx,epoch);
    const live=await googleGet('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.id)+'?fields=id,name,mimeType,size,version,trashed&supportsAllDrives=true');
    aiMetadataCheckPlan(plan,ctx,epoch);
    if(!aiReviewMatches(p,item,live,row,n))throw Error('Inspected Drive version or exact Manifest baseline changed. Re-inspect before writing.');
    return plan.aiNote;
  }
  // Phase 3.0D1: deterministic local recommendations, no remote writes.
  /* GENERATED AI MOVE TRANSACTION START */
  const aiMoveTransaction=(()=>{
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
    return {validatePlan,observe,journalParse,journalText,execute,requestPlan,typedRow,storageKey,storageAdapter,verifyGrants,readObservation,recoveryObservation,POLICY_LABEL,POLICY_TEXT,policyAllowed,protectedTarget,verifyPolicyAndProtection,liveAdapter,historyKey,historyParse,historyText,historyCapacity,ensureHistoryRoom,pruneHistory,archiveObservation,recoverSheet,undoCandidate,undoPlan};
  })();
  /* GENERATED AI MOVE TRANSACTION END */
  // Dedicated non-retrying move transport. Only descriptor builders supply mutation URLs.
  async function aiMoveTransport(url,token,{method='GET',payload}={}){
    const u=new URL(url),drive=u.origin==='https://www.googleapis.com'&&u.pathname.startsWith('/drive/v3/'),sheet=u.origin==='https://sheets.googleapis.com'&&u.pathname.startsWith('/v4/spreadsheets/');
    if(!token||u.username||u.password||u.hash||(!drive&&!sheet)||!['GET','PATCH','POST'].includes(method)||
      (method==='PATCH'&&(!drive||!/^\/drive\/v3\/files\/[A-Za-z0-9_-]{10,100}$/.test(u.pathname)||!u.searchParams.has('addParents')||!u.searchParams.has('removeParents')||!payload||Object.keys(payload).length))||
      (method==='POST'&&(!sheet||!/^\/v4\/spreadsheets\/[A-Za-z0-9_-]{10,100}:batchUpdate$/.test(u.pathname)||!Array.isArray(payload?.requests)||payload.requests.length!==2)))throw Error('Unsupported move request.');
    const res=await fetch(url,{method,mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',headers:{Authorization:'Bearer '+token,...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:JSON.stringify(payload)})});
    if(!res.ok)throw Error('Google returned HTTP '+res.status+'. Inspect recovery record; no automatic retry.');
    return res.json();
  }
  // Classify owner-attested metadata only. Send relative labels, never Drive IDs or images.
  function aiDestinationInput(p,e,item,taxonomy){
    if(!e||e.id!==p.id||aiApprovalStatus(p,item,e)!=='attested')throw Error('Save current individual owner review first.');
    const fields=aiApprovalEvidence(p,e.fields,e.at).fields;
    const description=fields.description?p.description.trim():'',tags=fields.tags?p.tags.trim():'';
    if(!description&&!tags)throw Error('Review and select description or tags first.');
    const source=taxonomy.filter(f=>f.path===p.folder);
    if(source.length!==1)throw Error('Current folder is not uniquely mapped; verify Drive folders.');
    const candidates=taxonomy.filter(f=>f.rootId===source[0].rootId&&f.id!==source[0].id);
    if(!candidates.length||candidates.length>40)throw Error('Need 1–40 existing same-root destination folders. Larger taxonomies require a later scoped workflow.');
    const labels=candidates.map(f=>f.path.slice(f.rootPath.length+1));
    if(labels.some(x=>!x||Array.from(x).length>160||/[\u0000-\u001f\u007f]/.test(x))||new Set(labels.map(x=>x.toLowerCase())).size!==labels.length)throw Error('Folder labels are ambiguous or exceed the supported limit.');
    return {source:source[0],candidates,payload:{description,tags,folders:labels}};
  }
  function aiDestinationResult(result,candidates){
    if(!result||!Number.isInteger(result.choice)||result.choice<0||result.choice>candidates.length||typeof result.reason!=='string'||!result.reason.trim()||Array.from(result.reason).length>240||/[\u0000-\u001f\u007f]/.test(result.reason))throw Error('Invalid AI destination response.');
    return {folder:result.choice===0?null:candidates[result.choice-1],reason:result.reason};
  }
  async function aiDestinationCall(payload,guard){
    guard();
    const res=await fetch('/__vault_update/status',{cache:'no-store'});
    if(!res.ok)throw Error('Install the matching Windows executable.');
    const status=await res.json();guard();
    if(nativeVersionCompare(status.builtinVersion,'3.2.1')===null||nativeVersionCompare(status.builtinVersion,'3.2.1')<0||!status.nonce)throw Error('Folder suggestions require Windows engine 3.2.1 or newer, not only the UI patch.');
    const response=await fetch('/__vault_gemini',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Vault-Nonce':status.nonce},body:JSON.stringify({Action:'destination',Consent:true,Destination:payload})});
    const data=await response.json();guard();
    if(!response.ok)throw Error(data.error||'Gemini request failed; no automatic retry.');
    return data;
  }

  const SORT_RULE_LIMIT=40,SORT_ALIAS_LIMIT=8,SORT_STORAGE_LIMIT=100000,SORT_PREVIEW_LIMIT=100;
  function sortID(s){return typeof s==='string'&&/^[A-Za-z0-9_-]{10,100}$/.test(s);}
  function sortText(s){return String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');}
  function sortPath(s){return typeof s==='string'&&s.length>0&&s.length<=1000&&s.split('/').every(p=>p&&p.trim()===p&&p!=='.'&&p!=='..'&&!/[\u0000-\u001f\u007f\\]/.test(p));}
  function sortPathKey(s){return s.normalize('NFKC').toLowerCase();}
  function sortUniqueFolders(list){
    const ids=new Map(),paths=new Map();
    for(const f of list){if(!f||!sortID(f.id)||!sortPath(f.path))continue;
      ids.set(f.id,(ids.get(f.id)||0)+1);const key=sortPathKey(f.path);paths.set(key,(paths.get(key)||0)+1);}
    return list.filter(f=>f&&!f.missing&&sortID(f.id)&&sortPath(f.path)&&ids.get(f.id)===1&&paths.get(sortPathKey(f.path))===1);
  }
  function sortTaxonomy(sources,roots){
    if(!Array.isArray(sources)||!Array.isArray(roots))throw Error('Verified folder discovery required.');
    const rootList=sortUniqueFolders(roots);
    const rootIds=new Set(roots.map(r=>r?.id));
    const verified=sortUniqueFolders(sources);
    const usableRoots=rootList.filter(r=>verified.some(f=>f.id===r.id&&f.path===r.path));
    return verified.filter(f=>!rootIds.has(f.id)).flatMap(f=>{
      const matches=usableRoots.filter(r=>f.path.startsWith(r.path+'/'));
      return matches.length===1?[{id:f.id,path:f.path,rootId:matches[0].id,rootPath:matches[0].path}]:[];
    }).sort((a,b)=>a.path.localeCompare(b.path)||a.id.localeCompare(b.id));
  }
  function sortRule(r){
    if(!r||!sortID(r.folderId)||!sortPath(r.path)||!['any','all'].includes(r.mode)||!['description','tags','both'].includes(r.field)||!Array.isArray(r.aliases)||!r.aliases.length||r.aliases.length>SORT_ALIAS_LIMIT)throw Error('Choose a folder and 1–8 aliases.');
    const aliases=r.aliases.map(a=>{
      if(typeof a!=='string'||a.length>100||/[\u0000-\u001f\u007f]/.test(a)||!sortText(a))throw Error('Invalid alias.');
      return a.trim();
    });
    if(new Set(aliases.map(sortText)).size!==aliases.length)throw Error('Duplicate normalized aliases.');
    return {folderId:r.folderId,path:r.path,mode:r.mode,field:r.field,aliases};
  }
  function sortParse(raw,ctx){
    if(!ctx||!sortID(ctx.account)||!sortID(ctx.sheetId))throw Error('Verified account and Sheet required.');
    if(raw===null)return [];
    if(typeof raw!=='string'||raw.length>SORT_STORAGE_LIMIT)throw Error('Sorting rules exceed storage limit.');
    let o;try{o=JSON.parse(raw)}catch{throw Error('Sorting rules are damaged; original data preserved.');}
    if(!o||o.schema!==1||o.account!==ctx.account||o.sheetId!==ctx.sheetId||!Array.isArray(o.rules)||o.rules.length>SORT_RULE_LIMIT)throw Error('Invalid sorting rule workspace.');
    const rules=o.rules.map(sortRule);
    if(new Set(rules.map(r=>r.folderId)).size!==rules.length)throw Error('Duplicate destination rule.');
    return rules;
  }
  function sortSerialize(rules,ctx){
    const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,rules:rules.map(sortRule)});
    sortParse(raw,ctx);return raw;
  }
  function sortCompile(rules,taxonomy){
    const byId=new Map(taxonomy.map(f=>[f.id,f]));
    const active=[],inactive=[];
    for(const r of rules.map(sortRule)){
      const f=byId.get(r.folderId);
      if(!f||f.path!==r.path){inactive.push(r);continue;}
      active.push({...r,folder:f,terms:r.aliases.map(a=>({label:a,value:' '+sortText(a)+' '}))});
    }
    return {active,inactive};
  }
  function sortRecommend(item,compiled,taxonomy){
    const source=taxonomy instanceof Map?taxonomy.get(item.folder):taxonomy.find(f=>f.path===item.folder);
    if(item.demo||item.newInDrive||!sortID(item.id)||!Number.isSafeInteger(item.manifestRow)||item.manifestRow<2||!source||
       !['reviewed','source-reviewed'].includes(item.stage)||!String(item.description||'').trim())
      return {status:'ineligible',matches:[]};
    const desc=' '+sortText(item.description)+' ',tags=' '+sortText(item.tags)+' ';
    const matches=[];
    for(const r of compiled.active){
      if(r.folder.rootId!==source.rootId)continue;
      const hits=r.terms.filter(t=>(r.field!=='tags'&&desc.includes(t.value))||(r.field!=='description'&&tags.includes(t.value)));
      if(r.mode==='all'?hits.length===r.terms.length:hits.length>0)matches.push({id:r.folder.id,path:r.folder.path,reasons:hits.map(t=>t.label)});
    }
    return {status:matches.length>1?'ambiguous':!matches.length?'unmatched':matches[0].id===source.id?'current':'suggested',matches};
  }
  function sortScan(items,compiled,taxonomy,{status='all',query='',offset=0,include=()=>true}={}){
    if(!['all','suggested','ambiguous','unmatched','current','ineligible'].includes(status)||!Number.isSafeInteger(offset)||offset<0||offset%SORT_PREVIEW_LIMIT)throw Error('Invalid sorting preview filter.');
    const counts={suggested:0,ambiguous:0,unmatched:0,current:0,ineligible:0},rows=[],seen=new Set(),duplicates=new Set(),byPath=new Map(taxonomy.map(f=>[f.path,f]));
    for(const item of items){if(seen.has(item.id))duplicates.add(item.id);seen.add(item.id);}
    seen.clear();let total=0;const needle=sortText(query);
    for(const item of items){
      if(seen.has(item.id)||item.demo)continue;seen.add(item.id);
      const r=duplicates.has(item.id)?{status:'ineligible',matches:[]}:sortRecommend(item,compiled,byPath);
      counts[r.status]++;
      if(status!=='all'&&status!==r.status||needle&&!sortText(item.name+' '+item.folder+' '+r.matches.map(m=>m.path).join(' ')).includes(needle))continue;
      if(!include({item,...r}))continue;
      if(total>=offset&&rows.length<SORT_PREVIEW_LIMIT)rows.push({item,...r});
      total++;
    }
    return {counts,total,rows};
  }
  function sortCollectionMatches(item,collections,engine){
    if(!['reviewed','source-reviewed'].includes(item.stage)||item.demo||item.newInDrive||!String(item.description||'').trim())return [];
    return collections.filter(c=>engine.smartMatch(item,c,{description:item.description,tags:item.tags,favorite:!!item.favorite}).matched).map(c=>({id:c.id,name:c.name,reasons:engine.smartMatch(item,c,{description:item.description,tags:item.tags,favorite:!!item.favorite}).reasons}));
  }
  // Local-only review decisions. Exact evidence is retained; stale records never become approvals.
  const SORT_DECISION_LIMIT=250,SORT_DECISION_BYTES=2000000,SORT_DECISION_BATCH=25;
  function sortDecisionEvidence(row,rules,taxonomy,stamp){
    if(!row||!['suggested','ambiguous'].includes(row.status))return null;
    const source=taxonomy.find(f=>f.path===row.item.folder);
    if(!source||!sortID(row.item.id))return null;
    const item={};
    for(const k of ['id','name','folder','description','tags','stage','manifestRow','mime','size','modifiedTime','category','newInDrive'])item[k]=row.item[k]??null;
    const matches=row.matches.map(m=>({...m,folder:taxonomy.find(f=>f.id===m.id)||null}));
    if(matches.some(m=>!m.folder||m.folder.rootId!==source.rootId))return null;
    return JSON.stringify({item,source,matches,rules:rules.map(sortRule),stamp});
  }
  function sortDecisionParse(raw,ctx){
    if(!ctx||!sortID(ctx.account)||!sortID(ctx.sheetId))throw Error('Verified workspace required.');
    if(raw===null)return [];
    if(typeof raw!=='string'||raw.length>SORT_DECISION_BYTES)throw Error('Decision storage exceeds limit; original preserved.');
    let o;try{o=JSON.parse(raw)}catch{throw Error('Decision storage is damaged; original preserved.');}
    if(!o||o.schema!==1||o.account!==ctx.account||o.sheetId!==ctx.sheetId||!Array.isArray(o.entries)||o.entries.length>SORT_DECISION_LIMIT)throw Error('Invalid decision workspace.');
    const seen=new Set();
    for(const d of o.entries){
      if(!d||!sortID(d.id)||seen.has(d.id)||!['accepted','rejected'].includes(d.action)||typeof d.evidence!=='string'||typeof d.at!=='string'||!Number.isFinite(Date.parse(d.at)))throw Error('Invalid or duplicate decision.');
      let e;try{e=JSON.parse(d.evidence)}catch{throw Error('Invalid decision evidence.');}
      if(!e||e.item?.id!==d.id||!Array.isArray(e.matches)||!e.matches.length||!Array.isArray(e.rules)||!e.source||!e.stamp||
        (d.action==='accepted'?!sortID(d.destination)||!e.matches.some(m=>m.id===d.destination):d.destination!==null))throw Error('Invalid decision destination or evidence.');
      seen.add(d.id);
    }
    return o.entries;
  }
  function sortDecisionSerialize(entries,ctx){
    const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,entries});sortDecisionParse(raw,ctx);return raw;
  }
  function sortDecisionState(d,evidence){return !d?'undecided':evidence&&d.evidence===evidence?d.action:'stale';}
  function sortDecisionRecord(row,rules,taxonomy,stamp,action,destination,at){
    const evidence=sortDecisionEvidence(row,rules,taxonomy,stamp);
    if(!evidence||!['accepted','rejected'].includes(action))throw Error('Only eligible recommendations can be reviewed.');
    if(action==='accepted'){
      if(!sortID(destination)||!row.matches.some(m=>m.id===destination))throw Error('Explicit matching destination required.');
    }else destination=null;
    return {id:row.item.id,action,destination,evidence,at};
  }
  function sortDecisionMerge(existing,records,ctx){
    if(!records.length||records.length>SORT_DECISION_BATCH||new Set(records.map(d=>d.id)).size!==records.length)throw Error('Select 1–25 distinct recommendations.');
    const ids=new Set(records.map(d=>d.id)),next=[...existing.filter(d=>!ids.has(d.id)),...records];
    sortDecisionSerialize(next,ctx);return next;
  }
  // Smart Collections are dynamic substring rules, NOT a copy of accepted sorting decisions.
  function sortSmartDraft(rule,name,engine,collections,now){
    const r=sortRule(rule);
    name=String(name??'').trim();
    if(!name||name.length>80||/[\u0000-\u001f\u007f]/.test(name))throw Error('Enter a collection name (1–80 characters).');
    if(collections.length>=engine.SMART_COLLECTION_LIMIT)throw Error('Smart Collection limit reached.');
    if([...engine.SMART_BUILTINS,...collections].some(c=>engine.smartText(c.name)===engine.smartText(name)))throw Error('Collection name already exists.');
    if(r.field==='both'&&r.mode==='all'&&r.aliases.length>1)throw Error('This rule needs nested AND/OR logic. Use the Smart Collections editor or choose a single field.');
    const fields=r.field==='both'?['description','tags']:[r.field];
    const rules=r.aliases.flatMap(value=>fields.map(field=>({field,value})));
    if(rules.length>engine.SMART_RULE_LIMIT)throw Error('Converted collection exceeds eight rules. Shorten the aliases or choose a single field.');
    let suffix=1,id='c'+now+'_'+suffix;
    while(collections.some(c=>c.id===id))id='c'+now+'_'+(++suffix);
    const draft=engine.smartValidateCollection({id,name,mode:r.field==='both'?'any':r.mode,rules,createdAt:now,updatedAt:now});
    if(!draft)throw Error('Invalid Smart Collection draft.');
    return draft;
  }
  function sortSmartPreview(items,draft,engine){
    const members=engine.smartMembers(items,draft,i=>({description:i.description,tags:i.tags,favorite:!!i.favorite}));
    const byId=new Map(),duplicates=new Set();
    for(const i of items){if(byId.has(i.id))duplicates.add(i.id);byId.set(i.id,i);}
    if(members.some(m=>duplicates.has(m.id)))throw Error('Duplicate matching catalog IDs; refresh before creating collection.');
    const rows=members.map(m=>({id:m.id,name:m.item.name,folder:m.item.folder,stage:m.item.stage,
      description:m.item.description,tags:m.item.tags})).sort((a,b)=>a.id.localeCompare(b.id));
    return {count:rows.length,unreviewed:rows.filter(i=>!['reviewed','source-reviewed'].includes(i.stage)).length,
      sample:rows.slice(0,25),evidence:JSON.stringify(rows)};
  }
  function sortSaveSmartDraft(next){
    // Existing validated local-only collection storage; no Drive/Sheet grants.
    saveSmartCollections(next);
  }
  function sortAcceptedAlbumPreview(ids,decisions,fresh,rules,taxonomy,stamp){
    if(!Array.isArray(ids)||!ids.length||ids.length>SORT_DECISION_LIMIT||new Set(ids).size!==ids.length)throw Error('Select distinct accepted decisions (1–250).');
    const byId=new Map(decisions.map(d=>[d.id,d]));
    const rows=ids.map(id=>{
      const d=byId.get(id),row=fresh(id),evidence=sortDecisionEvidence(row,rules,taxonomy,stamp);
      if(!d||sortDecisionState(d,evidence)!=='accepted'||!row.matches.some(m=>m.id===d.destination))throw Error('Selection contains a stale, rejected or missing decision. Review again.');
      return {id,name:row.item.name,folder:row.item.folder,destination:d.destination,evidence:d.evidence,at:d.at};
    }).sort((a,b)=>a.id.localeCompare(b.id));
    return {ids:rows.map(r=>r.id),rows,evidence:JSON.stringify(rows)};
  }
  function sortAcceptedAlbumDraft(name,ids,albums,now,parse){
    name=String(name??'').trim();
    if(!name||name.length>80||/[\u0000-\u001f\u007f]/.test(name))throw Error('Choose an album name (1–80 characters).');
    if(albums.length>=40||albums.some(a=>a.name.trim().toLowerCase()===name.toLowerCase()))throw Error('Album limit reached or name already used.');
    if(!Array.isArray(ids)||!ids.length||ids.length>SORT_DECISION_LIMIT||new Set(ids).size!==ids.length||!ids.every(sortID))throw Error('Invalid accepted album membership.');
    let suffix=1,id='a'+now+'_'+suffix;while(albums.some(a=>a.id===id))id='a'+now+'_'+(++suffix);
    const next=parse(JSON.stringify({schema:1,albums:[...albums,{id,name,ids:[...ids],createdAt:now,updatedAt:now}]}));
    return next[next.length-1];
  }
  // v3.2.0: read-only audit, never a move authorization or executable move plan.
  function sortMoveFolderChain(folder,taxonomy){
    if(!folder||!sortID(folder.id)||!sortID(folder.rootId)||!sortPath(folder.path)||!sortPath(folder.rootPath)||!folder.path.startsWith(folder.rootPath+'/'))throw Error('Unverified folder mapping.');
    const path=folder.path.split('/'),root=folder.rootPath.split('/');
    if(root.length!==1||path.length-root.length>12)throw Error('Unsupported root or nesting depth.');
    const chain=[{id:folder.rootId,path:folder.rootPath,name:root[0]}];
    for(let n=root.length+1;n<=path.length;n++){
      const p=path.slice(0,n).join('/'),matches=taxonomy.filter(f=>f.path===p&&f.rootId===folder.rootId);
      if(matches.length!==1||!sortID(matches[0].id)||chain.some(x=>x.id===matches[0].id))throw Error('Folder path cannot be resolved to unique IDs.');
      chain.push({id:matches[0].id,path:p,name:path[n-1]});
    }
    if(chain[chain.length-1].id!==folder.id)throw Error('Folder ID changed.');
    return chain;
  }
  function sortMoveFolderCheck(chain,metadata){
    if(!Array.isArray(metadata)||chain.length!==metadata.length)throw Error('Missing live folder evidence.');
    for(let i=0;i<chain.length;i++){
      const expected=chain[i],live=metadata[i];
      if(!live||live.id!==expected.id||live.name!==expected.name||live.mimeType!=='application/vnd.google-apps.folder'||live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||
        !Array.isArray(live.parents)||live.parents.length!==1||!sortID(live.parents[0])||(i>0&&live.parents[0]!==chain[i-1].id))throw Error('Live folder identity, ancestry, ownership or sharing is not verified.');
    }
    return metadata[metadata.length-1];
  }
  function sortMoveFileCheck(item,source,dest,live,sourceMeta,destMeta,contents){
    if(!item||!source||!dest||source.id===dest.id||source.rootId!==dest.rootId||!sortID(item.id)||!sortID(source.id)||!sortID(dest.id))throw Error('Only distinct same-root folders are supported.');
    if(!live||live.id!==item.id||live.name!==item.name||live.mimeType!==item.mime||!(/^(image|video)\//.test(live.mimeType)||live.mimeType==='application/pdf')||
      live.trashed!==false||live.ownedByMe!==true||live.shared!==false||live.driveId||!Array.isArray(live.parents)||live.parents.length!==1||live.parents[0]!==source.id||
      !/^\d+$/.test(String(live.version||''))||!Number.isSafeInteger(item.size)||item.size<=0||String(live.size)!==String(item.size)||
      typeof live.md5Checksum!=='string'||!(/^[a-f0-9]{32}$/i.test(live.md5Checksum))||!Number.isFinite(Date.parse(live.modifiedTime)))throw Error('Live file identity, parent, content metadata or ownership cannot be verified.');
    if(sourceMeta?.id!==source.id||destMeta?.id!==dest.id)throw Error('Folder evidence mismatched.');
    if(!Array.isArray(contents)||contents.length>10000)throw Error('Destination listing incomplete.');
    const ids=new Set(),target=live.name.normalize('NFKC').toLowerCase();
    for(const entry of contents){
      if(!entry||!sortID(entry.id)||ids.has(entry.id)||entry.trashed!==false||typeof entry.name!=='string')throw Error('Destination listing inconsistent.');
      ids.add(entry.id);
      if(entry.id===item.id||entry.name.normalize('NFKC').toLowerCase()===target)throw Error('Destination already contains this file or a conflicting name.');
    }
    return {version:String(live.version),modifiedTime:live.modifiedTime,checksum:live.md5Checksum,
      capabilityHints:live.capabilities?.canMoveItemWithinDrive===true&&sourceMeta.capabilities?.canRemoveChildren===true&&destMeta.capabilities?.canAddChildren===true};
  }
  function sortMoveSheetAudit(data,item,source,dest){
    const sheet=(data?.sheets||[]).filter(s=>s.properties?.title==='Manifest'),folders=(data?.sheets||[]).filter(s=>s.properties?.title==='Folders'),index=(data?.sheets||[]).filter(s=>s.properties?.title==='Search Index');
    if(sheet.length!==1||folders.length!==1||index.length!==1)throw Error('Inventory tabs cannot be verified.');
    function cells(tab,r,c){
      const hits=(tab.data||[]).filter(g=>(g.startRow||0)===r&&(g.startColumn||0)===c);
      if(hits.length!==1||!Array.isArray(hits[0].rowData?.[0]?.values))throw Error('Missing typed inventory cells.');
      return hits[0].rowData[0].values.map(v=>v.userEnteredValue||{});
    }
    const h=cells(sheet[0],0,0),row=cells(sheet[0],item.manifestRow-1,0),fh=cells(folders[0],0,0),ih=cells(index[0],0,0);
    const str=(v)=>typeof v?.stringValue==='string'?v.stringValue:null;
    const labels=[[0,'Collection'],[1,'Folder path'],[3,'Drive file ID'],[5,'MIME type'],[6,'Size bytes'],[11,'Folder category']];
    if(labels.some(([n,label])=>str(h[n])!==label)||str(fh[0])!=='Collection'||str(fh[1])!=='Folder path'||str(fh[2])!=='Drive folder ID'||str(ih[0])!=='Collection'||str(ih[1])!=='Folder')throw Error('Inventory location schema differs.');
    if(str(row[0])!==source.rootPath||str(row[1])!==source.path||str(row[3])!==item.id||str(row[5])!==item.mime||row[6]?.numberValue!==item.size||str(row[11])===null)throw Error('Manifest row identity or current location does not match live review.');
    if(source.rootId!==dest.rootId)throw Error('Cross-root changes are blocked.');
    const formulas=cells(index[0],1,0);
    const a=formulas[0]?.formulaValue,b=formulas[1]?.formulaValue;
    const match=(v,col)=>typeof v==='string'&&new RegExp('^=ARRAYFORMULA\\(IF\\(Manifest!D2:D(\\d+)="","",Manifest!'+col+'2:'+col+'\\1\\)\\)$','i').test(v.replace(/\s/g,''));
    if(!match(a,'A')||!match(b,'B'))throw Error('Search Index location formulas differ; no write mapping inferred.');
    const endA=Number(/Manifest!D2:D(\d+)/i.exec(a.replace(/\s/g,''))?.[1]),endB=Number(/Manifest!D2:D(\d+)/i.exec(b.replace(/\s/g,''))?.[1]);
    if(endA!==endB||endA<item.manifestRow)throw Error('Search Index location formula does not cover this row.');
    return {manifestRow:item.manifestRow,category:str(row[11]),indexDerived:true};
  }
  async function sortMoveReadOnly(item,source,dest,taxonomy,sheetId,check,read){
    if(!sortID(sheetId)||!Number.isSafeInteger(item.manifestRow)||item.manifestRow<2||item.manifestRow>50000)throw Error('Invalid inventory row.');
    const fields='id,name,mimeType,parents,trashed,ownedByMe,shared,driveId,version,size,md5Checksum,modifiedTime,capabilities(canMoveItemWithinDrive,canRemoveChildren,canAddChildren)';
    const get=async url=>{check();const result=await read(url);check();return result;};
    const meta=id=>get('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?'+new URLSearchParams({fields,supportsAllDrives:'true'}));
    const a=sortMoveFolderChain(source,taxonomy),b=sortMoveFolderChain(dest,taxonomy),cache=new Map();
    async function chainMeta(chain){const out=[];for(const x of chain){if(!cache.has(x.id))cache.set(x.id,await meta(x.id));out.push(cache.get(x.id));}return sortMoveFolderCheck(chain,out);}
    const sm=await chainMeta(a),dm=await chainMeta(b),live=await meta(item.id);
    const contents=[],tokens=new Set();let cursor='';
    for(let page=0;page<10;page++){
      const p=new URLSearchParams({q:"'"+dest.id+"' in parents and trashed = false",fields:'nextPageToken,incompleteSearch,files(id,name,trashed)',pageSize:'1000',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
      if(cursor)p.set('pageToken',cursor);
      const batch=await get('https://www.googleapis.com/drive/v3/files?'+p);
      if(batch.incompleteSearch||!Array.isArray(batch.files))throw Error('Destination listing incomplete.');
      contents.push(...batch.files);if(contents.length>10000)throw Error('Destination listing exceeds 10,000 entries.');
      if(!batch.nextPageToken){cursor='';break;}
      if(typeof batch.nextPageToken!=='string'||tokens.has(batch.nextPageToken))throw Error('Destination listing pagination invalid.');
      cursor=batch.nextPageToken;tokens.add(cursor);
    }
    if(cursor)throw Error('Destination listing exceeds 10 pages.');
    const file=sortMoveFileCheck(item,source,dest,live,sm,dm,contents);
    const p=new URLSearchParams({includeGridData:'true',fields:'sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue)))'});
    for(const range of ["'Manifest'!A1:L1","'Manifest'!A"+item.manifestRow+":L"+item.manifestRow,"'Folders'!A1:C1","'Search Index'!A1:B1","'Search Index'!A2:B2"])p.append('ranges',range);
    const sheet=sortMoveSheetAudit(await get('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheetId)+'?'+p),item,source,dest);
    check();return {file,sheet};
  }
  function sortMoveGet(url,signal){return googleGet(url,{signal});}
  let aiApprovalClose=()=>{};
  let aiApprovalOpen=()=>{};
  let sortingCloseForAuth=()=>{};
  let sortingOpen=null;
  function initSortingDesk(){
    const anchor=$('sidebarUpdates');
    if(!anchor||typeof anchor.after!=='function'||!document.body||typeof document.body.append!=='function')return;
    const dlg=document.createElement('dialog');dlg.className='dialog';dlg.setAttribute('aria-label','Intelligent Sorting Desk');dlg.style.width='min(1150px,94vw)';dlg.style.maxWidth='94vw';
    dlg.innerHTML='<div class="dialog-header"><div><p class="eyebrow">ORGANIZE · LOCAL ONLY</p><h2>Intelligent Sorting Desk</h2></div><button class="icon-button" data-sort="close" type="button" aria-label="Close">×</button></div><p class="dialog-copy">Recommendations use reviewed catalog descriptions and tags, not unapproved AI drafts. No Gemini requests, moves, renames or Sheet changes. Folder mappings come from the last verified discovery; refresh Drive before relying on them.</p><p data-sort="status" role="status" aria-live="polite"></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:16px"><div><h3>Folder rules</h3><label class="field-label">Existing destination<select class="field" data-sort="folder"></select></label><label class="field-label">Match field<select class="field" data-sort="field"><option value="both">Description or tags</option><option value="description">Description</option><option value="tags">Tags</option></select></label><label class="field-label">Match mode<select class="field" data-sort="mode"><option value="any">Any alias</option><option value="all">All aliases</option></select></label><label class="field-label">Aliases (one per line, max 8)<textarea class="field" data-sort="aliases" rows="5" maxlength="808" placeholder="Example: kitten&#10;cat"></textarea></label><div class="dialog-actions"><button class="btn primary" type="button" data-sort="save">Save local rule</button><button class="btn outline" type="button" data-sort="remove">Delete rule</button><button class="btn outline" type="button" data-sort="export">Export rules</button></div><p data-sort="inactive" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><p class="field-help">Whole words or phrases, no automatic defaults. A renamed or missing destination disables its old rule. Select the current path and explicitly save to rebind it.</p></div><div><h3>Taxonomy snapshot</h3><pre data-sort="taxonomy" style="max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre><h3>Smart Collections integration</h3><p class="field-help">Choose a result to see matching existing collections using their own existing rule semantics. No membership or rules are modified here.</p><pre data-sort="collections" style="max-height:160px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre><button class="btn outline" data-sort="openCollections" type="button">Open Smart Collections</button></div></div><hr><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label class="field-label">Result filter<select class="field" data-sort="filter"><option value="suggested">Suggested destinations</option><option value="ambiguous">Ambiguous</option><option value="unmatched">No matching rule</option><option value="current">Current folder matches</option><option value="ineligible">Not eligible</option><option value="all">All records</option></select></label><label class="field-label">Find name or folder<input class="field" data-sort="query" maxlength="150"></label><button class="btn primary" data-sort="scan" type="button">Run local preview</button></div><p data-sort="counts"></p><label class="field-label">Results<select class="field" data-sort="results" size="9" style="height:auto;width:100%"></select></label><div class="dialog-actions"><button class="btn outline" data-sort="prev" type="button">Previous 100</button><button class="btn outline" data-sort="next" type="button">Next 100</button></div><pre data-sort="detail" style="max-height:220px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    const reviewPanel=document.createElement('section');
    reviewPanel.innerHTML='<h3>Local review queue</h3><p class="field-help">Select up to 25 recommendations in the results list (Ctrl or Shift). For one ambiguous result, choose a matching destination. Accepting records an intention only; no Drive move or collection change occurs. Decisions become stale after changed evidence, rules or a refreshed discovery/catalog snapshot.</p><label class="field-label">Destination for single selection<select class="field" data-sort="decisionDestination"></select></label><div class="dialog-actions"><button class="btn primary" data-sort="accept" type="button">Accept selected locally</button><button class="btn outline" data-sort="reject" type="button">Reject selected locally</button></div><p data-sort="decisionCount"></p><label class="field-label">Saved decisions (including stale or missing records)<select class="field" data-sort="history" size="6" multiple style="height:auto;width:100%"></select></label><div class="dialog-actions"><button class="btn outline" data-sort="removeDecision" type="button">Remove selected decisions</button><button class="btn outline" data-sort="exportDecisions" type="button">Export decisions</button></div>';
    dlg.append(reviewPanel);
    const collectionPanel=document.createElement('section');
    collectionPanel.innerHTML='<h3>Create a dynamic Smart Collection</h3><p class="field-help">Convert the selected saved folder rule into an optional virtual collection. Unlike sorting, Smart Collections use substring matching across the catalog, may include unreviewed records and may overlap folders and roots. This is not an accepted-files-only album. Preview membership before saving.</p><label class="field-label">New collection name<input class="field" data-sort="smartName" maxlength="80"></label><div class="dialog-actions"><button type="button" class="btn outline" data-sort="smartPreview">Preview collection</button><button type="button" class="btn primary" data-sort="smartSave">Create previewed collection</button></div><pre data-sort="smartPreviewText" style="max-height:240px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    dlg.append(collectionPanel);
    const albumPanel=document.createElement('section');
    albumPanel.innerHTML='<h3>Create an accepted-items album</h3><p class="field-help">Select current accepted decisions in Saved decisions above. Preview an exact fixed set of IDs. No new matches are added automatically. Once created, it is an ordinary editable local album, not a future move approval.</p><label class="field-label">Album name<input class="field" data-sort="albumName" maxlength="80"></label><div class="dialog-actions"><button type="button" class="btn outline" data-sort="albumPreview">Preview selected accepted items</button><button type="button" class="btn primary" data-sort="albumCreate">Create fixed album</button><button type="button" class="btn outline" data-sort="openAlbums">Open albums</button></div><pre data-sort="albumPreviewText" style="max-height:240px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    dlg.append(albumPanel);
    const movePanel=document.createElement('section');
    movePanel.innerHTML='<h3>Physical sorting readiness (read-only)</h3><p class="field-help">Select exactly one current accepted saved decision. Inspect live file identity, folder ancestry, ownership, destination collisions and typed Manifest location cells. This is a diagnostic, not permission to move. Inventory rules and category reconciliation still require separate approval.</p><div class="dialog-actions"><button type="button" class="btn outline" data-sort="moveAudit">Check move readiness</button></div><pre data-sort="moveAuditText" role="status" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto"></pre>';
    dlg.append(movePanel);
    document.body.append(dlg);
    const filters=document.createElement('div');
    filters.innerHTML='<label class="field-label">Decision state in preview<select class="field" data-sort="decisionFilter"><option value="all">Any decision</option><option value="undecided">Undecided</option><option value="accepted">Accepted (current)</option><option value="rejected">Rejected (current)</option><option value="stale">Stale</option></select></label>';
    dlg.querySelector('[data-sort="filter"]').closest('label').after(filters);
    const historyFilters=document.createElement('div');
    historyFilters.innerHTML='<label class="field-label">Saved decision filter<select class="field" data-sort="historyFilter"><option value="all">All saved</option><option value="accepted">Accepted (current)</option><option value="rejected">Rejected (current)</option><option value="stale">Stale or missing</option></select></label><label class="field-label">Find saved name or destination<input class="field" data-sort="historyQuery" maxlength="150"></label>';
    dlg.querySelector('[data-sort="history"]').closest('label').before(historyFilters);
    const el=n=>dlg.querySelector('[data-sort="'+n+'"]');
    el('results').multiple=true;
    let ctx=null,epoch=0,raw=null,rules=[],taxonomy=[],result=null,offset=0,busy=false,decisionRaw=null,decisions=[],previewStamp='';
    let smartPlan=null,albumPlan=null,moveController=null;
    function clearMoveAudit(){moveController?.abort();moveController=null;el('moveAuditText').textContent='';}
    async function checkMoveReadiness(){
      if(busy)return;
      clearMoveAudit();busy=true;controls();
      const controller=new AbortController();moveController=controller;
      try{
        const ids=albumIds();if(ids.length!==1)throw Error('Select one current accepted saved decision.');
        const plan=albumInputs(),row=freshRows()(ids[0]),source=taxonomy.find(f=>f.path===row.item.folder),dest=taxonomy.find(f=>f.id===plan.rows[0].destination),initial=stamp();
        const guard=()=>{check();if(controller.signal.aborted||stamp()!==initial||albumInputs().evidence!==plan.evidence)throw Error('Review context changed; repeat the check.');};
        el('moveAuditText').textContent='Reading live metadata and inventory cells…';
        const result=await sortMoveReadOnly(row.item,source,dest,taxonomy,ctx.sheetId,guard,url=>sortMoveGet(url,controller.signal));
        guard();
        el('moveAuditText').textContent='Observed checks passed (not move authorization).\nSource: '+source.path+'\nDestination: '+dest.path+'\nManifest row: '+result.sheet.manifestRow+'\nCurrent category: '+result.sheet.category+'\nSearch Index: location formula linkage confirmed.\nRead-token capability hints: '+(result.file.capabilityHints?'reported available':'not confirmed')+'\nBLOCKED: actual moves disabled; policy approval, destination category mapping, journal, write authorization and recovery not implemented.';
      }catch(e){if(!controller.signal.aborted)el('moveAuditText').textContent='Readiness blocked: '+e.message+'\nNo changes made.';}
      finally{if(moveController===controller)moveController=null;busy=false;controls();}
    }
    function clearAlbumPlan(){albumPlan=null;el('albumPreviewText').textContent='';controls();}
    const albumIds=()=>Array.from(el('history').selectedOptions).map(o=>o.value);
    function albumBaseline(){
      check();const k=albumStorageKey();
      if(!k||!state.albumHealthy)throw Error('Album storage needs recovery.');
      const raw=localStorage.getItem(k),albums=raw===null?[]:albumParse(raw);
      if(JSON.stringify(albums)!==JSON.stringify(state.manualAlbums))throw Error('Albums changed in another window. Reload before creating.');
      return {k,raw,albums};
    }
    function albumInputs(){
      check();
      if(localStorage.getItem(key())!==raw||localStorage.getItem(decisionKey())!==decisionRaw||JSON.stringify(currentTaxonomy())!==JSON.stringify(taxonomy))throw Error('Rules, decisions or folders changed. Reopen the desk.');
      return sortAcceptedAlbumPreview(albumIds(),decisions,freshRows(),rules,taxonomy,stamp());
    }
    function previewAlbum(){
      clearAlbumPlan();
      const preview=albumInputs(),base=albumBaseline();
      const draft=sortAcceptedAlbumDraft(el('albumName').value,preview.ids,base.albums,Date.now(),albumParse);
      albumPlan={preview,base,draft,stamp:stamp()};
      el('albumPreviewText').textContent=draft.name+'\n'+preview.ids.length+' explicitly accepted files (fixed membership)\n'+preview.rows.map(r=>r.name+' · '+r.folder).join('\n');
      controls();
    }
    async function createAlbum(){
      if(busy||!albumPlan)return;
      const plan=albumPlan;busy=true;controls();
      try{
        check();if(!navigator.locks?.request)throw Error('Local locking required.');
        if(!confirm('Create fixed album "'+plan.draft.name+'" containing '+plan.preview.ids.length+' accepted files? No Drive or Sheet changes.'))return;
        await navigator.locks.request('jack-vault-sort-rules-'+ctx.account+'-'+ctx.sheetId,{ifAvailable:true,mode:'exclusive'},async lock=>{
          if(!lock)throw Error('Another window is editing this workspace.');
          const current=albumInputs(),base=albumBaseline();
          if(albumPlan!==plan||stamp()!==plan.stamp||current.evidence!==plan.preview.evidence||base.k!==plan.base.k||base.raw!==plan.base.raw||el('albumName').value.trim()!==plan.draft.name)throw Error('Album preview changed. Preview again.');
          check();if(localStorage.getItem(base.k)!==base.raw)throw Error('Album storage changed. Preview again.');
          albumSave([...base.albums,plan.draft]);
          clearAlbumPlan();el('albumName').value='';el('status').textContent='Fixed album created locally. Open albums to browse it.';
        });
      }catch(e){clearAlbumPlan();el('status').textContent=e.message;}finally{busy=false;controls();}
    }
    const decisionKey=()=> 'jack-vault-sorting-decisions-v1-'+ctx.account+'-'+ctx.sheetId;
    function clearSmartPlan(){smartPlan=null;el('smartPreviewText').textContent='';controls();}
    function smartBaseline(){
      check();const k=smartStorageKey();
      if(!k||!state.smartStorageHealthy)throw Error('Smart Collections storage needs recovery.');
      const raw=localStorage.getItem(k),collections=raw===null?[]:smartEngine.smartParseBackup(raw);
      if(smartEngine.smartExportBackup(collections)!==smartEngine.smartExportBackup(state.smartCollections))throw Error('Smart Collections changed in another window. Reconnect or reload before creating.');
      return {k,raw,collections};
    }
    function smartInputs(){
      check();
      if(localStorage.getItem(key())!==raw||JSON.stringify(currentTaxonomy())!==JSON.stringify(taxonomy))throw Error('Sorting rules or folders changed. Reopen the desk.');
      const rule=rules.find(r=>r.folderId===el('folder').value),folder=taxonomy.find(f=>f.id===rule?.folderId);
      if(!rule||!folder||folder.path!==rule.path)throw Error('Select an active saved folder rule.');
      return rule;
    }
    function previewSmart(){
      clearSmartPlan();
      const rule=smartInputs(),base=smartBaseline(),draft=sortSmartDraft(rule,el('smartName').value,smartEngine,base.collections,Date.now());
      const preview=sortSmartPreview(approvedItems(),draft,smartEngine);
      smartPlan={rule:JSON.stringify(rule),base,draft,preview,stamp:stamp()};
      el('smartPreviewText').textContent=draft.name+'\n'+smartEngine.smartExplain(draft)+'\n'+preview.count+' matches · '+preview.unreviewed+' not reviewed\n'+(preview.count>25?'First 25 by ID:\n':'')+preview.sample.map(i=>i.name+' · '+i.folder+' · '+i.stage).join('\n')+'\nDynamic membership can change later. No file moves.';
      controls();
    }
    async function createSmart(){
      if(busy||!smartPlan)return;
      const plan=smartPlan;busy=true;controls();
      try{
        check();if(!navigator.locks?.request)throw Error('Local locking required.');
        if(!confirm('Create "'+plan.draft.name+'" with '+plan.preview.count+' current matches ('+plan.preview.unreviewed+' not reviewed)? Dynamic substring rules may include other files later. No Drive or Sheet changes.'))return;
        await navigator.locks.request('jack-vault-sort-rules-'+ctx.account+'-'+ctx.sheetId,{ifAvailable:true,mode:'exclusive'},async lock=>{
          if(!lock)throw Error('Another window is editing this workspace.');
          const rule=smartInputs(),base=smartBaseline();
          if(smartPlan!==plan||JSON.stringify(rule)!==plan.rule||base.k!==plan.base.k||base.raw!==plan.base.raw||stamp()!==plan.stamp||el('smartName').value.trim()!==plan.draft.name)throw Error('Collection preview changed. Preview again.');
          const current=sortSmartPreview(approvedItems(),plan.draft,smartEngine);
          if(current.evidence!==plan.preview.evidence)throw Error('Collection membership or metadata changed. Preview again.');
          check();if(localStorage.getItem(base.k)!==base.raw)throw Error('Collection storage changed. Preview again.');
          sortSaveSmartDraft([...base.collections,plan.draft]);
          clearSmartPlan();el('smartName').value='';el('status').textContent='Smart Collection created locally. Open Smart Collections to browse or edit.';
        });
      }catch(e){clearSmartPlan();el('status').textContent=e.message;}finally{busy=false;controls();}
    }
    const stamp=()=>JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt]);
    const selected=()=>Array.from(el('results').selectedOptions).map(o=>result?.rows.find(r=>r.item.id===o.value)).filter(Boolean);
    const reviewable=r=>r&&['suggested','ambiguous'].includes(r.status);
    function freshRows(){
      const map=new Map(),duplicates=new Set(),compiled=sortCompile(rules,taxonomy);
      for(const i of approvedItems()){if(map.has(i.id))duplicates.add(i.id);map.set(i.id,i);}
      for(const id of duplicates)map.delete(id);
      return id=>{const item=map.get(id);return item?{item,...sortRecommend(item,compiled,taxonomy)}:null;};
    }
    function decisionLabel(d,row){return sortDecisionState(d,sortDecisionEvidence(row,rules,taxonomy,stamp()));}
    function renderHistory(){
      const fresh=freshRows();el('history').replaceChildren();
      const counts={accepted:0,rejected:0,stale:0};const filter=el('historyFilter').value,needle=sortText(el('historyQuery').value);
      for(const d of decisions){const row=fresh(d.id),status=decisionLabel(d,row);
        counts[status]++;
        let evidence;try{evidence=JSON.parse(d.evidence)}catch{}
        const name=row?.item.name||evidence?.item?.name||d.id;
        const dest=evidence?.matches?.find(m=>m.id===d.destination)?.path;
        if(filter!=='all'&&filter!==status||needle&&!sortText(name+' '+(dest||'')).includes(needle))continue;
        el('history').append(new Option(status+' · '+name+(dest?' → '+dest:''),d.id));
      }
      el('decisionCount').textContent=decisions.length+' / '+SORT_DECISION_LIMIT+' stored · '+counts.accepted+' accepted · '+counts.rejected+' rejected · '+counts.stale+' stale · '+el('history').options.length+' shown';clearAlbumPlan();clearMoveAudit();
    }
    function destinationEditor(){
      const rows=selected();el('decisionDestination').replaceChildren(new Option('Choose a matching destination',''));
      if(rows.length===1&&reviewable(rows[0])){
        for(const m of rows[0].matches)el('decisionDestination').append(new Option(m.path,m.id));
        if(rows[0].matches.length===1)el('decisionDestination').value=rows[0].matches[0].id;
      }
      controls();
    }
    const key=()=> 'jack-vault-sorting-rules-v1-'+ctx.account+'-'+ctx.sheetId;
    const check=()=>{const c=aiReviewWorkspace();if(!dlg.open||!ctx||epoch!==state.authEpoch||c.account!==ctx.account||c.sheetId!==ctx.sheetId)throw Error('Workspace changed. Reopen Sorting Desk.');};
    function currentTaxonomy(){
      check();
      if(!state.lastDiscoveryAt||state.discoveryError)throw Error('Complete a successful Drive folder discovery first.');
      return sortTaxonomy(state.folderSources,state.libraryRoots);
    }
    function controls(){
      const ready=!!ctx&&!busy;
      for(const n of ['folder','field','mode','aliases','save','remove','export','scan','query','filter','openCollections','results'])el(n).disabled=!ready;
      el('save').disabled=!ready||!el('folder').value||!taxonomy.some(f=>f.id===el('folder').value);
      el('remove').disabled=!ready||!rules.some(r=>r.folderId===el('folder').value);
      el('prev').disabled=!ready||!result||offset===0;el('next').disabled=!ready||!result||offset+SORT_PREVIEW_LIMIT>=result.total;
      const rows=selected(),valid=ready&&rows.length>0&&rows.length<=SORT_DECISION_BATCH&&rows.every(reviewable);
      el('decisionDestination').disabled=!ready||rows.length!==1||!rows.every(reviewable);
      el('accept').disabled=!valid||(rows.length===1?!el('decisionDestination').value:rows.some(r=>r.status!=='suggested'));
      el('reject').disabled=!valid;
      el('history').disabled=!ready;el('removeDecision').disabled=!ready||!el('history').selectedOptions.length;
      el('exportDecisions').disabled=!ready||!decisions.length;
      el('smartName').disabled=!ready;el('smartPreview').disabled=!ready||!rules.some(r=>r.folderId===el('folder').value);el('smartSave').disabled=!ready||!smartPlan;
      for(const n of ['decisionFilter','historyFilter','historyQuery','albumName','openAlbums'])el(n).disabled=!ready;
      el('albumPreview').disabled=!ready||!albumIds().length;el('albumCreate').disabled=!ready||!albumPlan;
      el('moveAudit').disabled=!ready||albumIds().length!==1;
    }
    function clearResults(){result=null;offset=0;previewStamp='';el('results').replaceChildren();el('decisionDestination').replaceChildren();el('counts').textContent='';el('detail').textContent='';el('collections').textContent='';controls();}
    function editor(){
      const r=rules.find(x=>x.folderId===el('folder').value);
      el('field').value=r?.field||'both';el('mode').value=r?.mode||'any';el('aliases').value=r?.aliases.join('\n')||'';controls();
    }
    function reload(preferred=''){
      check();raw=localStorage.getItem(key());rules=sortParse(raw,ctx);taxonomy=currentTaxonomy();decisionRaw=localStorage.getItem(decisionKey());decisions=sortDecisionParse(decisionRaw,ctx);
      el('folder').replaceChildren(new Option('Choose an existing folder',''));
      const counts=new Map();for(const i of state.images)if(!i.demo)counts.set(i.folder,(counts.get(i.folder)||0)+1);
      for(const f of taxonomy)el('folder').append(new Option(f.path+' · '+(counts.get(f.path)||0)+' media'+(rules.some(r=>r.folderId===f.id)?' · rule saved':''),f.id));
      for(const r of rules)if(!taxonomy.some(f=>f.id===r.folderId))el('folder').append(new Option(r.path+' · unavailable rule (delete only)',r.folderId));
      if(Array.from(el('folder').options).some(o=>o.value===preferred))el('folder').value=preferred;
      const compiled=sortCompile(rules,taxonomy);
      el('inactive').textContent=compiled.inactive.length?compiled.inactive.length+' disabled rules:\n'+compiled.inactive.map(r=>r.path).join('\n'):'';
      el('taxonomy').textContent=taxonomy.map(f=>f.path+' · '+(counts.get(f.path)||0)+' media').join('\n')||'No uniquely mapped non-root folders.';
      el('status').textContent=taxonomy.length+' mapped folders · '+rules.length+' / 40 local rules · Discovery '+state.lastDiscoveryAt+'. No cloud changes.';
      editor();clearResults();renderHistory();clearSmartPlan();clearMoveAudit();controls();
    }
    function approvedItems(){
      return state.images.filter(i=>!i.demo).map(i=>({...i,stage:reviewStage(i),description:effectiveDescription(i),tags:effectiveTags(i),favorite:state.favorites.has(i.id)}));
    }
    function scan(page=0){
      check();const currentRaw=localStorage.getItem(key());
      if(currentRaw!==raw||localStorage.getItem(decisionKey())!==decisionRaw){reload(el('folder').value);throw Error('Rules or decisions changed in another window. Preview again.');}
      const current=currentTaxonomy();
      if(JSON.stringify(current)!==JSON.stringify(taxonomy)){reload(el('folder').value);throw Error('Folder mapping changed. Preview again.');}
      offset=page;previewStamp=stamp();
      const items=approvedItems(),byDecision=new Map(decisions.map(d=>[d.id,d])),df=el('decisionFilter').value;
      result=sortScan(items,sortCompile(rules,taxonomy),taxonomy,{status:el('filter').value,query:el('query').value,offset,include:r=>df==='all'||(df===(byDecision.has(r.item.id)?decisionLabel(byDecision.get(r.item.id),r):'undecided'))});
      if(offset>=result.total&&offset){return scan(0);}
      el('results').replaceChildren();
      const byId=new Map(decisions.map(d=>[d.id,d]));
      for(const r of result.rows){const d=byId.get(r.item.id),label=d?' · '+decisionLabel(d,r):'';
        el('results').append(new Option(r.item.name+' · '+r.status+(r.matches.length?' → '+r.matches.map(m=>m.path).join(' / '):'')+label,r.item.id));}
      renderHistory();
      el('counts').textContent=Object.entries(result.counts).map(([k,v])=>k+': '+v).join(' · ')+' | Showing '+(result.total?offset+1:0)+'–'+(offset+result.rows.length)+' of '+result.total;
      el('detail').textContent='';el('collections').textContent='';controls();
      if(el('results').options.length){el('results').selectedIndex=0;showResult();}destinationEditor();
    }
    function showResult(){
      check();const row=result?.rows.find(r=>r.item.id===el('results').value);
      if(!row)return;
      if(localStorage.getItem(key())!==raw||localStorage.getItem(decisionKey())!==decisionRaw||stamp()!==previewStamp||JSON.stringify(currentTaxonomy())!==JSON.stringify(taxonomy)){reload();throw Error('Rules, decisions or discovery changed. Preview again.');}
      const live=state.images.find(i=>i.id===row.item.id);
      const fresh=live?{...live,stage:reviewStage(live),description:effectiveDescription(live),tags:effectiveTags(live),favorite:state.favorites.has(live.id)}:null;
      if(!fresh||['name','folder','description','tags','stage','manifestRow','newInDrive','mime','size','category','favorite'].some(k=>fresh[k]!==row.item[k])){clearResults();throw Error('Catalog record changed. Run a fresh preview.');}
      el('detail').textContent=row.item.name+'\nCurrent: '+row.item.folder+'\nStatus: '+row.status+'\n'+row.matches.map(m=>m.path+' — matched: '+m.reasons.join(', ')).join('\n')+(row.status==='ambiguous'?'\nNo destination chosen.':'')+'\nMetadata source: '+row.item.stage;
      if(row.status==='ineligible'){el('collections').textContent='Not eligible for approved-metadata sorting.';return;}
      if(!state.smartStorageHealthy){el('collections').textContent='Existing Smart Collections need recovery.';return;}
      const matches=sortCollectionMatches(fresh,allSmartCollections(),smartEngine);
      el('collections').textContent=matches.map(m=>m.name+' — '+m.reasons.join(' · ')).join('\n')||'No existing Smart Collection matches.';
    }
    async function write(action){
      if(busy)return;busy=true;controls();
      try{
        check();if(!navigator.locks?.request)throw Error('A current browser or WebView2 with local locking is required to save rules.');
        const chosen=el('folder').value;
        await navigator.locks.request('jack-vault-sort-rules-'+ctx.account+'-'+ctx.sheetId,{ifAvailable:true,mode:'exclusive'},async lock=>{
          if(!lock)throw Error('Another window is editing rules.');
          check();if(localStorage.getItem(key())!==raw)throw Error('Rules changed in another window. Reopen before editing.');
          const folders=currentTaxonomy();let next=rules.filter(r=>r.folderId!==chosen);
          if(action==='save'){
            const f=folders.find(x=>x.id===chosen);if(!f||!taxonomy.some(x=>x.id===chosen&&x.path===f.path))throw Error('Destination changed. Reopen and choose again.');
            const rule=sortRule({folderId:f.id,path:f.path,field:el('field').value,mode:el('mode').value,aliases:el('aliases').value.split('\n').map(s=>s.trim()).filter(Boolean)});
            next.push(rule);
          }else if(!rules.some(r=>r.folderId===chosen)||!confirm('Delete this local sorting rule? Original files will not change.'))return;
          const payload=sortSerialize(next,ctx);check();localStorage.setItem(key(),payload);reload(chosen);
          el('status').textContent='Local rules saved. Run a fresh preview.';
        });
      }catch(e){el('status').textContent=e.message;}finally{busy=false;controls();}
    }
    async function writeDecisions(action){
      if(busy)return;busy=true;controls();
      try{
        check();if(!navigator.locks?.request)throw Error('Local locking required.');
        const rows=selected(),removeIds=Array.from(el('history').selectedOptions).map(o=>o.value),dest=el('decisionDestination').value;
        if(action==='remove'? !removeIds.length:!rows.length||rows.length>SORT_DECISION_BATCH||!rows.every(reviewable))throw Error('Select valid recommendations or saved decisions first.');
        if(action==='accepted'&&rows.length>1&&rows.some(r=>r.status!=='suggested'))throw Error('Review ambiguous destinations one at a time.');
        const lines=action==='remove'?removeIds.map(id=>decisions.find(d=>d.id===id)).filter(Boolean).map(d=>JSON.parse(d.evidence).item.name):rows.map(r=>r.item.name+(action==='accepted'?' → '+(r.matches.find(m=>m.id===(rows.length===1?dest:r.matches[0].id))?.path||'No destination'):''));
        if(!confirm((action==='remove'?'Remove':action==='accepted'?'Accept locally':'Reject locally')+' '+lines.length+' decision(s)? No Drive or Sheet changes.\n\n'+lines.slice(0,25).join('\n')+(lines.length>25?'\n…':'')))return;
        await navigator.locks.request('jack-vault-sort-rules-'+ctx.account+'-'+ctx.sheetId,{ifAvailable:true,mode:'exclusive'},async lock=>{
          if(!lock)throw Error('Another window is editing this workspace.');
          check();
          if(localStorage.getItem(key())!==raw||localStorage.getItem(decisionKey())!==decisionRaw)throw Error('Workspace changed; reopen before editing.');
          let next;
          if(action==='remove')next=decisions.filter(d=>!removeIds.includes(d.id));
          else{
            if(stamp()!==previewStamp||JSON.stringify(currentTaxonomy())!==JSON.stringify(taxonomy))throw Error('Discovery or catalog refreshed. Run preview again.');
            const fresh=freshRows(),at=new Date().toISOString(),records=rows.map(row=>{
              const now=fresh(row.item.id),before=sortDecisionEvidence(row,rules,taxonomy,previewStamp),after=sortDecisionEvidence(now,rules,taxonomy,stamp());
              if(!before||before!==after)throw Error('A selected recommendation changed. Nothing saved.');
              return sortDecisionRecord(now,rules,taxonomy,stamp(),action,rows.length===1?dest:now.matches[0].id,at);
            });
            next=sortDecisionMerge(decisions,records,ctx);
          }
          const payload=sortDecisionSerialize(next,ctx);check();localStorage.setItem(decisionKey(),payload);
          reload(el('folder').value);el('status').textContent='Local review decisions saved. Run preview again. No cloud changes.';
        });
      }catch(e){el('status').textContent=e.message;}finally{busy=false;controls();}
    }
    function safe(fn){if(busy)return;try{fn();}catch(e){el('status').textContent=e.message;}}
    function clear(){
      ctx=null;raw=null;rules=[];taxonomy=[];result=null;offset=0;decisionRaw=null;decisions=[];previewStamp='';
      clearMoveAudit();el('history').replaceChildren();el('decisionDestination').replaceChildren();el('decisionCount').textContent='';smartPlan=null;el('smartName').value='';el('smartPreviewText').textContent='';albumPlan=null;el('albumName').value='';el('albumPreviewText').textContent='';el('historyQuery').value='';el('historyFilter').value='all';el('decisionFilter').value='all';
      for(const n of ['folder','results'])el(n).replaceChildren();
      for(const n of ['status','counts','detail','collections','taxonomy','inactive'])el(n).textContent='';
      el('aliases').value='';el('query').value='';controls();
    }
    sortingCloseForAuth=()=>{if(dlg.open)dlg.close();clear();};
    sortingOpen=()=>{if(busy||dlg.open)return;clear();dlg.showModal();try{ctx=aiReviewWorkspace();epoch=state.authEpoch;reload();}catch(e){ctx=null;el('status').textContent=e.message;controls();}};
    el('close').addEventListener('click',()=>dlg.close());dlg.addEventListener('close',clear);
    el('folder').addEventListener('change',()=>safe(()=>{editor();clearSmartPlan();}));
    el('smartName').addEventListener('input',clearSmartPlan);
    el('smartPreview').addEventListener('click',()=>safe(previewSmart));
    el('smartSave').addEventListener('click',()=>void createSmart());
    el('save').addEventListener('click',()=>void write('save'));el('remove').addEventListener('click',()=>void write('remove'));
    el('scan').addEventListener('click',()=>safe(()=>scan(0)));
    for(const n of ['filter','query','decisionFilter'])el(n).addEventListener('input',clearResults);
    for(const n of ['historyFilter','historyQuery'])el(n).addEventListener('input',()=>safe(()=>{check();if(localStorage.getItem(key())!==raw||localStorage.getItem(decisionKey())!==decisionRaw||JSON.stringify(currentTaxonomy())!==JSON.stringify(taxonomy)){reload();throw Error('Workspace changed. Review again.');}renderHistory();}));
    el('prev').addEventListener('click',()=>safe(()=>scan(Math.max(0,offset-SORT_PREVIEW_LIMIT))));
    el('next').addEventListener('click',()=>safe(()=>scan(offset+SORT_PREVIEW_LIMIT)));
    el('results').addEventListener('change',()=>safe(()=>{showResult();destinationEditor();}));
    el('decisionDestination').addEventListener('change',controls);
    el('history').addEventListener('change',()=>{clearAlbumPlan();clearMoveAudit();});
    el('moveAudit').addEventListener('click',()=>void checkMoveReadiness());
    el('albumName').addEventListener('input',clearAlbumPlan);
    el('albumPreview').addEventListener('click',()=>safe(previewAlbum));
    el('albumCreate').addEventListener('click',()=>void createAlbum());
    el('openAlbums').addEventListener('click',()=>safe(()=>{check();dlg.close();displayPage('smart');render();$('manualAlbumsHeading')?.scrollIntoView({block:'start'});}));
    el('accept').addEventListener('click',()=>void writeDecisions('accepted'));
    el('reject').addEventListener('click',()=>void writeDecisions('rejected'));
    el('removeDecision').addEventListener('click',()=>void writeDecisions('remove'));
    el('exportDecisions').addEventListener('click',()=>safe(()=>{check();const payload=sortDecisionSerialize(sortDecisionParse(localStorage.getItem(decisionKey()),ctx),ctx);const u=URL.createObjectURL(new Blob([payload],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='image-vault-sorting-decisions.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000); }));
    el('openCollections').addEventListener('click',()=>safe(()=>{check();dlg.close();displayPage('smart');render();}));
    el('export').addEventListener('click',()=>safe(()=>{check();const data=localStorage.getItem(key());const payload=sortSerialize(sortParse(data,ctx),ctx);const u=URL.createObjectURL(new Blob([payload],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='image-vault-sorting-rules.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);}));
    controls();
  }

  // No write path: preview exact location changes using current typed inventory evidence.
  function aiMoveChoices(p,taxonomy){
    const sources=taxonomy.filter(f=>f.path===p.folder);
    if(sources.length!==1)throw Error('Current folder is not uniquely mapped.');
    const source=sources[0],candidates=taxonomy.filter(f=>f.rootId===source.rootId&&f.id!==source.id);
    return {source,candidates};
  }
  function aiMoveCatalogBounds(data){
    const result={};
    for(const [title,max,min] of [['Manifest',5000,12],['Folders',1000,3]]){
      const matches=(data?.sheets||[]).filter(s=>s.properties?.title===title);
      const prop=matches[0]?.properties,g=prop?.gridProperties;
      if(matches.length!==1||!Number.isSafeInteger(prop.sheetId)||!Number.isSafeInteger(g?.rowCount)||g.rowCount<2||g.rowCount>max||!Number.isSafeInteger(g.columnCount)||g.columnCount<min)throw Error(title+' grid is missing or exceeds the bounded move-preview audit.');
      result[title]={id:prop.sheetId,rows:g.rowCount};
    }
    return result;
  }
  function aiMoveCatalogCheck(data,bounds,item,source,dest,oldCategory){
    const str=v=>typeof v?.userEnteredValue?.stringValue==='string'?v.userEnteredValue.stringValue:null;
    const empty=v=>!v?.userEnteredValue||Object.keys(v.userEnteredValue).length===0;
    const literal=v=>empty(v)||str(v)!==null;
    function grid(title,col,width){
      const matches=(data?.sheets||[]).filter(s=>s.properties?.title===title&&s.properties?.sheetId===bounds[title].id);
      if(matches.length!==1)throw Error('Inventory tab identity changed.');
      const hits=(matches[0].data||[]).filter(g=>g.startRow===1&&(g.startColumn||0)===col);
      if(hits.length!==1||!Array.isArray(hits[0].rowData)||hits[0].rowData.length>bounds[title].rows-1)throw Error('Missing or oversized typed inventory range.');
      const rows=hits[0].rowData;
      return n=>{
        const values=rows[n-2]?.values||[];
        if(values.length>width)throw Error('Unexpected inventory range width.');
        return values;
      };
    }
    const folderRow=grid('Folders',0,3),manifestRow=grid('Manifest',0,4),categoryRow=grid('Manifest',11,1);
    for(const folder of [source,dest]){
      let found=0;
      for(let n=2;n<=bounds.Folders.rows;n++){
        const [a,b,c]=folderRow(n);
        if(![a,b,c].every(literal))throw Error('Folders contains nonliteral mapping cells.');
        if(str(b)===folder.path||str(c)===folder.id){
          if(str(a)!==folder.rootPath||str(b)!==folder.path||str(c)!==folder.id)throw Error('Folder path/ID mapping conflicts in Folders.');
          found++;
        }
      }
      if(found!==1)throw Error('Source or destination is not uniquely indexed in Folders.');
    }
    const ids=new Set(),categories=new Set();let sourceCount=0,destCount=0;
    for(let n=2;n<=bounds.Manifest.rows;n++){
      const [a,b,,d]=manifestRow(n),[l]=categoryRow(n);
      if(![a,b,d].every(literal))throw Error('Manifest contains nonliteral location or ID cells.');
      if(str(d)===item.id){
        if(n!==item.manifestRow||str(a)!==source.rootPath||str(b)!==source.path||str(l)!==oldCategory)throw Error('Manifest identity or category changed.');
        sourceCount++;
      }
      if(str(b)!==dest.path)continue;
      if(str(a)!==dest.rootPath||!sortID(str(d))||ids.has(str(d))||empty(l)||str(l)===null||!str(l).trim()||str(l).length>500||str(l).startsWith('=')||/[\u0000-\u001f\u007f]/.test(str(l)))throw Error('Destination catalog row is ambiguous or lacks a literal category.');
      ids.add(str(d));categories.add(str(l));destCount++;
    }
    if(sourceCount!==1)throw Error('Manifest source file ID is not unique.');
    if(typeof oldCategory!=='string'||!oldCategory.trim()||oldCategory.length>500||oldCategory.startsWith('=')||/[\u0000-\u001f\u007f]/.test(oldCategory))throw Error('Source category is not a safe literal.');
    if(!destCount||categories.size!==1)throw Error('Destination category cannot be inferred unambiguously from existing Manifest rows.');
    return {category:[...categories][0],evidenceRows:destCount,manifestTabId:bounds.Manifest.id};
  }
  async function aiMoveCatalogRead(sheetId,item,source,dest,oldCategory,guard,read){
    const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheetId);
    guard();const meta=await read(base+'?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))');guard();
    const bounds=aiMoveCatalogBounds(meta);
    const p=new URLSearchParams({includeGridData:'true',fields:'sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue)))'});
    for(const range of ["'Folders'!A2:C"+bounds.Folders.rows,"'Manifest'!A2:D"+bounds.Manifest.rows,"'Manifest'!L2:L"+bounds.Manifest.rows])p.append('ranges',range);
    const data=await read(base+'?'+p);guard();
    return aiMoveCatalogCheck(data,bounds,item,source,dest,oldCategory);
  }
  function aiMovePreviewPlan(ctx,p,item,source,dest,observed,catalog){
    if(!sortID(ctx?.account)||!sortID(ctx?.sheetId)||p.id!==item.id||item.folder!==source.path||source.id===dest.id||source.rootId!==dest.rootId||observed.file.version!==p.version||observed.sheet.manifestRow!==p.row||!observed.sheet.indexDerived||!Number.isSafeInteger(catalog.manifestTabId)||!catalog.evidenceRows)throw Error('Move evidence changed or incomplete.');
    return {schema:1,kind:'read-only-preview',account:ctx.account,sheetId:ctx.sheetId,manifestTabId:catalog.manifestTabId,fileId:item.id,name:item.name,mime:item.mime,size:item.size,version:observed.file.version,checksum:observed.file.checksum,source:{id:source.id,path:source.path},destination:{id:dest.id,path:dest.path},row:p.row,
      before:{B:source.path,L:observed.sheet.category},after:{B:dest.path,L:catalog.category},categoryEvidenceRows:catalog.evidenceRows,capabilityHints:observed.file.capabilityHints};
  }
  function initAiApprovalWorkspace(){
    const anchor=$('sidebarUpdates');
    if(!anchor||typeof anchor.after!=='function'||!document.body||typeof document.body.append!=='function')return;
    const btn=document.createElement('button');btn.type='button';btn.className='side-settings';btn.textContent='AI Review';anchor.after(btn);
    const dlg=document.createElement('dialog');dlg.className='dialog';dlg.setAttribute('aria-label','AI Review workspace');dlg.style.width='min(1100px,94vw)';dlg.style.maxWidth='94vw';
    dlg.innerHTML='<div class="dialog-header"><div><p class="eyebrow">AI · OWNER REVIEW</p><h2>AI Review workspace</h2></div><button class="icon-button" type="button" data-ar="close" aria-label="Close">×</button></div><p class="dialog-copy">Review each original and choose the exact fields to approve for a batch preview. Metadata-only selections can be staged in Sheet Approvals (maximum 10). Filename approval remains separate.</p><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:end"><label class="field-label">Find proposal<input class="field" data-ar="search" placeholder="Filename or folder"></label><label class="field-label">Status<select class="field" data-ar="filter"><option value="all">All</option><option value="pending">Pending</option><option value="attested">Owner reviewed locally</option><option value="stale">Stale</option><option value="blocked">Blocked</option></select></label><label class="field-label">Preview limit<select class="field" data-ar="limit"><option>5</option><option selected>10</option><option>25</option></select></label></div><p data-ar="status" role="status" aria-live="polite"></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px"><div><label class="field-label">Proposals<select data-ar="list" class="field" size="10" style="width:100%;height:auto;min-height:180px"></select></label><div class="dialog-actions"><button class="btn outline" data-ar="prev" type="button">Previous</button><button class="btn outline" data-ar="next" type="button">Next</button></div><p data-ar="selected"></p><button class="btn outline" data-ar="toggle" type="button">Add reviewed item to preview</button><button class="btn outline" data-ar="clear" type="button">Clear selection</button></div><div><p data-ar="source" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><img data-ar="image" alt="Verified source preview" style="display:none;max-width:100%;max-height:320px;object-fit:contain"><button class="btn outline" data-ar="load" type="button">Load original for review</button><p data-ar="before" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><label class="field-label">Proposed filename<input class="field" data-ar="name" maxlength="96"></label><label><input type="checkbox" data-ar="useName"> Include filename</label><label class="field-label">Proposed description<textarea class="field" data-ar="desc" rows="3" maxlength="2000"></textarea></label><label><input type="checkbox" data-ar="useDesc"> Include description</label><label class="field-label">Proposed tags<input class="field" data-ar="tags" maxlength="400"></label><label><input type="checkbox" data-ar="useTags"> Include tags</label><label class="field-label">Category (local only)<select class="field" data-ar="category"><option>illustration</option><option>photograph</option><option>comic</option><option>screenshot</option><option>document</option><option>other</option></select></label><label><input type="checkbox" data-ar="attest"> I inspected this image and checked the selected fields, including any existing values they would replace.</label><div class="dialog-actions"><button class="btn outline" data-ar="save" type="button">Save draft edits</button><button class="btn primary" data-ar="review" type="button">Save individual review evidence</button><button class="btn outline" data-ar="revoke" type="button">Revoke review evidence</button></div></div></div><hr><button class="btn primary" data-ar="preview" type="button">Verify selected batch (read-only)</button><button class="btn outline" data-ar="stageMeta" type="button" disabled>Stage verified metadata batch</button><button class="btn outline" data-ar="stageNames" type="button" disabled>Stage verified filenames (max 5)</button><button class="btn outline" data-ar="export" type="button">Export review evidence</button><button class="btn outline" data-ar="receipts" type="button">Export metadata receipts</button><details open><summary>Metadata receipt recovery</summary><p class="field-help">Inspect uncertain submissions using read-only Sheet checks. Matching values do not prove who wrote them. Mixed or conflicting rows remain blocked. No automatic retry, restore or new undo record.</p><label class="field-label">Saved receipt<select class="field" data-ar="receiptList"></select></label><div class="dialog-actions"><button class="btn outline" data-ar="observeReceipt" type="button">Check live receipt</button><button class="btn outline" data-ar="resolveReceipt" type="button" disabled>Record observed match</button></div><p data-ar="receiptStatus" role="status" class="field-help"></p><pre data-ar="receiptDiff" style="max-height:280px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre></details><pre data-ar="diff" style="max-height:300px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    document.body.append(dlg);
    const el=n=>dlg.querySelector('[data-ar="'+n+'"]');
    const advancedSort=document.createElement('details');
    advancedSort.innerHTML='<summary>Advanced organization tools</summary><p class="field-help">Optional saved classification rules, local sorting decisions, fixed albums and move-readiness diagnostics. Existing rules and decisions are preserved.</p><button class="btn outline" type="button" data-ar="advancedSort">Open advanced sorting</button>';
    dlg.append(advancedSort);
    const destinationPanel=document.createElement('section');
    destinationPanel.innerHTML='<h3>Suggested folder</h3><p class="field-help">Optional paid Gemini request using owner-reviewed description/tags and existing same-root relative folder labels. No image upload. No file move.</p><div class="dialog-actions"><button class="btn outline" type="button" data-ar="suggestFolder">Suggest folder (paid)</button></div><p data-ar="folderSuggestion" role="status" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere"></p>';
    const moveControls=document.createElement('div');
    moveControls.innerHTML='<label class="field-label">Destination (optional)<select class="field" data-ar="moveDestination"></select></label><button class="btn outline" type="button" data-ar="movePreview">Preview folder move (read-only)</button><pre data-ar="movePreviewText" role="status" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>';
    const moveExecution=document.createElement('div');
    moveExecution.innerHTML='<button class="btn primary" type="button" data-ar="moveApply">Move one file and sync inventory</button><details><summary>Move recovery</summary><p class="field-help">Check the live result. Archive a matching final state to unlock the next move, or explicitly reconcile a verified Drive-only result. No automatic retry or undo.</p><button class="btn outline" type="button" data-ar="moveObserve">Check saved move record</button><button class="btn outline" type="button" data-ar="moveArchive">Archive verified final state</button><button class="btn outline" type="button" data-ar="moveRepair">Reconcile inventory only</button><button class="btn outline" type="button" data-ar="moveHistory">Export move history</button><button class="btn outline" type="button" data-ar="historyPrune">Free history space (keep newest 25)</button><p data-ar="historyStatus" role="status" aria-live="polite"></p><label class="field-label">Verified move history<select class="field" data-ar="undoList"></select></label><button class="btn outline" type="button" data-ar="undoPreview">Preview reverse move</button><button class="btn primary" type="button" data-ar="undoApply">Approve reverse move</button><pre data-ar="undoText" role="status" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><pre data-ar="moveReceipt" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details>';
    moveControls.append(moveExecution);
    destinationPanel.append(moveControls);
    el('category').closest('label').after(destinationPanel);
    const editable=['name','desc','tags','category','useName','useDesc','useTags'];
    let ctx=null,epoch=0,ticket=0,busy=false,opened=null,loaded=null,url='',selection=new Set(),verifiedBatch=null,receiptObservation=null;
    let movePrepared=null,moveSeen=null,undoPrepared=null,undoListRaw=null,historyExportedRaw=null;
    function clearUndo(){undoPrepared=null;el('undoText').textContent='';}
    function refreshUndo(preserveSelection=false){
      const prior=el('undoList').value,priorRaw=undoListRaw;
      undoListRaw=null;clearUndo();el('undoList').replaceChildren(new Option('Select a completed move',''));
      try{check();const raw=localStorage.getItem(aiMoveTransaction.historyKey(ctx)),entries=aiMoveTransaction.historyParse(raw,ctx);
        for(let i=entries.length-1;i>=0;i--){try{const e=aiMoveTransaction.undoCandidate(raw,ctx,i);el('undoList').append(new Option(e.journal.plan.name+' · '+e.journal.plan.destination.path+' → '+e.journal.plan.source.path,String(i)));}catch{}}
        undoListRaw=raw;if(preserveSelection&&raw===priorRaw&&Array.from(el('undoList').options).some(o=>o.value===prior))el('undoList').value=prior;
      }catch(e){el('undoText').textContent=e.message;}
    }
    function historyControls(){
      el('historyPrune').disabled=true;
      if(!ctx){el('historyStatus').textContent='';return;}
      try{check();const raw=localStorage.getItem(aiMoveTransaction.historyKey(ctx)),h=aiMoveTransaction.historyCapacity(raw,ctx),exported=raw!==null&&raw===historyExportedRaw;
        el('historyPrune').disabled=busy||!h.canPrune||!exported;
        el('historyStatus').textContent=h.count+' / '+h.limit+' saved moves.'+(h.count>=h.limit?' History full: export and free space before the next move.':h.canPrune?' You can free space after exporting.':'')+(exported&&h.canPrune?' Export requested; confirm you saved the file before freeing space.':'');
      }catch(e){el('historyStatus').textContent=e.message;}
    }
    function clearMovePreview(){movePrepared=null;el('movePreviewText').textContent='';}
    function moveJournal(){
      check();return aiMoveTransaction.journalParse(localStorage.getItem(aiMoveTransaction.storageKey(ctx)),ctx);
    }
    function showMoveJournal(preserveSelection=false){
      moveSeen=null;refreshUndo(preserveSelection);
      try{const j=moveJournal();el('moveReceipt').textContent=j?j.phase+' · '+j.plan.name+'\n'+j.plan.source.path+' → '+j.plan.destination.path+'\nCheck live state before any further action.':'No saved move record.';}catch(e){el('moveReceipt').textContent=e.message;}
    }
    function resetMoveChoices(p=null){
      clearMovePreview();el('moveDestination').replaceChildren(new Option('Keep current folder',''));
      if(!p||!state.lastDiscoveryAt||state.discoveryError)return;
      try{
        const {candidates}=aiMoveChoices(p,sortTaxonomy(state.folderSources,state.libraryRoots));
        for(const f of candidates)el('moveDestination').append(new Option(f.path,f.id));
      }catch{}
    }
    const key=()=> 'jack-vault-ai-attestation-v1-'+ctx.account+'-'+ctx.sheetId;
    const check=()=>{const now=aiReviewWorkspace();if(!dlg.open||!ctx||epoch!==state.authEpoch||now.account!==ctx.account||now.sheetId!==ctx.sheetId)throw Error('Workspace changed. Reopen AI Review.');};
    const evidence=()=>{check();return aiApprovalParse(localStorage.getItem(key()),ctx);};
    function store(items){check();const raw=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,items});aiApprovalParse(raw,ctx);localStorage.setItem(key(),raw);}
    function current(){check();const p=aiReviewRead(ctx).find(x=>x.id===el('list').value);if(!p)throw Error('Select a proposal.');return p;}
    function same(p){return JSON.stringify(current())===JSON.stringify(p);}
    function clearImage(){loaded=null;el('attest').checked=false;el('image').style.display='none';el('image').removeAttribute('src');if(url)URL.revokeObjectURL(url);url='';}
    function controls(){
      for(const n of ['search','filter','limit','list','prev','next','clear','export'])el(n).disabled=busy;
      for(const n of [...editable,'load','save','revoke','toggle'])el(n).disabled=busy||!opened;
      el('attest').disabled=busy||!loaded;
      el('review').disabled=busy||!loaded||!el('attest').checked;
      el('preview').disabled=busy||!selection.size;
      el('stageMeta').disabled=busy||!verifiedBatch||verifiedBatch.length>10||verifiedBatch.some(x=>x.fields.filename);
      el('stageNames').disabled=busy||!verifiedBatch||verifiedBatch.length>AI_RENAME_BATCH_LIMIT||verifiedBatch.some(x=>!x.fields.filename||x.fields.description||x.fields.tags);
      el('advancedSort').disabled=busy||!sortingOpen;
      el('suggestFolder').disabled=busy||!opened||!ctx;
      el('moveDestination').disabled=busy||!opened||!ctx;
      el('movePreview').disabled=busy||!opened||!ctx||!el('moveDestination').value;
      let journalClear=false;try{journalClear=!!ctx&&!moveJournal();}catch{}
      el('moveApply').disabled=busy||!movePrepared||!journalClear;
      el('moveObserve').disabled=busy||!ctx;
      el('moveArchive').disabled=busy||!ctx||moveSeen?.seen.status!=='observed-after';
      el('moveRepair').disabled=busy||!ctx||moveSeen?.seen.status!=='drive-only';
      el('moveHistory').disabled=busy||!ctx;historyControls();
      el('undoList').disabled=busy||!ctx||!journalClear;
      el('undoPreview').disabled=busy||!ctx||!journalClear||el('undoList').value==='';
      el('undoApply').disabled=busy||!ctx||!journalClear||!undoPrepared;
      el('receipts').disabled=busy||!ctx;
      el('receiptList').disabled=busy||!ctx;
      el('observeReceipt').disabled=busy||!ctx||!el('receiptList').value;
      el('resolveReceipt').disabled=busy||!receiptObservation||receiptObservation.observation.status==='conflict'||el('receiptList').value!==receiptObservation.receipt.id;
      el('selected').textContent=selection.size+' selected / '+el('limit').value+' maximum';
      el('toggle').textContent=opened&&selection.has(opened.id)?'Remove from batch preview':'Add reviewed item to preview';
    }
    function refreshReceipts(preferred=''){
      receiptObservation=null;el('receiptDiff').textContent='';el('receiptList').replaceChildren(new Option('Select a receipt',''));
      try{
        const receipts=aiMetadataReceipts(ctx);
        for(const r of receipts.slice().reverse())el('receiptList').append(new Option(new Date(r.at).toLocaleString()+' · '+r.status+' · '+r.changes.length+' row(s)',r.id));
        const selected=receipts.find(r=>r.id===preferred)||receipts.find(r=>r.status==='pending');
        if(selected)el('receiptList').value=selected.id;
        el('receiptStatus').textContent=receipts.length+' saved receipts · '+receipts.filter(r=>r.status==='pending').length+' unresolved.';
      }catch(e){el('receiptStatus').textContent=e.message;}
      controls();
    }
    function showReceipt(r,observation){
      el('receiptDiff').textContent='Receipt '+r.id+' · '+r.status+'\n'+(observation?observation.rows.map(x=>'Row '+x.row+' · '+x.fileId+' · '+x.status+'\n'+JSON.stringify({before:x.before,live:x.live,proposed:x.after},null,2)).join('\n\n'):JSON.stringify(r.changes,null,2));
      el('receiptStatus').textContent=observation?(observation.status==='conflict'?'Mixed or conflicting rows. Receipt stays pending. Inspect the exact rows in Sheets and resolve manually before checking again.':observation.status==='matched-after'?'All observed values match the proposal. This does not establish who wrote them.':'All observed values match the original. This does not prove the earlier request never ran.'):r.status;
    }
    function statusFor(p,ev){return aiApprovalStatus(p,state.images.find(i=>i.id===p.id),ev.find(x=>x.id===p.id));}
    function refresh(preferred=''){
      check();verifiedBatch=null;el('diff').textContent='';el('folderSuggestion').textContent='';resetMoveChoices();showMoveJournal();clearImage();opened=null;el('source').textContent='';el('before').textContent='';el('name').value='';el('desc').value='';el('tags').value='';el('category').value='other';
      for(const n of ['useName','useDesc','useTags'])el(n).checked=false;
      el('list').replaceChildren();const all=aiReviewRead(ctx),ev=evidence(),query=el('search').value.trim().toLowerCase(),filter=el('filter').value;
      for(const p of all){
        const status=statusFor(p,ev);
        if((filter==='all'||status===filter)&&(!query||String(p.original+' '+p.folder+' '+p.filename).toLowerCase().includes(query)))el('list').append(new Option((selection.has(p.id)?'✓ ':'')+p.original+' · '+status,p.id));
      }
      if(Array.from(el('list').options).some(o=>o.value===preferred))el('list').value=preferred;
      else if(el('list').options.length)el('list').selectedIndex=0;
      el('status').textContent=all.length+' saved proposals · '+all.filter(p=>statusFor(p,ev)==='attested').length+' locally reviewed. Status is preliminary until live verification.';
      if(el('list').value)showItem();
      refreshReceipts(el('receiptList').value);controls();
    }
    function showItem(){
      clearImage();el('folderSuggestion').textContent='';opened=current();const p=opened,ev=evidence().find(x=>x.id===p.id&&x.snapshot===aiApprovalSnapshot(p));resetMoveChoices(p);
      el('source').textContent=p.original+'\n'+p.folder+'\n'+p.model+' · '+new Date(p.at).toLocaleString()+'\nDrive version '+p.version+' · Manifest row '+p.row;
      el('before').textContent='Existing description: '+(p.note?.description??p.before.description)+'\nExisting tags: '+(p.note?.tags??p.before.tags)+'\nExisting Sheet status: '+p.before.review+(p.note?'\nLocal status: '+p.note.status:'');
      el('name').value=p.filename;el('desc').value=p.description;el('tags').value=p.tags;el('category').value=p.category;
      el('useName').checked=!!ev?.fields.filename;el('useDesc').checked=!!ev?.fields.description;el('useTags').checked=!!ev?.fields.tags;
      verifiedBatch=null;el('diff').textContent='';controls();
    }
    function edited(p){return aiReviewNormalize({...p,filename:el('name').value.trim(),description:el('desc').value.trim(),tags:el('tags').value.trim(),category:el('category').value});}
    function fields(){return {filename:el('useName').checked,description:el('useDesc').checked,tags:el('useTags').checked};}
    async function liveCheck(p,t){
      const verify=()=>{check();if(t!==ticket)throw Error('Review selection changed.');};verify();
      const base='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.id),suffix='?fields=id,name,mimeType,size,version,trashed&supportsAllDrives=true';
      const live=await googleGet(base+suffix);verify();
      const row=await sheetWriteReadRow(p.row,state.accessToken);verify();
      if(!aiReviewMatches(p,state.images.find(x=>x.id===p.id),live,row,state.reviewEdits.get(p.id)||null))throw Error('Source version, Manifest row or local review changed for '+p.original+'. Re-inspect first.');
      return {base,suffix};
    }
    async function locked(fn){
      if(!navigator.locks?.request)throw Error('A current browser or WebView2 with local locking is required.');
      return navigator.locks.request('jack-vault-ai-inspection',{ifAvailable:true,mode:'exclusive'},async lock=>{if(!lock)throw Error('Another AI operation is running.');return fn();});
    }
    async function run(action){
      if(busy)return;busy=true;controls();const t=++ticket;
      try{
        await locked(async()=>{
          check();
          if(action==='moveObserve'){
            moveSeen=null;const j=moveJournal();if(!j){showMoveJournal();return;}
            const raw=localStorage.getItem(aiMoveTransaction.storageKey(ctx));
            const verify=()=>{check();if(t!==ticket||JSON.stringify(moveJournal())!==JSON.stringify(j))throw Error('Move journal changed. Check again.');};
            const {file,row}=await aiMoveTransaction.readObservation(j.plan,ctx,url=>googleGet(url),url=>googleGet(url),verify);
            const seen=aiMoveTransaction.recoveryObservation(j,ctx,file,row);verify();
            moveSeen={raw,seen};
            el('moveReceipt').textContent=j.phase+' · '+j.plan.name+'\nObserved live state: '+seen.status+'\nDrive: '+seen.drive+' · Manifest: '+seen.sheet+'\nThis does not establish who made the changes. No changes made; journal retained.';
            return;
          }
          if(action==='undoPreview'||action==='undoApply'){
            if(moveJournal())throw Error('Resolve the active move journal first.');
            const workspace={...ctx},hk=aiMoveTransaction.historyKey(workspace),raw=localStorage.getItem(hk);
            if(el('undoList').value==='')throw Error('Select a verified move history entry.');
            const index=Number(el('undoList').value),entry=aiMoveTransaction.undoCandidate(raw,workspace,index),original=entry.journal.plan;
            if(!state.lastDiscoveryAt||state.discoveryError)throw Error('Refresh verified Drive folders and inventory first.');
            const taxonomy=sortTaxonomy(state.folderSources,state.libraryRoots),source=taxonomy.find(f=>f.id===original.destination.id&&f.path===original.destination.path),dest=taxonomy.find(f=>f.id===original.source.id&&f.path===original.source.path);
            if(!source||!dest||source.rootId!==dest.rootId)throw Error('Saved folder mappings changed.');
            const item={id:original.fileId,name:original.name,mime:original.mime,size:original.size,folder:source.path,manifestRow:original.row};
            const stamp=JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,taxonomy]);
            const guard=()=>{check();if(t!==ticket||localStorage.getItem(hk)!==raw||el('undoList').value!==String(index)||state.discoveryError||JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,sortTaxonomy(state.folderSources,state.libraryRoots)])!==stamp)throw Error('Undo context changed. Preview again.');};
            const inspect=async(readDrive,readSheet,write=false)=>{
              guard();const observed=await sortMoveReadOnly(item,source,dest,taxonomy,workspace.sheetId,guard,url=>url.startsWith('https://sheets.googleapis.com/')?readSheet(url):readDrive(url));
              if(write&&!observed.file.capabilityHints)throw Error('Reverse move capabilities not confirmed.');
              const catalog=await aiMoveCatalogRead(workspace.sheetId,item,source,dest,observed.sheet.category,guard,readSheet);
              guard();return aiMoveTransaction.undoPlan(raw,workspace,index,observed,catalog);
            };
            if(action==='undoPreview'){
              clearUndo();const plan=await inspect(url=>googleGet(url),url=>googleGet(url));
              undoPrepared={raw,index,stamp,plan};
              el('undoText').textContent='Reverse move preview only\n'+plan.name+'\n'+plan.source.path+' → '+plan.destination.path+'\nManifest B'+plan.row+': '+plan.before.B+' → '+plan.after.B+'\nManifest L'+plan.row+': '+plan.before.L+' → '+plan.after.L;
              return;
            }
            const prepared=undoPrepared;
            if(!prepared||prepared.raw!==raw||prepared.index!==index||prepared.stamp!==stamp)throw Error('Preview the reverse move first.');
            const plan=prepared.plan;
            aiMoveTransaction.ensureHistoryRoom(localStorage,workspace);
            if(state.renameBusy||state.smartBusy||state.sheetWriteBusy||state.catalogBusy)throw Error('Finish other active operations first.');
            await aiMoveTransaction.verifyPolicyAndProtection(plan,workspace,url=>googleGet(url),guard);
            if(!confirm('Request temporary Drive metadata and Sheet edit permissions for this one reverse move? No deletion or content changes.'))return;
            state.renameBusy=true;state.smartBusy=true;state.sheetWriteBusy=true;
            let driveToken='',sheetToken='';
            try{
              driveToken=await driveRenameAuthorize('smartRenameDesktop');guard();
              sheetToken=await sheetWriteAuthorize('smartSheetDesktop');guard();
              const readDrive=url=>aiMoveTransport(url,driveToken),readSheet=url=>aiMoveTransport(url,sheetToken);
              const adapter=aiMoveTransaction.liveAdapter(plan,workspace,{storage:localStorage,guard,now:()=>Date.now(),
                confirm:()=>confirm('FINAL UNDO APPROVAL: Return "'+plan.name+'" to '+plan.destination.path+' and restore the original Manifest B/L values? A separate recovery record will be retained.'),
                readDrive,readSheet,writeDrive:q=>aiMoveTransport(q.url,driveToken,q),writeSheet:q=>aiMoveTransport(q.url,sheetToken,q),
                revalidate:()=>inspect(readDrive,readSheet,true),
                revalidateSync:async()=>{
                  const catalog=await aiMoveCatalogRead(workspace.sheetId,item,source,dest,plan.before.L,guard,readSheet);
                  if(catalog.manifestTabId!==plan.manifestTabId||catalog.category!==plan.after.L||catalog.evidenceRows!==plan.categoryEvidenceRows)throw Error('Original category evidence changed.');
                  const chain=sortMoveFolderChain(dest,taxonomy),live=[];
                  for(const folder of chain){guard();live.push(await readDrive('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folder.id)+'?'+new URLSearchParams({fields:'id,name,mimeType,parents,trashed,ownedByMe,shared,driveId',supportsAllDrives:'true'})));guard();}
                  sortMoveFolderCheck(chain,live);
                }});
              const result=await aiMoveTransaction.execute(plan,workspace,adapter);
              if(result.status==='synced'){showMoveJournal();clearMovePreview();el('undoText').textContent='Reverse move verified. Check and archive its new recovery record before proceeding.';}
              else el('undoText').textContent='Cancelled. No changes submitted.';
            }finally{driveToken='';sheetToken='';state.renameBusy=false;state.smartBusy=false;state.sheetWriteBusy=false;}
            return;
          }
          if(action==='moveHistory'){
            const raw=localStorage.getItem(aiMoveTransaction.historyKey(ctx)),entries=aiMoveTransaction.historyParse(raw,ctx);
            const payload=aiMoveTransaction.historyText(entries,ctx);
            const u=URL.createObjectURL(new Blob([payload],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='image-vault-move-history.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);historyExportedRaw=raw;return;
          }
          if(action==='historyPrune'){
            const workspace={...ctx},raw=localStorage.getItem(aiMoveTransaction.historyKey(workspace)),h=aiMoveTransaction.historyCapacity(raw,workspace);
            if(raw===null||raw!==historyExportedRaw||!h.canPrune)throw Error('Export the current move history before freeing space.');
            const guard=()=>{check();if(ticket!==t)throw Error('History context changed.');};
            if(!confirm('Have you saved the exported move history JSON? Remove the oldest '+(h.count-h.keep)+' local history records and keep the newest '+h.keep+'? Older records will no longer be available for Undo. No Drive or Sheets changes; active journal preserved.'))return;
            const result=aiMoveTransaction.pruneHistory(localStorage,workspace,historyExportedRaw,guard);historyExportedRaw=null;
            showMoveJournal();clearMovePreview();el('moveReceipt').textContent='Removed '+result.removed+' exported history records; kept '+result.kept+'. Check any active journal again before archiving.';return;
          }
          if(action==='moveArchive'||action==='moveRepair'){
            const previous=moveSeen,j=moveJournal(),workspace={...ctx};
            if(!previous||!j)throw Error('Check the saved move record first.');
            const k=aiMoveTransaction.storageKey(workspace);
            const guard=()=>{check();if(t!==ticket)throw Error('Recovery context changed.');};
            const unchanged=()=>{guard();if(localStorage.getItem(k)!==previous.raw)throw Error('Active move journal changed. Check again.');};
            unchanged();
            if(action==='moveArchive'){
              if(previous.seen.status!=='observed-after'||!confirm('Archive the observed final state for "'+j.plan.name+'"? This preserves the record and unlocks the next move. No cloud changes.'))return;
              const {file,row}=await aiMoveTransaction.readObservation(j.plan,workspace,url=>googleGet(url),url=>googleGet(url),unchanged);
              const seen=aiMoveTransaction.recoveryObservation(j,workspace,file,row);
              if(JSON.stringify(seen)!==JSON.stringify(previous.seen))throw Error('Live evidence changed. Check again.');
              aiMoveTransaction.archiveObservation(localStorage,workspace,previous.raw,seen,Date.now(),unchanged);
              showMoveJournal();el('moveReceipt').textContent='Final state archived locally. Refresh catalog before the next move.';clearMovePreview();return;
            }
            if(previous.seen.status!=='drive-only')throw Error('Only a verified Drive-only result can be reconciled.');
            if(state.renameBusy||state.smartBusy||state.sheetWriteBusy||state.catalogBusy)throw Error('Finish other active operations first.');
            if(!state.lastDiscoveryAt||state.discoveryError)throw Error('Verify Drive folders first.');
            const plan=j.plan,taxonomy=sortTaxonomy(state.folderSources,state.libraryRoots),source=taxonomy.find(f=>f.id===plan.source.id&&f.path===plan.source.path),dest=taxonomy.find(f=>f.id===plan.destination.id&&f.path===plan.destination.path);
            if(!source||!dest||source.rootId!==dest.rootId)throw Error('Original folder mappings cannot be verified.');
            const stamp=JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,taxonomy]);
            const stable=()=>{guard();if(state.discoveryError||JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,sortTaxonomy(state.folderSources,state.libraryRoots)])!==stamp)throw Error('Folder evidence changed.');};
            await aiMoveTransaction.verifyPolicyAndProtection(plan,workspace,url=>googleGet(url),unchanged);
            if(!confirm('Request temporary Sheets edit permission to repair only the two saved Manifest cells? The original file will not be moved again.'))return;
            state.sheetWriteBusy=true;state.renameBusy=true;state.smartBusy=true;
            let token='';
            try{
              token=await sheetWriteAuthorize('smartSheetDesktop');unchanged();
              const readDrive=url=>googleGet(url),readSheet=url=>aiMoveTransport(url,token);
              const outcome=await aiMoveTransaction.recoverSheet(workspace,previous.raw,{
                storage:localStorage,guard:stable,readDrive,readSheet,writeSheet:q=>aiMoveTransport(q.url,token,q),
                confirm:()=>confirm('FINAL RECOVERY APPROVAL: Update only Manifest B'+plan.row+' and L'+plan.row+' to the verified destination for "'+plan.name+'"? No Drive mutation.'),
                revalidateSync:async()=>{
                  const item={id:plan.fileId,manifestRow:plan.row};
                  const catalog=await aiMoveCatalogRead(workspace.sheetId,item,source,dest,plan.before.L,stable,readSheet);
                  if(catalog.manifestTabId!==plan.manifestTabId||catalog.category!==plan.after.L||catalog.evidenceRows!==plan.categoryEvidenceRows)throw Error('Destination category evidence changed.');
                  const chain=sortMoveFolderChain(dest,taxonomy),live=[];
                  for(const folder of chain){stable();live.push(await readDrive('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folder.id)+'?'+new URLSearchParams({fields:'id,name,mimeType,parents,trashed,ownedByMe,shared,driveId',supportsAllDrives:'true'})));stable();}
                  sortMoveFolderCheck(chain,live);
                }
              });
              showMoveJournal();el('moveReceipt').textContent=outcome.status==='synced'?'Manifest synchronization verified. Check live state and archive to unlock the next move.':'Recovery cancelled. Journal retained.';
            }finally{token='';state.sheetWriteBusy=false;state.renameBusy=false;state.smartBusy=false;}
            return;
          }
          if(action==='moveApply'){
            const prepared=movePrepared;if(!prepared||moveJournal())throw Error('Preview one file and resolve any existing move record first.');
            const {plan,p,e,taxonomy,source,dest,item,stamp}=prepared,workspace={...ctx};
            aiMoveTransaction.ensureHistoryRoom(localStorage,workspace);
            const guard=()=>{
              check();if(t!==ticket||movePrepared!==prepared||!same(p)||JSON.stringify(edited(p))!==JSON.stringify(p)||el('moveDestination').value!==dest.id||!state.lastDiscoveryAt||state.discoveryError)throw Error('Move selection changed.');
              const currentTax=sortTaxonomy(state.folderSources,state.libraryRoots),ev=evidence().find(x=>x.id===p.id),fresh=state.images.find(x=>x.id===p.id);
              if(JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,currentTax,ev,fresh])!==stamp)throw Error('Review or folder evidence changed.');
            };
            guard();
            if(state.renameBusy||state.smartBusy||state.sheetWriteBusy||state.catalogBusy)throw Error('Finish other active catalog or rename operations first.');
            // Check policy and protection with the current read token before asking for write grants.
            await aiMoveTransaction.verifyPolicyAndProtection(plan,workspace,url=>googleGet(url),guard);
            if(!confirm('Authorize separate temporary Google Drive metadata and Sheets edit permissions for ONE selected file? Google grants broader account permissions; this app uses only the verified file parent and two Manifest cells. Tokens are not saved.'))return;
            state.renameBusy=true;state.sheetWriteBusy=true;state.smartBusy=true;
            let driveToken='',sheetToken='';
            try{
              driveToken=await driveRenameAuthorize('smartRenameDesktop');guard();
              sheetToken=await sheetWriteAuthorize('smartSheetDesktop');guard();
              const readDrive=url=>aiMoveTransport(url,driveToken),readSheet=url=>aiMoveTransport(url,sheetToken);
              const adapter=aiMoveTransaction.liveAdapter(plan,workspace,{
                storage:localStorage,guard,now:()=>Date.now(),
                confirm:()=>confirm('FINAL APPROVAL: Move only "'+plan.name+'" from '+plan.source.path+' to '+plan.destination.path+' and update Manifest B'+plan.row+' and L'+plan.row+'? No rename, deletion, or content changes. Stop on uncertainty.'),
                readDrive,readSheet,writeDrive:q=>aiMoveTransport(q.url,driveToken,q),writeSheet:q=>aiMoveTransport(q.url,sheetToken,q),
                revalidate:async()=>{
                  await liveCheck(p,t);guard();
                  const observed=await sortMoveReadOnly(item,source,dest,taxonomy,workspace.sheetId,guard,url=>url.startsWith('https://sheets.googleapis.com/')?readSheet(url):readDrive(url));
                  if(!observed.file.capabilityHints)throw Error('Move capabilities were not confirmed with the temporary grant.');
                  const catalog=await aiMoveCatalogRead(workspace.sheetId,item,source,dest,observed.sheet.category,guard,readSheet);
                  await liveCheck(p,t);guard();
                  return aiMovePreviewPlan(workspace,p,item,source,dest,observed,catalog);
                },
                revalidateSync:async()=>{
                  const catalog=await aiMoveCatalogRead(workspace.sheetId,item,source,dest,plan.before.L,guard,readSheet);
                  if(catalog.manifestTabId!==plan.manifestTabId||catalog.category!==plan.after.L||catalog.evidenceRows!==plan.categoryEvidenceRows)throw Error('Destination inventory category changed.');
                  const chain=sortMoveFolderChain(dest,taxonomy),live=[];
                  for(const folder of chain){
                    guard();live.push(await readDrive('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folder.id)+'?'+new URLSearchParams({fields:'id,name,mimeType,parents,trashed,ownedByMe,shared,driveId,capabilities(canAddChildren)',supportsAllDrives:'true'})));guard();
                  }
                  sortMoveFolderCheck(chain,live);
                }
              });
              const outcome=await aiMoveTransaction.execute(plan,workspace,adapter);
              if(outcome.status==='synced'){
                clearMovePreview();el('movePreviewText').textContent='Drive move and Manifest cells verified. Refresh Drive/catalog before further review. Saved journal retained.';
                showMoveJournal();
              }else el('movePreviewText').textContent='Cancelled. No changes submitted.';
            }finally{driveToken='';sheetToken='';state.renameBusy=false;state.sheetWriteBusy=false;state.smartBusy=false;}
            return;
          }
          if(action==='movePreview'){
            clearMovePreview();
            const p=current(),e=evidence().find(x=>x.id===p.id),item=state.images.find(x=>x.id===p.id);
            if(!e||aiApprovalStatus(p,item,e)!=='attested'||JSON.stringify(edited(p))!==JSON.stringify(p))throw Error('Save current individual review evidence before previewing a move.');
            if(!state.lastDiscoveryAt||state.discoveryError)throw Error('Verify Drive folder discovery first.');
            const taxonomy=sortTaxonomy(state.folderSources,state.libraryRoots),{source,candidates}=aiMoveChoices(p,taxonomy),dest=candidates.find(x=>x.id===el('moveDestination').value);
            if(!dest)throw Error('Select an existing same-root destination.');
            const initial=JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,taxonomy,e,item]);
            const guard=()=>{
              check();if(t!==ticket||!same(p)||!state.lastDiscoveryAt||state.discoveryError||el('moveDestination').value!==dest.id||JSON.stringify(edited(p))!==JSON.stringify(p))throw Error('Review context changed.');
              const now=sortTaxonomy(state.folderSources,state.libraryRoots),ev=evidence().find(x=>x.id===p.id),fresh=state.images.find(x=>x.id===p.id);
              if(JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,now,ev,fresh])!==initial)throw Error('Review or folder evidence changed.');
            };
            el('movePreviewText').textContent='Verifying live source, destination, collisions and inventory…';
            await liveCheck(p,t);guard();
            const observed=await sortMoveReadOnly(item,source,dest,taxonomy,ctx.sheetId,guard,url=>googleGet(url));
            const catalog=await aiMoveCatalogRead(ctx.sheetId,item,source,dest,observed.sheet.category,guard,url=>googleGet(url));
            await liveCheck(p,t);guard();
            const plan=aiMovePreviewPlan(ctx,p,item,source,dest,observed,catalog);
            movePrepared={plan,p,e,taxonomy,source,dest,item,stamp:initial};
            el('movePreviewText').textContent='Read-only preview — not authorization\n'+plan.name+'\nDrive: '+plan.source.path+' → '+plan.destination.path+'\nManifest B'+plan.row+': '+plan.before.B+' → '+plan.after.B+'\nManifest L'+plan.row+': '+plan.before.L+' → '+plan.after.L+'\nDestination category: '+plan.categoryEvidenceRows+' consistent indexed rows.\nSearch Index location is derived from Manifest. Read-token capability hints: '+(plan.capabilityHints?'available':'not confirmed')+'.\nActual move disabled unless inventory policy permits it, both temporary grants verify, and the final approval is confirmed.';
            return;
          }
          if(action==='suggestFolder'){
            el('folderSuggestion').textContent='';
            const p=current(),e=evidence().find(x=>x.id===p.id),item=state.images.find(x=>x.id===p.id);
            if(JSON.stringify(edited(p))!==JSON.stringify(p))throw Error('Save and review draft edits before requesting a folder.');
            if(!state.lastDiscoveryAt||state.discoveryError)throw Error('Verify Drive folder discovery first.');
            const taxonomy=sortTaxonomy(state.folderSources,state.libraryRoots),input=aiDestinationInput(p,e,item,taxonomy);
            const stamp=JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,taxonomy,e,input]);
            const guard=()=>{
              check();if(t!==ticket||!same(p)||!state.lastDiscoveryAt||state.discoveryError||JSON.stringify(edited(p))!==JSON.stringify(p))throw Error('Review changed; suggestion discarded.');
              const now=sortTaxonomy(state.folderSources,state.libraryRoots),ev=evidence().find(x=>x.id===p.id),next=aiDestinationInput(p,ev,state.images.find(x=>x.id===p.id),now);
              if(JSON.stringify([state.lastDiscoveryAt,state.lastSyncSuccessAt,now,ev,next])!==stamp)throw Error('Folder or review evidence changed; suggestion discarded.');
            };
            if(!confirm('Send this reviewed text and '+input.payload.folders.length+' relative folder labels to Gemini? One paid request, existing $8 monthly app estimate cap applies. No image, Drive IDs or file writes.\n\nDescription: '+input.payload.description+'\nTags: '+input.payload.tags+'\n\nFolder labels:\n'+input.payload.folders.join('\n')))return;
            el('folderSuggestion').textContent='Checking live source and reviewed metadata…';
            await liveCheck(p,t);guard();
            const data=await aiDestinationCall(input.payload,guard);guard();
            await liveCheck(p,t);guard();
            const result=aiDestinationResult(data.destination,input.candidates);
            resetMoveChoices(p);el('moveDestination').value=result.folder?.id||'';
            el('folderSuggestion').textContent=(result.folder?'Suggested destination: '+result.folder.path:'No clear match; keep current folder.')+'\n'+result.reason+'\nAI suggestion only; not saved or approved. No files moved.'+(Number.isFinite(data.spentNanoUSD)?'\nEstimated monthly app spend: $'+(data.spentNanoUSD/1e9).toFixed(4):'');
            return;
          }
          if(action==='observeReceipt'||action==='resolveReceipt'){
            const verify=()=>{check();if(t!==ticket||state.sheetWriteBusy||state.renameBusy||state.smartBusy)throw Error('Approval or recovery context changed.');};
            verify();
            const receipt=aiMetadataReceipts(ctx).find(r=>r.id===el('receiptList').value);
            if(!receipt)throw Error('Select a receipt.');
            if(action==='observeReceipt'){
              receiptObservation=null;
              if(receipt.status!=='pending'){showReceipt(receipt,null);return;}
              const observation=await aiMetadataObserveReceipt(receipt,ctx,verify);
              receiptObservation={receipt,observation};showReceipt(receipt,observation);return;
            }
            const prev=receiptObservation;
            if(!prev||JSON.stringify(prev.receipt)!==JSON.stringify(receipt)||prev.observation.status==='conflict')throw Error('Check the pending receipt first.');
            const message=prev.observation.status==='matched-after'?'Record that all live values currently match the proposed values? This is not proof our request wrote them and creates no new undo entry.':'Record that all live values currently match the original values? This does not prove the earlier request never executed. Any later attempt requires fresh individual review and separate approval.';
            if(!confirm(message+' No cloud changes will be made.'))return;
            const observation=await aiMetadataObserveReceipt(receipt,ctx,verify);
            const resolved=aiMetadataResolve(receipt,prev.observation,observation,Date.now());
            verify();
            const receipts=aiMetadataReceipts(ctx);
            if(JSON.stringify(receipts.find(r=>r.id===receipt.id))!==JSON.stringify(receipt))throw Error('Receipt changed; recovery not saved.');
            aiMetadataStoreReceipts(ctx,receipts.map(r=>r.id===receipt.id?resolved:r));
            for(const c of receipt.changes){
              if(state.sheetWriteStaged.get(c.fileId)?.aiEvidence)state.sheetWriteStaged.delete(c.fileId);
              selection.delete(c.fileId);
              const observed=observation.rows.find(x=>x.fileId===c.fileId).live;
              for(const arr of [state.images,state.inventory]){
                const item=arr.find(x=>x.id===c.fileId&&x.manifestRow===c.row);
                if(item){item.description=observed.description;item.tags=observed.tags;item.review=observed.review;}
              }
            }
            state.sheetWritePreview=null;verifiedBatch=null;
            state.sheetWriteMessage='Receipt observation saved locally; no cloud changes. Review affected records before staging again.';
            refreshReceipts(receipt.id);showReceipt(resolved,observation);
            el('receiptStatus').textContent='Observed match recorded locally. No cloud changes or automatic retry. Existing verified undo entries were left intact.';
            updateReviewCounts();return;
          }
          if(action==='receipts'){
            const receipts=aiMetadataReceipts(ctx),data=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,items:receipts},null,2),u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='image-vault-ai-metadata-receipts.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
            el('receiptStatus').textContent=receipts.length+' receipts; '+receipts.filter(r=>r.status==='pending').length+' require manual verification.';return;
          }
          if(action==='stageNames'){
            const ready=()=>{check();if(t!==ticket||state.smartBusy||state.renameBusy||state.sheetWriteBusy||state.smartSelected.size||state.filenameStaged.size||state.smartPreview||state.renamePrepared||state.sheetWriteStaged.size||state.sheetWritePreview||state.smartJournalError||!state.smartJournal)throw Error('Finish or clear existing approvals first.');};
            ready();
            if(!verifiedBatch)throw Error('Verify a filename-only batch first.');
            if(aiMetadataReceipts(ctx).some(r=>r.status==='pending'))throw Error('Resolve pending AI metadata receipts first.');
            const batch=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            if(JSON.stringify(batch)!==JSON.stringify(verifiedBatch))throw Error('Batch changed. Verify again.');
            aiRenameBatchEntries(batch,state.images,state.folderSources,ctx,state.smartJournal.entries);
            if(!confirm('Stage '+batch.length+' individually reviewed filenames? No cloud writes yet. Smart Rename will check exact Drive names and complete folder listings before separate authorization.'))return;
            for(const {p} of batch)await liveCheck(p,t);
            ready();
            const fresh=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            if(JSON.stringify(batch)!==JSON.stringify(fresh))throw Error('Proposal or individual approval changed.');
            aiRenameBatchEntries(fresh,state.images,state.folderSources,ctx,state.smartJournal.entries);
            aiSmartSelection={batch:fresh,ctx};
            state.smartSelected=new Set(fresh.map(x=>x.p.id));state.smartPreview=null;state.smartUndoPreview=null;
            state.smartMessage=fresh.length+' individually attested AI filenames staged. Run read-only Smart Rename preview. No remote changes.';
            dlg.close();displayPage('filename-review');renderFilenameReview();return;
          }
          if(action==='stageMeta'){
            if(!verifiedBatch||state.sheetWriteBusy||state.renameBusy||state.smartBusy||state.sheetWriteStaged.size||state.sheetWritePreview)throw Error('Verify a batch and clear any existing Sheet or rename approval first.');
            aiMetadataReady(ctx);
            const batch=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            if(JSON.stringify(batch)!==JSON.stringify(verifiedBatch))throw Error('Batch changed. Verify again.');
            const plans=aiMetadataPlans(batch,state.images,ctx,sheetApproval);
            aiMetadataReady(ctx,plans);
            if(!confirm('Stage '+plans.length+' individually reviewed metadata records in Sheet Approvals? No cloud write occurs yet. Only the displayed fields and owner-reviewed status will change after separate authorization and final approval.'))return;
            for(const {p} of batch)await liveCheck(p,t);
            check();if(t!==ticket||state.sheetWriteBusy||state.renameBusy||state.smartBusy||state.sheetWriteStaged.size||state.sheetWritePreview)throw Error('Approval workspace changed.');
            const fresh=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            if(JSON.stringify(batch)!==JSON.stringify(fresh))throw Error('Proposal changed. Verify again.');
            for(const plan of plans)sheetApproval.sheetUndoSnapshot(plan);
            for(const plan of plans)state.sheetWriteStaged.set(plan.fileId,plan);
            state.sheetWriteMessage='AI owner-reviewed metadata staged. Review the exact changes below, then authorize and confirm separately. No cloud writes yet.';
            dlg.close();displayPage('sheet-write');renderSheetWrite();return;
          }
          if(action==='export'){
            const data=JSON.stringify({schema:1,account:ctx.account,sheetId:ctx.sheetId,items:evidence()},null,2),u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='image-vault-ai-owner-review.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);return;
          }
          if(action==='preview'){
            const batch=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            for(const {p} of batch)await liveCheck(p,t);
            check();if(t!==ticket)throw Error('Review changed.');
            const rechecked=aiApprovalBatch(aiReviewRead(ctx),evidence(),[...selection],Number(el('limit').value),state.images);
            if(JSON.stringify(batch)!==JSON.stringify(rechecked))throw Error('Saved proposal or review evidence changed during verification.');
            el('diff').textContent=batch.map(({p,fields:f})=>p.original+' · row '+p.row+'\n'+[
              f.filename?'Name: '+p.original+' → '+p.filename:'',
              f.description?'Description: '+p.before.description+' → '+p.description:'',
              f.tags?'Tags: '+p.before.tags+' → '+p.tags:''].filter(Boolean).join('\n')).join('\n\n');
            verifiedBatch=batch;el('status').textContent=batch.length+' exact proposals verified for preview. No Drive or Sheet changes; no write approval granted.';return;
          }
          const p=current();if(!opened||JSON.stringify(p)!==JSON.stringify(opened))throw Error('Proposal changed. Reload it.');
          if(action==='load'){
            clearImage();const source=await liveCheck(p,t);
            const blob=await googleGet(source.base+'?alt=media&supportsAllDrives=true',{blob:true,maxBytes:20*1024*1024});
            check();if(t!==ticket||blob.size!==p.size||!same(p))throw Error('Image changed while loading.');
            // Decode and downscale locally before displaying; no AI or new API scopes.
            const bmp=await createImageBitmap(blob);let preview;
            try{
              if(bmp.width<1||bmp.height<1||bmp.width*bmp.height>40000000)throw Error('Image too large to review safely.');
              const scale=Math.min(1,1600/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
              c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
              preview=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',0.92));
            }finally{bmp.close();}
            if(!preview)throw Error('Image preview unavailable.');
            await liveCheck(p,t);if(!same(p))throw Error('Proposal changed while loading.');
            url=URL.createObjectURL(preview);el('image').src=url;el('image').style.display='block';
            await el('image').decode();check();if(t!==ticket)throw Error('Review selection changed.');
            loaded=aiApprovalSnapshot(p);el('status').textContent='Original version checked and preview loaded. Inspect it, choose fields and attest individually.';return;
          }
          if(action==='revoke'){
            if(!confirm('Remove local review evidence for this proposal? No cloud data changes.'))return;
            store(evidence().filter(x=>x.id!==p.id));selection.delete(p.id);refresh(p.id);return;
          }
          const q=edited(p);
          if(action==='save'){
            aiReviewUpsert(ctx,q,true);selection.delete(p.id);refresh(p.id);el('status').textContent='Draft saved. Any previous evidence for changed fields is now stale.';return;
          }
          if(action==='review'){
            if(!loaded||loaded!==aiApprovalSnapshot(p)||!el('attest').checked)throw Error('Load and inspect the original before attesting.');
            const e=aiApprovalEvidence(q,fields(),Date.now());
            await liveCheck(p,t);if(!same(p)||!el('attest').checked||JSON.stringify(q)!==JSON.stringify(edited(p)))throw Error('Proposal or approval changed.');
            // Both operations are local. If evidence persistence fails the edited draft remains, but is not newly attested.
            aiReviewUpsert(ctx,q,true);store([...evidence().filter(x=>x.id!==p.id),e]);selection.delete(p.id);
            refresh(p.id);el('status').textContent='Individual owner review saved locally. Add this item to a batch preview.';return;
          }
        });
      }catch(e){verifiedBatch=null;el('status').textContent=e.message;el('diff').textContent='';if(action==='load')clearImage();if(action==='suggestFolder'&&t===ticket)el('folderSuggestion').textContent='Suggestion unavailable: '+e.message+' No files moved.';if(action==='movePreview'&&t===ticket)el('movePreviewText').textContent='Move preview blocked: '+e.message+' No files moved.';if(['undoPreview','undoApply'].includes(action)&&t===ticket){showMoveJournal(true);el('undoText').textContent=(action==='undoPreview'?'Reverse preview blocked: ':'Reverse move stopped: ')+e.message+(action==='undoPreview'?' No files moved.':' Check saved move record before retrying.');}else if(['moveApply','moveObserve','moveArchive','moveRepair','moveHistory','historyPrune'].includes(action)&&t===ticket){clearMovePreview();el('movePreviewText').textContent='Move operation stopped: '+e.message+' Check saved move record; never retry blindly.';showMoveJournal();}}
      finally{busy=false;controls();}
    }
    function safe(fn){if(busy)return;try{fn();}catch(e){el('status').textContent=e.message;}}
    function clear(){ticket++;verifiedBatch=null;receiptObservation=null;moveSeen=null;undoListRaw=null;historyExportedRaw=null;clearUndo();el('undoList').replaceChildren();el('historyStatus').textContent='';el('folderSuggestion').textContent='';el('moveReceipt').textContent='';resetMoveChoices();el('receiptList').replaceChildren();el('receiptDiff').textContent='';el('receiptStatus').textContent='';clearImage();selection.clear();opened=null;ctx=null;el('list').replaceChildren();el('source').textContent='';el('before').textContent='';el('diff').textContent='';el('name').value='';el('desc').value='';el('tags').value='';el('status').textContent='';}
    aiApprovalClose=()=>{if(dlg.open)dlg.close();clear();};
    aiApprovalOpen=()=>{if(busy||dlg.open)return;advancedSort.open=false;try{ctx=aiReviewWorkspace();epoch=state.authEpoch;dlg.showModal();refresh();}catch(e){if(!dlg.open)dlg.showModal();el('status').textContent=e.message;controls();}};
    btn.addEventListener('click',aiApprovalOpen);el('close').addEventListener('click',()=>dlg.close());dlg.addEventListener('close',clear);
    el('advancedSort').addEventListener('click',()=>safe(()=>{check();if(!sortingOpen)return;if((selection.size||opened)&&!confirm('Open advanced sorting? Current unsaved review edits and batch selection will be cleared. Saved drafts and review evidence are retained.'))return;dlg.close();sortingOpen();}));
    for(const n of ['search','filter'])el(n).addEventListener('input',()=>safe(()=>refresh(el('list').value)));
    el('limit').addEventListener('change',()=>safe(()=>{selection.clear();refresh(el('list').value);}));
    el('list').addEventListener('change',()=>safe(showItem));
    for(const [n,d] of [['prev',-1],['next',1]])el(n).addEventListener('click',()=>safe(()=>{el('list').selectedIndex=Math.max(0,Math.min(el('list').options.length-1,el('list').selectedIndex+d));showItem();}));
    for(const n of editable)el(n).addEventListener('input',()=>{clearMovePreview();el('folderSuggestion').textContent='';el('attest').checked=false;verifiedBatch=null;el('diff').textContent='';if(opened)selection.delete(opened.id);controls();});
    el('attest').addEventListener('change',controls);
    el('moveDestination').addEventListener('change',()=>{clearMovePreview();controls();});
    el('receiptList').addEventListener('change',()=>safe(()=>{receiptObservation=null;el('receiptDiff').textContent='';const r=aiMetadataReceipts(ctx).find(x=>x.id===el('receiptList').value);if(r)showReceipt(r,null);controls();}));
    for(const n of ['load','save','review','revoke','preview','export','stageMeta','stageNames','receipts','observeReceipt','resolveReceipt','suggestFolder','movePreview','moveApply','moveObserve','moveArchive','moveRepair','moveHistory','historyPrune','undoPreview','undoApply'])el(n).addEventListener('click',()=>void run(n));
    el('undoList').addEventListener('change',()=>{clearUndo();controls();});
    el('clear').addEventListener('click',()=>safe(()=>{selection.clear();refresh(el('list').value);}));
    el('toggle').addEventListener('click',()=>safe(()=>{
      const p=current();if(selection.has(p.id))selection.delete(p.id);
      else{
        if(selection.size>=Number(el('limit').value))throw Error('Batch preview limit reached.');
        if(JSON.stringify(edited(p))!==JSON.stringify(p))throw Error('Save draft edits and review again first.');
        const e=evidence().find(x=>x.id===p.id);
        if(!e||JSON.stringify(fields())!==JSON.stringify(e.fields)||statusFor(p,[e])!=='attested')throw Error('Save individual owner review evidence first.');
        selection.add(p.id);
      }
      refresh(p.id);
    }));
    controls();
  }

  // Optional AI panel: read-only inspection and local proposal handoff.
  function initGeminiFoundation(){
    const anchor=$('sidebarUpdates');
    if(!anchor||typeof anchor.after!=='function'||!document.body||typeof document.body.append!=='function')return;
    const btn=document.createElement('button');btn.type='button';btn.className='side-settings';btn.textContent='✧ AI Studio';anchor.after(btn);
    const dlg=document.createElement('dialog');dlg.className='dialog settings-dialog';dlg.setAttribute('aria-label','AI Studio');
    dlg.innerHTML='<div class="dialog-header"><div><p class="eyebrow">OPTIONAL · GEMINI</p><h2>AI Studio</h2></div><button type="button" class="icon-button" data-ai="close" aria-label="Close">×</button></div><p data-ai="engine" class="field-help" role="status"></p><p class="dialog-copy">Cloud analysis is optional. The Windows app encrypts your API key. AI suggestions are private drafts. Drive and Sheet writes still require your separate existing approvals.</p><label class="field-label">Gemini API key<input data-ai="key" class="field" type="password" autocomplete="off" placeholder="Paste AQ. authorization key or legacy key"></label><label class="field-label">Model<select data-ai="model" class="field"><option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite</option><option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite</option></select></label><div class="dialog-actions"><button type="button" class="btn outline" data-ai="forget">Forget key</button><button type="button" class="btn primary" data-ai="save">Save AI settings</button></div><p data-ai="message" role="status" aria-live="polite" style="overflow-wrap:anywhere"></p><p data-ai="budget" role="status"></p><p class="field-help">Estimated standard API costs, UTC calendar month. $8 app-only limit; not a Google billing limit. Unknown charges retain their reservation.</p><div class="preference-section"><button type="button" class="btn outline" data-ai="test">Test Gemini connection (paid request)</button><label class="field-label">Local image test (JPEG or PNG, resized locally)<input type="file" data-ai="file" accept="image/jpeg,image/png" class="field"></label><button type="button" class="btn outline" data-ai="image">Analyze selected image</button><hr><label class="field-label">Find a catalog image<input data-ai="search" type="search" class="field" placeholder="Filter by filename or folder"></label><label class="field-label">Choose a Drive image<select data-ai="drive" class="field"></select></label><p class="field-help">Only JPEG, PNG and WebP still images up to 20 MiB. Choose an exact file; a resized copy is sent only after approval. Suggestions do not change your library.</p><button type="button" class="btn outline" data-ai="inspect">Inspect Drive image</button><hr><details open><summary>Bulk AI processing · indexed images</summary><p class="field-help">Preview exact files, then approve one paid batch. Saved proposals are skipped. Images are analyzed one at a time; no Drive or Sheet edits.</p><label class="field-label">Scope<select class="field" data-ai="bscope"><option value="pending">Needs review (default)</option><option value="missing">Missing descriptions or tags</option><option value="all">All eligible indexed images</option></select></label><label class="field-label">Filename or folder filter<input class="field" data-ai="bfilter" maxlength="200" placeholder="Optional filter"></label><label class="field-label">Maximum images<select class="field" data-ai="bsize"><option>5</option><option selected>10</option><option>25</option><option>50</option><option>100</option></select></label><div class="dialog-actions"><button class="btn outline" type="button" data-ai="bpreview">Preview batch</button><button class="btn primary" type="button" data-ai="bstart" disabled>Approve &amp; scan</button><button class="btn outline" type="button" data-ai="bcancel" disabled>Stop after current image</button></div><progress data-ai="bprogress" max="1" value="0" style="width:100%"></progress><p data-ai="bstatus" role="status" aria-live="polite" style="overflow-wrap:anywhere"></p><pre data-ai="blist" style="max-height:220px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere"></pre><p class="field-help">The queue stops on the first failure or when requested. Successfully saved proposals survive restarts; preview again to continue. An in-flight request can still cost credits. Native estimated monthly cap remains authoritative.</p></details><p data-ai="meta" role="status"></p><pre data-ai="result" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><details open><summary>AI proposal inbox · local only</summary><button class="btn outline" data-ai="workspace" type="button">Open dedicated AI Review workspace</button><p class="field-help">Drive inspections with a stable Manifest row are saved here. Local file tests are not added. Category remains a local draft. Filenames can enter a separate one-file approval workflow.</p><label class="field-label">Saved proposal<select class="field" data-ai="queue"></select></label><p data-ai="baseline" class="field-help" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><label class="field-label">Proposed filename<input class="field" data-ai="qname" maxlength="96"></label><label class="field-label">Description<textarea class="field" data-ai="qdesc" maxlength="2000" rows="4"></textarea></label><label class="field-label">Tags<input class="field" data-ai="qtags" maxlength="400"></label><label class="field-label">Category<select class="field" data-ai="qcat"><option>illustration</option><option>photograph</option><option>comic</option><option>screenshot</option><option>document</option><option>other</option></select></label><div class="dialog-actions"><button class="btn outline" type="button" data-ai="qsave">Save proposal edits</button><button class="btn outline" type="button" data-ai="qdelete">Delete proposal</button><button class="btn outline" type="button" data-ai="qexport">Export proposals</button></div><label><input type="checkbox" data-ai="usedesc" checked> Use proposed description</label><label><input type="checkbox" data-ai="usetags" checked> Use proposed tags</label><button class="btn primary" type="button" data-ai="handoff">Open in human review editor</button><div class="dialog-actions"><a data-ai="qoriginal" class="btn outline" target="_blank" rel="noopener noreferrer" hidden>Inspect original in Drive</a><button class="btn outline" type="button" data-ai="qrename">Prepare AI filename rename &amp; sync</button></div><p class="field-help">Inspect the original yourself before preparing a rename. Only one filename is staged, with separate Drive and Sheet consent, final approval, read-back and recovery. Manifest R is not changed.</p><p class="field-help">Rechecks Drive version, exact Manifest cells and local review before opening. Nothing is saved as reviewed until you inspect and approve in the existing editor. Then use Sheet Approvals to synchronize.</p><p data-ai="qstatus" role="status" style="overflow-wrap:anywhere"></p></details><details><summary>Recent estimated usage</summary><pre data-ai="history" style="white-space:pre-wrap"></pre></details></div>';
    document.body.append(dlg);
    const el=n=>dlg.querySelector('[data-ai="'+n+'"]');
    let nonce='', busy=false, configured=false, requestEpoch=0;
    const eligible=i=>!i.demo&&['image/jpeg','image/png','image/webp'].includes(i.mime)&&Number.isSafeInteger(i.size)&&i.size>0&&i.size<=20*1024*1024;
    const qfields=['qname','qdesc','qtags','qcat','usedesc','usetags','qsave','qdelete','handoff','qrename'];
    let queueContext=null, bulkPlan=null, bulkRunning=false, bulkStop=false;
    function clearQueue(){
      queueContext=null;el('qoriginal').hidden=true;el('qoriginal').style.display='none';el('qoriginal').removeAttribute('href');el('queue').replaceChildren(new Option('No proposal selected',''));
      el('baseline').textContent='';el('qname').value='';el('qdesc').value='';el('qtags').value='';el('qcat').value='other';
      el('usedesc').checked=true;el('usetags').checked=true;
      for(const n of qfields)el(n).disabled=true;el('qexport').disabled=true;el('qstatus').textContent='';
    }
    function fillQueue(preferred=''){
      clearQueue();
      try{
        const ctx=aiReviewWorkspace(),items=aiReviewRead(ctx);queueContext=ctx;
        for(const p of items)el('queue').append(new Option(p.original+' · '+new Date(p.at).toLocaleDateString(),p.id));
        el('qexport').disabled=!items.length;
        if(items.some(p=>p.id===preferred))el('queue').value=preferred;
        el('qstatus').textContent=items.length+' / 100 private proposals';
        loadQueueSelection();
      }catch(e){el('qstatus').textContent=e.message;}
    }
    function selectedProposal(){
      const ctx=aiReviewWorkspace();
      if(!queueContext||ctx.account!==queueContext.account||ctx.sheetId!==queueContext.sheetId)throw Error('Workspace changed. Reopen AI Studio.');
      const p=aiReviewRead(ctx).find(x=>x.id===el('queue').value);
      if(!p)throw Error('Select a saved proposal.');
      return {ctx,p};
    }
    function loadQueueSelection(){
      el('qoriginal').hidden=true;el('qoriginal').style.display='none';el('qoriginal').removeAttribute('href');el('baseline').textContent='';el('qname').value='';el('qdesc').value='';el('qtags').value='';el('qcat').value='other';
      for(const n of qfields)el(n).disabled=true;
      if(!el('queue').value)return;
      try{
        const {p}=selectedProposal();
        el('qoriginal').href='https://drive.google.com/open?id='+encodeURIComponent(p.id);el('qoriginal').hidden=false;el('qoriginal').style.display='';
        el('baseline').textContent='Original: '+p.original+'\nFolder: '+p.folder+'\nDrive version: '+p.version+' · Manifest row '+p.row+'\nCurrent Sheet review: '+p.before.review+'\nExisting description: '+(p.note?.description??p.before.description)+'\nExisting tags: '+(p.note?.tags??p.before.tags)+(p.note?' \nExisting personal review: '+p.note.status:'');
        el('qname').value=p.filename;el('qdesc').value=p.description;el('qtags').value=p.tags;el('qcat').value=p.category;
        el('usedesc').checked=true;el('usetags').checked=true;
        for(const n of qfields)el(n).disabled=busy;
      }catch(e){el('qstatus').textContent=e.message;}
    }
    function editedProposal(p){return aiReviewNormalize({...p,filename:el('qname').value.trim(),description:el('qdesc').value.trim(),tags:el('qtags').value.trim(),category:el('qcat').value});}
    async function queueAction(action){
      if(busy)return;busy=true;bulkInvalidate();bulkControls();
      const ticket=++requestEpoch,epoch=state.authEpoch;
      for(const n of [...qfields,'qexport','queue','save','forget','test','image','inspect','model','key','file','search','drive'])el(n).disabled=true;
      try{
        if(action==='qexport'){
          const ctx=aiReviewWorkspace(),items=aiReviewRead(ctx);
          const url=URL.createObjectURL(new Blob([aiReviewPayload(items,ctx)],{type:'application/json'})),link=document.createElement('a');
          link.href=url;link.download='image-vault-ai-proposals.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
          el('qstatus').textContent='Private proposal backup exported.';return;
        }
        const {ctx,p}=selectedProposal();
        if(action==='qdelete'){
          if(!confirm('Delete this local proposal? No Drive or Sheet data will change.'))return;
          aiReviewWrite(ctx,aiReviewRead(ctx).filter(x=>x.id!==p.id));fillQueue();return;
        }
        const edited=editedProposal(p);
        if(action==='qsave'){aiReviewUpsert(ctx,edited,true);fillQueue(p.id);el('qstatus').textContent='Proposal edits saved locally.';return;}
        if(action==='qrename'){
          if(state.smartBusy||state.renameBusy||state.sheetWriteBusy||state.smartSelected.size||state.filenameStaged.size||state.smartPreview||state.renamePrepared||state.smartJournalError||!state.smartJournal)
            throw Error('Finish or clear existing rename selections and verify private progress before staging an AI filename.');
          if(smartJournalEntry(p.id))throw Error('This file already has a rename journal record. Use recovery or undo.');
          const item=state.images.find(x=>x.id===p.id);
          const parent=state.folderSources.find(x=>x.path===item?.folder&&!x.missing);
          const candidate=aiRenameCandidate(edited,item,parent,ctx,state.images);
          if(!confirm('I personally inspected the original image and approve preparing this filename only: "'+candidate.oldName+'" → "'+candidate.newName+'". No write yet. The next screen verifies Drive and Sheet identities before separate consent.'))return;
          const active=()=>dlg.open&&ticket===requestEpoch&&epoch===state.authEpoch&&state.connected&&state.driveIdentity===ctx.account&&state.config.sheetId===ctx.sheetId&&el('queue').value===p.id;
          if(!active()||JSON.stringify(aiReviewRead(ctx).find(x=>x.id===p.id))!==JSON.stringify(p))throw Error('Proposal or workspace changed.');
          aiReviewUpsert(ctx,edited,true);
          aiSmartSelection={proposal:edited,ctx};
          state.smartSelected=new Set([p.id]);state.smartPreview=null;state.smartUndoPreview=null;
          state.smartMessage='One owner-attested AI filename staged. Read-only preview is required. No remote changes.';
          dlg.close();displayPage('filename-review');renderFilenameReview();return;
        }
        const useDescription=el('usedesc').checked,useTags=el('usetags').checked;
        if(!useDescription&&!useTags)throw Error('Select description or tags to bring into the human editor.');
        const active=()=>dlg.open&&ticket===requestEpoch&&epoch===state.authEpoch&&state.connected&&state.driveIdentity===ctx.account&&state.config.sheetId===ctx.sheetId&&el('queue').value===p.id;
        const check=()=>{if(!active())throw Error('Workspace or selection changed. Nothing was handed off.');};
        if(!confirm('Open these AI suggestions in the human review editor? Existing review data is not changed until you explicitly save there. Inspect the actual image before marking it reviewed.'))return;
        const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(p.id)+'?fields=id,name,mimeType,size,version,trashed&supportsAllDrives=true';
        const live=await googleGet(url);check();
        const row=await sheetWriteReadRow(p.row,state.accessToken);check();
        const item=state.images.find(x=>x.id===p.id);
        if(!aiReviewMatches(p,item,live,row,state.reviewEdits.get(p.id)||null))throw Error('Drive file, Manifest row or personal review changed. Delete and re-inspect this proposal.');
        if(JSON.stringify(aiReviewRead(ctx).find(x=>x.id===p.id))!==JSON.stringify(p))throw Error('Proposal changed in another window.');
        aiReviewUpsert(ctx,edited,true);
        if($('imageDialog').open)throw Error('Close the existing image review before opening another.');
        dlg.close();stopVideo();state.returnFocus=btn;state.activeImage=item;populateImageDialog();
        if(useDescription)$('reviewDescription').value=edited.description;
        if(useTags)$('reviewTags').value=edited.tags;
        state.reviewDirty=true;
        $('reviewEditorStatus').textContent='AI suggestions loaded as unsaved edits. Inspect the image, then explicitly save a draft or mark reviewed. Sheet approval is separate.';
        $('imageDialog').showModal();requestThumb(item,{priority:true});
      }catch(e){el('qstatus').textContent=e.message;}
      finally{
        busy=false;restoreAiControls();
        // Do not reload fields here: keep unsaved edits and error text intact.
        if(dlg.open&&queueContext&&el('queue').value)for(const n of qfields)el(n).disabled=false;
      }
    }
    el('workspace').addEventListener('click',()=>{if(!busy){dlg.close();aiApprovalOpen();}});
    el('queue').addEventListener('change',loadQueueSelection);
    for(const n of ['qsave','qdelete','qexport','handoff','qrename'])el(n).addEventListener('click',()=>void queueAction(n));
    aiCloseForAuth=()=>{aiSmartSelection=null;requestEpoch++;if(dlg.open)dlg.close();clearQueue();el('result').textContent='';el('meta').textContent='';};
    function fillDrive(){
      const prev=el('drive').value, query=el('search').value.trim().toLowerCase();
      el('drive').replaceChildren(new Option('Select an image…',''));
      if(!state.connected)return;
      const choices=state.images.filter(i=>eligible(i)&&(!query||String(i.name+' '+i.folder).toLowerCase().includes(query))).slice(0,100);
      for(const i of choices)el('drive').append(new Option(String(i.name)+' · '+String(i.folder||''),i.id));
      if(choices.some(i=>i.id===prev))el('drive').value=prev;
    }
    el('search').addEventListener('input',fillDrive);
    el('drive').addEventListener('change',()=>{el('result').textContent='';el('meta').textContent='';});

    function show(d){
      configured=d.configured;el('model').value=d.model;
      el('budget').textContent=(configured?'Key configured':'No key saved')+' · USD '+(d.spentNanoUSD/1e9).toFixed(4)+' / $8.00 estimated · '+d.month+' UTC';
      el('history').textContent=(d.history||[]).slice().reverse().map(x=>x.At+' · '+x.Model+' · '+x.Status+' · '+x.Input+'/'+x.Output+' tokens · USD '+(x.NanoUSD/1e9).toFixed(6)).join('\n');
      if(d.result!==undefined)el('result').textContent=d.result;
    }
    async function call(action,extra={}){
      if(!nonce){const res=await fetch('/__vault_update/status',{cache:'no-store'});if(!res.ok)throw Error('Install the new Windows executable.');const status=await res.json();el('engine').textContent='Native engine: '+(status.builtinVersion||'unknown')+' · UI: '+(status.version||'unknown');if(nativeVersionCompare(status.builtinVersion,'3.0.1')===null||nativeVersionCompare(status.builtinVersion,'3.0.1')<0)throw Error('Gemini requires Windows engine 3.0.1 or newer. Install the full executable or desktop bundle, not a UI ZIP.');nonce=status.nonce;}
      const res=await fetch('/__vault_gemini',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Vault-Nonce':nonce},body:JSON.stringify({Action:action,...extra})});
      let d;try{d=await res.json()}catch{throw Error('AI Studio needs the new Windows executable.')}
      if(!res.ok)throw Error(d.error||'AI request failed');
      show(d);
      return d;
    }
    const bulkFields=['bscope','bfilter','bsize','bpreview','bstart'];
    const regularFields=[...qfields,'qexport','queue','save','forget','test','image','inspect','model','key','file','search','drive'];
    function bulkInvalidate(){
      bulkPlan=null;el('bstart').disabled=true;
      if(!bulkRunning){el('blist').textContent='';el('bstatus').textContent='Preview a batch to select exact images.';el('bprogress').max=1;el('bprogress').value=0;}
    }
    function bulkControls(){
      for(const n of bulkFields)el(n).disabled=busy||bulkRunning||(n==='bstart'&&!bulkPlan);
      el('bcancel').disabled=!bulkRunning||bulkStop;
      el('close').disabled=bulkRunning;
    }
    function restoreAiControls(){
      for(const n of ['queue','save','forget','test','image','inspect','model','key','file','search','drive'])el(n).disabled=false;
      for(const n of qfields)el(n).disabled=!(queueContext&&el('queue').value);
      try{el('qexport').disabled=!queueContext||!aiReviewRead(queueContext).length;}catch{el('qexport').disabled=true;}
      bulkControls();
    }
    async function aiInspectLock(fn,required=false){
      if(!navigator.locks?.request){
        if(required)throw Error('Bulk scans require a current browser or WebView2 with local scan locking.');
        return fn();
      }
      return navigator.locks.request('jack-vault-ai-inspection',{ifAvailable:true,mode:'exclusive'},async lock=>{
        if(!lock)throw Error('Another Vault window is inspecting images. Finish that scan first.');
        return fn();
      });
    }
    function bulkCurrentPlan(ctx){
      return aiBulkPlan(state.images.map(i=>({...i,stage:reviewStage(i),hasDescription:!!effectiveDescription(i).trim(),hasTags:!!effectiveTags(i).trim()})),aiReviewRead(ctx),
        {scope:el('bscope').value,filter:el('bfilter').value,size:Number(el('bsize').value)});
    }
    function bulkContextMatches(ctx,epoch,ticket){
      return dlg.open&&ticket===requestEpoch&&epoch===state.authEpoch&&state.connected&&state.driveIdentity===ctx.account&&state.config.sheetId===ctx.sheetId;
    }
    async function bulkPreview(){
      if(busy)return;busy=true;bulkInvalidate();bulkControls();
      for(const n of regularFields)el(n).disabled=true;
      try{
        if(!navigator.locks?.request)throw Error('Bulk scans require local scan locking in a current browser or WebView2.');
        const ctx=aiReviewWorkspace(),epoch=state.authEpoch,ticket=++requestEpoch;
        const status=await call('status');
        if(!bulkContextMatches(ctx,epoch,ticket))throw Error('Workspace changed.');
        const plan=bulkCurrentPlan(ctx);
        if(!plan.items.length)throw Error(plan.capacity?'No eligible indexed images match. Saved proposals are skipped.':'Inbox full. Export or delete proposals first.');
        const reserve=aiBulkBudget(status,plan.items.length,status.model);
        bulkPlan={ctx,epoch,model:status.model,items:plan.items};
        el('blist').textContent=plan.items.map((x,i)=>(i+1)+'. '+x.name+' · '+x.folder).join('\n');
        el('bprogress').max=plan.items.length;el('bprogress').value=0;
        el('bstatus').textContent=plan.items.length+' selected / '+plan.eligible+' eligible · '+plan.capacity+' inbox slots · conservative batch allowance USD '+(reserve/1e9).toFixed(4)+'. Actual costs normally lower.';
      }catch(e){el('bstatus').textContent=e.message;}
      finally{busy=false;restoreAiControls();}
    }
    async function bulkStart(){
      if(busy||!bulkPlan)return;
      const plan=bulkPlan;
      busy=true;bulkRunning=true;bulkStop=false;bulkControls();
      for(const n of regularFields)el(n).disabled=true;
      const ticket=++requestEpoch,active=()=>bulkContextMatches(plan.ctx,plan.epoch,ticket);
      let outcome=null;
      try{
        await aiInspectLock(async()=>{
          if(!active())throw Error('Workspace changed; preview again.');
          const status=await call('status');
          if(!active())throw Error('Workspace changed.');
          aiBulkBudget(status,plan.items.length,plan.model);
          if(JSON.stringify(bulkCurrentPlan(plan.ctx).items)!==JSON.stringify(plan.items))throw Error('Eligible files changed; preview again.');
          if(bulkStop||!confirm('Send resized copies of these '+plan.items.length+' exact Drive images to Google Gemini sequentially for paid analysis? No Drive or Sheet edits. Stop after the current image at any time.'))return;
          outcome=await aiBulkSequential(plan.items,{active,cancelled:()=>bulkStop,
            onProgress:({saved,current,total})=>{
              el('bprogress').value=saved;
              el('bstatus').textContent=saved+' / '+total+' proposals saved'+(current?' · Inspecting '+current.name:'');
            },
            inspect:async selected=>{
              const check=()=>{if(!active())throw Error('Workspace closed or changed. No further analysis.');};
              check();
              const item=state.images.find(x=>x.id===selected.id);
              if(!aiBulkEligible(item)||item.name!==selected.name||item.folder!==selected.folder||item.mime!==selected.mime||item.size!==selected.size||item.manifestRow!==selected.row)throw Error('Selected catalog item changed. Refresh and preview again.');
              const status=await call('status');check();aiBulkBudget(status,1,plan.model);
              if(bulkStop)throw Error('Stopped before sending another image.');
              const record=await inspectDriveItem(item,check,plan.model,()=>bulkStop);
              if(!record)throw Error('No persistent proposal was saved.');
            }
          });
        },true);
        if(outcome){
          el('bstatus').textContent=outcome.saved+' / '+plan.items.length+' saved. '+(outcome.failed?'Stopped at '+outcome.failed.name+': '+outcome.failed.message:outcome.stopped?'Stopped by user or workspace change.':'Batch complete.')+' Preview again to continue; existing proposals are skipped.';
        }else el('bstatus').textContent='Batch cancelled before analysis.';
      }catch(e){el('bstatus').textContent=e.message;}
      finally{
        bulkPlan=null;bulkRunning=false;busy=false;
        if(dlg.open&&active()){fillQueue();restoreAiControls();try{await call('status');}catch{}}
        else{restoreAiControls();}
      }
    }
    for(const n of ['bscope','bfilter','bsize'])el(n).addEventListener('input',bulkInvalidate);
    el('bpreview').addEventListener('click',()=>void bulkPreview());
    el('bstart').addEventListener('click',()=>void bulkStart());
    el('bcancel').addEventListener('click',()=>{bulkStop=true;bulkControls();el('bstatus').textContent='Stopping after the current in-flight image. No new inference will start.';});
    dlg.addEventListener('cancel',e=>{if(bulkRunning){e.preventDefault();bulkStop=true;bulkControls();}});
    async function inspectDriveItem(item,check,expectedModel='',stopBeforeInference=()=>false){
      const selected={id:item.id,name:item.name,mime:item.mime,size:item.size};
      check();
          const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(selected.id);
          const fields='?fields=id,name,mimeType,size,version,trashed&supportsAllDrives=true';
          let proposalCtx=null,proposalBefore=null,proposalNote=null,proposalRow=null,proposalFolder='';
          if(!item.newInDrive&&aiReviewRow(item.manifestRow)){
            proposalCtx=aiReviewWorkspace();proposalRow=item.manifestRow;proposalFolder=String(item.folder||'');
            const prior=aiReviewRead(proposalCtx);
            if(prior.some(x=>x.id===selected.id))throw Error('A saved proposal already exists for this image. Edit or delete it before paying for another inspection.');
            if(prior.length>=AI_REVIEW_LIMIT)throw Error('AI proposal inbox is full. Export or delete entries first.');
            proposalNote=state.reviewEdits.get(selected.id)||null;
            if(proposalNote)proposalNote={...proposalNote};
            proposalBefore=await sheetWriteReadRow(proposalRow,state.accessToken);check();
            if(proposalBefore.fileId!==selected.id||[proposalBefore.description,proposalBefore.tags,proposalBefore.review].some(x=>x.startsWith('=')))throw Error('Manifest row identity or formula target is unsafe.');
          }
          const before=await googleGet(url+fields);check();
          if(before.id!==selected.id||before.name!==selected.name||before.mimeType!==selected.mime||Number(before.size)!==selected.size||before.trashed===true||!before.version)throw Error('Drive metadata changed. Sync the catalog before analysis.');
          const blob=await googleGet(url+'?alt=media&supportsAllDrives=true',{blob:true,maxBytes:20*1024*1024});check();
          if(blob.size!==selected.size)throw Error('Drive file length changed.');
          const bmp=await createImageBitmap(blob);
          let data='',width=bmp.width,height=bmp.height;
          try{
            if(width<1||height<1||width*height>40000000)throw Error('Image exceeds the safe decoding size.');
            const scale=Math.min(1,1024/Math.max(width,height)),c=document.createElement('canvas');
            c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
            c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
            data=c.toDataURL('image/jpeg',0.85).split(',')[1];
          }finally{bmp.close();}
          check();
          const after=await googleGet(url+fields);check();
          if(after.id!==before.id||after.version!==before.version||after.name!==before.name||after.size!==before.size||after.mimeType!==before.mimeType||after.trashed===true)throw Error('Drive file changed; analysis cancelled.');
          if(stopBeforeInference())throw Error('Stopped before paid inference.');
          const result=await call('inspect',{Consent:true,Image:data});check();
          if(expectedModel&&result.model!==expectedModel)throw Error('Gemini model changed during the request; result not saved.');
          const final=await googleGet(url+fields);check();
          if(final.id!==before.id||final.version!==before.version||final.name!==before.name||final.size!==before.size||final.mimeType!==before.mimeType||final.trashed===true)throw Error('Drive file changed during analysis; result discarded.');
          const p=result.proposal;if(!p)throw Error('No validated proposal returned.');
          const ext=selected.mime==='image/jpeg'?(/\.jpeg$/i.test(selected.name)?'.jpeg':'.jpg'):selected.mime==='image/png'?'.png':'.webp';
          el('meta').textContent=selected.name+' · '+width+' × '+height+' decoded pixels · '+selected.size.toLocaleString()+' bytes · '+selected.mime+' · version '+before.version;
          el('result').textContent='AI suggestion (not verified)\nFilename: '+p.filename+ext+'\nCategory: '+p.category+'\nDescription: '+p.description+'\nTags: '+p.tags.join(', ');
          if(proposalCtx){
            const currentRow=await sheetWriteReadRow(proposalRow,state.accessToken);check();
            const record=aiReviewNormalize({id:selected.id,row:proposalRow,original:selected.name,folder:proposalFolder,mime:selected.mime,size:selected.size,version:String(before.version),at:Date.now(),model:result.model,before:proposalBefore,note:proposalNote,filename:p.filename.slice(0,96-ext.length)+ext,description:p.description,tags:p.tags.join(', '),category:p.category});
            const indexed=state.images.find(x=>x.id===selected.id);
            if(!aiReviewMatches(record,indexed,final,currentRow,state.reviewEdits.get(selected.id)||null))throw Error('Source changed during analysis. Suggestions were not saved.');
            aiReviewUpsert(proposalCtx,record);if(!bulkRunning)fillQueue(record.id);el('qstatus').textContent='New unverified AI proposal saved locally. No Drive or Sheet changes.';return record;
          }else {el('qstatus').textContent='Preview only: no stable Manifest row. Reconcile the catalog first.';return null;}

    }
    async function run(action){
      if(busy)return;busy=true;bulkInvalidate();bulkControls();
      for(const n of [...qfields,'qexport','queue','save','forget','test','image','inspect','model','key','file','search','drive'])el(n).disabled=true;
      el('message').textContent='Working…';
      try{
        if(action==='save'){const key=el('key').value.trim();el('key').value='';await call(action,{Key:key,Model:el('model').value});}
        else if(action==='forget'){if(!confirm('Remove the protected Gemini key? Usage history stays.'))return;await call(action);}
        else if(action==='test'){if(!configured)throw Error('Save a Gemini API key first.');if(!confirm('Send a small paid text request to Google Gemini?'))return;await call(action,{Consent:true});}
        else if(action==='inspect'){
          if(!configured)throw Error('Save a Gemini API key first.');
          const item=state.images.find(i=>i.id===el('drive').value);
          if(!state.connected||!item||!eligible(item))throw Error('Choose an eligible Drive image first.');
          const selected={id:item.id,name:item.name,mime:item.mime,size:item.size}, epoch=state.authEpoch, account=state.driveIdentity, sheet=state.config.sheetId, ticket=++requestEpoch;
          const active=()=>dlg.open&&ticket===requestEpoch&&state.connected&&state.authEpoch===epoch&&state.driveIdentity===account&&state.config.sheetId===sheet&&el('drive').value===selected.id;
          const check=()=>{if(!active())throw Error('Selection or account changed; discard result.');};
          el('result').textContent='';el('meta').textContent='';
          if(!confirm('Send a resized copy of "'+selected.name+'" to Gemini for paid analysis? No file or Sheet changes.'))return;
          await aiInspectLock(()=>inspectDriveItem(item,check));
        }
        else if(action==='image'){
          if(!configured)throw Error('Save a Gemini API key first.');
          const f=el('file').files[0];if(!f||!['image/jpeg','image/png'].includes(f.type)||f.size>20*1024*1024)throw Error('Choose a JPEG or PNG under 20 MB.');
          if(!confirm('Send a resized copy of this selected image to Google Gemini for paid analysis? No Drive or Sheets changes.'))return;
          const bmp=await createImageBitmap(f);
          const scale=Math.min(1,1024/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));
          c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();
          const data=c.toDataURL('image/jpeg',0.85).split(',')[1];await call(action,{Consent:true,Image:data});
        }else await call(action);
        el('message').textContent=action==='save'?(configured?'AI key saved securely. Test Gemini connection next.':'Model saved. Enter an API key to connect.'):'Ready.';
      }catch(e){el('message').textContent=e.message; if(action==='test'||action==='image'||action==='inspect')try{await call('status')}catch{}}
      finally{busy=false;restoreAiControls();if(el('message').textContent==='Working…')el('message').textContent='Cancelled.';}
    }
    btn.addEventListener('click',()=>{if(busy)return;fillDrive();fillQueue();dlg.showModal();void run('status')});
    el('close').addEventListener('click',()=>dlg.close());
    dlg.addEventListener('close',()=>{requestEpoch++;bulkStop=true;bulkInvalidate();clearQueue();el('key').value='';el('file').value='';el('result').textContent='';el('meta').textContent='';el('drive').value='';el('search').value='';});
    for(const n of ['save','forget','test','image','inspect'])el(n).addEventListener('click',()=>void run(n));
  }

  function init() {
    initSortingDesk();
    initAiApprovalWorkspace();
    initGeminiFoundation();
    if(IN_NATIVE_DESKTOP){
      document.documentElement.classList.add('vault-desktop-host');
      // The WebView2 profile is intentionally independent of Edge/Chrome.
      // Keep the user on the external-browser Desktop PKCE flow only.
      state.autoReconnect=false;
    }
    startNativeWindowLifecycle();
    applyVaultTheme(state.theme);
    buildFolderIndex();initEvents();powerToolsInit();enableBackdropDismissal();updateStatus();render();$('originText').textContent=location.origin;
    if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
      navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
    }
    if(location.protocol==='file:')alertUser('This is a design preview. Launch the Windows EXE to connect Google Drive.');
    autoCheckOnStartup();
    tryAutoReconnect();
  }
  init();
})();