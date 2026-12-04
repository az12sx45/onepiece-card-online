import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRosterArt} from '../public/board-fighting/roster-art.mjs';

function renderCase(run, contextAvailable=true) {
  const allocations=[], cleanups=new AbortController();
  const target={draws:[],drawImage(...args){this.draws.push(args);}};
  const scratchContext={draws:[],drawImage(...args){this.draws.push(args);},clearRect(){},fillRect(){}};
  const documentBefore=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    const canvas={getContext(){return contextAvailable?scratchContext:null;}};
    allocations.push(canvas);
    return canvas;
  }}});
  try {run(createRosterArt(cleanups.signal).drawTint,target,allocations,scratchContext,cleanups);}
  finally {
    cleanups.abort();
    if(documentBefore) Object.defineProperty(globalThis,'document',documentBefore);
    else delete globalThis.document;
  }
}

test('hit flashes copy only the requested frame, keep the offset, and release the shared buffer',()=>{
  renderCase((tint,target,allocations,ctx,cleanups)=>{
    const sheet={width:1024,height:6721},secondSheet={width:1024,height:790};
    tint(target,sheet,'red',52,302,48,52,-17,-32,true);
    tint(target,secondSheet,'white',24,12,20,30,-8,-19,false);
    assert.equal(allocations.length,1);
    assert.equal(allocations[0].width,48);
    assert.equal(allocations[0].height,52);
    assert.deepEqual(ctx.draws[1],[secondSheet,24,12,20,30,0,0,20,30]);
    assert.deepEqual(target.draws[0],[allocations[0],0,0,48,52,-17,-32,48,52]);
    assert.deepEqual(target.draws[1],[allocations[0],0,0,20,30,-8,-19,20,30]);
    cleanups.abort();
    assert.equal(allocations[0].width,0);
    assert.equal(allocations[0].height,0);
  });
});

test('a refused tint buffer preserves the actor and never double-paints partial flashes',()=>{
  renderCase((tint,target,allocations)=>{
    const sheet={width:1024,height:6721};
    tint(target,sheet,'white',1,3,10,12,5,6,true);
    tint(target,sheet,'red',1,3,10,12,5,6,false);
    assert.deepEqual(target.draws,[[sheet,1,3,10,12,5,6,10,12]]);
    assert.equal(allocations.length,1);
    assert.equal(allocations[0].width,0);
  },false);
});
