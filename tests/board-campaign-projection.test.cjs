'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const projection=require('../server/board-campaign-projection'),voyage=require('../server/board-voyage-records');
const source=fs.readFileSync(path.join(__dirname,'../server/index.js'),'utf8');
const data=require('./fixtures/board-campaign-projection-postgres.json');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex'),plain=x=>JSON.parse(JSON.stringify(x));
function declaration(name){const re=new RegExp('^(?:async )?function '+name+'\\(','m'),m=re.exec(source);assert.ok(m,name);const next=/^(?:async )?function /gm;next.lastIndex=m.index+1;const end=next.exec(source);return source.slice(m.index,end?end.index:source.length);}
function context(extra={}){
 const ctx=vm.createContext({voyageRecords:voyage,campaignProjection:projection,boardCampaignListReads:new Map(),boardCampaignActiveGatherRoom:()=>null,boardCampaignDisplayAvatar:m=>Number(m.avatar)||1,...extra});
 for(const name of ['boardCampaignClone','boardCampaignMemberKey','boardCampaignFindMember','boardCampaignBasePayload','boardCampaignLocationSummary','boardCampaignCrewSummary','boardCampaignRecordSummary','serializeBoardCampaign','boardCampaignsForIdentity','isValidBoardCampaign','readBoardCampaignForOpen'])vm.runInContext(declaration(name),ctx);
 return ctx;
}
test('verified PostgreSQL projections preserve existing modern and legacy list summaries',()=>{
 assert.equal(hash(projection.listQuery(null).text),data.listQuerySha256);
 assert.equal(hash(projection.metadataQuery('VQA1').text),data.metadataQuerySha256);
 assert.equal(hash(projection.openQuery('VQA1').text),data.openQuerySha256);
 const ctx=context();for(const original of data.fixtures){
  const row=data.result.listed.find(r=>r.campaignId===original.campaignId);
  assert.deepEqual(plain(ctx.serializeBoardCampaign(row,{userId:920001})),plain(ctx.serializeBoardCampaign(original,{userId:920001})));
  assert.deepEqual(plain(ctx.serializeBoardCampaign(projection.summaryCampaign(original),{userId:920001})),plain(ctx.serializeBoardCampaign(original,{userId:920001})));
 }
});
test('list has every checkpoint label without loading any world; open keeps the exact selected world',()=>{
 const text=JSON.stringify(data.result.listed);for(const marker of ['CURRENT-QA-ONLY','MANUAL-NOT-LOADED','BACKUP-NOT-LOADED','LEGACY-CURRENT','BRANCH-NOT-LOADED','MEMBER-NOT-LOADED'])assert.equal(text.includes(marker),false,marker);
 const modern=data.result.listed.find(r=>r.campaignId==='VQA1');assert.equal(modern.backups.length,5);assert.equal(modern.manualSave.revision,6);
 assert.deepEqual(data.result.opened.payload,data.fixtures[0].payload);
 const ctx=context();assert.deepEqual(plain(ctx.serializeBoardCampaign(data.result.opened,{userId:920001})),plain(ctx.serializeBoardCampaign(data.fixtures[0],{userId:920001})));
});
test('SQL identity and selected-record values remain bound parameters',()=>{
 assert.deepEqual(projection.listQuery(920001).values,['920001']);assert.ok(projection.listQuery(920001).text.includes("member->>'userId'=$1"));
 assert.deepEqual(projection.openQuery('VQA1').values,['VQA1']);assert.ok(projection.openQuery('VQA1').text.endsWith('campaign_id=$1 LIMIT 1'));
});
test('two first-ready requests share only the active list read and release it afterwards',async()=>{
 let calls=0,release;const wait=new Promise(r=>release=r);
 const ctx=context({listBoardCampaigns:async()=>{calls++;await wait;return data.result.listed;},boardCampaignPreferences:async()=>new Map(),boardCampaignAvatarProjection:async()=>new Map()});
 const a=ctx.boardCampaignsForIdentity({userId:920001}),b=ctx.boardCampaignsForIdentity({userId:920001});assert.equal(calls,1);release();const result=await Promise.all([a,b]);assert.deepEqual(plain(result[0]),plain(result[1]));assert.equal(ctx.boardCampaignListReads.size,0);
 await ctx.boardCampaignsForIdentity({userId:920001});assert.equal(calls,2);
});
test('different identity or recycle-view requests do not coalesce or bypass preferences',async()=>{
 let calls=0;const ctx=context({listBoardCampaigns:async()=>{calls++;return data.result.listed;},boardCampaignPreferences:async()=>new Map([['VQA1',{removedAt:4,visibilityRevision:1}]]),boardCampaignAvatarProjection:async()=>new Map()});
 const [visible,recycle,other]=await Promise.all([ctx.boardCampaignsForIdentity({userId:920001}),ctx.boardCampaignsForIdentity({userId:920001},true),ctx.boardCampaignsForIdentity({userId:920002})]);
 assert.equal(calls,3);assert.equal(visible.length,data.fixtures.length-1);assert.equal(recycle.length,data.fixtures.length);assert.equal(other.length,0);assert.equal(ctx.boardCampaignListReads.size,0);
});
test('a rejected shared list read leaves no poisoned promise or retained data',async()=>{
 let calls=0;const ctx=context({listBoardCampaigns:async()=>{calls++;if(calls===1)throw Error('query failed');return[];},boardCampaignPreferences:async()=>new Map(),boardCampaignAvatarProjection:async()=>new Map()});
 const result=await Promise.allSettled([ctx.boardCampaignsForIdentity({userId:920001}),ctx.boardCampaignsForIdentity({userId:920001})]);assert.equal(calls,1);assert.ok(result.every(r=>r.status==='rejected'));assert.equal(ctx.boardCampaignListReads.size,0);
 assert.deepEqual(plain(await ctx.boardCampaignsForIdentity({userId:920001})),[]);assert.equal(calls,2);
});
test('normal open uses the current-world SQL projection; backup and legacy branch explicitly retain full source reads',async()=>{
 let queries=0,full=0;const ctx=context({BOARD_DB_PERSISTENCE_ENABLED:true,waitForBoardPersistence:async()=>{},sanitizeBoardCampaignId:x=>String(x).toUpperCase(),pool:{query:async(text,values)=>{queries++;assert.equal(text,queries===1?projection.metadataQuery('VQA1').text:projection.openQuery('VQA1').text);assert.deepEqual(plain(values),['VQA1']);return{rows:[{payload:queries===1?data.result.listed.find(r=>r.campaignId==='VQA1'):data.result.opened}]};}},readBoardCampaign:async()=>{full++;return data.fixtures[0];}});
 assert.equal((await ctx.readBoardCampaignForOpen('vqa1')).payload.gameState.round,12);assert.equal(queries,2);
 await ctx.readBoardCampaignForOpen('VQA1',{backupRevision:2});await ctx.readBoardCampaignForOpen('VQA1',{legacyBranch:true});assert.equal(full,2);assert.equal(queries,2);
});
test('historical JavaScript schema coercion selects one current world without SQL casts',async()=>{
 for(const version of [2,'2','2.0','02','0x2',[2],[[2]]]){
  assert.equal(projection.openQuery('VQA1',version).text,projection.openQuery('VQA1',2).text);
  let queries=0;const row={...data.result.opened,schemaVersion:version};
  const ctx=context({BOARD_DB_PERSISTENCE_ENABLED:true,waitForBoardPersistence:async()=>{},sanitizeBoardCampaignId:x=>x,pool:{query:async()=>{queries++;return{rows:[{payload:queries===1?{...data.result.listed.find(r=>r.campaignId==='VQA1'),schemaVersion:version}:row}]};}}});
  assert.equal((await ctx.readBoardCampaignForOpen('VQA1')).payload.gameState.round,12);assert.equal(queries,2);
 }
 assert.notEqual(projection.openQuery('VQA1',1).text,projection.openQuery('VQA1',2).text);
});
test('a schema branch change between metadata and world reads fails without mixing worlds',async()=>{
 let queries=0;const ctx=context({BOARD_DB_PERSISTENCE_ENABLED:true,waitForBoardPersistence:async()=>{},sanitizeBoardCampaignId:x=>x,pool:{query:async()=>({rows:[{payload:++queries===1?data.result.opened:data.result.listed.find(r=>r.campaignId==='VQA2')}]})}});
 await assert.rejects(ctx.readBoardCampaignForOpen('VQA1'),/revision_conflict/);
});
test('projected open retains missing/invalid-record errors',async()=>{
 let rows=[];const ctx=context({BOARD_DB_PERSISTENCE_ENABLED:true,waitForBoardPersistence:async()=>{},sanitizeBoardCampaignId:x=>x,pool:{query:async()=>({rows})}});
 await assert.rejects(ctx.readBoardCampaignForOpen('VQA1'),e=>e.code==='ENOENT');rows=[{payload:{}}];await assert.rejects(ctx.readBoardCampaignForOpen('VQA1'),e=>e.code==='INVALID_CAMPAIGN');
});
