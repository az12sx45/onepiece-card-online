'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const path=require('node:path');
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../public/js/board_game.js'),'utf8');
const body=source.match(/function applyFoxyPartyPayload\(message\) \{[\s\S]*?\n\}/)?.[0];assert.ok(body);
function exercise(players,protocol){
 const game={mode:'foxy-party',partyRoundId:'safe-room',phase:'main',players:Array.from({length:players},(_,i)=>({id:''+i,userId:100+i}))};
 if(protocol!==undefined)game.partyProtocol=protocol;
 const state={},boardLan={version:0},fightingModule=()=>({});
 function clearBoardLanQueuedState(){}
 function resetBoardLanInitialRestoreTracking(){}
 function renderAll(){}
 const apply=eval('('+body+')');
 const ok=apply({version:7,payload:{gameState:game,battleState:null}});
 if(ok)assert.equal(state.gameState.players.length,players);
 return ok;
}
for(const [players,protocol,expected] of [[1,undefined,true],[8,2,true],[9,2,false],[9,3,true],[16,3,true],[17,3,false],[16,'3',false]])assert.equal(exercise(players,protocol),expected,players+'/'+protocol);
console.log('Seven native/desktop authoritative world intake cases PASS');
const readiness=source.match(/function fightingStartReady\(\) \{[\s\S]*?\n  \}/)?.[0];assert.ok(readiness);
function canStart(players,protocol,isParty){
 const state={gameState:{players:Array.from({length:players},()=>({})),partyProtocol:protocol}};
 const fightingModule=()=>({schemaVersion:4,capability:()=>({available:true,providerVersion:'fixture'})});
 const fightingBridge=()=>({}),isFoxyParty=()=>isParty,boardLan={enabled:true};
 const window={BOARD_FIGHTING_PROVIDER:{fighters:Array(53)}};
 const fightingRemoteCapabilities={available:true,providerVersion:'fixture',tournamentVersion:4};
 return eval('('+readiness+')')();
}
for(const [players,protocol,isParty,expected] of [[4,undefined,false,true],[5,undefined,false,false],[8,2,true,true],[9,2,true,false],[16,3,true,true],[17,3,true,false]])assert.equal(canStart(players,protocol,isParty),expected,players+'/'+protocol);
console.log('Six start readiness checks PASS');