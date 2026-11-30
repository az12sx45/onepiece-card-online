"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const records = require("../server/board-voyage-records");
// Exact released 84c58f4b module, retained as a compatibility oracle.
const previous = require("./fixtures/board-voyage-records-84c58f4b.cjs");

function fixed(fn){
  const now = Date.now, random = crypto.randomBytes;
  Date.now = () => 1796000000000;
  crypto.randomBytes = (size) => Buffer.alloc(size, 0x24);
  try { return fn(); } finally { Date.now = now; crypto.randomBytes = random; }
}
function world(round = 3){
  return { roomCode:"QA", gameState:{ boardData:{ tiles:[{ id:"sea-a", label:"合成海域" }] }, round,
    players:[{ userId:1, name:"甲", crew:[{ id:"one", nested:{ hp:7 } }] }, { userId:2, name:"乙", crew:[{ id:"two", nested:{ hp:8 } }] }],
    pending:{ type:"event", unknown:{ offered:["fight", "fight"] } } }, battleState:null, unknownWorld:{ durable:true } };
}
function members(){ return [{ key:"user-1", userId:1, seatIndex:0, extras:{ nested:[1] } }, { key:"user-2", userId:2, seatIndex:1 }]; }
function campaign(count = 5){
  let result = previous.create({ payload:world(), members:members(), name:"舊航海錄", campaignId:"QA_CAMPAIGN" });
  for(let i=0; i<count; i++) result = previous.save(result, world(10+i), { saveKind:"auto" });
  return result;
}
function identical(method, args){
  const expected = fixed(() => previous[method](...args()));
  const actual = fixed(() => records[method](...args()));
  assert.deepEqual(actual, expected);
  assert.equal(JSON.stringify(actual), JSON.stringify(expected), "serialized envelope field order and JSON values remain compatible");
  return actual;
}
function trace(fn){
  const parse = JSON.parse, frames = [];
  JSON.parse = (text, ...rest) => {
    const bytes = Buffer.byteLength(text);
    assert(bytes < 64 * 1024, "only small synthetic JSON is permitted");
    frames.push({ bytes, text });
    return parse(text, ...rest);
  };
  try { return { result:fixed(fn), frames }; } finally { JSON.parse = parse; }
}

test("public create preserves released outputs, options and JSON normalization", () => {
  for(const saveKind of ["manual", "auto", "archive"]){
    identical("create", () => {
      const payload = world(); payload.extra = { date:new Date("2020-01-02T00:00:00Z"), notFinite:NaN, omitted:undefined, array:[undefined, Infinity] };
      return [{ payload, members:members(), name:"  保留原世界  ", parentCampaignId:"OLD", sourceRevision:9, saveKind, campaignId:"FIXED" }];
    });
  }
});

test("public create isolates input payload and members from current world and checkpoint", () => fixed(() => {
  const payload = world(), seats = members();
  const result = records.create({ payload, members:seats });
  payload.gameState.players[0].crew[0].nested.hp = 99;
  seats[0].extras.nested.push(2);
  assert.equal(result.payload.gameState.players[0].crew[0].nested.hp, 7);
  assert.deepEqual(result.members[0].extras.nested, [1]);
  result.payload.gameState.players[0].crew[0].nested.hp = 11;
  assert.equal(result.manualSave.payload.gameState.players[0].crew[0].nested.hp, 7);
  result.manualSave.payload.gameState.players[1].crew[0].nested.hp = 33;
  assert.equal(result.payload.gameState.players[1].crew[0].nested.hp, 8);
}));

test("manual and auto save are byte-compatible for metadata, world, current and every retained checkpoint", () => {
  for(const saveKind of ["manual", "auto", "unexpected"]){
    identical("save", () => {
      const old = campaign();
      old.futureMetadata = { array:[undefined, NaN], at:new Date("2020-01-02T03:04:05Z"), omitted:undefined, preserved:null };
      Object.defineProperty(old, "__proto__", { value:{ unknownEnvelope:[1, 2] }, enumerable:true });
      old.backups[1].extra = { at:new Date("2021-01-01T00:00:00Z"), omitted:undefined, n:NaN };
      const payload = world(27); payload.more = { at:new Date("2022-01-01T00:00:00Z"), omitted:undefined, values:[undefined, Infinity] };
      return [old, payload, { name:"新航海錄", saveKind, mode:"gather" }];
    });
  }
});

