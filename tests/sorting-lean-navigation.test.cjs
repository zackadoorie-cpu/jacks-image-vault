'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','web/app.js'),'utf8');
const sort=app.slice(app.indexOf('  function initSortingDesk()'),app.indexOf('  function initAiApprovalWorkspace()'));
const review=app.slice(app.indexOf('  function initAiApprovalWorkspace()'),app.indexOf('  function initGeminiFoundation()'));
test('advanced sorting is no longer a standalone sidebar item; existing dialog remains accessible',()=>{
 assert.doesNotMatch(sort,/anchor\.after\(btn\)/);
 assert.match(sort,/sortingOpen=\(\)=>/);
 assert.match(review,/Advanced organization tools/);
 assert.match(review,/advancedSort\.open=false/);
 assert.match(review,/dlg\.close\(\);sortingOpen\(\)/);
 assert.match(review,/Current unsaved review edits and batch selection will be cleared/);
 assert.match(review,/el\('advancedSort'\)\.disabled=busy\|\|!sortingOpen/);
 assert.match(sort,/jack-vault-sorting-decisions-v1-/);
 assert.match(sort,/jack-vault-sorting-rules-v1-/);
});
