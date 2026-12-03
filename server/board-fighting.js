"use strict";
const fighting = require("../public/js/board_fighting_event");
const crypto = require("node:crypto");

const PARTY_CAPACITIES = Object.freeze({ 1: 4, 2: 8, 3: 16 });
function supportedPartyProtocol(value) {
  return Number.isInteger(value) && Object.hasOwn(PARTY_CAPACITIES, value);
}
function partyCapacity(protocol) {
  return supportedPartyProtocol(protocol) ? PARTY_CAPACITIES[protocol] : PARTY_CAPACITIES[1];
}

/** Dedicated commands own the competition; ordinary BOARD_GAME_STATE never
 * accepts client-authored results or competition rewards. Match reports remain
 * client engine observations, not an anti-cheat guarantee; two humans must agree.
 */
function createBoardFightingService({ rooms, io, stateSender, canDrivePlayer, isRoomHost, sanitizeRoomCode, resolveProvider, randomInt = crypto.randomInt }) {
  function roomFor(socket, message) {
    // roomCode routes the Board socket. A room-created command carries the
    // independent original-engine room in matchRoomCode, never this field.
    const code = sanitizeRoomCode(message.roomCode || socket.data?.boardRoomCode || "");
    const room = rooms.get(code);
    if (!room || !room.sockets.has(socket.id)) throw Object.assign(new Error("stale_socket"), { code: "stale_socket" });
    return room;
  }
  function supportedTournamentVersion(value, competitionVersion) {
    return Number.isInteger(value) && value >= 1 && value <= 4 ? value : competitionVersion === 2 ? 2 : 1;
  }
  function commandPayload(socket, room, message) {
    if (!Object.prototype.hasOwnProperty.call(message, "profile")) return message;
    const profile = message.profile, meta = room.sockets.get(socket.id);
    const authenticated = socket.data?.socialProfile || socket.data?.boardDevelopmentProfile;
    const userId = Number(authenticated?.userId || 0);
    if (!Number.isSafeInteger(userId) || userId <= 0) throw Object.assign(new Error("auth_required"), { code:"auth_required" });
    if (!profile || typeof profile !== "object" || Array.isArray(profile) || Number(profile.userId) !== userId
      || Number(meta?.userId) !== userId || !String(meta?.clientId || "").trim()
      || String(profile.clientId || "").trim() !== String(meta.clientId).trim()) throw Object.assign(new Error("stale_socket"), { code:"stale_socket" });
    // The Board auth middleware owns this transport field. It cannot select an
    // actor or enter the command fingerprint; all other fields remain strict.
    const command = { ...message };
    delete command.profile;
    return command;
  }
  function capabilities(room) {
    const game = room.gamePayload?.gameState;
    const humans = (game?.players || room.players || []).filter((p) => !fighting.isCpu(p));
    const providerVersions = new Set(), availablePlayerIds = [];
    for (const player of humans) {
      const capability = [...(room.fightingCapabilities || new Map()).values()].find((cap) => {
        const meta = room.sockets.get(cap.socketId);
        return meta && (room.partyProtocol !== 3 || meta.partyProtocol === 3) && cap.available && canDrivePlayer(player, room, meta, meta.clientId);
      });
      if (capability) { availablePlayerIds.push(String(player.id ?? player.userId)); providerVersions.add(capability.providerVersion); }
    }
    if (game && humans.length === 0) {
      for (const cap of (room.fightingCapabilities || new Map()).values()) {
        const meta = room.sockets.get(cap.socketId);
        if (meta && cap.available && isRoomHost(room, meta)) providerVersions.add(cap.providerVersion);
      }
    }
    const available = !!game && (game.players || []).length >= 1 && (game.players || []).length <= (room.mode === "foxy-party" ? partyCapacity(room.partyProtocol) : 4) && humans.length === availablePlayerIds.length && providerVersions.size === 1;
    const liveSockets = io?.sockets?.sockets;
    const operatorSockets = [...room.sockets.entries()].filter(([socketId, meta]) => (!liveSockets || liveSockets.get(socketId)?.connected === true)
      && ((game?.players || []).some((player) => canDrivePlayer(player, room, meta, meta.clientId)) || humans.length === 0 && isRoomHost(room, meta)));
    const competitionReady = available && operatorSockets.length > 0 && operatorSockets.every(([socketId]) => {
      const cap = room.fightingCapabilities?.get(socketId);
      return cap?.available === true && cap.competitionVersion === 2 && providerVersions.has(cap.providerVersion);
    });
    const tournamentVersions = operatorSockets.map(([socketId]) => {
      const cap = room.fightingCapabilities?.get(socketId);
      return cap?.available === true && providerVersions.has(cap.providerVersion)
        ? supportedTournamentVersion(cap.tournamentVersion, cap.competitionVersion) : 0;
    });
    const tournamentVersion = available && tournamentVersions.length > 0 ? Math.min(...tournamentVersions) : 0;
    return {
      protocol: 1, roomCode: room.roomCode,
      available,
      competitionVersion: available ? competitionReady ? 2 : 1 : 0,
      tournamentVersion,
      ...(room.mode === "foxy-party" && room.partyProtocol === 3 ? { partyProtocol: 3 } : {}),
      availablePlayerIds,
      providerVersion: providerVersions.size === 1 ? [...providerVersions][0] : "",
    };
  }
  function emitCapabilities(room) {
    const value = capabilities(room), key = JSON.stringify(value);
    if (room.fightingCapabilitiesKey === key) return value;
    room.fightingCapabilitiesKey = key;
    io.to(`board:${room.roomCode}`).emit("BOARD_FIGHTING_CAPABILITIES", value);
    return value;
  }
  function context(room, socket) {
    const game = room.gamePayload?.gameState, meta = room.sockets.get(socket.id) || {};
    const controlledPlayerIds = (game?.players || []).filter((p) => canDrivePlayer(p, room, meta, meta.clientId)).map((p) => String(p.id));
    const tournament = game?.activeFightingTournament;
    const source = (game?.players || [])[Number(game?.currentPlayerIndex || 0)];
    const sourceOnline = source && [...room.sockets.values()].some((m) => !fighting.isCpu(source) && canDrivePlayer(source, room, m, m.clientId));
    const host = isRoomHost(room, meta);
    return {
      controlledPlayerIds, isHost: host,
      canStart: !!source && canDrivePlayer(source, room, meta, meta.clientId),
      canResume: !!source && (canDrivePlayer(source, room, meta, meta.clientId) || host && (!sourceOnline || fighting.isCpu(source))),
      hasBattle: !!room.gamePayload?.battleState,
      providerAvailable: capabilities(room).available, competitionVersion: capabilities(room).competitionVersion,
      tournament, randomInt, quickCpuAuthority: "server",
    };
  }
  function envelope(room) {
    return { roomCode: room.roomCode, payload: room.gamePayload, version: Number(room.gameVersion || 0), sourceClientId: "board-fighting-authority", reason: "fighting-command" };
  }
  function handle(socket, message = {}, provider = null) {
    let room;
    try {
      if (Buffer.byteLength(JSON.stringify(message), "utf8") > 24 * 1024) return { ok: false, error: "fighting_command_too_large" };
      room = roomFor(socket, message);
      message = commandPayload(socket, room, message);
      if (message.type === "capability") {
        const version = String(message.providerVersion || "");
        if (version.length > 160) return { ok: false, error: "fighting_invalid_provider" };
        room.fightingCapabilities ||= new Map();
        room.fightingCapabilities.set(socket.id, { socketId: socket.id, available: message.available === true && message.protocol === 1 && version.length > 0, providerVersion: version, competitionVersion: message.competitionVersion === 2 ? 2 : 1, tournamentVersion: supportedTournamentVersion(message.tournamentVersion, message.competitionVersion) });
        return { ok: true, capabilities: emitCapabilities(room), version: Number(room.gameVersion || 0) };
      }
      if (!room.gamePayload?.gameState) return { ok: false, error: "fighting_game_not_started" };
      if (message.type === "room" && typeof message.matchRoomCode !== "string") return { ok: false, error: "fighting_invalid_room", ...envelope(room) };
      const ctx = context(room, socket), game = room.gamePayload.gameState;
      if (room.mode === "foxy-party") {
        if (game.mode !== "foxy-party" || !room.partyRoundId || game.partyRoundId !== room.partyRoundId || game.players.length > partyCapacity(room.partyProtocol)) {
          return { ok: false, error: "fighting_invalid_party_round", ...envelope(room) };
        }
        ctx.partyAuthority = true;
        ctx.partyProtocol = room.partyProtocol || 1;
      } else if (game.mode === "foxy-party") {
        return { ok: false, error: "fighting_invalid_party_round", ...envelope(room) };
      }
      if (provider) ctx.fighters = fighting.catalog(provider.fighters);
      if (message.type === "start") {
        const currentCapabilities = capabilities(room);
        if (currentCapabilities.tournamentVersion < 4) return { ok: false, error: "fighting_update_required" };
        if (message.providerVersion !== currentCapabilities.providerVersion) return { ok: false, error: "fighting_provider_mismatch" };
        const actor = game.players[Number(game.currentPlayerIndex || 0)];
        if (ctx.partyAuthority === true) {
          if (message.partyRoundId !== room.partyRoundId || !ctx.canStart ||
              Number(actor?.userId) !== Number(room.hostUserId) || Object.hasOwn(message, "tileId") ||
              Object.hasOwn(message, "briefingVersion")) {
            return { ok: false, error: "fighting_invalid_party_round", ...envelope(room) };
          }
        } else {
          const tile = (game.boardData?.seaTiles || []).find((t) => t.id === message.tileId);
          if (!tile || actor?.location?.kind !== "route" || String(actor.location.routeId) !== String(tile.routeId) || Number(actor.location.tileIndex) !== Number(tile.index)) return { ok: false, error: "fighting_not_on_event_tile" };
        }
        if (message.transport !== "online") return { ok: false, error: "fighting_invalid_transport" };
      }
      if (message.type === "quick-cpu") {
        const authorityRandomInt = ctx.randomInt;
        ctx.randomInt = (maximum) => {
          if (message.baseVersion !== Number(room.gameVersion || 0)) throw Object.assign(new Error("stale_version"), { code: "stale_version" });
          return authorityRandomInt(maximum);
        };
      }
      const outcome = fighting.apply(game, message, ctx);
      const currentVersion = Number(room.gameVersion || 0);
      if (!outcome.duplicate && message.baseVersion !== currentVersion) return { ok: false, error: "stale_version", ...envelope(room) };
      if (outcome.changed) {
        room.gamePayload = { ...room.gamePayload, gameState: outcome.game, boardUiEvent: null };
        room.gameVersion = currentVersion + 1;
        room.gameSourceClientId = "board-fighting-authority";
        room.gameUpdatedAt = Date.now(); room.updatedAt = Date.now();
        const packet = envelope(room);
        stateSender.broadcast(io, socket, packet);
        stateSender.send(socket, packet, { full: true });
      }
      return { ok: true, duplicate: !!outcome.duplicate, ...envelope(room) };
    } catch (error) {
      return { ok: false, error: String(error.code || error.message || "fighting_failed"), ...(room?.gamePayload ? envelope(room) : {}) };
    }
  }
  function attach(socket) {
    socket.on("BOARD_FIGHTING_ACTION", async (message = {}, callback) => {
      let provider = null;
      if (message.type === "start") {
        try {
          if (Buffer.byteLength(JSON.stringify(message), "utf8") > 24 * 1024) return callback?.({ ok: false, error: "fighting_command_too_large" });
          const room = roomFor(socket, message);
          commandPayload(socket, room, message);
          if (!room.gamePayload?.gameState) return callback?.({ ok: false, error: "fighting_game_not_started" });
          if (capabilities(room).tournamentVersion < 4) return callback?.({ ok: false, error: "fighting_update_required" });
        } catch (error) { return callback?.({ ok: false, error: String(error.code || error.message || "fighting_failed") }); }
        try {
          provider = await resolveProvider();
          if (provider?.available !== true || provider.version !== message.providerVersion || ![53, 56, 62, 114].includes(provider.fighters?.length)) return callback?.({ ok: false, error: "fighting_provider_unavailable" });
          if (provider.fighters.length === 114 && (provider.selfHost?.pack !== 'one-piexel-848d-bb205d4e8450fd64' || provider.selfHost.manifestSha256 !== '09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a')) return callback?.({ ok:false, error:'fighting_provider_unavailable' });
          if (provider.fighters.length === 56 && (provider.selfHost?.pack !== "one-piexel-848d-c401417ca10919ff"
              || provider.selfHost.manifestSha256 !== "3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa"))
            return callback?.({ ok: false, error: "fighting_provider_unavailable" });
          if (provider.fighters.length === 62 && !(provider.selfHost?.pack === "one-piexel-848d-05f818462466d60b"
              && provider.selfHost.manifestSha256 === "14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4"))
            return callback?.({ ok: false, error: "fighting_provider_unavailable" });
          fighting.catalog(provider.fighters);
        } catch (_) { return callback?.({ ok: false, error: "fighting_provider_unavailable" }); }
      }
      return callback?.(handle(socket, message, provider));
    });
    socket.on("disconnect", () => {
      for (const room of rooms.values()) if (room.fightingCapabilities?.delete(socket.id)) emitCapabilities(room);
    });
  }
  function permitsState(room, socket, nextPayload, reason) {
    const previous = room?.gamePayload?.gameState, next = nextPayload?.gameState;
    if (!previous || !next) return true;
    try {
      if (reason !== "load-save" && previous.activeFightingTournament && JSON.stringify(room.gamePayload.battleState || null) !== JSON.stringify(nextPayload.battleState || null)) return false;
      if (!fighting.permitsSnapshot(previous, next, String(reason || ""))) return false;
      if (reason === "fighting-resume" && previous.activeFightingTournament) return context(room, socket).canResume;
      return true;
    } catch (_) { return false; }
  }
  return { attach, handle, capabilities, emitCapabilities, permitsState, context };
}
module.exports = { createBoardFightingService, partyCapacity, supportedPartyProtocol };