test("missing, null, undefined and sparse histories keep their original JSON shapes", () => {
  for(const saveKind of ["manual", "auto"]){
    for(const backups of ["missing", "undefined", "null", "empty", "sparse"]){
      for(const manual of ["missing", "undefined", "null", "checkpoint"]){
        identical("save", () => {
          const old = campaign(1);
          if(backups === "missing") delete old.backups;
          else if(backups === "undefined") old.backups = undefined;
          else if(backups === "null") old.backups = null;
          else if(backups === "empty") old.backups = [];
          else old.backups = [old.backups[0], , undefined, null];
          if(manual === "missing") delete old.manualSave;
          else if(manual === "undefined") old.manualSave = undefined;
          else if(manual === "null") old.manualSave = null;
          return [old, world(28), { saveKind }];
        });
      }
    }
  }
});

test("manual retains all existing backups while auto keeps the new checkpoint and first four", () => fixed(() => {
  const old = campaign();
  old.backups.push({ revision:0, savedAt:"old", saveKind:"auto", payload:world(1), extra:"sixth backup" });
  const manual = records.save(old, world(31), { saveKind:"manual" });
  assert.equal(manual.backups.length, 6);
  assert.deepEqual(manual.backups, old.backups);
  const auto = records.save(old, world(32), { saveKind:"auto" });
  assert.equal(auto.backups.length, 5);
  assert.deepEqual(auto.backups.slice(1), old.backups.slice(0, 4));
  assert.deepEqual(auto.manualSave, old.manualSave);
  identical("save", () => [old, world(31), { saveKind:"manual" }]);
  identical("save", () => [old, world(32), { saveKind:"auto" }]);
}));

test("save preserves unknown metadata and independently owns every retained world", () => fixed(() => {
  const old = campaign(), payload = world(42);
  old.unknown = { retained:{ value:1 } };
  old.backups[2].payload = old.backups[0].payload;
  const saved = records.save(old, payload, { saveKind:"auto" });
  old.unknown.retained.value = 2;
  old.manualSave.payload.gameState.players[0].crew[0].nested.hp = 90;
  old.backups[0].payload.gameState.players[0].crew[0].nested.hp = 91;
  payload.gameState.players[0].crew[0].nested.hp = 92;
  assert.equal(saved.unknown.retained.value, 1);
  assert.equal(saved.manualSave.payload.gameState.players[0].crew[0].nested.hp, 7);
  assert.equal(saved.backups[1].payload.gameState.players[0].crew[0].nested.hp, 7);
  assert.equal(saved.payload.gameState.players[0].crew[0].nested.hp, 7);
  saved.backups[1].payload.gameState.players[0].crew[0].nested.hp = 13;
  assert.equal(saved.backups[3].payload.gameState.players[0].crew[0].nested.hp, 7);
  assert.equal(old.backups[0].payload.gameState.players[0].crew[0].nested.hp, 91);
  saved.payload.gameState.players[0].crew[0].nested.hp = 15;
  assert.equal(saved.backups[0].payload.gameState.players[0].crew[0].nested.hp, 7);
  saved.backups[0].payload.gameState.players[1].crew[0].nested.hp = 16;
  assert.equal(saved.payload.gameState.players[1].crew[0].nested.hp, 8);
}));

