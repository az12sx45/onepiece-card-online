'use strict';
// Snapshot application releases authority asynchronously, after the render
// that disabled commands. Reconcile only when that authority changes; the
// original function remains the sole owner of every command's disabled flag.
exports.create=function(core,refs={}){
 let previous=null;
 return function reconcile(){
  const lan=core.boardLan,f=core.functions,game=core.state.gameState,player=f.currentPlayer();
  // A whole snapshot can arrive and release applying between two frames.
  // Also observe flow/modal locks: CPU automation reads the original die flag.
  // A saved battle can miss all initial retries while playback owns the screen.
  const actionLocked=!game||f.isGameActionLocked(),modalOpen=!!refs.modalBack?.classList.contains('open');
  let battleResume=null;
  const deferredResults=Array.isArray(player?.pendingCoopBattleResults)?player.pendingCoopBattleResults:[];
  if((player?.pendingBattle||game?.judicialRaid?.active||deferredResults.length)&&f.canPresentAutoResumeBattle(player)){
   const deferredResult=deferredResults.find(entry=>entry?.battle?.result==='win'&&f.isCoopBattle(entry.battle));
   if(deferredResult)battleResume=deferredResult.battle;
   else if(!player.pendingPostgameBossVoyage&&player.pendingIslandServiceChoice?.requiredEntry!==true&&f.canResumeBattle(player)){
    battleResume=player.pendingBattle||game.judicialRaid;
   }
  }
  const service=f.canPresentPendingIslandServiceChoice(player)?player.pendingIslandServiceChoice:null;
  const next=[game,lan.enabled,lan.connected,lan.awaitingInitialState,lan.applying,
   f.remoteBoardPlaybackBusy(),f.localPlayerIsLobbyHost(),player?.id,
   actionLocked,modalOpen,!!player?.pendingPostgameBossVoyage,
   player?.pendingIslandServiceChoice?.requiredEntry===true,service,battleResume];
  if(previous&&next.every((value,index)=>value===previous[index]))return false;
  const newGame=!previous||previous[0]!==game;
  const resumeBattle=battleResume&&(newGame||previous.at(-1)!==battleResume);
  const resumeService=service&&(newGame||previous.at(-2)!==service);
  previous=next;f.syncTurnActionButtons();
  if(resumeBattle)f.scheduleAutoResumeBattleForCurrentPlayer();
  if(resumeService)f.scheduleTurnStartIslandServiceChoiceForCurrentPlayer();
  return true;
 };
};