test("save skips discarded current/manual worlds and parses retained checkpoints individually", () => fixed(() => {
  const old = campaign(), payload = world(43);
  old.payload.discard = "DISCARDED_CURRENT";
  old.manualSave.payload.discard = "DISCARDED_MANUAL";
  const before = trace(() => previous.save(old, payload, { saveKind:"manual" }));
  const after = trace(() => records.save(old, payload, { saveKind:"manual" }));
  assert.deepEqual(after.result, before.result);
  assert(after.frames.every(frame => !frame.text.includes("DISCARDED_CURRENT") && !frame.text.includes("DISCARDED_MANUAL")));
  assert(Math.max(...after.frames.map(f => f.bytes)) < Math.max(...before.frames.map(f => f.bytes)));
  old.backups[4].payload.discard = "DISCARDED_OLDEST_AUTO";
  const auto = trace(() => records.save(old, payload, { saveKind:"auto" }));
  assert(auto.frames.every(frame => !frame.text.includes("DISCARDED_OLDEST_AUTO") && !frame.text.includes("DISCARDED_CURRENT")));
  assert(auto.frames.some(frame => frame.text.includes("DISCARDED_MANUAL")), "the retained manual world must be copied");
}));

test("copy is compatible for schema2, selected backups and non-finite numeric player ids", () => {
  for(const backupRevision of [undefined, 1, 4]){
    identical("copy", () => {
      const old = campaign();
      for(const payload of [old.payload, old.manualSave.payload, ...old.backups.map(b => b.payload)]){
        payload.gameState.players.push({ userId:"Infinity", crew:[] });
      }
      return [old, { userId:1 }, { backupRevision, name:"個人副本" }];
    });
  }
});

test("copy keeps legacy base worlds and explicit branches compatible", () => {
  for(const legacyBranch of [false, true]){
    identical("copy", () => [{ schemaVersion:1, campaignId:"LEGACY", revision:8, roomName:"舊世界", members:members(), basePayload:world(1), branchRecords:{ "user-1":{ payload:world(9) } } }, { userId:1 }, { legacyBranch }]);
  }
});

test("copy keeps source/history unchanged and its owned world independent from its checkpoint", () => fixed(() => {
  const old = campaign(), original = JSON.stringify(old), copied = records.copy(old, { userId:1 });
  assert.equal(JSON.stringify(old), original);
  assert.equal(copied.payload.gameState.players[0].isCPU, false);
  assert.equal(copied.payload.gameState.players[1].isCPU, true);
  assert.equal(copied.payload.gameState.players[1].proxyOwnerUserId, 2);
  copied.payload.gameState.players[0].crew[0].nested.hp = 44;
  assert.equal(copied.manualSave.payload.gameState.players[0].crew[0].nested.hp, 7);
  assert.equal(old.payload.gameState.players[0].crew[0].nested.hp, 7);
  old.members[0].extras.nested.push(3);
  assert.deepEqual(copied.members[0].extras.nested, [1]);
}));

test("copy eliminates only the redundant full payload clone, with unchanged output", () => fixed(() => {
  const old = campaign();
  const before = trace(() => previous.copy(old, { userId:1 }));
  const after = trace(() => records.copy(old, { userId:1 }));
  assert.deepEqual(after.result, before.result);
  assert.equal(after.frames.length, before.frames.length - 1);
  assert(after.frames.reduce((n, f) => n + f.bytes, 0) < before.frames.reduce((n, f) => n + f.bytes, 0));
}));

test("invalid or busy copy/save cases keep released errors and leave inputs intact", () => fixed(() => {
  for(const module of [previous, records]){
    assert.throws(() => module.save({ schemaVersion:1 }, world()), /legacy_copy_required/);
    assert.throws(() => module.save(campaign(), {}), /invalid_payload/);
    assert.throws(() => module.create({ payload:{}, members:members() }), /invalid_payload/);
    assert.throws(() => module.copy(campaign(), { userId:99 }), /not_campaign_member/);
    assert.throws(() => module.copy(campaign(), { userId:1 }, { backupRevision:999 }), /backup_not_found/);
    assert.throws(() => module.copy({ ...campaign(), payload:null }, { userId:1 }), /campaign_missing_save/);
    for(const type of ["trade", "spar", "battle"]){
      const old = campaign();
      if(type === "trade") old.payload.gameState.activeTrade = { id:"busy" };
      else if(type === "spar") old.payload.gameState.activeSpar = { id:"busy" };
      else old.payload.battleState = { isSparBattle:true };
      const before = JSON.stringify(old);
      assert.throws(() => module.copy(old, { userId:1 }), /copy_flow_busy/);
      assert.equal(JSON.stringify(old), before);
    }
  }
}));
