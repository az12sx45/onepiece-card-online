// server/index.js — 動態人數/無佔位 + 正確對齊 playerId + 開局即廣播 STATE
const path = require("path");
const fs = require("fs/promises");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { pool } = require("./db");
const { withDisplayNames } = require("./player-display");
const { stampCardResult } = require('./card-result-identity');
const cardVenueReady = require('./card_venue_ready');
const cardPresentationReady = require('./card_presentation_ready');
const cardSkillIntent = require('./card_skill_intent');
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { Chess } = require("chess.js");
const { createBoardStateSender } = require("./board-state-wire");
const { createBoardFightingService, partyCapacity, supportedPartyProtocol } = require("./board-fighting");
const { registerProviderRoutes, resolveProvider, getProviderSnapshot } = require("./board-fighting-provider");
const { createDesktopDistribution } = require("./desktop-distribution");
const {
  RELEASE_PATH: MARINEFORD_RELEASE_PATH,
  ENTRY_PATH: MARINEFORD_ENTRY_PATH,
  PROGRAM_FILES: MARINEFORD_PROGRAM_FILES,
  ASSET_BLOB_BASE_URL: MARINEFORD_BLOB_BASE,
  validateMarinefordRelease,
  validateMarinefordAssets
} = require("../desktop/marineford-release");
const { sanitizeProfileStats, PROFILE_STATS_SQL } = require("./board-art-collection");
const { updateProfileSocial } = require("./profile-social-stats");
const launcherProfileShop = require("./launcher-profile-shop");
const launcherLife = require("./launcher-life-store");
const launcherGuestbook = require("./launcher-guestbook");
const launcherProfileCommand = require('./launcher-profile-command');
const { createLauncherAnnouncements } = require('./launcher-announcements');
const { validateReleaseManifest: validateLauncherAnnouncementRelease } = require('../desktop/launcher-update-service');
const launcherAnnouncements = createLauncherAnnouncements({ verifyRelease: async kind => {
  if (kind !== 'launcher') return { ...(await verifyDesktopRuntimePackage(kind)), kind };
  const bytes = await fs.readFile(path.join(__dirname, '..', 'public', 'desktop', 'launcher-release-v1.json'));
  if (bytes.length > 64 * 1024) throw new Error('launcher_release_too_large');
  const release = validateLauncherAnnouncementRelease(JSON.parse(bytes.toString('utf8')), {
    currentVersion: '0.0.0',
    manifestUrl: new URL('https://onepiece-card-online.onrender.com/desktop/launcher-release-v1.json'),
    allowedArtifactOrigins: new Set(['https://game-assets.rihdi.tw'])
  });
  if (Date.parse(release.publishedAt) > Date.now()) throw new Error('launcher_release_not_published');
  return { ok: true, kind, version: release.version };
} });
const { completedChessMatch, recordCompletedChessMatch, sanitizeChessStatsPatch } = require("./chess-match-records");
const boardStateSender = createBoardStateSender();
const voyageRecords = require("./board-voyage-records");
const campaignProjection = require("./board-campaign-projection");
const {
  createInitialState,
  applyAction,
  getVisibleState,
  isRoundEnded,
  nextRound,
  _util,   // 新增
} = require("./engine.js");

const { cardById, tail } = _util;  // 再多拿 tail 來看尾數


const {
  pickCpuCardSmart,
  pickCpuTargetSmart,
  pickCpuDigitSmart,
} = require("./cpu.js");

console.log("[env] DATABASE_URL exists:", !!process.env.DATABASE_URL);


const app = express();
app.use(express.json({ limit: "30mb" }));
registerProviderRoutes(app);
const publicDir = path.join(__dirname, "..", "public");
const desktopDistribution = createDesktopDistribution({ publicDir });
app.use(desktopDistribution.middleware);
const portableAssetVersion = "20260831-portable-prefetch-v397";
const portableAssetManifestPath = "images/board/mobile/manifest-v397.json";
const immutableDeferredBoardAssets = new Set([
  "images/board/evolution_ui/evolution_portrait_frame_v1.webp",
  "images/board/item_reveal_ui/important_item_reveal_panel_frame.webp",
  "images/board/postgame_clue_ui/york_clue_playing_card_frame_v2.webp",
]);
app.get("/api/desktop-runtime-package/:gameId", desktopRuntimePackageEndpoint);
app.use(express.static(publicDir, {
  setHeaders(res, filePath) {
    const relativePath = path.relative(publicDir, filePath).replace(/\\/g, "/");
    if (relativePath === MARINEFORD_RELEASE_PATH) res.setHeader("Cache-Control", "no-store");
    const requestUrl = new URL(res.req.originalUrl || "/", "http://board.local");
    const isVersionedAsset = requestUrl.searchParams.get("v") === portableAssetVersion;
    const isPortableAsset = relativePath.startsWith("images/board/mobile/");
    const isDeferredAsset = immutableDeferredBoardAssets.has(relativePath);
    if (relativePath === portableAssetManifestPath || (isVersionedAsset && (isPortableAsset || isDeferredAsset))) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    }
  },
}));

/* =========================
 * Desktop runtime packages
 *  - The launcher may only trust a package after the catalog, manifest and
 *    every configured program file agree with the bytes deployed by Render.
 *  - Media remains content-addressed separately; this endpoint validates the
 *    executable/document portion of the package before the launcher uses it.
 * ========================= */
const DESKTOP_RUNTIME_PACKAGE_GAME_IDS = Object.freeze(["card", "board", "chess"]);
const DESKTOP_RUNTIME_PACKAGE_GAME_ID_SET = new Set([...DESKTOP_RUNTIME_PACKAGE_GAME_IDS, "marineford"]);
const DESKTOP_RUNTIME_PACKAGE_KINDS = Object.freeze([
  "document", "style", "script", "data", "wasm",
  "image", "audio", "video", "font",
]);
const DESKTOP_RUNTIME_PROGRAM_KINDS = new Set(["document", "style", "script", "data", "wasm"]);
const DESKTOP_RUNTIME_PACKAGE_HASH = /^[a-f0-9]{64}$/;
const DESKTOP_RUNTIME_PACKAGE_RELEASE = /^package-[a-f0-9]{16}$/;
const DESKTOP_RUNTIME_PACKAGE_MANIFEST = /^desktop\/manifests\/(card|board|chess)-package-[a-f0-9]{16}\.json$/;
const DESKTOP_RUNTIME_PACKAGE_RESERVED_SEGMENTS = new Set(["incoming", "backup", "backups", "private", "battle_chess"]);
const DESKTOP_RUNTIME_PACKAGE_EXTENSIONS = new Map([
  [".html", ["document", "text/html"]], [".css", ["style", "text/css"]],
  [".js", ["script", "text/javascript"]], [".mjs", ["script", "text/javascript"]],
  [".json", ["data", "application/json"]], [".webmanifest", ["data", "application/manifest+json"]],
  [".txt", ["data", "text/plain"]], [".md", ["data", "text/markdown"]],
  [".wasm", ["wasm", "application/wasm"]],
  [".png", ["image", "image/png"]], [".jpg", ["image", "image/jpeg"]],
  [".jpeg", ["image", "image/jpeg"]], [".jfif", ["image", "image/jpeg"]],
  [".webp", ["image", "image/webp"]], [".gif", ["image", "image/gif"]],
  [".svg", ["image", "image/svg+xml"]], [".avif", ["image", "image/avif"]],
  [".mp3", ["audio", "audio/mpeg"]], [".wav", ["audio", "audio/wav"]],
  [".ogg", ["audio", "audio/ogg"]], [".m4a", ["audio", "audio/mp4"]],
  [".aac", ["audio", "audio/aac"]], [".flac", ["audio", "audio/flac"]],
  [".mp4", ["video", "video/mp4"]], [".webm", ["video", "video/webm"]],
  [".mov", ["video", "video/quicktime"]], [".m4v", ["video", "video/x-m4v"]],
  [".woff", ["font", "font/woff"]], [".woff2", ["font", "font/woff2"]],
  [".ttf", ["font", "font/ttf"]], [".otf", ["font", "font/otf"]],
]);
const DESKTOP_RUNTIME_PACKAGE_CATALOG_PATH = path.join(publicDir, "desktop", "catalog-v3.json");
const DESKTOP_RUNTIME_PACKAGE_CONFIG_PATH = path.join(__dirname, "..", "config", "desktop-program-packages-v1.json");
const DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT = 16 * 1024 * 1024;
const DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT = 512 * 1024;
const DESKTOP_RUNTIME_PACKAGE_PROGRAM_LIMIT = 128 * 1024 * 1024;
const DESKTOP_RUNTIME_PACKAGE_PROGRAM_TOTAL_LIMIT = 256 * 1024 * 1024;
const desktopRuntimePackageCache = new Map();

function desktopRuntimePackageError(code){
  const error = new Error(code);
  error.code = code;
  return error;
}

function desktopRuntimePackagePlainObject(value){
  if(!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function desktopRuntimePackageSha256(value){
  return crypto.createHash("sha256").update(value).digest("hex");
}

function desktopRuntimePackagePath(value){
  if(typeof value !== "string" || !value || value.length > 1024 || value !== value.normalize("NFC")) return null;
  if(value.includes("\\") || value.includes("\0") || path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) return null;
  if(path.posix.normalize(value) !== value) return null;
  const parts = value.split("/");
  if(parts.some((part) => !part || part === "." || part === "..")) return null;
  if(parts.map((part) => part.toLowerCase()).some((part) => DESKTOP_RUNTIME_PACKAGE_RESERVED_SEGMENTS.has(part))) return null;
  const type = DESKTOP_RUNTIME_PACKAGE_EXTENSIONS.get(path.posix.extname(value).toLowerCase());
  return type ? { path:value, kind:type[0], mime:type[1] } : null;
}

function desktopRuntimePackagePublicFile(logicalPath){
  const valid = desktopRuntimePackagePath(logicalPath);
  if(!valid) throw desktopRuntimePackageError("desktop_runtime_path_invalid");
  const absolutePath = path.resolve(publicDir, ...logicalPath.split("/"));
  const relation = path.relative(publicDir, absolutePath);
  if(!relation || relation === ".." || relation.startsWith(`..${path.sep}`) || path.isAbsolute(relation)) {
    throw desktopRuntimePackageError("desktop_runtime_path_invalid");
  }
  return { ...valid, absolutePath };
}

function desktopRuntimePackageStatKey(stat){
  return `${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
}

async function desktopRuntimePackageFileStat(filePath, maximumBytes){
  let stat;
  try { stat = await fs.lstat(filePath); }
  catch (_) { throw desktopRuntimePackageError("desktop_runtime_file_missing"); }
  if(!stat.isFile() || stat.size < 1 || stat.size > maximumBytes) {
    throw desktopRuntimePackageError("desktop_runtime_file_invalid");
  }
  return stat;
}

async function desktopRuntimePackageStableRead(filePath, expectedStat, maximumBytes){
  let bytes;
  try { bytes = await fs.readFile(filePath); }
  catch (_) { throw desktopRuntimePackageError("desktop_runtime_file_unreadable"); }
  if(!Buffer.isBuffer(bytes) || bytes.length !== expectedStat.size || bytes.length < 1 || bytes.length > maximumBytes) {
    throw desktopRuntimePackageError("desktop_runtime_file_changed");
  }
  const finalStat = await desktopRuntimePackageFileStat(filePath, maximumBytes);
  if(desktopRuntimePackageStatKey(finalStat) !== desktopRuntimePackageStatKey(expectedStat)) {
    throw desktopRuntimePackageError("desktop_runtime_file_changed");
  }
  return bytes;
}

function desktopRuntimePackageJson(bytes, code){
  try { return JSON.parse(bytes.toString("utf8")); }
  catch (_) { throw desktopRuntimePackageError(code); }
}

function desktopRuntimePackageHttpsBase(value){
  if(typeof value !== "string" || !value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password && !parsed.search && !parsed.hash
      && parsed.pathname !== "/" && !parsed.pathname.endsWith("/") && `${parsed.origin}${parsed.pathname}` === value;
  } catch (_) {
    return false;
  }
}

function validateDesktopRuntimePackageConfig(config){
  if(!desktopRuntimePackagePlainObject(config) || Object.keys(config).join(",") !== "schema,legacyBaseline,games"
    || config.schema !== 1 || !desktopRuntimePackagePlainObject(config.games)) {
    throw desktopRuntimePackageError("desktop_runtime_config_invalid");
  }
  if(Object.keys(config.games).join(",") !== DESKTOP_RUNTIME_PACKAGE_GAME_IDS.join(",")) {
    throw desktopRuntimePackageError("desktop_runtime_config_invalid");
  }
  const games = Object.create(null);
  for(const gameId of DESKTOP_RUNTIME_PACKAGE_GAME_IDS){
    const game = config.games[gameId];
    const entry = desktopRuntimePackagePath(game?.entryPath);
    if(!desktopRuntimePackagePlainObject(game) || Object.keys(game).join(",") !== "entryPath,programFiles"
      || !entry || entry.kind !== "document"
      || !Array.isArray(game.programFiles) || game.programFiles.length < 1 || game.programFiles.length > 500) {
      throw desktopRuntimePackageError("desktop_runtime_config_invalid");
    }
    let previous = "";
    const folded = new Set();
    const programFiles = [];
    for(const logicalPath of game.programFiles){
      const valid = desktopRuntimePackagePath(logicalPath);
      const key = String(logicalPath || "").normalize("NFC").toLowerCase();
      if(!valid || (previous && previous >= valid.path) || folded.has(key)) {
        throw desktopRuntimePackageError("desktop_runtime_config_invalid");
      }
      previous = valid.path;
      folded.add(key);
      programFiles.push(valid.path);
    }
    if(!folded.has(entry.path.toLowerCase())) throw desktopRuntimePackageError("desktop_runtime_config_invalid");
    games[gameId] = { entryPath:entry.path, programFiles };
  }
  return games;
}

function validateDesktopRuntimePackageCatalog(catalog){
  if(!desktopRuntimePackagePlainObject(catalog)
    || Object.keys(catalog).join(",") !== "schema,createdAt,assetBlobBaseUrl,sourceTrees,games"
    || catalog.schema !== 3 || typeof catalog.createdAt !== "string" || Number.isNaN(Date.parse(catalog.createdAt))
    || !desktopRuntimePackagePlainObject(catalog.sourceTrees)
    || Object.keys(catalog.sourceTrees).join(",") !== "images,audio,videos,fonts"
    || Object.values(catalog.sourceTrees).some((tree) => typeof tree !== "string" || !/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(tree))
    || !desktopRuntimePackageHttpsBase(catalog.assetBlobBaseUrl)
    || !desktopRuntimePackagePlainObject(catalog.games)
    || Object.keys(catalog.games).join(",") !== DESKTOP_RUNTIME_PACKAGE_GAME_IDS.join(",")) {
    throw desktopRuntimePackageError("desktop_runtime_catalog_invalid");
  }
  const games = Object.create(null);
  for(const gameId of DESKTOP_RUNTIME_PACKAGE_GAME_IDS){
    const record = catalog.games[gameId];
    const match = String(record?.manifestPath || "").match(DESKTOP_RUNTIME_PACKAGE_MANIFEST);
    const entry = desktopRuntimePackagePath(record?.entryPath);
    if(!desktopRuntimePackagePlainObject(record)
      || Object.keys(record).join(",") !== "releaseId,manifestPath,manifestSha256,entryPath,totalFiles,totalBytes"
      || !DESKTOP_RUNTIME_PACKAGE_RELEASE.test(String(record.releaseId || ""))
      || !match || match[1] !== gameId || !DESKTOP_RUNTIME_PACKAGE_HASH.test(String(record.manifestSha256 || ""))
      || !entry || entry.kind !== "document" || !Number.isSafeInteger(record.totalFiles) || record.totalFiles < 1
      || record.totalFiles > 20000 || !Number.isSafeInteger(record.totalBytes) || record.totalBytes < 1
      || record.manifestPath !== `desktop/manifests/${gameId}-${record.releaseId}.json`) {
      throw desktopRuntimePackageError("desktop_runtime_catalog_invalid");
    }
    games[gameId] = {
      releaseId:record.releaseId,
      manifestPath:record.manifestPath,
      manifestSha256:record.manifestSha256,
      entryPath:entry.path,
      totalFiles:record.totalFiles,
      totalBytes:record.totalBytes,
    };
  }
  return games;
}

function validateDesktopRuntimePackageManifest(manifest, gameId, catalogRecord, gameConfig){
  if(!desktopRuntimePackagePlainObject(manifest)
    || Object.keys(manifest).join(",") !== "schema,gameId,releaseId,createdAt,entryPath,assetSetSha256,totalFiles,totalBytes,byKind,assets"
    || manifest.schema !== 3 || manifest.gameId !== gameId
    || manifest.releaseId !== catalogRecord.releaseId || manifest.entryPath !== catalogRecord.entryPath
    || manifest.entryPath !== gameConfig.entryPath || !Array.isArray(manifest.assets)
    || manifest.assets.length < 1 || manifest.assets.length > 20000
    || typeof manifest.createdAt !== "string" || Number.isNaN(Date.parse(manifest.createdAt))
    || !DESKTOP_RUNTIME_PACKAGE_HASH.test(String(manifest.assetSetSha256 || ""))) {
    throw desktopRuntimePackageError("desktop_runtime_manifest_identity_invalid");
  }
  const assets = new Map();
  const folded = new Set();
  const totals = Object.fromEntries(DESKTOP_RUNTIME_PACKAGE_KINDS.map((kind) => [kind, { files:0, bytes:0 }]));
  let previous = "";
  let totalBytes = 0;
  for(const record of manifest.assets){
    const valid = desktopRuntimePackagePath(record?.path);
    const key = String(record?.path || "").normalize("NFC").toLowerCase();
    if(!desktopRuntimePackagePlainObject(record) || Object.keys(record).join(",") !== "path,kind,mime,size,sha256"
      || !valid || record.kind !== valid.kind || record.mime !== valid.mime
      || !Number.isSafeInteger(record.size) || record.size < 1 || !DESKTOP_RUNTIME_PACKAGE_HASH.test(String(record.sha256 || ""))
      || (previous && previous >= valid.path) || folded.has(key)) {
      throw desktopRuntimePackageError("desktop_runtime_manifest_asset_invalid");
    }
    previous = valid.path;
    folded.add(key);
    totalBytes += record.size;
    if(!Number.isSafeInteger(totalBytes)) throw desktopRuntimePackageError("desktop_runtime_manifest_totals_invalid");
    totals[record.kind].files += 1;
    totals[record.kind].bytes += record.size;
    assets.set(record.path, record);
  }
  if(manifest.assetSetSha256 !== desktopRuntimePackageSha256(JSON.stringify(manifest.assets))
    || manifest.releaseId !== `package-${manifest.assetSetSha256.slice(0, 16)}`
    || manifest.totalFiles !== manifest.assets.length || manifest.totalFiles !== catalogRecord.totalFiles
    || manifest.totalBytes !== totalBytes || manifest.totalBytes !== catalogRecord.totalBytes
    || !desktopRuntimePackagePlainObject(manifest.byKind)
    || Object.keys(manifest.byKind).join(",") !== DESKTOP_RUNTIME_PACKAGE_KINDS.join(",")) {
    throw desktopRuntimePackageError("desktop_runtime_manifest_totals_invalid");
  }
  for(const kind of DESKTOP_RUNTIME_PACKAGE_KINDS){
    const actual = manifest.byKind[kind];
    const expected = totals[kind];
    if(!desktopRuntimePackagePlainObject(actual) || actual.files !== expected.files || actual.bytes !== expected.bytes) {
      throw desktopRuntimePackageError("desktop_runtime_manifest_totals_invalid");
    }
  }
  const configured = new Set(gameConfig.programFiles);
  for(const record of manifest.assets){
    if(DESKTOP_RUNTIME_PROGRAM_KINDS.has(record.kind) && !configured.has(record.path)) {
      throw desktopRuntimePackageError("desktop_runtime_manifest_program_set_invalid");
    }
  }
  for(const logicalPath of gameConfig.programFiles){
    if(!assets.has(logicalPath)) throw desktopRuntimePackageError("desktop_runtime_manifest_program_missing");
  }
  if (gameId === "marineford") validateMarinefordAssets([...assets.values()]);
  return assets;
}

async function desktopRuntimePackageMetadata(gameId){
  if (gameId === "marineford") {
    const pointerPath = path.join(publicDir, MARINEFORD_RELEASE_PATH);
    const pointerStat = await desktopRuntimePackageFileStat(pointerPath, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT);
    const pointerBytes = await desktopRuntimePackageStableRead(pointerPath, pointerStat, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT);
    const pointer = desktopRuntimePackageJson(pointerBytes, "marineford_release_invalid");
    return {
      catalogRecord: validateMarinefordRelease(pointer),
      gameConfig: { entryPath: MARINEFORD_ENTRY_PATH, programFiles: MARINEFORD_PROGRAM_FILES },
      metadata: { marineford: [desktopRuntimePackageSha256(pointerBytes), desktopRuntimePackageStatKey(pointerStat)] }
    };
  }
  const catalogStat = await desktopRuntimePackageFileStat(DESKTOP_RUNTIME_PACKAGE_CATALOG_PATH, DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT);
  const configStat = await desktopRuntimePackageFileStat(DESKTOP_RUNTIME_PACKAGE_CONFIG_PATH, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT);
  const [catalogBytes, configBytes] = await Promise.all([
    desktopRuntimePackageStableRead(DESKTOP_RUNTIME_PACKAGE_CATALOG_PATH, catalogStat, DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT),
    desktopRuntimePackageStableRead(DESKTOP_RUNTIME_PACKAGE_CONFIG_PATH, configStat, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT),
  ]);
  const catalog = validateDesktopRuntimePackageCatalog(desktopRuntimePackageJson(catalogBytes, "desktop_runtime_catalog_invalid"));
  const config = validateDesktopRuntimePackageConfig(desktopRuntimePackageJson(configBytes, "desktop_runtime_config_invalid"));
  return {
    catalogRecord: catalog[gameId],
    gameConfig: config[gameId],
    metadata: {
      catalog: [desktopRuntimePackageSha256(catalogBytes), desktopRuntimePackageStatKey(catalogStat)],
      config: [desktopRuntimePackageSha256(configBytes), desktopRuntimePackageStatKey(configStat)]
    }
  };
}

async function prepareDesktopRuntimePackageVerification(gameId){
  const { catalogRecord, gameConfig, metadata } = await desktopRuntimePackageMetadata(gameId);
  const manifestFile = desktopRuntimePackagePublicFile(catalogRecord.manifestPath);
  const manifestStat = await desktopRuntimePackageFileStat(manifestFile.absolutePath, DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT);
  const programFiles = [];
  let programBytes = 0;
  for(const logicalPath of gameConfig.programFiles){
    const file = desktopRuntimePackagePublicFile(logicalPath);
    const stat = await desktopRuntimePackageFileStat(file.absolutePath, DESKTOP_RUNTIME_PACKAGE_PROGRAM_LIMIT);
    programBytes += stat.size;
    if(!Number.isSafeInteger(programBytes) || programBytes > DESKTOP_RUNTIME_PACKAGE_PROGRAM_TOTAL_LIMIT) {
      throw desktopRuntimePackageError("desktop_runtime_program_total_invalid");
    }
    programFiles.push({ ...file, stat });
  }
  const key = desktopRuntimePackageSha256(JSON.stringify({
    ...metadata,
    manifest:[catalogRecord.manifestPath, desktopRuntimePackageStatKey(manifestStat)],
    programs:programFiles.map((file) => [file.path, desktopRuntimePackageStatKey(file.stat)]),
  }));
  return { key, catalogRecord, gameConfig, manifestFile, manifestStat, programFiles };
}

async function verifyDesktopRuntimePackage(gameId){
  const prepared = await prepareDesktopRuntimePackageVerification(gameId);
  const cached = desktopRuntimePackageCache.get(gameId);
  if(cached?.key === prepared.key) return cached.promise;
  const pending = (async () => {
    const manifestBytes = await desktopRuntimePackageStableRead(
      prepared.manifestFile.absolutePath,
      prepared.manifestStat,
      DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT
    );
    if(desktopRuntimePackageSha256(manifestBytes) !== prepared.catalogRecord.manifestSha256) {
      throw desktopRuntimePackageError("desktop_runtime_manifest_digest_mismatch");
    }
    const manifest = desktopRuntimePackageJson(manifestBytes, "desktop_runtime_manifest_invalid");
    const assets = validateDesktopRuntimePackageManifest(
      manifest,
      gameId,
      prepared.catalogRecord,
      prepared.gameConfig
    );
    for(const file of prepared.programFiles){
      const bytes = await desktopRuntimePackageStableRead(file.absolutePath, file.stat, DESKTOP_RUNTIME_PACKAGE_PROGRAM_LIMIT);
      const record = assets.get(file.path);
      if(!record || record.size !== bytes.length || record.sha256 !== desktopRuntimePackageSha256(bytes)) {
        throw desktopRuntimePackageError("desktop_runtime_program_digest_mismatch");
      }
    }
    return Object.freeze({
      ok:true,
      schema:1,
      gameId,
      releaseId:prepared.catalogRecord.releaseId,
      manifestSha256:prepared.catalogRecord.manifestSha256,
      entryPath:prepared.catalogRecord.entryPath,
    });
  })();
  const cacheEntry = { key:prepared.key, promise:pending };
  desktopRuntimePackageCache.set(gameId, cacheEntry);
  try { return await pending; }
  catch (error) {
    if(desktopRuntimePackageCache.get(gameId) === cacheEntry) desktopRuntimePackageCache.delete(gameId);
    throw error;
  }
}

async function verifyRequestedMarinefordPackage(query) {
  const releaseId = query.releaseId;
  const manifestSha256 = query.manifestSha256;
  if (typeof releaseId !== "string" || !DESKTOP_RUNTIME_PACKAGE_RELEASE.test(releaseId) ||
      typeof manifestSha256 !== "string" || !DESKTOP_RUNTIME_PACKAGE_HASH.test(manifestSha256)) {
    throw desktopRuntimePackageError("marineford_requested_package_invalid");
  }
  const { catalogRecord: current, gameConfig } = await desktopRuntimePackageMetadata("marineford");
  if (releaseId === current.releaseId) {
    if (manifestSha256 !== current.manifestSha256) {
      throw desktopRuntimePackageError("marineford_requested_digest_mismatch");
    }
    return verifyDesktopRuntimePackage("marineford");
  }

  // Previous program bytes require explicit approval for this server protocol.
  const configPath = path.join(__dirname, "..", "config", "marineford-compatible-packages-v1.json");
  const configStat = await desktopRuntimePackageFileStat(configPath, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT);
  const configBytes = await desktopRuntimePackageStableRead(configPath, configStat, DESKTOP_RUNTIME_PACKAGE_CONFIG_LIMIT);
  const config = desktopRuntimePackageJson(configBytes, "marineford_compatibility_invalid");
  if (!desktopRuntimePackagePlainObject(config) || config.schema !== 1 ||
      config.gameId !== "marineford" || config.protocol !== 1 ||
      typeof config.updatedAt !== "string" || Number.isNaN(Date.parse(config.updatedAt)) ||
      !Array.isArray(config.packages) || config.packages.length > 4) {
    throw desktopRuntimePackageError("marineford_compatibility_invalid");
  }
  const seen = new Set();
  const approved = config.packages.map(record => {
    const entry = validateMarinefordRelease({
      ...record, schema: 1, gameId: "marineford",
      createdAt: config.updatedAt, assetBlobBaseUrl: MARINEFORD_BLOB_BASE
    });
    if (seen.has(entry.releaseId)) throw desktopRuntimePackageError("marineford_compatibility_invalid");
    seen.add(entry.releaseId);
    return entry;
  }).find(record => record.releaseId === releaseId && record.manifestSha256 === manifestSha256);
  if (!approved) throw desktopRuntimePackageError("marineford_package_incompatible");
  const manifestFile = desktopRuntimePackagePublicFile(approved.manifestPath);
  const manifestStat = await desktopRuntimePackageFileStat(manifestFile.absolutePath, DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT);
  const bytes = await desktopRuntimePackageStableRead(manifestFile.absolutePath, manifestStat, DESKTOP_RUNTIME_PACKAGE_METADATA_LIMIT);
  if (desktopRuntimePackageSha256(bytes) !== approved.manifestSha256) {
    throw desktopRuntimePackageError("desktop_runtime_manifest_digest_mismatch");
  }
  validateDesktopRuntimePackageManifest(
    desktopRuntimePackageJson(bytes, "desktop_runtime_manifest_invalid"),
    "marineford", approved, gameConfig
  );
  return Object.freeze({
    ok: true, schema: 1, gameId: "marineford",
    releaseId: approved.releaseId, manifestSha256: approved.manifestSha256,
    entryPath: approved.entryPath
  });
}

async function desktopRuntimePackageEndpoint(req, res){
  res.setHeader("Cache-Control", "no-store");
  const gameId = String(req.params.gameId || "");
  if(!DESKTOP_RUNTIME_PACKAGE_GAME_ID_SET.has(gameId)) {
    return res.status(404).json({ ok:false, error:"unknown_game" });
  }
  try {
    if (gameId === "marineford" &&
        (req.query.releaseId !== undefined || req.query.manifestSha256 !== undefined)) {
      return res.json(await verifyRequestedMarinefordPackage(req.query));
    }
    return res.json(await verifyDesktopRuntimePackage(gameId));
  } catch (error) {
    console.warn(`[desktop-runtime-package] ${gameId} ${String(error?.code || "verification_failed")}`);
    return res.status(503).json({ ok:false, error:"desktop_runtime_package_unavailable" });
  }
}

// Chess media stays in the existing desktop CAS. Local public files win above;
// only static misses in this namespace may redirect to a verified blob hash.
const CHESS_ASSET_PREFIX = "images/chess/assets/";
const CHESS_BLOB_BASE_URL = "https://game-assets.rihdi.tw/desktop/blobs/sha256";
let chessAssetRedirectCache = null;

function validChessAssetPath(value){
  if(typeof value !== "string" || !value.startsWith(CHESS_ASSET_PREFIX) || value.length > 1024) return false;
  if(/[\\%?#\x00-\x1f\x7f]/.test(value)) return false;
  return value.split("/").every((segment) => segment && segment !== "." && segment !== "..");
}

function verifyChessAssetManifest(catalog, manifestBytes){
  const entry = catalog?.games?.chess;
  if(catalog?.schema !== 2 || !entry || entry.available === false) throw new Error("chess_catalog_unavailable");
  if(!/^desktop\/manifests\/chess-[a-zA-Z0-9._-]+\.json$/.test(entry.manifestPath || "")) throw new Error("chess_manifest_path_invalid");
  if(!/^[a-f0-9]{64}$/.test(entry.manifestSha256 || "")) throw new Error("chess_manifest_digest_invalid");
  if(!/^[a-zA-Z0-9._-]{1,120}$/.test(entry.releaseId || "")) throw new Error("chess_release_invalid");
  if(!Number.isSafeInteger(entry.totalFiles) || entry.totalFiles < 1 || entry.totalFiles > 20000
    || !Number.isSafeInteger(entry.totalBytes) || entry.totalBytes < 1) throw new Error("chess_totals_invalid");
  if(!manifestBytes) return entry;
  const digest = crypto.createHash("sha256").update(manifestBytes).digest("hex");
  if(digest !== entry.manifestSha256) throw new Error("chess_manifest_digest_mismatch");
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  if(manifest.schema !== 1 || manifest.gameId !== "chess" || manifest.releaseId !== entry.releaseId
    || manifest.totalFiles !== entry.totalFiles || manifest.totalBytes !== entry.totalBytes
    || !Array.isArray(manifest.assets) || manifest.assets.length !== entry.totalFiles) throw new Error("chess_manifest_shape_invalid");
  const redirects = new Map();
  const totals = Object.fromEntries(["image", "audio", "video", "font"].map((kind) => [kind, { files:0, bytes:0 }]));
  let totalBytes = 0;
  for(const asset of manifest.assets){
    if(!validChessAssetPath(asset?.path) || redirects.has(asset.path)
      || !/^[a-f0-9]{64}$/.test(asset.sha256 || "")
      || !Object.hasOwn(totals, asset.kind) || typeof asset.mime !== "string"
      || !/^[a-z0-9.+-]+\/[a-zA-Z0-9.+-]+$/.test(asset.mime)
      || !Number.isSafeInteger(asset.size) || asset.size <= 0) throw new Error("chess_asset_record_invalid");
    redirects.set(asset.path, `${CHESS_BLOB_BASE_URL}/${asset.sha256.slice(0, 2)}/${asset.sha256}`);
    totalBytes += asset.size;
    totals[asset.kind].files += 1;
    totals[asset.kind].bytes += asset.size;
  }
  if(!Number.isSafeInteger(totalBytes) || totalBytes !== entry.totalBytes) throw new Error("chess_asset_total_mismatch");
  if(!manifest.byKind || Object.keys(manifest.byKind).some((kind) => !Object.hasOwn(totals, kind))) throw new Error("chess_kind_invalid");
  for(const [kind, expected] of Object.entries(totals)){
    if(manifest.byKind[kind]?.files !== expected.files || manifest.byKind[kind]?.bytes !== expected.bytes) throw new Error("chess_kind_total_mismatch");
  }
  return redirects;
}

async function readBoundedChessMetadata(filePath, maxBytes){
  const stat = await fs.lstat(filePath);
  if(!stat.isFile() || stat.size < 1 || stat.size > maxBytes) throw new Error("chess_metadata_size_invalid");
  const bytes = await fs.readFile(filePath);
  if(bytes.length !== stat.size || bytes.length > maxBytes) throw new Error("chess_metadata_changed");
  return bytes;
}

async function loadChessAssetRedirects(){
  const catalogBytes = await readBoundedChessMetadata(path.join(publicDir, "desktop", "catalog-v2.json"), 1024 * 1024);
  const catalog = JSON.parse(catalogBytes.toString("utf8"));
  const entry = verifyChessAssetManifest(catalog);
  const manifestPath = path.join(publicDir, ...entry.manifestPath.split("/"));
  const stat = await fs.lstat(manifestPath);
  if(!stat.isFile() || stat.size < 1 || stat.size > 16 * 1024 * 1024) throw new Error("chess_metadata_size_invalid");
  const key = `${crypto.createHash("sha256").update(catalogBytes).digest("hex")}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
  if(chessAssetRedirectCache?.key === key) return chessAssetRedirectCache.promise;
  const cache = { key, promise:null };
  cache.promise = readBoundedChessMetadata(manifestPath, 16 * 1024 * 1024)
    .then((bytes) => verifyChessAssetManifest(catalog, bytes))
    .catch((error) => { if(chessAssetRedirectCache === cache) chessAssetRedirectCache = null; throw error; });
  chessAssetRedirectCache = cache;
  return cache.promise;
}

app.get("/images/chess/assets/*", async (req, res, next) => {
  let logicalPath;
  try { logicalPath = decodeURIComponent(req.path.slice(1)); }
  catch (_) { return res.status(400).type("text/plain").send("Invalid Chess asset path."); }
  if(!validChessAssetPath(logicalPath)) return res.status(400).type("text/plain").send("Invalid Chess asset path.");
  try {
    const redirects = await loadChessAssetRedirects();
    const destination = redirects.get(logicalPath);
    if(!destination) return next();
    res.setHeader("Cache-Control", "no-store");
    return res.redirect(302, destination);
  } catch (_) {
    // Never expose local filenames, catalog contents, or credentials in errors.
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).type("text/plain").send("Chess assets temporarily unavailable.");
  }
});

app.use("/api/board-save", (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  return next();
});

const BOARD_SAVE_DIR = path.join(__dirname, "data", "board_saves");
const BOARD_CAMPAIGN_DIR = path.join(__dirname, "data", "board_campaigns");
const BOARD_CAMPAIGN_PREFERENCES_DIR = path.join(__dirname, "data", "board_campaign_preferences");
const BOARD_CAMPAIGN_SCHEMA_VERSION = 2;
const BOARD_DB_PERSISTENCE_ENABLED = Boolean(process.env.DATABASE_URL);
const boardCampaignWriteQueues = new Map();
const boardCampaignListReads = new Map();

// The shared launcher and Board entry use this read-only capability flag to
// select formal same-origin authentication or the isolated loopback preview.
app.get("/api/board-runtime", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ ok: true, accountDatabaseEnabled: BOARD_DB_PERSISTENCE_ENABLED,
    fightingProvider: getProviderSnapshot() });
});

async function ensureBoardPersistenceTables(){
  if(!BOARD_DB_PERSISTENCE_ENABLED) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS board_saves (
      room_code TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      saved_at BIGINT NOT NULL
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS board_saves_saved_at_idx ON board_saves(saved_at DESC);`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS board_campaigns (
      campaign_id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at BIGINT NOT NULL
    );
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS board_campaigns_updated_at_idx ON board_campaigns(updated_at DESC);`);
  await pool.query(`CREATE TABLE IF NOT EXISTS board_campaign_preferences (
    user_id BIGINT NOT NULL, campaign_id TEXT NOT NULL, removed_at BIGINT NOT NULL DEFAULT 0,
    revision BIGINT NOT NULL DEFAULT 1, PRIMARY KEY(user_id, campaign_id)
  );`);
}

let boardPersistenceInitError = null;
const boardPersistenceReady = ensureBoardPersistenceTables().then(() => {
  if(BOARD_DB_PERSISTENCE_ENABLED) console.log("[board-persistence] PostgreSQL ready");
}).catch((error) => {
  console.error("[board-persistence] PostgreSQL init failed", error);
  boardPersistenceInitError = error;
});

async function waitForBoardPersistence(){
  await boardPersistenceReady;
  if(boardPersistenceInitError) throw boardPersistenceInitError;
}

function sanitizeBoardSaveRoomCode(value){
  return String(value || "LOCAL").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32) || "LOCAL";
}

function boardSaveFilePath(roomCode){
  const safeRoom = sanitizeBoardSaveRoomCode(roomCode);
  return path.join(BOARD_SAVE_DIR, `${safeRoom}.json`);
}

function sanitizeBoardCampaignId(value){
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

function boardCampaignFilePath(campaignId){
  const safeId = sanitizeBoardCampaignId(campaignId);
  if(!safeId) throw new Error("invalid campaign id");
  return path.join(BOARD_CAMPAIGN_DIR, `${safeId}.json`);
}

function boardCampaignClone(value){
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function boardCampaignMemberKey(value = {}){
  const userId = Number(value?.userId ?? value?.id);
  if(Number.isFinite(userId) && userId > 0) return `user-${Math.trunc(userId)}`;
  const clientId = String(value?.clientId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
  return clientId ? `client-${clientId}` : "";
}

function isValidBoardCampaign(campaign){
  return Boolean(
    campaign
    && typeof campaign === "object"
    && sanitizeBoardCampaignId(campaign.campaignId)
    && Array.isArray(campaign.members)
    && (Number(campaign.schemaVersion) === 2
      ? voyageRecords.validPayload(campaign.payload) && Number(campaign.revision) >= 1
      : campaign.memberRecords && typeof campaign.memberRecords === "object")
  );
}

async function readBoardCampaign(campaignId){
  const safeId = sanitizeBoardCampaignId(campaignId);
  let campaign;
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const result = await pool.query(
      "SELECT payload FROM board_campaigns WHERE campaign_id=$1 LIMIT 1",
      [safeId]
    );
    if(!result.rows.length){
      const error = new Error("campaign not found");
      error.code = "ENOENT";
      throw error;
    }
    campaign = result.rows[0].payload;
  }else{
    const raw = await fs.readFile(boardCampaignFilePath(safeId), "utf8");
    campaign = JSON.parse(raw);
  }
  if(!isValidBoardCampaign(campaign)){
    const error = new Error("invalid campaign");
    error.code = "INVALID_CAMPAIGN";
    throw error;
  }
  return campaign;
}

// Opening the current world is read-only. Historical worlds stay in PostgreSQL;
// only their progress labels travel with the selected world. Explicit backup or
// branch copies use readBoardCampaign so their original payload is preserved.
async function readBoardCampaignForOpen(campaignId, options = {}){
  if(!BOARD_DB_PERSISTENCE_ENABLED || options.backupRevision != null || options.legacyBranch === true){
    return readBoardCampaign(campaignId);
  }
  const safeId = sanitizeBoardCampaignId(campaignId);
  await waitForBoardPersistence();
  const metadataQuery = campaignProjection.metadataQuery(safeId);
  const metadata = await pool.query(metadataQuery.text, metadataQuery.values);
  if(!metadata.rows.length){ const error = new Error("campaign not found"); error.code = "ENOENT"; throw error; }
  if(!isValidBoardCampaign(metadata.rows[0].payload)){ const error = new Error("invalid campaign"); error.code = "INVALID_CAMPAIGN"; throw error; }
  const schemaVersion = metadata.rows[0].payload.schemaVersion;
  const query = campaignProjection.openQuery(safeId, schemaVersion);
  const result = await pool.query(query.text, query.values);
  if(!result.rows.length){ const error = new Error("campaign not found"); error.code = "ENOENT"; throw error; }
  const campaign = result.rows[0].payload;
  if(!isValidBoardCampaign(campaign)){ const error = new Error("invalid campaign"); error.code = "INVALID_CAMPAIGN"; throw error; }
  if((Number(campaign.schemaVersion) === 2) !== (Number(schemaVersion) === 2)) throw new Error("revision_conflict");
  return campaign;
}

async function writeBoardCampaign(campaign, expectedRevision = null){
  if(!isValidBoardCampaign(campaign)) throw new Error("invalid_campaign");
  const normalized = { ...campaign, campaignId:sanitizeBoardCampaignId(campaign.campaignId), updatedAt:Date.now() };
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const result = await pool.query(
      `INSERT INTO board_campaigns(campaign_id,payload,updated_at)
       VALUES($1,$2,$3)
       ON CONFLICT(campaign_id) DO UPDATE
       SET payload=EXCLUDED.payload, updated_at=EXCLUDED.updated_at
       WHERE $4::bigint >= 0 AND COALESCE((board_campaigns.payload->>'revision')::bigint,0)=$4::bigint
       RETURNING campaign_id`,
      [normalized.campaignId, normalized, normalized.updatedAt, expectedRevision == null ? -1 : expectedRevision]
    );
    if(!result.rowCount) throw new Error("revision_conflict");
    return normalized;
  }
  // Each caller holds the per-record queue. Compare before an atomic replacement.
  try{
    const current = await readBoardCampaign(normalized.campaignId);
    if(expectedRevision == null || Number(current.revision || 0) !== Number(expectedRevision)) throw new Error("revision_conflict");
  }catch(error){ if(error?.code !== "ENOENT") throw error; }
  await fs.mkdir(BOARD_CAMPAIGN_DIR, { recursive:true });
  const filePath = boardCampaignFilePath(normalized.campaignId);
  const tempPath = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(normalized), "utf8");
  try { await fs.rename(tempPath, filePath); }
  catch(error){ await fs.unlink(tempPath).catch(() => {}); throw error; }
  return normalized;
}

async function listBoardCampaigns(identityUserId = null){
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const query = campaignProjection.listQuery(identityUserId);
    const result = await pool.query(query.text, query.values);
    return result.rows.map((row) => row.payload).filter(isValidBoardCampaign);
  }
  let entries = [];
  try{
    entries = await fs.readdir(BOARD_CAMPAIGN_DIR, { withFileTypes:true });
  }catch(error){
    if(error?.code === "ENOENT") return [];
    throw error;
  }
  const campaigns = [];
  for(const entry of entries){
    if(!entry.isFile() || !entry.name.toLowerCase().endsWith(".json")) continue;
    try{
      campaigns.push(campaignProjection.summaryCampaign(await readBoardCampaign(path.basename(entry.name, ".json"))));
    }catch(error){
      console.warn("[board-campaign:list] skipped invalid file", entry.name, String(error?.message || error));
    }
  }
  return campaigns;
}

// Personal recycle state is separate from shared snapshots: later saves cannot revive it.
function boardCampaignPreferenceDirectory(identity){
  const uid = Number(identity.userId);
  if(!Number.isSafeInteger(uid) || uid <= 0) throw new Error("auth_required");
  return path.join(BOARD_CAMPAIGN_PREFERENCES_DIR, String(uid));
}

async function boardCampaignPreferences(identity){
  const directory = boardCampaignPreferenceDirectory(identity);
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const result = await pool.query("SELECT campaign_id, removed_at, revision FROM board_campaign_preferences WHERE user_id=$1", [identity.userId]);
    return new Map(result.rows.map(row => [row.campaign_id, { removedAt:Number(row.removed_at), visibilityRevision:Number(row.revision) }]));
  }
  let names;
  try { names = await fs.readdir(directory); } catch(error){ if(error.code === "ENOENT") return new Map(); throw error; }
  const records = await Promise.all(names.filter(name => /^[A-Z0-9_-]+\.json$/.test(name)).map(async name => [name.slice(0,-5), JSON.parse(await fs.readFile(path.join(directory,name), "utf8"))]));
  return new Map(records);
}

async function setBoardCampaignVisibility(campaign, identity, removed, expectedVisibilityRevision){
  const removedAt = removed ? Date.now() : 0;
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const result = await pool.query(
      `INSERT INTO board_campaign_preferences(user_id,campaign_id,removed_at,revision)
       SELECT $1,$2,$3,1 FROM board_campaigns WHERE campaign_id=$2 AND COALESCE((payload->>'revision')::bigint,0)=$4
       AND ($5::bigint=0 OR EXISTS(SELECT 1 FROM board_campaign_preferences WHERE user_id=$1 AND campaign_id=$2))
       ON CONFLICT(user_id,campaign_id) DO UPDATE SET removed_at=EXCLUDED.removed_at,revision=board_campaign_preferences.revision+1
       WHERE board_campaign_preferences.revision=$5 RETURNING revision`,
      [identity.userId,campaign.campaignId,removedAt,Number(campaign.revision || 0),expectedVisibilityRevision]
    );
    if(!result.rows.length) throw new Error("revision_conflict");
    return { removedAt, visibilityRevision:Number(result.rows[0].revision) };
  }
  const directory = boardCampaignPreferenceDirectory(identity);
  const current = (await boardCampaignPreferences(identity)).get(campaign.campaignId);
  if(Number(current?.visibilityRevision || 0) !== expectedVisibilityRevision) throw new Error("revision_conflict");
  const preference = { removedAt, visibilityRevision:expectedVisibilityRevision + 1 };
  await fs.mkdir(directory, { recursive:true });
  const filename = path.join(directory, campaign.campaignId + ".json");
  const temp = filename + "." + crypto.randomBytes(6).toString("hex") + ".tmp";
  await fs.writeFile(temp, JSON.stringify(preference), "utf8");
  try { await fs.rename(temp, filename); } catch(error){ await fs.unlink(temp).catch(() => {}); throw error; }
  return preference;
}

function boardCampaignInUseByIdentity(campaignId, identity){
  return Array.from(boardRooms.values()).some(room => room.campaignId === campaignId &&
    Array.from(room.sockets.values()).some(member => Number(member.userId) === Number(identity.userId)));
}

async function withBoardCampaignWriteLock(campaignId, task){
  const key = sanitizeBoardCampaignId(campaignId);
  const previous = boardCampaignWriteQueues.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  boardCampaignWriteQueues.set(key, next);
  try{
    return await next;
  }finally{
    if(boardCampaignWriteQueues.get(key) === next) boardCampaignWriteQueues.delete(key);
  }
}

function isValidBoardSavePayload(payload){
  return Boolean(payload && typeof payload === "object" && payload.gameState && payload.gameState.boardData);
}

async function readValidBoardSavePayload(roomCode){
  const safeRoom = sanitizeBoardSaveRoomCode(roomCode);
  let payload;
  let raw;
  if(BOARD_DB_PERSISTENCE_ENABLED){
    await waitForBoardPersistence();
    const result = await pool.query(
      "SELECT payload FROM board_saves WHERE room_code=$1 LIMIT 1",
      [safeRoom]
    );
    if(!result.rows.length){
      const error = new Error("save not found");
      error.code = "ENOENT";
      throw error;
    }
    payload = result.rows[0].payload;
    raw = JSON.stringify(payload);
  }else{
    raw = await fs.readFile(boardSaveFilePath(safeRoom), "utf8");
    payload = JSON.parse(raw);
  }
  if (!isValidBoardSavePayload(payload)) {
    const error = new Error("invalid save");
    error.code = "INVALID_SAVE";
    throw error;
  }
  return { roomCode: safeRoom, payload, raw };
}

// Old room files remain untouched. Only an authenticated exact-room import is
// exposed through BOARD_CAMPAIGN_SAVE; never return another room's latest save.
app.all("/api/board-save/:roomCode", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  return res.status(410).json({ ok:false, error:"use_authenticated_voyage_records" });
});
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "start.html"));
});
app.get("/health", (_req, res) => res.json({ ok: true, ts: Date.now() }));

(async () => {
  try {
    const r = await pool.query("select now() as now");
    console.log("[db] connected at", r.rows[0].now);
  } catch (e) {
    console.error("[db] connection failed", e);
  }
})();



/* =========================
 * Match History (方案B): 永久對戰紀錄
 *  - match_history: 每局一筆（match_key 唯一）
 *  - players: [{ userId, name, avatar, place, coins }]
 *  - rp_map: { "<userId>": <deltaRP number> } 由各玩家結算頁回寫
 * ========================= */
async function ensureMatchHistoryTable(){
  try{
    await pool.query(`
      CREATE TABLE IF NOT EXISTS match_history (
        id SERIAL PRIMARY KEY,
        match_key TEXT UNIQUE,
        ended_at BIGINT,
        players JSONB,
        rp_map JSONB DEFAULT '{}'::jsonb
      );
    `);

    // 查最近 10 局（依 ended_at）
    await pool.query(`CREATE INDEX IF NOT EXISTS match_history_ended_at_idx ON match_history(ended_at DESC);`);

    // players JSONB containment 查詢（players @> '[{"userId":123}]'）
    await pool.query(`CREATE INDEX IF NOT EXISTS match_history_players_gin ON match_history USING GIN (players jsonb_path_ops);`);
  }catch(e){
    console.error("[db] ensureMatchHistoryTable failed:", e);
  }
}
ensureMatchHistoryTable();

/* =========================
 * Player Name Uniqueness
 *  - Enforce global unique display name (case-insensitive, trimmed)
 *  - App-level check is primary; DB unique index is a safety net
 * ========================= */
async function ensurePlayerNameUniqueIndex(){
  try{
    // NOTE: if existing data already contains duplicates, this CREATE may fail.
    // We still keep the runtime check in PROFILE_UPDATE to enforce going forward.
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS player_profiles_name_unique_ci
      ON player_profiles (lower(btrim(name)))
      WHERE btrim(name) <> '';
    `);
  }catch(e){
    console.warn("[db] ensurePlayerNameUniqueIndex skipped/failed:", String(e?.message||e));
  }
}


/* =========================
 * Social: Friends + DM (LoL-style friend dock)
 *  - friends stored in player_profiles.stats.client.social.friends : int[]
 *  - dm_messages stores private chat history
 * ========================= */
async function ensureDmTable(){
  try{
    await pool.query(`
      CREATE TABLE IF NOT EXISTS dm_messages(
        id BIGSERIAL PRIMARY KEY,
        a_id INT NOT NULL,
        b_id INT NOT NULL,
        from_id INT NOT NULL,
        body TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS dm_messages_ab_idx ON dm_messages(a_id,b_id,created_at DESC);`);
  }catch(e){
    console.error("[db] ensureDmTable failed:", e);
  }
}
ensureDmTable();

// online presence: userId -> Set<socketId>
const onlineUsers = new Map();
// presence page: userId -> page string (e.g. 'game')
const userPage = new Map();// =========================
// Single-session login lock (per account)
//  - Prevent the same account from logging in on another device while still online.
//  - A "deviceId" is generated/stored by client (localStorage) and sent on AUTH_LOGIN / SOCIAL_AUTH / PRESENCE_SET.
//  - If the last socket disconnects, we keep the lock for a short grace window, then auto-release.
// =========================
const loginLocks = new Map(); // userId -> { deviceId, sockets:Set<socketId>, lastSeen:number }
const LOGIN_LOCK_GRACE_MS = 60000; // 60s after last disconnect auto-release (avoid permanent lock)

function lockTouch(userId, deviceId, socketId){
  if(!userId) return;
  const uid = Number(userId);
  if(!(uid>0)) return;
  const did = String(deviceId||"").trim();
  let lock = loginLocks.get(uid);
  if(!lock){
    lock = { deviceId: did || "", sockets: new Set(), lastSeen: Date.now() };
    loginLocks.set(uid, lock);
  }
  // If deviceId provided, bind/refresh it
  if(did) lock.deviceId = did;
  if(socketId) lock.sockets.add(String(socketId));
  lock.lastSeen = Date.now();
  return lock;
}

function canHostSkipCpu(room, viewerId){
  try{
    if(!room || room.phase !== 'playing') return false;
    if(room.host !== viewerId) return false;

    const ps = Array.isArray(room.state?.players) ? room.state.players : [];
    const aliveHumans = ps.filter(p => p && p.alive && !p.isCPU).length;
    const aliveCpus   = ps.filter(p => p && p.alive &&  p.isCPU).length;

    // 只剩 CPU 存活，且觀看者是房主
    return aliveHumans === 0 && aliveCpus > 0;
  }catch{
    return false;
  }
}

function lockRemoveSocket(userId, socketId){
  const uid = Number(userId);
  const lock = loginLocks.get(uid);
  if(!lock) return;
  try{ lock.sockets.delete(String(socketId)); }catch{}
  lock.lastSeen = Date.now();
  if(lock.sockets.size<=0){
    // keep lock for grace window, then auto-release
    lock.lastSeen = Date.now();
  }
}

function lockIsActive(lock){
  if(!lock) return false;
  if(lock.sockets && lock.sockets.size>0) return true;
  return (Date.now() - (Number(lock.lastSeen)||0)) <= LOGIN_LOCK_GRACE_MS;
}


function lockKickOthers(userId, keepSocketId, reason, newDeviceId){
  try{
    const uid = Number(userId);
    if(!(uid>0)) return;
    const lock = loginLocks.get(uid);
    if(!lock) return;
    const keep = keepSocketId ? String(keepSocketId) : "";
    const did = String(newDeviceId||"").trim();

    const ids = Array.from(lock.sockets || []);
    for(const sid of ids){
      const sidStr = String(sid);
      if(keep && sidStr === keep) continue;
      const s = io?.sockets?.sockets?.get(sidStr);
      if(!s) continue;
      try{ s.emit("SESSION_KICK", { reason: reason || "takeover" }); }catch{}
      try{ s.disconnect(true); }catch{}
    }
    // transfer lock to new device/socket
    lock.sockets = new Set(keep ? [keep] : []);
    if(did) lock.deviceId = did;
    lock.lastSeen = Date.now();
  }catch(e){
    console.error("[lockKickOthers] error:", e);
  }
}

// JS doesn't have True; fix below after insertion

// =========================
// Lobby Invites
//  - inviteId -> { fromId, toId, roomId, createdAt, expiresAt }
//  - muteUntil: userId -> ts(ms) until which user won't receive invites
// =========================
const lobbyInvites = new Map();
const lobbyInviteMuteUntil = new Map();
function markOnline(userId, socketId){
  if(!userId) return;
  let set = onlineUsers.get(userId);
  if(!set){ set = new Set(); onlineUsers.set(userId, set); }
  set.add(socketId);
}
function markOffline(userId, socketId){
  if(!userId) return;
  const set = onlineUsers.get(userId);
  if(!set) return;
  set.delete(socketId);
  if(set.size===0){ onlineUsers.delete(userId); userPage.delete(userId); }
}
function isOnline(userId){ return onlineUsers.has(userId); }
function normalizePresencePage(p){
  const s = String(p||"").trim().toLowerCase();
  if(!s) return "";
  if(s === "desktop-launcher") return s;
  if(s === "desktop-board" || s.startsWith("board")) return "board";
  if(s === "desktop-chess" || s.startsWith("chess")) return "chess";
  if(s === "desktop-card") return "game";
  if(s.includes("game")) return "game";
  if(s.includes("start")) return "start";
  if(s.includes("profile")) return "profile";
  if(s.includes("shop")) return "shop";
  if(s.includes("result")) return "result";
  return s.slice(0, 24);
}

function emitToUser(userId, event, payload){
  const set = onlineUsers.get(userId);
  if(!set) return;
  for(const sid of set){
    io.to(sid).emit(event, payload);
  }
}

function lobbyInviteMuteRemainingMs(userId){
  const until = Number(lobbyInviteMuteUntil.get(userId) || 0) || 0;
  const now = Date.now();
  if(until <= now){
    lobbyInviteMuteUntil.delete(userId);
    return 0;
  }
  return until - now;
}

function pruneLobbyInvites(){
  const now = Date.now();
  for(const [id, inv] of lobbyInvites){
    if(!inv || (Number(inv.expiresAt)||0) <= now) lobbyInvites.delete(id);
  }
}

function pruneLoginLocks(){
  const now = Date.now();
  for(const [uid, lock] of loginLocks.entries()){
    const sockets = (lock && lock.sockets) ? lock.sockets.size : 0;
    const last = Number(lock?.lastSeen||0) || 0;
    if(sockets<=0 && (now - last) > LOGIN_LOCK_GRACE_MS){
      loginLocks.delete(uid);
    }
  }
}
setInterval(pruneLoginLocks, 15000).unref?.();


async function getProfileBySecret(secret){
  if(!secret) return null;
  const r = await pool.query(
    "SELECT user_id, name, avatar, stats, updated_at FROM player_profiles WHERE secret=$1",
    [secret]
  );
  return r.rows?.[0] ? launcherProfileShop.toGameProfile((await withDisplayNames(pool, [r.rows[0]]))[0]) : null;
}
function ensureSocial(client){
  if(!client || typeof client!=="object") return;
  if(!client.social || typeof client.social!=="object") client.social = {};
  if(!Array.isArray(client.social.friends)) client.social.friends = [];
  if(!Array.isArray(client.social.friend_in)) client.social.friend_in = [];   // incoming requests
  if(!Array.isArray(client.social.friend_out)) client.social.friend_out = []; // outgoing requests
}

ensurePlayerNameUniqueIndex();

const server = http.createServer(app);
const io = new Server(server, {
  serveClient: false,
  allowRequest: desktopDistribution.allowSocketRequest,
  cors: { origin: "*" },
  maxHttpBufferSize: 30 * 1024 * 1024,
  perMessageDeflate: {
    threshold: 1024,
    clientNoContextTakeover: true,
    serverNoContextTakeover: true,
    zlibDeflateOptions: { level: 6, memLevel: 7 },
  },
});

// room = { state, sockets: Map<sid,{playerId,secret,displayName,avatar}>, host, lobbyReady }
const marinefordRecords=require('./marineford-records').createStore(pool);
const marinefordRuntime = require('./marineford-rooms').attach(io,{recordMatch:match=>marinefordRecords.record(match),getProfile:id=>marinefordRecords.profile(id)});
const rooms = new Map();
const boardRooms = new Map();
const boardFighting = createBoardFightingService({ rooms: boardRooms, io, stateSender: boardStateSender, canDrivePlayer: boardSocketCanDriveActor, isRoomHost: boardSocketIsRoomHost, sanitizeRoomCode: sanitizeBoardRoomCode, resolveProvider });
const chessRooms = new Map();

// Account appearance is independent of saved turns. Never let a client's old
// world snapshot restore an avatar that the account has since changed.
function boardPayloadWithCurrentAvatars(room, payload) {
  if (!Array.isArray(payload?.gameState?.players)) return payload;
  const avatars = new Map((room?.players || [])
    .filter(player => Number(player.userId) > 0)
    .map(player => [Number(player.userId), Number(player.avatar)]));
  let changed = false;
  const players = payload.gameState.players.map(player => {
    const avatar = avatars.get(Number(player.userId ?? player.id));
    if (!Number.isSafeInteger(avatar) || avatar < 1 || Number(player.avatar) === avatar) return player;
    changed = true;
    return { ...player, avatar };
  });
  return changed ? { ...payload, gameState: { ...payload.gameState, players } } : payload;
}

const liveAvatarVersions = new Map();
function profileAvatarTimestamp(profile) {
  return profile?.updated_at instanceof Date ? profile.updated_at.getTime() : Date.parse(profile?.updated_at || '') || 0;
}
function currentSharedAvatarProfile(profile) {
  const previous = liveAvatarVersions.get(Number(profile?.user_id ?? profile?.userId));
  const stamp = profileAvatarTimestamp(profile);
  return previous && stamp && previous.stamp > stamp ? { ...profile, avatar: previous.avatar } : profile;
}
function publishSharedAvatar(profile, secret = '') {
  const userId = Number(profile?.user_id ?? profile?.userId);
  const avatar = Number(profile?.avatar);
  if (!Number.isSafeInteger(userId) || userId <= 0 || !Number.isSafeInteger(avatar) || avatar < 1 || avatar > launcherProfileShop.LAUNCHER_AVATAR_MAX) return;
  const stamp = profileAvatarTimestamp(profile);
  const previous = liveAvatarVersions.get(userId);
  if (previous && stamp && previous.stamp > stamp) return;
  liveAvatarVersions.set(userId, { avatar, stamp });
  for (const target of io.sockets.sockets.values()) {
    if (Number(target.data.socialProfile?.userId) !== userId) continue;
    target.data.socialProfile.avatar = avatar;
    if (Number(target.data.boardProfile?.userId) === userId) target.data.boardProfile.avatar = avatar;
    target.emit('PROFILE_AVATAR_UPDATED', { userId, avatar });
  }
  for (const room of boardRooms.values()) {
    let changed = false;
    for (const player of room.players) {
      if (Number(player.userId) === userId && Number(player.avatar) !== avatar) { player.avatar = avatar; changed = true; }
    }
    room.gamePayload = boardPayloadWithCurrentAvatars(room, room.gamePayload);
    if (changed) emitBoardLobby(room);
  }
  for (const room of chessRooms.values()) {
    let changed = false;
    for (const player of room.players) {
      if (Number(player.userId) === userId && Number(player.avatar) !== avatar) { player.avatar = avatar; changed = true; }
    }
    if (changed) emitChessLobby(room);
  }
  if (secret) for (const [roomId, room] of rooms) {
    let changed = false;
    for (const meta of room.sockets.values()) {
      if (meta.secret !== secret) continue;
      const player = room.state?.players?.find(entry => entry.id === meta.playerId);
      if (!player) continue;
      if (Number(meta.avatar) !== avatar || Number(player.client?.avatar) !== avatar) changed = true;
      meta.avatar = avatar;
      if (player.client) player.client.avatar = avatar;
      player.avatar = avatar;
    }
    if (changed) { broadcastLobby(roomId); broadcastState(room); }
  }
}

async function refreshSharedAvatar(secret) {
  const profile = await getProfileBySecret(secret);
  if (!profile) return;
  publishSharedAvatar(profile, secret);
  const ids = profile.stats?.client?.social?.friends || [];
  for (const id of [profile.user_id, ...ids]) emitToUser(Number(id), 'FRIENDS_DIRTY', { by: 'profile', userId: Number(profile.user_id) });
}

const MAX_ROOM_PLAYERS = 6;
const BOARD_HOST_RECONNECT_GRACE_MS = 8000;
const BOARD_CAMPAIGN_RECONNECT_GRACE_MS = 30000;
const CHESS_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CHESS_ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const CHESS_BATTLEFIELD_IDS = [
  "onigashima", "marineford", "whole-cake", "wano-flower-capital", "alabasta",
  "skypiea-shandora", "enies-lobby", "fish-man-island", "dressrosa", "flagship",
];
const CHESS_FACTION_IDS = ["straw-hat-pirates", "onigashima-alliance"];
const CHESS_DIFFICULTY_IDS = ["easy", "normal", "hard", "despair"];

function sanitizeChessRoomCode(value){
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

function makeChessRoomCode(){
  for(let index = 0; index < 32; index += 1){
    const code = `C${Math.floor(10000 + Math.random() * 90000)}`;
    if(!chessRooms.has(code)) return code;
  }
  return `C${Date.now().toString(36).slice(-6).toUpperCase()}`;
}

function normalizeChessProfile(profile = {}){
  const userId = Number(profile.userId || profile.user_id) || Math.floor(700000 + Math.random() * 200000);
  const clientId = String(profile.clientId || profile.deviceId || `chess-${userId}`).trim().slice(0, 80) || `chess-${userId}`;
  const name = String(profile.name || `玩家${String(userId).slice(-4)}`).trim().slice(0, 18) || `玩家${String(userId).slice(-4)}`;
  return {
    userId,
    clientId,
    name,
    avatar: Math.max(1, Math.min(2000, Number(profile.avatar) || 1)),
    title: String(profile.title || "新世界棋士").trim().slice(0, 24) || "新世界棋士",
  };
}

function normalizeChessSettings(settings = {}, previous = {}){
  const battlefieldIds = new Set(CHESS_BATTLEFIELD_IDS);
  const factionIds = new Set(CHESS_FACTION_IDS);
  const difficultyIds = new Set(CHESS_DIFFICULTY_IDS);
  const mode = String(settings.mode || previous.mode || "online") === "cpu" ? "cpu" : "online";
  const battlefieldId = battlefieldIds.has(String(settings.battlefieldId || ""))
    ? String(settings.battlefieldId)
    : (battlefieldIds.has(String(previous.battlefieldId || "")) ? String(previous.battlefieldId) : "onigashima");
  const hostFaction = factionIds.has(String(settings.hostFaction || ""))
    ? String(settings.hostFaction)
    : (factionIds.has(String(previous.hostFaction || "")) ? String(previous.hostFaction) : "straw-hat-pirates");
  const cpuDifficulty = difficultyIds.has(String(settings.cpuDifficulty || ""))
    ? String(settings.cpuDifficulty)
    : (difficultyIds.has(String(previous.cpuDifficulty || "")) ? String(previous.cpuDifficulty) : "normal");
  return {
    mode,
    phase: ["waiting", "preparation"].includes(String(settings.phase || ""))
      ? String(settings.phase)
      : (previous.phase === "preparation" ? "preparation" : "waiting"),
    battlefieldId,
    hostFaction,
    visibility: String(settings.visibility || previous.visibility || "public") === "private" ? "private" : "public",
    allowSpectators: settings.allowSpectators == null
      ? previous.allowSpectators !== false
      : settings.allowSpectators !== false,
    cpuDifficulty,
  };
}

function oppositeChessFaction(factionId){
  return factionId === "onigashima-alliance" ? "straw-hat-pirates" : "onigashima-alliance";
}

function normalizeChessLoadout(loadout = {}, previous = {}){
  const factionId = CHESS_FACTION_IDS.includes(String(loadout.factionId || ""))
    ? String(loadout.factionId)
    : (CHESS_FACTION_IDS.includes(String(previous.factionId || "")) ? String(previous.factionId) : "straw-hat-pirates");
  const battlefieldId = CHESS_BATTLEFIELD_IDS.includes(String(loadout.battlefieldId || ""))
    ? String(loadout.battlefieldId)
    : (CHESS_BATTLEFIELD_IDS.includes(String(previous.battlefieldId || "")) ? String(previous.battlefieldId) : "onigashima");
  return { factionId, battlefieldId };
}

function chessLoadoutsReady(room){
  return room.players.length === room.maxPlayers
    && room.players.every((player) => CHESS_FACTION_IDS.includes(player.factionId) && CHESS_BATTLEFIELD_IDS.includes(player.battlefieldId));
}

function resolveChessBattlefield(room){
  const choices = room.players.map((player) => player.battlefieldId);
  const uniqueChoices = [...new Set(choices)];
  const battlefieldId = uniqueChoices.length === 1
    ? uniqueChoices[0]
    : uniqueChoices[Math.floor(Math.random() * uniqueChoices.length)];
  return {
    battlefieldId,
    battlefieldChoices: choices,
    battlefieldResolution: uniqueChoices.length === 1 ? "unanimous" : "random-two",
  };
}

function createChessRoom(roomCode, profile, settings = {}){
  const host = normalizeChessProfile(profile);
  const code = sanitizeChessRoomCode(roomCode) || makeChessRoomCode();
  const hostColor = crypto.randomInt(0, 2) === 0 ? "w" : "b";
  const room = {
    roomCode: code,
    roomId: code,
    roomName: `${host.name} 的霸海棋局`,
    hostUserId: host.userId,
    status: "waiting",
    maxPlayers: 2,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    settings: normalizeChessSettings({ ...settings, phase:"waiting" }),
    players: [{ ...host, ...normalizeChessLoadout(settings), color:hostColor, isHost:true, ready:false, online:true, isCPU:false }],
    spectators: new Map(),
    sockets: new Map(),
    chat: [{ system:true, text:"霸海戰棋房間已建立，等待另一位棋士或加入 CPU。", ts:Date.now() }],
    fen: CHESS_START_FEN,
    chess: new Chess(),
    moveSequence: 0,
    lastMove: null,
    cleanupTimer: null,
  };
  chessRooms.set(code, room);
  return room;
}

function chessPlayerOnline(room, player){
  return Array.from(room?.sockets?.values?.() || []).some((meta) => (
    meta.role === "player" && Number(meta.userId) === Number(player?.userId)
  ));
}

function resetChessPreparation(room){
  room.settings = normalizeChessSettings({ phase:"waiting" }, room.settings);
  room.players.forEach((player) => { player.ready = !!player.isCPU; });
}

function chessRoomMember(room, socket){
  const meta = room?.sockets?.get(socket.id);
  if(!meta || meta.role !== "player") return null;
  return room.players.find((player) => Number(player.userId) === Number(meta.userId)) || null;
}

function recordChessResult(room){
  if(!process.env.DATABASE_URL || room?.chessMatchRecorded) return Promise.resolve({ recorded:false });
  if(room.chessMatchRecordPromise) return room.chessMatchRecordPromise;
  const match = completedChessMatch(room);
  if(!match) return Promise.resolve({ recorded:false });
  const pending = recordCompletedChessMatch(pool, match)
    .then((result) => { if(result.recorded) room.chessMatchRecorded = true; return result; })
    .catch((error) => {
      console.error("[CHESS_MATCH_RECORD] error:", error);
      return { recorded:false, error:String(error?.message || error) };
    })
    .finally(() => { if(room.chessMatchRecordPromise === pending) room.chessMatchRecordPromise = null; });
  room.chessMatchRecordPromise = pending;
  return pending;
}

function upsertChessPlayer(room, profile, socketId){
  const normalized = normalizeChessProfile(profile);
  let player = room.players.find((item) => Number(item.userId) === Number(normalized.userId));
  if(!player){
    if(room.status !== "waiting") return { ok:false, error:"playing" };
    if(room.players.length >= room.maxPlayers) return { ok:false, error:"full" };
    const usedColors = new Set(room.players.map((item) => item.color));
    const host = room.players.find((item) => Number(item.userId) === Number(room.hostUserId)) || room.players[0];
    player = {
      ...normalized,
      ...normalizeChessLoadout({ factionId:oppositeChessFaction(host?.factionId), battlefieldId:host?.battlefieldId }),
      color:usedColors.has("w") ? "b" : "w",
      isHost:false,
      ready:false,
      online:true,
      isCPU:false,
    };
    room.players.push(player);
    resetChessPreparation(room);
    room.chat.push({ system:true, text:`${player.name} 已加入房間。`, ts:Date.now() });
  }else{
    Object.assign(player, normalized, { online:true });
  }
  room.sockets.set(socketId, { role:"player", userId:player.userId, clientId:player.clientId });
  room.players.forEach((item) => {
    item.isHost = Number(item.userId) === Number(room.hostUserId);
    if(!item.isCPU) item.online = chessPlayerOnline(room, item);
  });
  room.updatedAt = Date.now();
  return { ok:true, player };
}

function serializeChessLobby(room){
  return {
    roomId: room.roomCode,
    roomCode: room.roomCode,
    roomName: room.roomName,
    hostUserId: room.hostUserId,
    status: room.status,
    maxPlayers: room.maxPlayers,
    settings: { ...room.settings },
    players: room.players.map((player) => ({
      userId: player.userId,
      clientId: player.clientId,
      name: player.name,
      avatar: player.avatar,
      title: player.title,
      color: player.color,
      isHost: Number(player.userId) === Number(room.hostUserId),
      ready: !!player.ready,
      online: player.isCPU ? true : chessPlayerOnline(room, player),
      isCPU: !!player.isCPU,
      cpuDifficulty: player.cpuDifficulty || "",
      factionId: player.factionId,
      battlefieldId: player.battlefieldId,
    })),
    spectatorCount: room.spectators.size,
    chat: room.chat.slice(-80),
    game: {
      fen: room.fen,
      moveSequence: room.moveSequence,
      lastMove: room.lastMove,
    },
  };
}

function serializeChessRoomList({ includePlaying = true } = {}){
  return Array.from(chessRooms.values())
    .filter((room) => room.settings.visibility === "public" && room.status !== "closed" && (includePlaying || room.status === "waiting"))
    .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
    .slice(0, 30)
    .map((room) => ({
      roomId: room.roomCode,
      roomCode: room.roomCode,
      title: room.roomName,
      hostName: room.players.find((player) => Number(player.userId) === Number(room.hostUserId))?.name || "房主",
      total: room.players.length,
      maxPlayers: room.maxPlayers,
      status: room.status,
      battlefieldId: room.settings.battlefieldId,
      allowSpectators: room.settings.allowSpectators,
      spectatorCount: room.spectators.size,
    }));
}

function emitChessRoomList(){
  io.emit("CHESS_ROOM_LIST", { rooms:serializeChessRoomList() });
}

function emitChessLobby(room){
  if(!room) return;
  io.to(`chess:${room.roomCode}`).emit("CHESS_LOBBY", { lobby:serializeChessLobby(room) });
  emitChessRoomList();
}

function scheduleChessRoomCleanup(room){
  if(!room || room.cleanupTimer) return;
  room.cleanupTimer = setTimeout(() => {
    room.cleanupTimer = null;
    const latest = chessRooms.get(room.roomCode);
    if(!latest || latest.sockets.size > 0) return;
    chessRooms.delete(room.roomCode);
    emitChessRoomList();
  }, CHESS_ROOM_IDLE_TTL_MS);
}

function cancelChessRoomCleanup(room){
  if(!room?.cleanupTimer) return;
  clearTimeout(room.cleanupTimer);
  room.cleanupTimer = null;
}

function refreshChessRoomPresence(room){
  if(!room) return;
  room.players.forEach((player) => {
    if(!player.isCPU) player.online = chessPlayerOnline(room, player);
  });
  const host = room.players.find((player) => Number(player.userId) === Number(room.hostUserId));
  if(!host || (!host.isCPU && !host.online)){
    const nextHost = room.players.find((player) => !player.isCPU && player.online) || room.players.find((player) => !player.isCPU);
    if(nextHost) room.hostUserId = nextHost.userId;
  }
  room.players.forEach((player) => {
    player.isHost = Number(player.userId) === Number(room.hostUserId);
  });
  room.updatedAt = Date.now();
  if(room.sockets.size === 0) scheduleChessRoomCleanup(room);
  else cancelChessRoomCleanup(room);
}

function chessFenLooksValid(value){
  const parts = String(value || "").trim().split(/\s+/);
  if(parts.length !== 6 || !/^[wb]$/.test(parts[1])) return false;
  const ranks = parts[0].split("/");
  if(ranks.length !== 8) return false;
  return ranks.every((rank) => {
    let files = 0;
    for(const token of rank){
      if(/[1-8]/.test(token)) files += Number(token);
      else if(/[prnbqkPRNBQK]/.test(token)) files += 1;
      else return false;
    }
    return files === 8;
  });
}

function chessPieceCountFromFen(value){
  return (String(value || "").split(" ")[0].match(/[prnbqkPRNBQK]/g) || []).length;
}

function sanitizeBoardRoomCode(value){
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
}

function makeBoardRoomCode(){
  for(let i = 0; i < 24; i += 1){
    const code = `B${Math.floor(1000 + Math.random() * 9000)}`;
    if(!boardRooms.has(code)) return code;
  }
  return `B${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function authenticatedBoardProfile(socket, supplied = {}){
  const authenticated = socket.data.socialProfile;
  if(authenticated && Number(authenticated.userId) > 0){
    return normalizeBoardProfile({ ...supplied, ...authenticated, clientId:socket.data.boardProfile?.clientId || supplied.clientId || `board-${authenticated.userId}`, title:socket.data.boardProfile?.title || supplied.title });
  }
  const address = String(socket.handshake?.address || socket.conn?.remoteAddress || "");
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address);
  if(!BOARD_DB_PERSISTENCE_ENABLED && loopback){
    if(!socket.data.boardDevelopmentProfile && Number(supplied.userId) > 0) socket.data.boardDevelopmentProfile = normalizeBoardProfile(supplied);
    return socket.data.boardDevelopmentProfile || null;
  }
  return null;
}

function normalizeBoardProfile(profile = {}){
  const userId = Number(profile.userId) || Math.floor(100000 + Math.random() * 900000);
  const clientId = String(profile.clientId || `board-${userId}`).trim() || `board-${userId}`;
  const name = String(profile.name || `玩家${String(userId).slice(-4)}`).trim() || `玩家${String(userId).slice(-4)}`;
  return {
    userId,
    clientId,
    name,
    avatar: Math.max(1, Math.min(2000, Number(profile.avatar) || 1)),
    title: String(profile.title || "航海士").trim() || "航海士",
  };
}

function createBoardRoom(roomCode, profile){
  const host = normalizeBoardProfile(profile);
  const code = sanitizeBoardRoomCode(roomCode) || makeBoardRoomCode();
  const room = {
    roomCode: code,
    roomId: code,
    roomName: `${host.name} 的航海房`,
    hostUserId: host.userId,
    status: "waiting",
    maxPlayers: 4,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: [],
    chat: [
      { system: true, text: "本地連線房間已建立。同 WiFi 裝置可用房號加入。", ts: Date.now() },
    ],
    sockets: new Map(),
    gamePayload: null,
    gameVersion: 0,
    gameEventVersion: 0,
    gameUpdatedAt: 0,
    hostTransferTimer: null,
  };
  room.players.push({ ...host, isHost: true, ready: false, online: true });
  boardRooms.set(code, room);
  return room;
}

function boardPlayerKey(player){
  return `${Number(player?.userId) || 0}:${String(player?.clientId || "")}`;
}

function upsertBoardPlayer(room, profile, socketId){
  const player = normalizeBoardProfile(profile);
  const key = boardPlayerKey(player);
  let existing = room.players.find((item) => boardPlayerKey(item) === key);
  if(!existing){
    existing = room.players.find((item) => Number(item.userId) === Number(player.userId));
  }
  if(!existing){
    if(room.players.length >= Number(room.maxPlayers || 4)) {
      return { ok:false, error:"full" };
    }
    existing = { ...player, isHost: false, ready: false, online: true };
    room.players.push(existing);
  }else{
    Object.assign(existing, player, { online: true });
  }
  if(!room.hostUserId || !room.players.some((item) => Number(item.userId) === Number(room.hostUserId))){
    room.hostUserId = existing.userId;
  }
  room.players.forEach((item) => {
    item.isHost = Number(item.userId) === Number(room.hostUserId);
  });
  room.sockets.set(socketId, { userId: existing.userId, clientId: existing.clientId });
  if(Number(existing.userId) === Number(room.hostUserId) && room.hostTransferTimer){
    clearTimeout(room.hostTransferTimer);
    room.hostTransferTimer = null;
  }
  room.updatedAt = Date.now();
  return { ok:true, player: existing };
}

function rebindBoardWorldClientAfterJoin(room, socket, joinedPlayer){
  if(room?.status !== "playing" || !Array.isArray(room.gamePayload?.gameState?.players)) return false;
  const authenticated = authenticatedBoardProfile(socket, socket.data.boardProfile || {});
  const userId = Number(authenticated?.userId || 0), meta = room.sockets?.get(socket.id);
  const clientId = String(meta?.clientId || "").trim();
  const human = (player) => player && !boardPlayerIsCpu(player) && player.controller !== "cpu" && player.isProxyCPU !== true && player.origin !== "tournament";
  if(!Number.isSafeInteger(userId) || userId <= 0 || !meta || !clientId
    || String(socket.data.boardRoomCode || "") !== String(room.roomCode)
    || Number(meta.userId) !== userId || String(authenticated.clientId || "") !== clientId
    || !(room.players || []).includes(joinedPlayer) || !human(joinedPlayer)
    || Number(joinedPlayer.userId) !== userId || String(joinedPlayer.clientId || "") !== clientId) return false;
  const matches = room.gamePayload.gameState.players.filter((player) => human(player) && Number(player.userId || player.id) === userId);
  if(matches.length !== 1 || String(matches[0].clientId || "").trim() === clientId) return false;
  // Only the verified human's device/session binding changes. Gameplay and
  // ownership stay intact, and old pending snapshots must not reseed it.
  matches[0].clientId = clientId;
  room.gameVersion = Math.max(0, Number(room.gameVersion) || 0) + 1;
  room.gameSourceClientId = "board-identity-authority";
  room.gameUpdatedAt = Date.now(); room.updatedAt = room.gameUpdatedAt;
  room.fightingCapabilities?.delete(socket.id);
  return true;
}

function boardPlayerIsCpu(player){
  return !!player && (
    player.isCPU === true
    || player.isCpu === true
    || player.cpu === true
    || String(player.clientId || "").startsWith("board-cpu-")
  );
}

function boardCpuSlotNumber(player, fallbackOrdinal = 1){
  const userId = Number(player?.userId);
  if(Number.isInteger(userId) && userId <= -1001) return Math.max(1, Math.abs(userId + 1000));
  const clientMatch = String(player?.clientId || "").match(/-(\d+)$/);
  if(clientMatch) return Math.max(1, Number(clientMatch[1]) || 1);
  return Math.max(1, Number(fallbackOrdinal) || 1);
}

function boardCpuDisplayName(player, fallbackOrdinal = 1){
  return `CPU${boardCpuSlotNumber(player, fallbackOrdinal)}`;
}

function nextBoardCpuSlot(room){
  const usedIds = new Set((room?.players || []).map((player) => Number(player.userId)));
  for(let slot = 1; slot <= Math.max(1, Number(room?.maxPlayers || 4)); slot += 1){
    const userId = -1000 - slot;
    if(!usedIds.has(userId)) return slot;
  }
  return Math.max(1, (room?.players || []).length + 1);
}

function createBoardCpuPlayer(room){
  const slot = nextBoardCpuSlot(room);
  const avatars = [12, 18, 24];
  return {
    userId: -1000 - slot,
    clientId: `board-cpu-${room.roomCode}-${slot}`,
    name: `CPU${slot}`,
    avatar: avatars[(slot - 1) % avatars.length],
    title: "CPU 航海士",
    isHost: false,
    ready: true,
    online: true,
    isCPU: true,
  };
}

function boardCampaignLocationSummary(player = {}){
  const location = player?.location && typeof player.location === "object" ? player.location : {};
  if(location.kind === "island") return { ...boardCampaignClone(location), label: String(location.islandId || "島嶼") };
  if(location.kind === "sea") return { ...boardCampaignClone(location), label: String(location.tileId || location.routeId || "海上") };
  return { ...boardCampaignClone(location), label: "位置已保存" };
}

function boardCampaignCrewSummary(player = {}){
  return (Array.isArray(player?.crew) ? player.crew : []).slice(0, 6).map((card) => ({
    id: String(card?.id || card?.cardId || card?.instanceId || ""),
    instanceId: String(card?.instanceId || ""),
    name: String(card?.name || "未知角色"),
    level: Math.max(1, Number(card?.level || 1)),
    image: String(card?.image || card?.imagePath || card?.portrait || ""),
  }));
}

function boardCampaignHumanPlayers(payload = {}){
  const players = Array.isArray(payload?.gameState?.players) ? payload.gameState.players : [];
  return players.filter((player) => {
    const userId = Number(player?.userId ?? player?.id);
    return Number.isFinite(userId) && userId > 0;
  });
}

function boardCampaignRecordSummary(record = {}){
  const player = record?.player || {};
  return {
    revision: Math.max(0, Number(record?.revision || 0)),
    savedAt: String(record?.savedAt || ""),
    playerName: String(player?.name || "玩家"),
    location: boardCampaignLocationSummary(player),
    crew: boardCampaignCrewSummary(player),
    coins: Math.max(0, Number(player?.coins || 0)),
    bounty: Math.max(0, Number(player?.bounty || 0)),
  };
}

function boardCampaignBasePayload(campaign){
  // v1 remains readable as an intact base world; private branches are explicit copies.
  return Number(campaign?.schemaVersion) === 2 ? campaign.payload : campaign?.basePayload || null;
}

function boardCampaignProgressId(room){
  if(!room) return "";
  if(room.campaignId) return room.campaignId;
  if(!room._pendingCampaignId) room._pendingCampaignId = voyageRecords.newId();
  return room._pendingCampaignId;
}

function boardCampaignContextForRoom(room){
  return { schemaVersion:2, campaignId:room.campaignId, revision:Number(room.campaignRevision || 0), mode:room.campaignMode || "gather", roomName:room.roomName, memberUserIds:(room.campaignMembers || []).map((member) => Number(member.userId)), parentCampaignId:room.campaignParentId || "" };
}

function detachBoardSocketFromOtherRooms(socket, nextRoomCode){
  for(const oldRoom of boardRooms.values()){
    if(oldRoom.roomCode === nextRoomCode || !oldRoom.sockets.has(socket.id)) continue;
    const oldMeta = oldRoom.sockets.get(socket.id);
    oldRoom.sockets.delete(socket.id);
    socket.leave(`board:${oldRoom.roomCode}`);
    const oldPlayer = oldRoom.players.find((player) => Number(player.userId) === Number(oldMeta.userId));
    if(oldPlayer && !boardRoomPlayerOnline(oldRoom, oldPlayer)){ oldPlayer.online = false; oldPlayer.ready = false; }
    cleanupBoardRoom(oldRoom.roomCode);
    if(boardRooms.has(oldRoom.roomCode)) emitBoardLobby(oldRoom);
  }
}

function boardCampaignMembersPresent(room){
  return (room.campaignMembers || []).every((member) => room.players.some((player) => Number(player.userId) === Number(member.userId) && !boardPlayerIsCpu(player) && boardRoomPlayerOnline(room, player)));
}

function boardCampaignFindMember(campaign, identity = {}){
  const key = boardCampaignMemberKey(identity);
  return (campaign?.members || []).find((member) => member.key === key)
    || (campaign?.members || []).find((member) => Number(member.userId) > 0 && Number(member.userId) === Number(identity?.userId))
    || null;
}

function boardCampaignActiveGatherRoom(campaignId){
  const id = sanitizeBoardCampaignId(campaignId);
  return Array.from(boardRooms.values()).find((room) => (
    room?.campaignId === id
    && room?.campaignMode === "gather"
    && room?.status === "waiting"
  )) || null;
}

function boardCampaignDisplayAvatar(member, identity = {}, avatars = null) {
  const userId = Number(member.userId);
  const avatar = avatars?.get(userId) ?? liveAvatarVersions.get(userId)?.avatar
    ?? (userId === Number(identity.userId) ? identity.avatar : null) ?? member.avatar;
  return Number(avatar) || 1;
}

async function boardCampaignAvatarProjection(campaigns, identity) {
  // Only members of records this account may already read; one batch per list
  // or open, with no secrets returned and no saved record rewritten.
  const ids = [...new Set(campaigns.filter(campaign => boardCampaignFindMember(campaign, identity))
    .flatMap(campaign => campaign.members || []).map(member => Number(member.userId)).filter(id => Number.isSafeInteger(id) && id > 0))];
  const avatars = new Map();
  if (!BOARD_DB_PERSISTENCE_ENABLED || !ids.length) return avatars;
  const result = await pool.query('SELECT user_id, avatar, stats, updated_at FROM player_profiles WHERE user_id = ANY($1::int[])', [ids]);
  for (const row of result.rows) {
    const current = currentSharedAvatarProfile(launcherProfileShop.toGameProfile(row));
    avatars.set(Number(row.user_id), Number(current.avatar));
  }
  return avatars;
}

function serializeBoardCampaign(campaign, identity = {}, avatars = null){
  const member = boardCampaignFindMember(campaign, identity);
  if(!member) return null;
  const activeGather = boardCampaignActiveGatherRoom(campaign.campaignId);
  const payload = boardCampaignBasePayload(campaign);
  const branch = campaign?.branchRecords?.[member.key];
  const checkpoints = [...(campaign.backups || []), ...(campaign.manualSave ? [campaign.manualSave] : [])];
  return {
    campaignId:campaign.campaignId, schemaVersion:Number(campaign.schemaVersion || 1), revision:Number(campaign.revision || 0),
    name:campaign.roomName || "我的航海錄", roomName:campaign.roomName || "我的航海錄",
    createdAt:Number(campaign.createdAt || 0), updatedAt:Number(campaign.updatedAt || 0),
    parentCampaignId:campaign.parentCampaignId || "", memberKey:member.key, seatIndex:Number(member.seatIndex || 0),
    progress:voyageRecords.progress(payload, campaign),
    backups:checkpoints.sort((a,b) => Number(b.revision)-Number(a.revision)).map((entry) => ({ revision:entry.revision, ...voyageRecords.progress(entry.payload, entry) })),
    legacyBranch:branch && voyageRecords.validPayload(branch.payload) ? { revision:Number(branch.revision || 0), ...voyageRecords.progress(branch.payload, branch) } : null,
    members:campaign.members.map((entry) => ({ key:entry.key, userId:Number(entry.userId), name:String(entry.name || "玩家"), avatar:boardCampaignDisplayAvatar(entry, identity, avatars), title:String(entry.title || "航海士"), seatIndex:Number(entry.seatIndex || 0), latest:boardCampaignRecordSummary({ player:payload?.gameState?.players?.[entry.seatIndex], revision:campaign.revision, savedAt:campaign.savedAt }) })),
    activeGatherRoom:activeGather ? { roomCode:activeGather.roomCode, hostName:activeGather.players.find((player) => Number(player.userId) === Number(activeGather.hostUserId))?.name || "房主", joinedHumans:activeGather.players.filter((player) => !boardPlayerIsCpu(player) && boardRoomPlayerOnline(activeGather, player)).length } : null,
  };
}

async function boardCampaignsForIdentity(identity = {}, includeRemoved = false){
  const key = `${Number(identity.userId)}:${includeRemoved === true ? 1 : 0}`;
  const existing = boardCampaignListReads.get(key);
  if(existing) return existing;
  // The desktop and native lobby may both request the first list from two
  // social-ready listeners. Share only that in-flight read, never a stale cache.
  const pending = (async () => {
    const campaigns = await listBoardCampaigns(identity.userId);
    const preferences = await boardCampaignPreferences(identity);
    const visible = campaigns.filter(campaign => includeRemoved || !preferences.get(campaign.campaignId)?.removedAt);
    const avatars = await boardCampaignAvatarProjection(visible, identity);
    return visible
      .map((campaign) => {
        const summary = serializeBoardCampaign(campaign, identity, avatars);
        return summary && { ...summary, removedAt:0, visibilityRevision:0, ...preferences.get(campaign.campaignId) };
      })
      .filter(Boolean)
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  })();
  boardCampaignListReads.set(key, pending);
  try { return await pending; }
  finally { if(boardCampaignListReads.get(key) === pending) boardCampaignListReads.delete(key); }
}

function boardCampaignRoomPlayer(member, profile, campaignId, isActiveHuman){
  const activeProfile = isActiveHuman ? normalizeBoardProfile(profile) : null;
  const userId = Number(member.userId || activeProfile?.userId || 0);
  return {
    userId,
    clientId: isActiveHuman
      ? activeProfile.clientId
      : `board-proxy-${sanitizeBoardCampaignId(campaignId)}-${userId}`,
    name: isActiveHuman ? activeProfile.name : member.name,
    avatar: isActiveHuman ? activeProfile.avatar : member.avatar,
    title: isActiveHuman ? activeProfile.title : member.title,
    isHost: false,
    ready: !isActiveHuman,
    online: true,
    isCPU: !isActiveHuman,
    isProxyCPU: !isActiveHuman,
    proxyOwnerUserId: !isActiveHuman ? userId : 0,
    campaignMemberKey: member.key,
  };
}

function createBoardCampaignRoom(campaign, profile, mode = "gather", avatars = null){
  const opener = boardCampaignFindMember(campaign, profile);
  if(!opener) return { ok:false, error:"not_campaign_member" };
  const roomCode = makeBoardRoomCode();
  const normalizedProfile = normalizeBoardProfile(profile);
  const basePayload = boardCampaignBasePayload(campaign, opener.key);
  if(!isValidBoardSavePayload(basePayload)) return { ok:false, error:"campaign_missing_save" };
  const basePlayers = Array.isArray(basePayload.gameState?.players) ? basePayload.gameState.players : [];
  const playersBySeat = [];
  (campaign.members || []).forEach((member) => {
    playersBySeat[Number(member.seatIndex || 0)] = boardCampaignRoomPlayer(
      { ...member, avatar: boardCampaignDisplayAvatar(member, profile, avatars) },
      normalizedProfile,
      campaign.campaignId,
      member.key === opener.key
    );
  });
  basePlayers.forEach((player, index) => {
    const userId = Number(player?.userId ?? player?.id);
    if(playersBySeat[index]) return;
    playersBySeat[index] = {
      userId,
      clientId: String(player?.clientId || `board-cpu-${roomCode}-${index + 1}`),
      name: String(player?.name || `CPU${index + 1}`),
      avatar: Number(player?.avatar || 1),
      title: String(player?.title || "CPU 航海士"),
      isHost: false,
      ready: true,
      online: true,
      isCPU: true,
      isOriginalCPU: userId <= 0,
      isProxyCPU: userId > 0,
      proxyOwnerUserId: userId > 0 ? userId : 0,
    };
  });
  const players = playersBySeat.filter(Boolean).slice(0, 4);
  const room = {
    roomCode,
    roomId: roomCode,
    roomName: campaign.roomName || "共有航海紀錄",
    hostUserId: normalizedProfile.userId,
    status: mode === "solo" ? "playing" : "waiting",
    maxPlayers: 4,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players,
    chat: [
      { system:true, text: mode === "solo" ? "已開啟個人航海紀錄。" : "集合等待室已開啟；所有真人準備後才會開始。", ts:Date.now() },
    ],
    sockets: new Map(),
    gamePayload: null,
    gameVersion: 0,
    gameUpdatedAt: 0,
    hostTransferTimer: null,
    campaignId: campaign.campaignId,
    campaignMode: mode === "solo" ? "solo" : "gather",
    campaignBaseMemberKey: opener.key,
    campaignRevision: Number(campaign.revision || 0),
    campaignMembers: boardCampaignClone(campaign.members),
    campaignParentId: campaign.parentCampaignId || "",
    campaignStartedHumanUserIds: mode === "solo" ? [normalizedProfile.userId] : [],
  };
  room.players.forEach((player) => {
    player.isHost = Number(player.userId) === Number(room.hostUserId);
  });
  boardRooms.set(roomCode, room);
  return { ok:true, room, opener };
}

function joinBoardCampaignRoom(room, profile, socketId){
  if(!room?.campaignId || room.status !== "waiting") return { ok:false, error:"not_waiting" };
  const normalized = normalizeBoardProfile(profile);
  const player = room.players.find((entry) => Number(entry.userId) === Number(normalized.userId));
  if(!player) return { ok:false, error:"not_campaign_member" };
  const alreadyConnected = Array.from(room.sockets.entries()).some(([activeSocketId, meta]) => (
    activeSocketId !== socketId
    && Number(meta?.userId) === Number(normalized.userId)
  ));
  if(alreadyConnected) return { ok:false, error:"campaign_already_connected" };
  clearBoardCampaignDisconnectTimer(room, normalized.userId);
  if(!player.isProxyCPU && !boardPlayerIsCpu(player)){
    Object.assign(player, normalized, { online:true });
    room.sockets.set(socketId, { userId:player.userId, clientId:player.clientId });
    room.updatedAt = Date.now();
    return { ok:true, player, reconnected:true };
  }
  if(!player.isProxyCPU) return { ok:false, error:"not_campaign_member" };
  Object.assign(player, normalized, {
    isCPU:false,
    isProxyCPU:false,
    proxyOwnerUserId:0,
    ready:false,
    online:true,
  });
  room.sockets.set(socketId, { userId:player.userId, clientId:player.clientId });
  room.updatedAt = Date.now();
  return { ok:true, player };
}

function assembleBoardCampaignPayload(campaign, room){
  const base = boardCampaignBasePayload(campaign);
  if(!isValidBoardSavePayload(base)) return null;
  const payload = boardCampaignClone(base);
  // Keep all gameplay, pending movement, trades and battle state from one snapshot.
  (payload.gameState.players || []).forEach((player, index) => {
    const lobby = room.players[index];
    if(!lobby) return;
    player.clientId = lobby.clientId;
    player.isCPU = boardPlayerIsCpu(lobby);
    player.isCpu = false; player.cpu = false;
    player.isProxyCPU = Boolean(lobby.isProxyCPU);
    player.proxyOwnerUserId = Number(lobby.proxyOwnerUserId || 0);
    player.isHost = Number(lobby.userId) === Number(room.hostUserId);
    player.isMe = false;
  });
  payload.roomCode = room.roomCode;
  payload.schemaVersion = 2;
  payload.campaignContext = boardCampaignContextForRoom(room);
  return boardPayloadWithCurrentAvatars(room, payload);
}

async function saveBoardCampaignProgress(room, identity, message = {}){
  if(!room || !isValidBoardSavePayload(room.gamePayload)) return { ok:false, error:"room_has_no_state" };
  const campaignId = boardCampaignProgressId(room);
  return withBoardCampaignWriteLock(campaignId, async () => {
    if(Number(message.baseVersion) !== Number(room.gameVersion)) return { ok:false, error:"state_conflict", version:Number(room.gameVersion) };
    const expected = Number(message.expectedRevision);
    if(!Number.isSafeInteger(expected) || expected !== Number(room.campaignRevision || 0)) return { ok:false, error:"revision_conflict", revision:Number(room.campaignRevision || 0) };
    let current;
    try { current = await readBoardCampaign(campaignId); }
    catch(error){ if(error?.code !== "ENOENT") throw error; }
    if(current && !boardCampaignFindMember(current, identity)) return { ok:false, error:"not_campaign_member" };
    if(current && Number(current.schemaVersion) !== 2) return { ok:false, error:"legacy_copy_required" };
    if(current && Number(current.revision) !== expected) return { ok:false, error:"revision_conflict", revision:Number(current.revision) };
    if(Number(message.baseVersion) !== Number(room.gameVersion)) return { ok:false, error:"state_conflict", version:Number(room.gameVersion) };
    const savedVersion = Number(room.gameVersion);
    const authoritativePayload = boardCampaignClone(room.gamePayload);
    let next;
    if(current){
      next = voyageRecords.save(current, authoritativePayload, { name:message.name, saveKind:message.saveKind, mode:room.campaignMode });
    }else{
      const members = voyageRecords.membersFromRoom(room, authoritativePayload);
      if(!members.some((member) => Number(member.userId) === Number(identity.userId))) return { ok:false, error:"not_campaign_member" };
      next = voyageRecords.create({ campaignId, payload:authoritativePayload, members, name:message.name || room.roomName, saveKind:message.saveKind === "auto" ? "auto" : "manual" });
    }
    next = await writeBoardCampaign(next, current ? expected : null);
    room.campaignId = next.campaignId;
    delete room._pendingCampaignId;
    room.campaignRevision = next.revision;
    room.campaignMembers = boardCampaignClone(next.members);
    room.campaignMode = next.members.length > 1 ? "gather" : "solo";
    room.campaignParentId = next.parentCampaignId || "";
    room.campaignStartedHumanUserIds = next.members.map((member) => Number(member.userId));
    room.roomName = next.roomName;
    const campaignContext = boardCampaignContextForRoom(room);
    room.gamePayload.campaignContext = campaignContext;
    return { ok:true, campaignId:next.campaignId, revision:next.revision, version:savedVersion, campaign:serializeBoardCampaign(next, identity), campaignContext };
  });
}

function serializeBoardLobby(room){
  let cpuOrdinal = 0;
  return {
    ...(room.mode === "foxy-party" ? { mode: room.mode, partyProtocol: room.partyProtocol || 1, partyRoundId: room.partyRoundId || null } : {}),
    roomId: room.roomCode,
    roomCode: room.roomCode,
    roomName: room.roomName,
    hostName: room.players.find((item) => Number(item.userId) === Number(room.hostUserId))?.name || "房主",
    hostUserId: room.hostUserId,
    status: room.status,
    maxPlayers: room.maxPlayers,
    campaignId: room.campaignId || "",
    campaignMode: room.campaignMode || "",
    campaignRevision: Number(room.campaignRevision || 0),
    campaignContext: room.campaignId ? boardCampaignContextForRoom(room) : null,
    campaignBaseMemberKey: room.campaignBaseMemberKey || "",
    players: room.players.map((item) => {
      const isCPU = boardPlayerIsCpu(item);
      if(isCPU) cpuOrdinal += 1;
      return {
        userId: item.userId,
        clientId: item.clientId,
        name: isCPU && !(room.campaignMode === "gather" && item.isProxyCPU) ? boardCpuDisplayName(item, cpuOrdinal) : item.name,
        avatar: item.avatar,
        title: item.title,
        isHost: Number(item.userId) === Number(room.hostUserId),
        ready: !!item.ready,
        online: !!item.online,
        isCPU,
        isProxyCPU: item.isProxyCPU === true,
        isOriginalCPU: item.isOriginalCPU === true,
        proxyOwnerUserId: Number(item.proxyOwnerUserId || 0),
        campaignMemberKey: String(item.campaignMemberKey || ""),
      };
    }),
    chat: room.chat.slice(-80),
  };
}

function currentBoardTurnActorFromPayload(payload){
  const game = payload?.gameState;
  if (!game || game.phase !== "main") return null;
  const players = Array.isArray(game.players) ? game.players : [];
  if (!players.length) return null;
  const index = Math.max(0, Math.min(players.length - 1, Number(game.currentPlayerIndex) || 0));
  return players[index] || null;
}

function boardGameFromPayload(payload){
  return payload?.gameState && typeof payload.gameState === "object" ? payload.gameState : null;
}

function boardGamePhaseRank(payload){
  const phase = String(boardGameFromPayload(payload)?.phase || "");
  if (phase === "setup-order") return 0;
  if (phase === "setup-draft") return 1;
  if (phase === "main") return 2;
  return -1;
}

function boardPlayerFromPayload(payload, playerId){
  const players = Array.isArray(boardGameFromPayload(payload)?.players) ? boardGameFromPayload(payload).players : [];
  return players.find((item) => String(item?.id) === String(playerId)) || null;
}

function boardBattleActorFromPayload(payload){
  const battle = payload?.battleState;
  if (!battle || typeof battle !== "object") return null;
  return boardPlayerFromPayload(payload, battle.playerId);
}

function boardSparParticipantIds(spar){
  return Array.isArray(spar?.participantIds)
    ? [...new Set(spar.participantIds.map((id) => String(id || "").trim()).filter(Boolean))].slice(0, 2)
    : [];
}

function boardSparFromPayload(payload){
  const spar = boardGameFromPayload(payload)?.activeSpar;
  return spar && typeof spar === "object" ? spar : null;
}

function boardBattleSparParticipantIds(payload){
  const battle = payload?.battleState;
  if (!battle?.isSparBattle || !Array.isArray(battle.participantOrder)) return [];
  return [...new Set(battle.participantOrder.map((id) => String(id || "").trim()).filter(Boolean))].slice(0, 2);
}

function boardJsonKey(value){
  try{
    return JSON.stringify(value ?? null);
  }catch{
    return "";
  }
}

function boardGameWithoutSettings(game){
  if (!game || typeof game !== "object") return null;
  try{
    const clone = JSON.parse(JSON.stringify(game));
    if (clone && typeof clone === "object") delete clone.settings;
    return clone;
  }catch{
    return null;
  }
}

function boardSettingsOnlyChange(previousPayload, nextPayload){
  const previousGame = boardGameFromPayload(previousPayload);
  const nextGame = boardGameFromPayload(nextPayload);
  if (!previousGame || !nextGame) return false;
  return boardJsonKey(boardGameWithoutSettings(previousGame)) === boardJsonKey(boardGameWithoutSettings(nextGame))
    && boardJsonKey(previousPayload?.battleState || null) === boardJsonKey(nextPayload?.battleState || null);
}

function boardPayloadWithPreservedSettings(room, socket, payload, reason = ""){
  if (!payload?.gameState || String(reason || "").startsWith("settings-")) return payload;
  const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
  if (boardSocketIsRoomHost(room, socketMeta)) return payload;
  const previousSettings = room?.gamePayload?.gameState?.settings;
  if (!previousSettings || typeof previousSettings !== "object") return payload;
  try{
    const clone = JSON.parse(JSON.stringify(payload));
    clone.gameState.settings = JSON.parse(JSON.stringify(previousSettings));
    return clone;
  }catch{
    payload.gameState.settings = previousSettings;
    return payload;
  }
}

function boardLocationKey(player){
  const location = player?.location || {};
  return [
    location.kind || "",
    location.routeId || "",
    Number(location.tileIndex ?? -1),
    location.islandId || "",
  ].join("|");
}

function boardPlayersStayOnSameTiles(previousPayload, nextPayload){
  const previousPlayers = Array.isArray(boardGameFromPayload(previousPayload)?.players) ? boardGameFromPayload(previousPayload).players : [];
  return previousPlayers.every((player) => {
    const nextPlayer = boardPlayerFromPayload(nextPayload, player?.id);
    return nextPlayer && boardLocationKey(player) === boardLocationKey(nextPlayer);
  });
}

function boardTradeParticipants(trade){
  return [trade?.initiatorId, trade?.partnerId]
    .map((id) => String(id || "").trim())
    .filter(Boolean);
}

function boardActiveTradeFromPayload(payload){
  const trade = boardGameFromPayload(payload)?.activeTrade;
  return trade && typeof trade === "object" ? trade : null;
}

function boardTradeIncludesCpu(payload, trade){
  return boardTradeParticipants(trade).some((playerId) => {
    const player = boardPlayerFromPayload(payload, playerId);
    return boardPlayerIsCpu(player);
  });
}

function boardTradeSamePair(previousTrade, nextTrade){
  if (!previousTrade || !nextTrade) return false;
  const previousIds = boardTradeParticipants(previousTrade).sort().join("|");
  const nextIds = boardTradeParticipants(nextTrade).sort().join("|");
  return Boolean(previousTrade.id && nextTrade.id)
    && String(previousTrade.id) === String(nextTrade.id)
    && previousIds === nextIds;
}

function boardSocketIsRoomHost(room, socketMeta = {}){
  return !!room
    && Number(room.hostUserId) === Number(socketMeta.userId)
    && Number(socketMeta.userId) !== 0;
}

function boardSocketCanDriveActor(actor, room, socketMeta = {}, sourceClientId = ""){
  if (boardPlayerIsCpu(actor)) return boardSocketIsRoomHost(room, socketMeta);
  return boardActorMatchesSocket(actor, socketMeta, sourceClientId);
}

function boardSocketControlsTradeParticipant(payload, trade, socketMeta = {}, sourceClientId = "", room = null){
  return boardTradeParticipants(trade).some((playerId) => {
    const player = boardPlayerFromPayload(payload, playerId);
    return player && boardSocketCanDriveActor(player, room, socketMeta, sourceClientId);
  });
}

function boardTradeFlowUnchanged(previousPayload, nextPayload){
  const previousGame = boardGameFromPayload(previousPayload);
  const nextGame = boardGameFromPayload(nextPayload);
  if (!previousGame || !nextGame) return false;
  if (String(previousGame.phase || "") !== String(nextGame.phase || "")) return false;
  if (Number(previousGame.currentPlayerIndex || 0) !== Number(nextGame.currentPlayerIndex || 0)) return false;
  if (Number(previousGame.round || 0) !== Number(nextGame.round || 0)) return false;
  if (boardJsonKey(previousPayload?.battleState || null) !== boardJsonKey(nextPayload?.battleState || null)) return false;
  if (boardJsonKey(previousGame.pendingMove || null) !== boardJsonKey(nextGame.pendingMove || null)) return false;
  return boardPlayersStayOnSameTiles(previousPayload, nextPayload);
}

function canAcceptBoardTradeStateUpdate(previousPayload, nextPayload, socket, sourceClientId = ""){
  const previousTrade = boardActiveTradeFromPayload(previousPayload);
  if (!previousTrade) return false;
  const nextTrade = boardActiveTradeFromPayload(nextPayload);
  if (nextTrade && boardTradeIncludesCpu(nextPayload, nextTrade)) return false;
  if (nextTrade && !boardTradeSamePair(previousTrade, nextTrade)) return false;
  if (!boardTradeFlowUnchanged(previousPayload, nextPayload)) return false;
  const roomCode = sanitizeBoardRoomCode(socket.data.boardRoomCode || nextPayload?.roomCode || previousPayload?.roomCode || "");
  const room = boardRooms.get(roomCode);
  const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
  return boardSocketControlsTradeParticipant(previousPayload, previousTrade, socketMeta, sourceClientId, room);
}

function canAcceptBoardBattleStateUpdate(previousPayload, nextPayload, socket, sourceClientId = ""){
  const roomCode = sanitizeBoardRoomCode(socket.data.boardRoomCode || nextPayload?.roomCode || previousPayload?.roomCode || "");
  const room = boardRooms.get(roomCode);
  const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
  const sparIds = boardBattleSparParticipantIds(nextPayload).length
    ? boardBattleSparParticipantIds(nextPayload)
    : boardBattleSparParticipantIds(previousPayload);
  if (sparIds.length === 2) {
    return sparIds.some((playerId) => {
      const player = boardPlayerFromPayload(nextPayload, playerId) || boardPlayerFromPayload(previousPayload, playerId);
      return player && !boardPlayerIsCpu(player) && boardSocketCanDriveActor(player, room, socketMeta, sourceClientId);
    });
  }
  const nextActor = boardBattleActorFromPayload(nextPayload);
  if (nextActor && boardSocketCanDriveActor(nextActor, room, socketMeta, sourceClientId)) return true;
  const previousActor = boardBattleActorFromPayload(previousPayload);
  if (previousActor && boardSocketCanDriveActor(previousActor, room, socketMeta, sourceClientId)) return true;
  return false;
}

function canAcceptBoardSparStateUpdate(previousPayload, nextPayload, socket, sourceClientId = ""){
  const previousSpar = boardSparFromPayload(previousPayload);
  const nextSpar = boardSparFromPayload(nextPayload);
  const ids = boardSparParticipantIds(nextSpar).length ? boardSparParticipantIds(nextSpar) : boardSparParticipantIds(previousSpar);
  if (ids.length !== 2) return false;
  const previousIds = boardSparParticipantIds(previousSpar).sort().join("|");
  const nextIds = boardSparParticipantIds(nextSpar).sort().join("|");
  if (previousSpar && nextSpar && previousIds !== nextIds) return false;
  const previousGame = boardGameFromPayload(previousPayload);
  const nextGame = boardGameFromPayload(nextPayload);
  if (!previousGame || !nextGame) return false;
  if (String(previousGame.phase || "") !== String(nextGame.phase || "")) return false;
  if (Number(previousGame.currentPlayerIndex || 0) !== Number(nextGame.currentPlayerIndex || 0)) return false;
  if (Number(previousGame.round || 0) !== Number(nextGame.round || 0)) return false;
  if (!boardPlayersStayOnSameTiles(previousPayload, nextPayload)) return false;
  const roomCode = sanitizeBoardRoomCode(socket.data.boardRoomCode || nextPayload?.roomCode || previousPayload?.roomCode || "");
  const room = boardRooms.get(roomCode);
  const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
  return ids.some((playerId) => {
    const player = boardPlayerFromPayload(nextPayload, playerId) || boardPlayerFromPayload(previousPayload, playerId);
    return player && !boardPlayerIsCpu(player) && boardSocketCanDriveActor(player, room, socketMeta, sourceClientId);
  });
}

function boardActorMatchesSocket(actor, socketMeta = {}, sourceClientId = ""){
  if (!actor) return true;
  const verifiedActorUserId = Number(actor.userId || actor.id);
  const verifiedSocketUserId = Number(socketMeta.userId);
  if(verifiedActorUserId > 0 && verifiedSocketUserId > 0 && verifiedActorUserId !== verifiedSocketUserId) return false;
  const actorClientId = String(actor.clientId || "").trim();
  const socketClientId = String(socketMeta.clientId || sourceClientId || "").trim();
  const fallbackClientId = String(actor.userId || actor.id || "").trim();
  const actorClientIdIsSynthetic = actorClientId === fallbackClientId || actorClientId.startsWith("board-player-");
  if (actorClientId && socketClientId && actorClientId === socketClientId) return true;
  if (actorClientId && socketClientId && !actorClientIdIsSynthetic) return false;
  const actorUserId = Number(actor.userId || actor.id);
  const socketUserId = Number(socketMeta.userId);
  if (Number.isFinite(actorUserId) && actorUserId > 0 && Number.isFinite(socketUserId) && socketUserId > 0) {
    return actorUserId === socketUserId;
  }
  return true;
}

function canAcceptBoardGameStateUpdate(room, socket, sourceClientId = "", nextPayload = null, reason = ""){
  const previousPayload = room?.gamePayload;
  if (!previousPayload) {
    const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
    return boardSocketIsRoomHost(room, socketMeta);
  }
  const normalizedReason = String(reason || "");
  if (!boardFighting.permitsState(room, socket, nextPayload, normalizedReason)) return false;
  if (normalizedReason === "fighting-resume" && previousPayload?.gameState?.activeFightingTournament) return boardFighting.context(room, socket).canResume;
  if (normalizedReason !== "load-save" && boardGamePhaseRank(nextPayload) < boardGamePhaseRank(previousPayload)) {
    return false;
  }
  if (normalizedReason === "join") return false;
  if (normalizedReason === "lobby-players") {
    const previousPhase = String(previousPayload?.gameState?.phase || "");
    const nextPhase = String(nextPayload?.gameState?.phase || "");
    if (previousPhase && previousPhase !== "setup-order" && nextPhase === "setup-order") return false;
  }
  const nextTrade = boardActiveTradeFromPayload(nextPayload);
  if (nextTrade && boardTradeIncludesCpu(nextPayload, nextTrade)) return false;
  const socketMeta = room.sockets.get(socket.id) || socket.data.boardProfile || {};
  if (normalizedReason.startsWith("settings-")) {
    return boardSocketIsRoomHost(room, socketMeta) && boardSettingsOnlyChange(previousPayload, nextPayload);
  }
  if (normalizedReason === "load-save" && boardSocketIsRoomHost(room, socketMeta)) {
    return true;
  }
  const actor = currentBoardTurnActorFromPayload(previousPayload);
  if (!actor) return true;
  if (boardSocketCanDriveActor(actor, room, socketMeta, sourceClientId)) return true;
  if (normalizedReason.startsWith("battle-") || nextPayload?.battleState || previousPayload?.battleState) {
    return canAcceptBoardBattleStateUpdate(previousPayload, nextPayload, socket, sourceClientId);
  }
  if (normalizedReason.startsWith("spar-")) {
    return canAcceptBoardSparStateUpdate(previousPayload, nextPayload, socket, sourceClientId);
  }
  if (normalizedReason.startsWith("trade-")) {
    return canAcceptBoardTradeStateUpdate(previousPayload, nextPayload, socket, sourceClientId);
  }
  return false;
}

function isValidBoardGameEvent(event){
  if(!event || typeof event !== "object" || Array.isArray(event)) return false;
  if(!String(event.id || "").trim() || !String(event.channel || "").trim() || !String(event.type || "").trim()) return false;
  try{
    return Buffer.byteLength(JSON.stringify(event), "utf8") <= 64 * 1024;
  }catch{
    return false;
  }
}

function canAcceptBoardGameEvent(room, socket, sourceClientId = ""){
  const payload = room?.gamePayload;
  const socketMeta = room?.sockets?.get(socket.id) || socket.data.boardProfile || {};
  if(!payload) return boardSocketIsRoomHost(room, socketMeta);
  const actor = currentBoardTurnActorFromPayload(payload);
  if(actor && boardSocketCanDriveActor(actor, room, socketMeta, sourceClientId)) return true;
  if(payload.battleState && canAcceptBoardBattleStateUpdate(payload, payload, socket, sourceClientId)) return true;
  if(boardSparFromPayload(payload) && canAcceptBoardSparStateUpdate(payload, payload, socket, sourceClientId)) return true;
  if(boardActiveTradeFromPayload(payload) && canAcceptBoardTradeStateUpdate(payload, payload, socket, sourceClientId)) return true;
  return false;
}

function serializeBoardRoomList(){
  return Array.from(boardRooms.values())
    .filter((room) => room && room.status !== "closed" && (!room.campaignId || room.campaignMode === "gather"))
    .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
    .slice(0, 24)
    .map((room) => ({
      roomId: room.roomCode,
      hostName: room.players.find((item) => Number(item.userId) === Number(room.hostUserId))?.name || "房主",
      total: room.players.length,
      maxPlayers: room.maxPlayers,
      status: room.players.length >= room.maxPlayers ? "full" : room.status,
      title: room.roomName,
      campaignId: room.campaignId || "",
      campaignMode: room.campaignMode || "",
    campaignRevision: Number(room.campaignRevision || 0),
    campaignContext: room.campaignId ? boardCampaignContextForRoom(room) : null,
    }));
}

function emitBoardRoomList(){
  io.emit("BOARD_ROOM_LIST", { rooms: serializeBoardRoomList() });
}

function emitBoardLobby(room){
  if(!room) return;
  io.to(`board:${room.roomCode}`).emit("BOARD_LOBBY", { lobby: serializeBoardLobby(room) });
  emitBoardRoomList();
}

function boardRoomPlayerOnline(room, player){
  if(!room || !player) return false;
  return Array.from(room.sockets.values()).some((meta) => Number(meta.userId) === Number(player.userId));
}

function clearBoardCampaignDisconnectTimer(room, userId){
  const timers = room?._campaignDisconnectTimers;
  const timer = timers?.get(Number(userId));
  if(timer) clearTimeout(timer);
  timers?.delete(Number(userId));
}

function scheduleBoardCampaignProxyTakeover(room, userId){
  if(!room?.campaignId) return;
  if(room.campaignMode === "gather"){
    const player = room.players.find((entry) => Number(entry.userId) === Number(userId));
    if(player){ player.online = false; if(room.status === "waiting") player.ready = false; }
    return;
  }
  if(!room._campaignDisconnectTimers) room._campaignDisconnectTimers = new Map();
  clearBoardCampaignDisconnectTimer(room, userId);
  const timer = setTimeout(() => {
    const latest = boardRooms.get(room.roomCode);
    if(!latest || latest !== room) return;
    const player = latest.players.find((entry) => Number(entry.userId) === Number(userId));
    if(!player || boardRoomPlayerOnline(latest, player)) return;
    player.clientId = `board-proxy-${latest.campaignId}-${player.userId}`;
    player.isCPU = true;
    player.isProxyCPU = true;
    player.proxyOwnerUserId = Number(player.userId || 0);
    player.ready = true;
    player.online = true;
    latest.campaignStartedHumanUserIds = (latest.campaignStartedHumanUserIds || [])
      .filter((entry) => Number(entry) !== Number(player.userId));
    transferBoardHostToOnlinePlayer(latest);
    latest.updatedAt = Date.now();
    emitBoardLobby(latest);
    if(latest.sockets.size <= 0){
      clearBoardHostTransferTimer(latest);
      boardRooms.delete(latest.roomCode);
      emitBoardRoomList();
    }
  }, BOARD_CAMPAIGN_RECONNECT_GRACE_MS);
  room._campaignDisconnectTimers.set(Number(userId), timer);
}

function clearBoardHostTransferTimer(room){
  if(!room?.hostTransferTimer) return;
  clearTimeout(room.hostTransferTimer);
  room.hostTransferTimer = null;
}

function transferBoardHostToOnlinePlayer(room){
  if(!room) return false;
  const currentHost = room.players.find((player) => Number(player.userId) === Number(room.hostUserId));
  if(currentHost && boardRoomPlayerOnline(room, currentHost)){
    clearBoardHostTransferTimer(room);
    return false;
  }
  const nextHost = room.players.find((player) => !boardPlayerIsCpu(player) && boardRoomPlayerOnline(room, player))
    || room.players.find((player) => !boardPlayerIsCpu(player))
    || room.players[0];
  if(!nextHost) return false;
  const changed = Number(room.hostUserId) !== Number(nextHost.userId);
  room.hostUserId = nextHost.userId;
  room.players.forEach((player) => {
    player.isHost = Number(player.userId) === Number(room.hostUserId);
  });
  return changed;
}

function scheduleBoardHostTransfer(room){
  if(!room || room.hostTransferTimer) return;
  room.hostTransferTimer = setTimeout(() => {
    room.hostTransferTimer = null;
    const latestRoom = boardRooms.get(room.roomCode);
    if(!latestRoom || latestRoom !== room) return;
    const changed = transferBoardHostToOnlinePlayer(latestRoom);
    if(!changed) return;
    latestRoom.updatedAt = Date.now();
    emitBoardLobby(latestRoom);
    if(latestRoom.status === "playing" && !latestRoom.gamePayload){
      io.to(`board:${latestRoom.roomCode}`).emit("BOARD_STATE_REQUEST", {
        roomCode: latestRoom.roomCode,
        requesterClientId: "host-transfer",
      });
    }
  }, BOARD_HOST_RECONNECT_GRACE_MS);
}

function cleanupBoardRoom(roomCode){
  const code = sanitizeBoardRoomCode(roomCode);
  const room = boardRooms.get(code);
  if(!room) return;
  room.players.forEach((player) => {
    if(boardPlayerIsCpu(player)){
      player.online = true;
      return;
    }
    const online = Array.from(room.sockets.values()).some((meta) => Number(meta.userId) === Number(player.userId));
    player.online = online;
  });
  if(room.campaignId && room.sockets.size <= 0){
    clearBoardHostTransferTimer(room);
    boardRooms.delete(code);
    emitBoardRoomList();
    return;
  }
  if(room.sockets.size <= 0 && !room.gamePayload && room.status !== "playing"){
    clearBoardHostTransferTimer(room);
    boardRooms.delete(code);
    emitBoardRoomList();
    return;
  }
  const currentHost = room.players.find((player) => Number(player.userId) === Number(room.hostUserId));
  const currentHostOnline = currentHost && boardRoomPlayerOnline(room, currentHost);
  if(currentHostOnline){
    clearBoardHostTransferTimer(room);
  }else if(room.status === "playing" && currentHost){
    scheduleBoardHostTransfer(room);
  }else{
    clearBoardHostTransferTimer(room);
    transferBoardHostToOnlinePlayer(room);
  }
  room.players.forEach((player) => {
    player.isHost = Number(player.userId) === Number(room.hostUserId);
  });
  room.updatedAt = Date.now();
  emitBoardLobby(room);
}

// =========================
// Resilience: disconnect takeover + idle watchdog (multi-round match safe)
//  - If a human disconnects during playing, give a short grace period, then mark them as CPU.
//  - If a human is idle on their turn or during pending interaction, convert them to CPU (prevents soft-lock).
//  - If the human reconnects with same secret, they regain control immediately.
// =========================
const OFFLINE_GRACE_MS = 8000;      // 斷線保留時間：8 秒
const TURN_IDLE_MS     = 90000;     // 回合掛機：90 秒自動接管
const PENDING_IDLE_MS  = 90000;     // 互動流程掛機：90 秒自動接管
const IDLE_WARN_MS     = 10000;     // 接手前 10 秒先警告

function ensureRoomResilience(room){
  if(!room) return;
  if(!room._offlineTimers) room._offlineTimers = new Map(); // playerId -> timeout
  if(!room._turnTimer) room._turnTimer = null;
  if(!room._pendingTimer) room._pendingTimer = null;
  if(!room._turnWarnTimer) room._turnWarnTimer = null;
  if(!room._pendingWarnTimer) room._pendingWarnTimer = null;
}

function clearOfflineTimer(room, playerId){
  try{
    ensureRoomResilience(room);
    const t = room._offlineTimers.get(playerId);
    if(t) clearTimeout(t);
    room._offlineTimers.delete(playerId);
  }catch{}
}

function emitRoomToast(room, text){
  try{
    for(const [sid] of room.sockets){
      io.to(sid).emit("EMIT", { type:"toast", text: String(text||"") });
    }
  }catch{}
}

function emitToPlayer(room, playerId, event, payload){
  try{
    for(const [sid, meta] of room.sockets){
      if(Number(meta?.playerId) === Number(playerId)){
        io.to(sid).emit(event, payload);
      }
    }
  }catch{}
}

function setPlayerAutoControl(room, playerId, isAuto, reason = "idle"){
  try{
    const p = room?.state?.players?.[playerId];
    if(!p) return;

    p.isCPU = !!isAuto;

    if(!p.client || typeof p.client !== "object") p.client = {};
    p.client.autoControlled = !!isAuto;
    p.autoControlled = !!isAuto;

    emitToPlayer(room, playerId, "EMIT", {
      type: "auto_control_changed",
      isAuto: !!isAuto,
      reason: String(reason || "idle")
    });

    broadcastState(room);
  }catch(e){
    console.error("[setPlayerAutoControl] error:", e);
  }
}

function warnPlayerBeforeTakeover(room, playerId, remainMs){
  try{
    const sec = Math.max(1, Math.ceil(Number(remainMs || 0) / 1000));
    emitToPlayer(room, playerId, "EMIT", {
      type: "idle_warning",
      remainSec: sec
    });
  }catch{}
}

function pendingResponderId(st){
  const p = st?.pending;
  if(!p) return null;

  // victim-response style interactions
  if(p.action === "queen" || p.action === "bigmom-pay"){
    return (p.target != null) ? Number(p.target) : null;
  }

  // some pending include caster explicitly
  if(p.caster != null) return Number(p.caster);

  // default: assume current turn player
  return (st?.turnIndex != null) ? Number(st.turnIndex) : null;
}

function armRoomWatchdogs(roomId){
  const room = rooms.get(roomId);
  if(!room) return;
  ensureRoomResilience(room);

  // clear existing timers
try{ if(room._turnTimer) clearTimeout(room._turnTimer); }catch{}
try{ if(room._pendingTimer) clearTimeout(room._pendingTimer); }catch{}
try{ if(room._turnWarnTimer) clearTimeout(room._turnWarnTimer); }catch{}
try{ if(room._pendingWarnTimer) clearTimeout(room._pendingWarnTimer); }catch{}
room._turnTimer = null;
room._pendingTimer = null;
room._turnWarnTimer = null;
room._pendingWarnTimer = null;
  if(room.phase !== "playing" || (cardVenueReady.waiting(room) || cardPresentationReady.waiting(room))) return;
  const st = room.state;
  if(!st || !Array.isArray(st.players) || st.players.length===0) return;

  // ---- turn watchdog ----
  const turnIdx = Number(st.turnIndex);
  const turnP = st.players[turnIdx];
if(turnP && turnP.alive && !turnP.isCPU){
  room._turnWarnTimer = setTimeout(()=>{
    const r2 = rooms.get(roomId);
    if(!r2 || r2.phase !== "playing") return;
    const s2 = r2.state;
    const idx2 = Number(s2?.turnIndex);
    const p2 = s2?.players?.[idx2];
    if(!p2 || !p2.alive || p2.isCPU) return;

    warnPlayerBeforeTakeover(r2, idx2, IDLE_WARN_MS);
  }, Math.max(0, TURN_IDLE_MS - IDLE_WARN_MS));

  room._turnTimer = setTimeout(()=>{
    const r2 = rooms.get(roomId);
    if(!r2 || r2.phase!=="playing") return;
    const s2 = r2.state;
    if(!s2) return;
    const idx2 = Number(s2.turnIndex);
    const p2 = s2.players?.[idx2];
    if(!p2 || !p2.alive || p2.isCPU) return;

    setPlayerAutoControl(r2, idx2, true, "idle");
    emitRoomToast(r2, `⚠ ${p2.client?.displayName || p2.displayName || "玩家"} 掛機，已由 CPU 接管`);
    try{ runCpuLoop(roomId); }catch{}
  }, TURN_IDLE_MS);
}

  // ---- pending watchdog ----
  const respId = pendingResponderId(st);
if(respId != null){
  const rp = st.players?.[respId];
  if(rp && rp.alive && !rp.isCPU){
    room._pendingWarnTimer = setTimeout(()=>{
      const r2 = rooms.get(roomId);
      if(!r2 || r2.phase !== "playing") return;
      const s2 = r2.state;
      const resp2 = pendingResponderId(s2);
      if(resp2 == null || Number(resp2)!==Number(respId)) return;

      const p2 = s2.players?.[resp2];
      if(!p2 || !p2.alive || p2.isCPU) return;

      warnPlayerBeforeTakeover(r2, resp2, IDLE_WARN_MS);
    }, Math.max(0, PENDING_IDLE_MS - IDLE_WARN_MS));

    room._pendingTimer = setTimeout(()=>{
      const r2 = rooms.get(roomId);
      if(!r2 || r2.phase!=="playing") return;
      const s2 = r2.state;
      const resp2 = pendingResponderId(s2);
      if(resp2 == null || Number(resp2)!==Number(respId)) return;

      const p2 = s2.players?.[resp2];
      if(!p2 || !p2.alive || p2.isCPU) return;

      setPlayerAutoControl(r2, resp2, true, "pending");
      emitRoomToast(r2, `⚠ ${p2.client?.displayName || p2.displayName || "玩家"} 掛機，已由 CPU 接管`);
      try{ runCpuLoop(roomId); }catch{}
    }, PENDING_IDLE_MS);
  }
}
}

// ====== 房間清單（等待室） ======
function buildRoomList(){
  const list = [];
  for (const [roomId, room] of rooms.entries()){
    if(!room) continue;
    // 只顯示還在等待室的房間（遊戲中不列）
    if(room.phase !== "lobby") continue;

    const humans = new Set([...room.sockets.values()].map(m => m?.playerId)).size;
    const cpuCount = Math.max(0, Math.min(MAX_ROOM_PLAYERS, Number(room.cpuCount || 0) || 0));
    const total = Math.min(MAX_ROOM_PLAYERS, humans + cpuCount);

    const hostId = (room.host == null) ? null : Number(room.host);
    const hostP = (hostId != null) ? room.state?.players?.[hostId] : null;
    const hostName = String(hostP?.client?.displayName || hostP?.displayName || "").trim();

    list.push({
      roomId,
      hostName: hostName || "",
      title: (hostName ? `${hostName}的等待室` : `${roomId}的等待室`),
      humans,
      cpuCount,
      total,
    });
  }
  // 排序：房號字典序（視覺上好找）
  list.sort((a,b)=> String(a.roomId).localeCompare(String(b.roomId)));
  return list;
}


function cleanupRoomIfNoHumans(roomId){
  const rid = String(roomId||"").trim();
  if(!rid) return false;
  const room = rooms.get(rid);
  if(!room) return false;

  // 真人玩家 = room.sockets 裡 distinct playerId
  const humans = new Set([...room.sockets.values()].map(m => m?.playerId)).size;

  // ✅ 等待室：沒真人就立刻解散（符合你原本需求）
  if(humans <= 0 && room.phase === 'lobby'){
    rooms.delete(rid);
    try{ broadcastRoomList(); }catch{}
    return true;
  }

  // ✅ 遊戲中：不要「立刻」刪房，避免 start.html → game.html 轉跳時所有人暫時斷線導致 CPU / 房間資料丟失
  if(humans <= 0 && room.phase === 'playing'){
    // 已經在倒數就不重複排
    if(!room._emptyTimer){
      room._emptySince = Date.now();
      room._emptyTimer = setTimeout(()=>{
        try{
          const r2 = rooms.get(rid);
          if(!r2) return;
          const humans2 = new Set([...r2.sockets.values()].map(m => m?.playerId)).size;
          // 仍然沒真人才刪（保守一點）
          if(humans2 <= 0){
            rooms.delete(rid);
            try{ broadcastRoomList(); }catch{}
          }else{
            // 有人回來了 → 取消刪房標記
            try{ clearTimeout(r2._emptyTimer); }catch{}
            r2._emptyTimer = null;
            r2._emptySince = 0;
          }
        }catch{}
      }, 60000); // 60 秒緩衝（足夠完成換頁 / 斷線重連）
    }
    return false;
  }

  // 有真人：如果之前有排刪房，取消它
  if(humans > 0 && room._emptyTimer){
    try{ clearTimeout(room._emptyTimer); }catch{}
    room._emptyTimer = null;
    room._emptySince = 0;
  }

  return false;
}


function broadcastRoomList(){
  try{ io.emit("ROOM_LIST_UPDATE", { rooms: buildRoomList() }); }catch{}
}



// ——— 視圖小工具：統一 chestCoins 並加上 viewerCanNext ———
function injectChestCoins(vis){
  const cands = [
    vis.chestCoins, vis.chestLeft, vis.chest, vis.treasure, vis.bank, vis.pot,
    vis.meta?.chest, vis.meta?.treasure, vis.meta?.bank, vis.meta?.pot,
  ];
  let chest;
  for (const v of cands){
    if (typeof v === "number") { chest = v; break; }
    if (v && typeof v.coins  === "number") { chest = v.coins;  break; }
    if (v && typeof v.amount === "number") { chest = v.amount; break; }
    if (v && typeof v.value  === "number") { chest = v.value;  break; }
  }
  if (typeof chest !== "number") chest = 0;
  vis.chestCoins = chest;

  if (vis.turnStep){
    const ended = (vis.turnStep === "ended" || vis.turnStep === "end" || vis.turnStep === "score");
    vis.roundEnded = !!ended;
    vis.allowNextRound = ended && (typeof vis.chestLeft === "number" ? vis.chestLeft > 0 : true);
  }
  return vis;
}

function injectTitlesIntoVisibleState(vis, fullState){
  try{
    if (!vis || !Array.isArray(vis.players) || !fullState || !Array.isArray(fullState.players)) return vis;

    const byId = new Map(fullState.players.map(p => [p.id, p]));
    for (const vp of vis.players){
      const fp = byId.get(vp?.id);
      if (!fp) continue;

      const title = String(fp?.client?.title ?? fp?.title ?? "").trim();
      const tier0 = Number(fp?.client?.titleTier ?? fp?.titleTier ?? 1) || 1;
      const tier = Math.max(1, Math.min(6, tier0));

      if (!vp.client || typeof vp.client !== "object") vp.client = {};

      // 同時塞到 client + root，前端怎麼吃都吃得到
      vp.client.title = title;
      vp.client.titleTier = tier;
      vp.title = title;
      vp.titleTier = tier;
    }
  }catch{}
  return vis;
}


function injectRanksIntoVisibleState(vis, fullState){
  try{
    if (!vis || !Array.isArray(vis.players) || !fullState || !Array.isArray(fullState.players)) return vis;

    const byId = new Map(fullState.players.map(p => [p.id, p]));
    for (const vp of vis.players){
      const fp = byId.get(vp?.id);
      if (!fp) continue;

      const rank = fp?.client?.rank ?? fp?.rank ?? null;

      if (!vp.client || typeof vp.client !== "object") vp.client = {};

      vp.client.rank = (rank && typeof rank === "object") ? rank : null;
      vp.rank = (rank && typeof rank === "object") ? rank : null;
    }
  }catch{}
  return vis;
}



function injectOfflineIntoVisibleState(vis, fullState){
  try{
    if (!vis || !Array.isArray(vis.players) || !fullState || !Array.isArray(fullState.players)) return vis;

    const byId = new Map(fullState.players.map(p => [p.id, p]));
    for (const vp of vis.players){
      const fp = byId.get(vp?.id);
      if (!fp) continue;

      const offline = !!(fp?.client?.offline || fp?.offline);
      const since = Number(fp?.client?.offlineSince || fp?.offlineSince || 0) || 0;

      if (!vp.client || typeof vp.client !== "object") vp.client = {};
      vp.client.offline = offline;
      vp.client.offlineSince = since;

      // root fields too (some frontends read without .client)
      vp.offline = offline;
      vp.offlineSince = since;
    }
  }catch{}
  return vis;
}

function injectAutoControlIntoVisibleState(vis, fullState){
  try{
    if (!vis || !Array.isArray(vis.players) || !fullState || !Array.isArray(fullState.players)) return vis;

    const byId = new Map(fullState.players.map(p => [p.id, p]));
    for (const vp of vis.players){
      const fp = byId.get(vp?.id);
      if (!fp) continue;

      const autoControlled = !!(fp?.client?.autoControlled || fp?.autoControlled || fp?.isCPU);

      if (!vp.client || typeof vp.client !== "object") vp.client = {};
      vp.client.autoControlled = autoControlled;
      vp.autoControlled = autoControlled;
    }
  }catch{}
  return vis;
}

function broadcastState(room){
  const st = room.state;
  const ended = (st?.turnStep === "ended" || st?.turnStep === "end" || st?.turnStep === "score");
  const winners = ended ? new Set(st.players.filter(p => p.alive).map(p => p.id)) : new Set();

  for (const [sid, meta] of room.sockets){
    let vis = injectChestCoins(getVisibleState(st, meta.playerId));
vis = injectTitlesIntoVisibleState(vis, st);
vis = injectRanksIntoVisibleState(vis, st);
vis = injectOfflineIntoVisibleState(vis, st);
vis = injectAutoControlIntoVisibleState(vis, st);

const hostPlayer = st?.players?.[room.host];
const hostIsCPU = !!(hostPlayer?.isCPU);

vis.viewerCanNext =
  hostIsCPU ||
  (room.host === meta.playerId) ||
  winners.has(meta.playerId);

vis.viewerIsHost = (room.host === meta.playerId);
vis.cpuSkipAvailable = canHostSkipCpu(room, meta.playerId);
// One shared completion identity for native and browser result retries. This is
// presentation metadata on the cloned visible state, never a rules/save field.
stampCardResult(room, vis);
vis.venueReady = cardVenueReady.view(room);
vis.presentationReady = cardPresentationReady.view(room);
io.to(sid).emit("STATE", vis);
  }
}


function broadcastLobby(roomId){
  const room = rooms.get(roomId);
  if (!room) return;
  const st = room.state;
  const ready = room.lobbyReady || {};
  const joinedIds = new Set([...room.sockets.values()].map(m => m.playerId));

const payload = {
  roomId,
  host: room.host,
  cpuCount: room.cpuCount || 0,   // ← 新增：房間有幾個 CPU
  chat: Array.isArray(room.lobbyChat) ? room.lobbyChat : [],
players: st.players
  .filter(p => joinedIds.has(p.id))
  .map(p => ({
    id: p.id,
    name: p.client?.displayName || p.displayName || `P${p.id+1}`,
    avatar: p.client?.avatar ?? p.avatar ?? 1,
    ready: !!ready[p.id],

    // ✅ 新增：稱號（等待室互相可見）
    title: (p.client?.title ?? p.title ?? ""),
    titleTier: (p.client?.titleTier ?? p.titleTier ?? 1),
// ✅ 新增：段位（等待室互相可見）
    rank: (p.client?.rank ?? p.rank ?? null),
  }))

};


  for (const [sid] of room.sockets){
    io.to(sid).emit('EMIT', { type:'lobby', lobby: payload });
  }
}

// ---------- 統一套用 applyAction + 廣播 EMIT / STATE ----------
function applyAndBroadcast(room, action, io){
  if ((cardVenueReady.waiting(room) || cardPresentationReady.waiting(room))) return;
  const previousRound = room.state?.roundNo;
  const res = cardSkillIntent.decorate(room, room.state, action, applyAction(room.state, action));
  room.state = res.state;
  if (res.emits?.length) cardPresentationReady.begin(room);
  if (room.state.roundNo !== previousRound) cardVenueReady.begin(room);

  // 1) 先把 EMIT 事件照舊丟給前端
  for (const e of (res.emits || [])) {
    if (e.to === "all") {
      for (const [sid] of room.sockets) io.to(sid).emit("EMIT", e);
    } else {
      for (const [sid, meta] of room.sockets) {
        if (meta.playerId === e.to) io.to(sid).emit("EMIT", e);
      }
    }
  }

  // 2) 再廣播一次 STATE
  broadcastState(room);

  // 2.5) A 方案：如果這局已結束，而且目前沒有任何真人可操作，3 秒後自動下一局
  try{
    const st = room.state;
    const ended = (st?.turnStep === "ended" || st?.turnStep === "end" || st?.turnStep === "score");

    if (ended) {
      const winners = st.players.filter(p => p.alive);
      const aliveHumans = winners.filter(p => !p.isCPU).length;

      // 先清掉舊的 auto-next timer，避免重複排程
      if (room._autoNextTimer) {
        try{ clearTimeout(room._autoNextTimer); }catch{}
        room._autoNextTimer = null;
      }

      // 只要本局結束後，存活者全是 CPU，就自動下一局
      if (aliveHumans === 0 && !st.final) {
        const roomId = [...rooms.entries()].find(([_, r]) => r === room)?.[0];
        if (roomId) {
          room._autoNextTimer = setTimeout(function tryAutoNext() {
            const r2 = rooms.get(roomId);
            if (!r2) return;

            const st2 = r2.state;
            const ended2 = (st2?.turnStep === "ended" || st2?.turnStep === "end" || st2?.turnStep === "score");
            if (!ended2) return;
            if (cardPresentationReady.waiting(r2)) {r2._autoNextTimer=setTimeout(tryAutoNext,250);return;}

            const ns = nextRound(st2);
            r2.state = ns;
            cardVenueReady.begin(r2);
            r2._cpuFastForward = false;
            r2._autoNextTimer = null;

            broadcastState(r2);
            runCpuLoop(roomId);
            armRoomWatchdogs(roomId);
          }, 3000);
        }
      }
    }
  }catch(e){
    console.error("[auto next round] error:", e);
  }

  // 3) 用「最新 state」重新掛 watchdog
  try{
    const roomId = [...rooms.entries()].find(([_, r]) => r === room)?.[0];
    if (roomId) armRoomWatchdogs(roomId);
  }catch(e){
    console.error("[applyAndBroadcast -> armRoomWatchdogs] error:", e);
  }
}

// 判斷目前是否輪到 CPU（原本那個保留即可）
function isCpuTurn(room){
  const st = room.state;
  if (!st) return false;
  const idx = st.turnIndex;
  const p = st.players && st.players[idx];
  return !!(p && p.isCPU && p.alive);
}

const CARD_CPU_STEP_BEAT_MS = 250;

// Pace CPU actions after the actual venue and presentation acknowledgements.
function runCpuLoop(roomId){
  const room = rooms.get(roomId);
  if (!room) return;

  clearTimeout(room._cpuLoopTimer);
  room._cpuLoopTimer = null;
  room._cpuLoopToken = Number(room._cpuLoopToken || 0) + 1;
  const loopToken = room._cpuLoopToken;
  const isCurrent = () => rooms.get(roomId) === room && room._cpuLoopToken === loopToken;
  const isWaiting = () => cardVenueReady.waiting(room) || cardPresentationReady.waiting(room);

  const resume = () => {
    if (!isCurrent() || !room.state || isWaiting() || room._cpuLoopTimer) return;
    room._cpuLoopTimer = setTimeout(step, room._cpuFastForward ? 0 : CARD_CPU_STEP_BEAT_MS);
  };

  const step = () => {
    if (!isCurrent()) return;
    const roomNow = room;
    roomNow._cpuLoopTimer = null;

    const st = roomNow.state;
    if (!st || isWaiting()) return;
    if (roomNow._cpuChooseRetry?.state !== st) roomNow._cpuChooseRetry = null;

    if (st.turnStep === 'ended' || st.turnStep === 'end' || st.turnStep === 'score') {
      roomNow._cpuFastForward = false;
    }

    const pending = st.pending || null;

    // Paralysis is mandatory, not an optional human DRAW. Use the engine's
    // original turn-start path, after the shared venue/presentation barriers.
    // The next skip waits for this skip's presentation acknowledgement too.
    const skipped = st.players?.[st.turnIndex];
    if (!pending && st.turnStep === 'draw' && skipped?.alive && skipped.skipNext) {
      applyAndBroadcast(roomNow, {type:'DRAW', playerId:st.turnIndex}, io);
      resume();
      return;
    }

  // ---------- 先處理「不是自己回合」但輪到 CPU 回應的互動 ----------
    if (pending) {
      // 奎因：輪到 target 擲硬幣（QUEEN_COIN）
      if (pending.action === 'queen') {
        const tgt = pending.target;
        const victim = st.players[tgt];
        if (victim && victim.isCPU && victim.alive) {
          applyAndBroadcast(roomNow, {
            type: 'QUEEN_COIN',
            playerId: tgt,
          }, io);

          resume();
          return;
        }
      }

      // 大媽強化：被點名的玩家決定要不要交保護費（BIGMOM_CHOICE）
      if (pending.action === 'bigmom-pay') {
        const tgt = pending.target;
        const victim = st.players[tgt];
        if (victim && victim.isCPU && victim.alive) {
          const willPay = (victim.gold || 0) > 0;  // 有金幣就先選「付錢」避免直接死
          applyAndBroadcast(roomNow, {
            type: 'BIGMOM_CHOICE',
            playerId: tgt,
            payload: { choice: willPay ? 'pay' : 'die' },
          }, io);

          resume();
          return;
        }
      }

      // （順便補）羅傑被索隆丟出、在奧羅傑克森號上的預測，也可能是 CPU 要選
      if (pending.action === 'roger' && pending.caster != null) {
        const rogerIdx = pending.caster;           // 擁有羅傑的人
        const roger = st.players[rogerIdx];
        if (roger && roger.isCPU && roger.alive) {
          const targetIdx = pickCpuTargetSmart(st, rogerIdx, {
            for: 'roger',
            avoidProtected: false,
            avoidDodging: false,
          });
          if (targetIdx != null) {
            applyAndBroadcast(roomNow, {
              type: 'PICK_TARGET',
              playerId: rogerIdx,
              payload: { target: targetIdx },
            }, io);

            resume();
            return;
          }
        }
        // A discarded Roger belongs to its holder, not the current turn player.
        return;
      }
    }

    // 目前只讓「輪到的玩家是 CPU」時自動動作
    const meIdx = st.turnIndex;
    const me = st.players && st.players[meIdx];
    if (!me || !me.isCPU || !me.alive) {
      return; // 不輪到 CPU → 不動
    }

    // ========= ① 先處理 pending 的互動 =========
    if (pending) {
      const act = pending.action;

      // --- 1 騙人布：選目標 → 猜尾數 ---
      if (act === 'usopp') {
        if (!pending.extra || pending.extra.target == null) {
          const targetIdx = pickCpuTargetSmart(st, meIdx, {
            for: 'usopp',
            avoidProtected: true,
            avoidDodging: true,
          });
          if (targetIdx == null) return;

          applyAndBroadcast(roomNow, {
            type: 'PICK_TARGET',
            playerId: meIdx,
            payload: { target: targetIdx },
          }, io);

          resume();
          return;
        }

        const d = pickCpuDigitSmart(st, meIdx, pending.extra.target);
        applyAndBroadcast(roomNow, {
          type: 'PICK_DIGIT',
          playerId: meIdx,
          payload: { digit: d },
        }, io);

        resume();
        return;
      }

      // --- 2 羅賓：選一個人偷看 ---
      if (act === 'robin') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'robin',
          avoidProtected: false,
          avoidDodging: false,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 3 香吉士：挑一個人決鬥 ---
      if (act === 'sanji') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'sanji',
          avoidProtected: true,
          avoidDodging: true,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 5 索隆：選一個人丟手牌 ---
      if (act === 'zoro') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'zoro',
          avoidProtected: true,
          avoidDodging: true,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 6 羅：選一個人交換 ---
      if (act === 'law') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'law',
          avoidProtected: false,
          avoidDodging: false,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 7 娜美（強化）：選一個人麻痺 ---
      if (act === 'nami') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'nami',
          avoidProtected: true,
          avoidDodging: true,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 10 凱多：選一個人決鬥（無視保護/閃避） ---
      if (act === 'kaido') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'kaido',
          avoidProtected: false,
          avoidDodging: false,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 16 青雉：選一個人凍結 ---
      if (act === 'aokiji') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'aokiji',
          avoidProtected: true,
          avoidDodging: true,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 13 基拉：each acknowledged presentation advances one stage ---
      if (act === 'killer') {
        const confirmed = pending.extra?.disarmedTarget;
        const targetIdx = Number.isInteger(confirmed) ? confirmed : pickCpuTargetSmart(st, meIdx, {
          for: 'killer', avoidProtected: false, avoidDodging: false,
        });
        if (targetIdx == null) return;
        if (!pending.extra?.boost || !Number.isInteger(confirmed)) {
          applyAndBroadcast(roomNow, { type:'PICK_TARGET', playerId:meIdx, payload:{target:targetIdx} }, io);
          resume();
          return; // Wait for all viewers before choosing duel/cancel.
        }
        const keepId = typeof pending.extra.keep === 'number' ? pending.extra.keep : st.players[meIdx]?.hand;
        const willDuel = typeof keepId === 'number' && tail(keepId) >= 7;
        applyAndBroadcast(roomNow, willDuel
          ? {type:'PICK_TARGET',playerId:meIdx,payload:{target:targetIdx,duel:true}}
          : {type:'PICK_CANCEL',playerId:meIdx}, io);
        resume();
        return;
      }

      // --- 14 大媽強化（萬國）：選一個人收保護費/處刑 ---
      if (act === 'bigmom') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'bigmom',
          avoidProtected: true,
          avoidDodging: true,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 14 大媽一般：自己擲硬幣拿保護/閃避 ---
      if (act === 'bigmom-coin') {
        applyAndBroadcast(roomNow, {
          type: 'BIGMOM_COIN',
          playerId: meIdx,
        }, io);

        resume();
        return;
      }

      // --- 8 魯夫：第一次決鬥 + 第二次決鬥（只影響一般魯夫） ---
      if (act === 'luffy') {
        // 第一次決鬥：先挑一個人
        if (!pending.extra || !pending.extra.firstDone) {
          const targetIdx = pickCpuTargetSmart(st, meIdx, {
            for: 'luffy',
            avoidProtected: true,
            avoidDodging: true,
          });
          if (targetIdx == null) return;

          applyAndBroadcast(roomNow, {
            type: 'PICK_TARGET',
            playerId: meIdx,
            payload: { target: targetIdx },
          }, io);

          resume();
          return;
        }

        // 已做過第一次 → 第二次決鬥（沒有合適對象就傳 -1）
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'luffy-second',
          avoidProtected: true,
          avoidDodging: true,
        });
        const sendTarget = (targetIdx == null) ? -1 : targetIdx;

        applyAndBroadcast(roomNow, {
          type: 'LUFFY_SECOND',
          playerId: meIdx,
          payload: { target: sendTarget },
        }, io);

        // 第二次決鬥送出後，也可以留一點動畫時間
        resume();
        return;
      }


      // --- 8 魯夫魚人島強化：是否發動全場大砍 ---
      if (act === 'luffy-boost') {
        applyAndBroadcast(roomNow, {
          type: 'LUFFY_BOOST_COMMIT',
          playerId: meIdx,
          payload: { go: true },   // CPU 一律選發動
        }, io);

        resume();
        return;
      }

      // --- 19 羅傑（有奧羅傑克森號）：預測勝者 ---
      if (act === 'roger') {
        const targetIdx = pickCpuTargetSmart(st, meIdx, {
          for: 'roger',
          avoidProtected: false,
          avoidDodging: false,
        });
        if (targetIdx == null) return;

        applyAndBroadcast(roomNow, {
          type: 'PICK_TARGET',
          playerId: meIdx,
          payload: { target: targetIdx },
        }, io);

        resume();
        return;
      }

      // --- 17 黑鬍子強化：頂牌多選覆蓋 teach-multipick ---
      if (act === 'teach-multipick') {
        const n = pending.n || 0;
        const cards = Array.isArray(pending.cards) ? pending.cards : [];

        // 簡單策略：優先覆蓋「尾數高」的牌，避免大家抽到太強的牌
        const withTail = cards.map((id, idx) => ({
          idx,
          tail: (typeof id === 'number') ? ((id % 10 + 10) % 10) : 0,
        }));

        // 尾數由大到小排序
        withTail.sort((a, b) => b.tail - a.tail);

        // 覆蓋至少一張，預設覆蓋一半（無條件進位）
        const coverCount = Math.max(1, Math.ceil(n / 2));
        const pickedIndices = withTail.slice(0, coverCount).map(x => x.idx);

        applyAndBroadcast(roomNow, {
          type: 'MULTIPICK_COMMIT',
          playerId: meIdx,
          payload: { pickedIndices },
        }, io);

        resume();
        return;
      }

      // --- 15 卡塔庫栗強化：頂牌排序 kata-order ---
      if (act === 'kata-order') {
        // ORDER_COMMIT takes card IDs, in top-first order.
        const order = Array.isArray(pending.cards) ? pending.cards.slice() : [];

        applyAndBroadcast(roomNow, {
          type: 'ORDER_COMMIT',
          playerId: meIdx,
          payload: { order },
        }, io);

        resume();
        return;
      }


      // 其他暫時沒處理的 pending 先不動
      return;
    }

    // ========= ② 沒有 pending：正常「抽牌 → 出牌」 =========
    if (st.turnStep === 'draw') {
      applyAndBroadcast(roomNow, {
        type: 'DRAW',
        playerId: meIdx,
      }, io);
      resume();
      return;
    }

    if (st.turnStep === 'choose') {
      const retry = roomNow._cpuChooseRetry;
      const retryHere = retry?.state === st && retry.playerId === meIdx;
      if (retryHere && !retry.which) return;
      roomNow._cpuChooseRetry = null;

      const which = me.frozen
        ? (me.tempDraw != null ? 'drawn' : null)
        : (retryHere ? retry.which : pickCpuCardSmart(st, meIdx));
      if (which !== 'hand' && which !== 'drawn') return;

      applyAndBroadcast(roomNow, {
        type: 'PLAY_CARD',
        playerId: meIdx,
        payload: { which },
      }, io);

      const after = roomNow.state;
      const player = after?.players?.[meIdx];
      const rejected = after?.turnIndex === meIdx && after.turnStep === 'choose' &&
        !after.pending && player?.alive && player.isCPU &&
        player.hand === me.hand && player.tempDraw === me.tempDraw &&
        after.discard?.length === st.discard?.length;
      if (rejected) {
        // A rule rejection can itself open a presentation gate. Try the
        // alternate once, after that gate releases, using this exact state.
        const alternative = retryHere || player.frozen ? null
          : (which === 'hand' && player.tempDraw != null ? 'drawn'
            : (which === 'drawn' && player.hand != null ? 'hand' : null));
        roomNow._cpuChooseRetry = { state: after, playerId: meIdx, which: alternative };
        if (!alternative) return;
      }
      resume();
      return;
    }

    // 其他 turnStep（例如結算中 / 換人中） → 不再自動動作
  };

  resume();
}




// ——— Socket.IO ———
io.on("connection", (socket) => {
  boardFighting.attach(socket);
  desktopDistribution.installSocketGuard(socket);
  let joinedRoom = null;
  // Pin Board identity to verified account state before any lobby or state handler.
  socket.use((packet, next) => {
    const event = String(packet[0] || "");
    if(!event.startsWith("BOARD_")) return next();
    const data = packet[1] && typeof packet[1] === "object" ? packet[1] : {};
    const profile = authenticatedBoardProfile(socket, data.profile || socket.data.boardProfile || {});
    if(!profile && (BOARD_DB_PERSISTENCE_ENABLED || event.startsWith("BOARD_CAMPAIGN_"))){
      const ack = packet.findLast((entry) => typeof entry === "function");
      ack?.({ ok:false, error:"auth_required" });
      return;
    }
    if(profile) data.profile = profile;
    packet[1] = data;
    return next();
  });

  socket.on("CHESS_ROOM_LIST", (payload = {}, cb) => {
    const rooms = serializeChessRoomList({ includePlaying:payload.includePlaying !== false });
    socket.emit("CHESS_ROOM_LIST", { rooms });
    cb?.({ ok:true, rooms });
  });

  socket.on("CHESS_JOIN_ROOM", (payload = {}, cb) => {
    try{
      const authenticatedProfile = socket.data.socialProfile;
      if(!authenticatedProfile || !(Number(authenticatedProfile.userId) > 0)) return cb?.({ ok:false, error:"auth_required" });
      const profile = normalizeChessProfile({ ...payload.profile, ...authenticatedProfile });
      const wantsCreate = !!payload.create;
      const wantsSpectate = payload.role === "spectator" || payload.spectate === true;
      let roomCode = sanitizeChessRoomCode(payload.roomCode || payload.roomId || "");
      let room = roomCode ? chessRooms.get(roomCode) : null;
      if(!room && wantsCreate){
        room = createChessRoom(roomCode || makeChessRoomCode(), profile, payload.settings || {});
        roomCode = room.roomCode;
      }
      if(!room) return cb?.({ ok:false, error:"not_found" });
      cancelChessRoomCleanup(room);

      if(wantsSpectate){
        if(!room.settings.allowSpectators) return cb?.({ ok:false, error:"spectators_disabled" });
        room.spectators.set(socket.id, profile);
        room.sockets.set(socket.id, { role:"spectator", userId:profile.userId, clientId:profile.clientId });
      }else{
        const existing = room.players.find((player) => Number(player.userId) === Number(profile.userId));
        if(room.status === "playing" && !existing && !payload.allowPlayingJoin){
          return cb?.({ ok:false, error:"playing" });
        }
        const joined = upsertChessPlayer(room, profile, socket.id);
        if(!joined.ok) return cb?.({ ok:false, error:joined.error || "join_failed" });
      }

      socket.data.chessRoomCode = room.roomCode;
      socket.data.chessProfile = profile;
      socket.join(`chess:${room.roomCode}`);
      refreshChessRoomPresence(room);
      emitChessLobby(room);
      return cb?.({
        ok:true,
        role:wantsSpectate ? "spectator" : "player",
        lobby:serializeChessLobby(room),
        rooms:serializeChessRoomList(),
      });
    }catch(error){
      console.error("[CHESS_JOIN_ROOM] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_UPDATE_SETTINGS", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(Number(member.userId) !== Number(room.hostUserId)) return cb?.({ ok:false, error:"host_only" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      const settings = payload.settings || {};
      if(settings.phase != null && !["waiting", "preparation"].includes(String(settings.phase))){
        return cb?.({ ok:false, error:"invalid_phase" });
      }
      const next = normalizeChessSettings(settings, room.settings);
      if(next.phase !== room.settings.phase){
        if(room.settings.phase !== "waiting" || next.phase !== "preparation"){
          return cb?.({ ok:false, error:"invalid_phase_transition" });
        }
        if(room.players.length !== room.maxPlayers) return cb?.({ ok:false, error:"need_opponent" });
        if(room.players.some((player) => !player.isCPU && (!player.ready || !chessPlayerOnline(room, player)))){
          return cb?.({ ok:false, error:"not_all_ready" });
        }
        // Waiting-room readiness is not a locked loadout. Reset both human
        // seats atomically so every peer sees the same preparation snapshot.
        room.players.forEach((player) => { player.ready = !!player.isCPU; });
      }
      room.settings = next;
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_UPDATE_SETTINGS] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_UPDATE_LOADOUT", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      if(room.settings.phase !== "preparation") return cb?.({ ok:false, error:"not_preparation" });
      if(room.players.length !== room.maxPlayers) return cb?.({ ok:false, error:"need_opponent" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      const next = normalizeChessLoadout(payload, member);
      Object.assign(member, next, { ready:false });
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_UPDATE_LOADOUT] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_LOBBY_READY", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(payload.ready !== false && !chessLoadoutsReady(room)) return cb?.({ ok:false, error:"loadout_required" });
      member.ready = typeof payload.ready === "boolean" ? payload.ready : !member.ready;
      room.chat.push({ system:true, text:`${member.name}${member.ready ? "已準備完成" : "取消了準備"}。`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_LOBBY_READY] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_LOBBY_CHAT", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const meta = room.sockets.get(socket.id);
      if(!meta) return cb?.({ ok:false, error:"not_joined" });
      const profile = meta.role === "spectator"
        ? room.spectators.get(socket.id)
        : room.players.find((player) => Number(player.userId) === Number(meta.userId));
      const text = String(payload.text || "").trim().slice(0, 240);
      if(!text) return cb?.({ ok:false, error:"empty" });
      room.chat.push({ name:profile?.name || "觀戰者", avatar:profile?.avatar || 1, userId:profile?.userId || 0, text, ts:Date.now() });
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true });
    }catch(error){
      console.error("[CHESS_LOBBY_CHAT] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_ADD_CPU", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(Number(member.userId) !== Number(room.hostUserId)) return cb?.({ ok:false, error:"host_only" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      if(room.players.length >= room.maxPlayers) return cb?.({ ok:false, error:"full" });
      const difficulty = normalizeChessSettings({ cpuDifficulty:payload.difficulty }, room.settings).cpuDifficulty;
      const labels = { easy:"簡單", normal:"普通", hard:"困難", despair:"絕望" };
      const host = room.players.find((player) => Number(player.userId) === Number(room.hostUserId)) || room.players[0];
      const hostBattlefieldIndex = Math.max(0, CHESS_BATTLEFIELD_IDS.indexOf(host?.battlefieldId));
      room.settings = normalizeChessSettings({ mode:"cpu", cpuDifficulty:difficulty }, room.settings);
      room.players.push({
        userId:-9001,
        clientId:"chess-cpu-1",
        name:`CPU・${labels[difficulty]}`,
        avatar:1,
        title:"電腦棋士",
        color:room.players.some((player) => player.color === "w") ? "b" : "w",
        isHost:false,
        ready:true,
        online:true,
        isCPU:true,
        cpuDifficulty:difficulty,
        factionId:oppositeChessFaction(host?.factionId),
        battlefieldId:CHESS_BATTLEFIELD_IDS[(hostBattlefieldIndex + 1) % CHESS_BATTLEFIELD_IDS.length],
      });
      resetChessPreparation(room);
      room.chat.push({ system:true, text:`CPU・${labels[difficulty]} 已加入房間。`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_ADD_CPU] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_REMOVE_CPU", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(Number(member.userId) !== Number(room.hostUserId)) return cb?.({ ok:false, error:"host_only" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      const cpu = room.players.find((player) => player.isCPU);
      if(!cpu) return cb?.({ ok:false, error:"cpu_only" });
      room.players = room.players.filter((player) => !player.isCPU);
      room.settings = normalizeChessSettings({ mode:"online" }, room.settings);
      resetChessPreparation(room);
      room.chat.push({ system:true, text:`${cpu.name} 已離開房間。`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitChessLobby(room);
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_REMOVE_CPU] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_START_GAME", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(Number(member.userId) !== Number(room.hostUserId)) return cb?.({ ok:false, error:"host_only" });
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      if(room.settings.phase !== "preparation") return cb?.({ ok:false, error:"not_preparation" });
      if(room.players.length !== room.maxPlayers) return cb?.({ ok:false, error:"need_opponent" });
      if(!chessLoadoutsReady(room)) return cb?.({ ok:false, error:"loadout_required" });
      if(room.players.some((player) => !player.isCPU && (!player.ready || !chessPlayerOnline(room, player)))) return cb?.({ ok:false, error:"not_all_ready" });
      const whitePlayer = room.players.find((player) => player.color === "w") || room.players[0];
      const blackPlayer = room.players.find((player) => player.color === "b") || room.players[1];
      const battlefield = resolveChessBattlefield(room);
      room.settings = {
        ...normalizeChessSettings({
          hostFaction:whitePlayer.factionId,
          battlefieldId:battlefield.battlefieldId,
        }, room.settings),
        battlefieldChoices:battlefield.battlefieldChoices,
        battlefieldResolution:battlefield.battlefieldResolution,
        whiteFaction:whitePlayer.factionId,
        blackFaction:blackPlayer.factionId,
      };
      room.status = "playing";
      room.chess = new Chess();
      room.fen = CHESS_START_FEN;
      room.moveSequence = 0;
      room.lastMove = null;
      room.matchId = crypto.randomUUID();
      room.matchParticipants = room.players.map((player) => ({
        color:player.color,
        userId:player.isCPU ? null : Number(player.userId),
        isCPU:!!player.isCPU,
      }));
      room.chessMatchRecorded = false;
      room.chessMatchRecordPromise = null;
      room.updatedAt = Date.now();
      emitChessLobby(room);
      io.to(`chess:${room.roomCode}`).emit("CHESS_NAV_GAME", { lobby:serializeChessLobby(room) });
      return cb?.({ ok:true, lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_START_GAME] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_JOIN_GAME", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const authenticatedProfile = socket.data.socialProfile;
      if(!authenticatedProfile || !(Number(authenticatedProfile.userId) > 0)) return cb?.({ ok:false, error:"auth_required" });
      const profile = normalizeChessProfile({ ...(payload.profile || socket.data.chessProfile || {}), ...authenticatedProfile });
      const wantsSpectate = payload.role === "spectator" || payload.spectate === true;
      if(wantsSpectate){
        if(!room.settings.allowSpectators) return cb?.({ ok:false, error:"spectators_disabled" });
        room.spectators.set(socket.id, profile);
        room.sockets.set(socket.id, { role:"spectator", userId:profile.userId, clientId:profile.clientId });
      }else{
        const existing = room.players.find((player) => Number(player.userId) === Number(profile.userId));
        if(!existing) return cb?.({ ok:false, error:"not_room_member" });
        const joined = upsertChessPlayer(room, profile, socket.id);
        if(!joined.ok) return cb?.({ ok:false, error:joined.error || "join_failed" });
      }
      socket.data.chessRoomCode = room.roomCode;
      socket.data.chessProfile = profile;
      socket.join(`chess:${room.roomCode}`);
      refreshChessRoomPresence(room);
      emitChessLobby(room);
      return cb?.({ ok:true, role:wantsSpectate ? "spectator" : "player", lobby:serializeChessLobby(room) });
    }catch(error){
      console.error("[CHESS_JOIN_GAME] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_MOVE", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.status !== "playing") return cb?.({ ok:false, error:"not_playing" });
      const member = chessRoomMember(room, socket);
      if(!member || member.isCPU) return cb?.({ ok:false, error:"not_player" });
      const beforeFen = String(payload.beforeFen || "").trim();
      const move = payload.move && typeof payload.move === "object" ? payload.move : {};
      if(beforeFen !== room.fen) return cb?.({ ok:false, error:"stale_state", game:{ fen:room.fen, moveSequence:room.moveSequence } });
      if(Number(payload.moveSequence) !== Number(room.moveSequence)) return cb?.({ ok:false, error:"stale_sequence", game:{ fen:room.fen, moveSequence:room.moveSequence } });
      const turnColor = String(beforeFen.split(/\s+/)[1] || "");
      let moveActor = member;
      if(turnColor !== member.color){
        const cpu = room.players.find((player) => player.isCPU && player.color === turnColor);
        const hostCanDriveCpu = cpu && Number(member.userId) === Number(room.hostUserId) && payload.cpu === true;
        if(!hostCanDriveCpu) return cb?.({ ok:false, error:"not_your_turn" });
        moveActor = cpu;
      }
      if(!/^[a-h][1-8]$/.test(String(move.from || "")) || !/^[a-h][1-8]$/.test(String(move.to || ""))){
        return cb?.({ ok:false, error:"invalid_move" });
      }
      if(move.promotion != null && String(move.promotion) !== "" && !/^[qrbn]$/.test(String(move.promotion))) return cb?.({ ok:false, error:"invalid_promotion" });
      // Keep one server-owned engine per room: rebuilding from a FEN would
      // lose repetition history. Client afterFen/SAN/capture flags are advisory.
      if(!room.chess || room.chess.fen() !== room.fen) return cb?.({ ok:false, error:"invalid_server_state" });
      let legalMove;
      try {
        legalMove = room.chess.move({ from:String(move.from), to:String(move.to),
          ...(move.promotion ? { promotion:String(move.promotion) } : {}) });
      } catch (_) { return cb?.({ ok:false, error:"illegal_move", game:{ fen:room.fen, moveSequence:room.moveSequence } }); }
      if(!legalMove) return cb?.({ ok:false, error:"illegal_move" });
      room.fen = room.chess.fen();
      room.moveSequence += 1;
      room.lastMove = {
        from:legalMove.from,
        to:legalMove.to,
        promotion:legalMove.promotion || "",
        san:legalMove.san,
        captured:!!legalMove.captured,
        byUserId:moveActor.userId,
        sequence:room.moveSequence,
        at:Date.now(),
      };
      room.updatedAt = Date.now();
      const gameOver = room.chess.isGameOver();
      if(gameOver) room.status = "ended";
      const committed = { roomCode:room.roomCode, game:{ fen:room.fen, moveSequence:room.moveSequence, lastMove:room.lastMove, gameOver } };
      io.to(`chess:${room.roomCode}`).emit("CHESS_MOVE_COMMITTED", committed);
      if(gameOver){
        emitChessLobby(room);
        void recordChessResult(room);
      }
      return cb?.({ ok:true, ...committed });
    }catch(error){
      console.error("[CHESS_MOVE] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_GAME_OVER", async (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const member = chessRoomMember(room, socket);
      if(!member) return cb?.({ ok:false, error:"not_joined" });
      if(!room.chess?.isGameOver()) return cb?.({ ok:false, error:"not_game_over" });
      room.status = "ended";
      room.updatedAt = Date.now();
      emitChessLobby(room);
      await recordChessResult(room);
      return cb?.({ ok:true });
    }catch(error){
      console.error("[CHESS_GAME_OVER] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("CHESS_LEAVE_ROOM", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeChessRoomCode(payload.roomCode || socket.data.chessRoomCode || "");
      const room = chessRooms.get(roomCode);
      if(!room) return cb?.({ ok:true, gone:true });
      const meta = room.sockets.get(socket.id);
      room.sockets.delete(socket.id);
      room.spectators.delete(socket.id);
      socket.leave(`chess:${room.roomCode}`);
      if(meta?.role === "player" && room.status === "waiting"){
        const leaving = room.players.find((player) => Number(player.userId) === Number(meta.userId));
        room.players = room.players.filter((player) => player.isCPU || Number(player.userId) !== Number(meta.userId));
        resetChessPreparation(room);
        if(leaving) room.chat.push({ system:true, text:`${leaving.name} 已離開房間。`, ts:Date.now() });
      }
      socket.data.chessRoomCode = "";
      refreshChessRoomPresence(room);
      if(room.players.every((player) => player.isCPU) && room.sockets.size === 0){
        chessRooms.delete(room.roomCode);
        emitChessRoomList();
      }else{
        emitChessLobby(room);
      }
      return cb?.({ ok:true });
    }catch(error){
      console.error("[CHESS_LEAVE_ROOM] error:", error);
      return cb?.({ ok:false, error:String(error?.message || error) });
    }
  });

  socket.on("BOARD_ROOM_LIST", (_payload = {}, cb) => {
    const rooms = serializeBoardRoomList();
    socket.emit("BOARD_ROOM_LIST", { rooms });
    cb?.({ ok:true, rooms });
  });

  socket.on("BOARD_CAMPAIGN_LIST", async (payload = {}, cb) => {
    try{
      const profile = authenticatedBoardProfile(socket, payload.profile);
      if(!profile) return cb?.({ ok:false, error:"auth_required" });
      const campaigns = await boardCampaignsForIdentity(profile, payload.includeRemoved === true);
      socket.emit("BOARD_CAMPAIGN_LIST", { campaigns });
      return cb?.({ ok:true, campaigns });
    }catch(error){ return cb?.({ ok:false, error:String(error?.message || error) }); }
  });

  socket.on("BOARD_CAMPAIGN_VISIBILITY", async (message = {}, cb) => {
    try{
      const profile = authenticatedBoardProfile(socket, message.profile);
      if(!profile) return cb?.({ ok:false, error:"auth_required" });
      if(!["remove", "restore"].includes(message.action)) return cb?.({ ok:false, error:"invalid_action" });
      const id = sanitizeBoardCampaignId(message.campaignId);
      if(!id || String(message.campaignId) !== id) return cb?.({ ok:false, error:"campaign_not_found" });
      const result = await withBoardCampaignWriteLock(id, async () => {
        const campaign = await readBoardCampaign(id);
        if(!boardCampaignFindMember(campaign, profile)) return { ok:false, error:"not_campaign_member" };
        if(!Number.isSafeInteger(message.expectedRevision) || message.expectedRevision !== Number(campaign.revision || 0)) return { ok:false, error:"revision_conflict" };
        if(!Number.isSafeInteger(message.expectedVisibilityRevision) || message.expectedVisibilityRevision < 0) return { ok:false, error:"revision_conflict" };
        if(message.action === "remove" && boardCampaignInUseByIdentity(id, profile)) return { ok:false, error:"campaign_in_use" };
        const preference = await setBoardCampaignVisibility(campaign, profile, message.action === "remove", message.expectedVisibilityRevision);
        return { ok:true, campaignId:id, ...preference };
      });
      if(result.ok){
        for(const peer of io.sockets.sockets.values()){
          if(Number(peer.data.socialProfile?.userId ?? peer.data.boardProfile?.userId) === Number(profile.userId)) peer.emit("BOARD_CAMPAIGN_VISIBILITY_UPDATED", { campaignId:id });
        }
      }
      return cb?.(result);
    }catch(error){ return cb?.({ ok:false, error:error?.code === "ENOENT" ? "campaign_not_found" : String(error?.message || error) }); }
  });

  socket.on("BOARD_CAMPAIGN_OPEN", async (payload = {}, cb) => {
    try{
      const profile = authenticatedBoardProfile(socket, payload.profile);
      if(!profile) return cb?.({ ok:false, error:"auth_required" });
      return await withBoardCampaignWriteLock(payload.campaignId, async () => {
      let campaign = await readBoardCampaignForOpen(sanitizeBoardCampaignId(payload.campaignId), payload);
      if(!boardCampaignFindMember(campaign, profile)) return cb?.({ ok:false, error:"not_campaign_member" });
      if((await boardCampaignPreferences(profile)).get(campaign.campaignId)?.removedAt) return cb?.({ ok:false, error:"campaign_removed" });
      let mode = ["solo", "copy"].includes(String(payload.mode)) ? String(payload.mode) : "gather";
      const needsCopy = mode === "copy" || payload.backupRevision != null || payload.legacyBranch === true || (mode === "solo" && campaign.members.length > 1);
      if(needsCopy){
        campaign = await writeBoardCampaign(voyageRecords.copy(campaign, profile, payload));
        mode = "solo";
      }else if(Number(campaign.schemaVersion) !== 2){
        // Preserve all v1 branches and source files. Migrate only the intact base world.
        const legacy = campaign;
        const migrationId = `VL${crypto.createHash("sha256").update(legacy.campaignId).digest("hex").slice(0,24).toUpperCase()}`;
        campaign = await withBoardCampaignWriteLock(migrationId, async () => {
          try { return await readBoardCampaign(migrationId); }
          catch(error){ if(error?.code !== "ENOENT") throw error; }
          try { return await writeBoardCampaign(voyageRecords.create({ campaignId:migrationId, payload:boardCampaignBasePayload(legacy), members:legacy.members, name:legacy.roomName, parentCampaignId:legacy.campaignId })); }
          catch(error){ if(error?.message !== "revision_conflict") throw error; return readBoardCampaign(migrationId); }
        });
      }
      if(campaign.members.length === 1) mode = "solo";
      const avatars = await boardCampaignAvatarProjection([campaign], profile);
      let room = mode === "gather" ? boardCampaignActiveGatherRoom(campaign.campaignId) : null;
      if(room){
        const joined = joinBoardCampaignRoom(room, profile, socket.id);
        if(!joined.ok) return cb?.(joined);
      }else{
        const created = createBoardCampaignRoom(campaign, profile, mode, avatars);
        if(!created.ok) return cb?.(created);
        room = created.room;
        room.sockets.set(socket.id, { userId:profile.userId, clientId:profile.clientId, campaignNavigationPending:mode === "solo" });
      }
      detachBoardSocketFromOtherRooms(socket, room.roomCode);
      socket.data.boardRoomCode = room.roomCode;
      socket.data.boardProfile = profile;
      socket.join(`board:${room.roomCode}`);
      if(mode === "solo" && !room.gamePayload){
        room.gamePayload = assembleBoardCampaignPayload(campaign, room);
        if(!isValidBoardSavePayload(room.gamePayload)) return cb?.({ ok:false, error:"campaign_assemble_failed" });
        room.gameVersion = 1; room.gameUpdatedAt = Date.now();
      }
      emitBoardLobby(room);
      return cb?.({ ok:true, campaignId:campaign.campaignId, revision:campaign.revision, campaign:serializeBoardCampaign(campaign, profile), mode, navigate:mode === "solo", roomCode:room.roomCode, lobby:serializeBoardLobby(room), hasState:!!room.gamePayload });
      });
    }catch(error){
      return cb?.({ ok:false, error:error?.code === "ENOENT" ? "campaign_not_found" : String(error?.message || error) });
    }
  });

  socket.on("BOARD_CAMPAIGN_SAVE", async (message = {}, cb) => {
    try{
      const profile = authenticatedBoardProfile(socket, message.profile);
      if(!profile) return cb?.({ ok:false, error:"auth_required" });
      const requestedRoom = boardRooms.get(sanitizeBoardRoomCode(message.roomCode || ""));
      const joinedRoom = boardRooms.get(sanitizeBoardRoomCode(socket.data.boardRoomCode || ""));
      if(requestedRoom?.mode === "foxy-party" || joinedRoom?.mode === "foxy-party" ||
        message.payload?.gameState?.mode === "foxy-party"){
        return cb?.({ ok:false, error:"party_not_persisted" });
      }
      if(message.action === "import" || message.action === "importLegacyRoom"){
        let payload = message.payload;
        if(message.action === "importLegacyRoom"){
          const originalRoom = String(message.roomCode || "").trim();
          if(!originalRoom || ["LOCAL", "RECOVERED"].includes(originalRoom.toUpperCase())) return cb?.({ ok:false, error:"original_room_required" });
          payload = (await readValidBoardSavePayload(originalRoom)).payload;
        }
        if(!voyageRecords.validPayload(payload)) return cb?.({ ok:false, error:"invalid_payload" });
        const player = payload.gameState.players.find((entry) => Number(entry.userId ?? entry.id) === Number(profile.userId));
        if(!player) return cb?.({ ok:false, error:"not_save_member" });
        const member = { key:boardCampaignMemberKey(profile), userId:profile.userId, name:profile.name, avatar:profile.avatar, title:profile.title, seatIndex:payload.gameState.players.indexOf(player) };
        const source = { schemaVersion:2, campaignId:"", revision:0, roomName:message.name || "舊存檔", members:[member], payload };
        const campaign = await writeBoardCampaign(voyageRecords.copy(source, profile, { name:message.name || "匯入的個人航海錄" }));
        return cb?.({ ok:true, campaignId:campaign.campaignId, revision:campaign.revision, campaign:serializeBoardCampaign(campaign, profile) });
      }
      if(message.action === "rename"){
        const id = sanitizeBoardCampaignId(message.campaignId);
        return await withBoardCampaignWriteLock(id, async () => {
          const campaign = await readBoardCampaign(id);
          if(!boardCampaignFindMember(campaign, profile)) return cb?.({ ok:false, error:"not_campaign_member" });
          if(Number(campaign.schemaVersion) !== 2) return cb?.({ ok:false, error:"legacy_copy_required" });
          if(Number(message.expectedRevision) !== Number(campaign.revision)) return cb?.({ ok:false, error:"revision_conflict", revision:campaign.revision });
          const next = { ...campaign, roomName:voyageRecords.nameOf(message.name), revision:campaign.revision + 1 };
          next.payload = boardCampaignClone(campaign.payload);
          next.payload.campaignContext = voyageRecords.context(next);
          const saved = await writeBoardCampaign(next, campaign.revision);
          for(const active of boardRooms.values()){
            if(active.campaignId !== id || Number(active.campaignRevision) !== Number(campaign.revision)) continue;
            active.campaignRevision = saved.revision; active.roomName = saved.roomName;
            const campaignContext = boardCampaignContextForRoom(active);
            if(active.gamePayload) active.gamePayload.campaignContext = campaignContext;
            io.to(`board:${active.roomCode}`).emit("BOARD_CAMPAIGN_SAVED", { campaign:serializeBoardCampaign(saved, profile), campaignContext, version:Number(active.gameVersion) });
          }
          return cb?.({ ok:true, campaignId:id, revision:saved.revision, campaign:serializeBoardCampaign(saved, profile) });
        });
      }
      const roomCode = sanitizeBoardRoomCode(message.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      const socketMeta = room?.sockets.get(socket.id);
      if(!room || !socketMeta || Number(socketMeta.userId) !== Number(profile.userId)) return cb?.({ ok:false, error:"not_joined" });
      const result = await saveBoardCampaignProgress(room, profile, message);
      if(!result.ok) return cb?.(result);
      io.to(`board:${room.roomCode}`).emit("BOARD_CAMPAIGN_SAVED", { campaign:result.campaign, campaignContext:result.campaignContext, version:result.version });
      return cb?.(result);
    }catch(error){ return cb?.({ ok:false, error:error?.code === "ENOENT" ? "save_not_found" : String(error?.message || error) }); }
  });

  socket.on("BOARD_JOIN_ROOM", (payload = {}, cb) => {
    try{
      let profile = normalizeBoardProfile(payload.profile || {});
      const wantsCreate = !!payload.create;
      let roomCode = sanitizeBoardRoomCode(payload.roomCode || payload.roomId || "");
      let room = roomCode ? boardRooms.get(roomCode) : null;
      const createsParty = !room && wantsCreate && payload.mode === "foxy-party";
      if(createsParty || room?.mode === "foxy-party"){
        if(!supportedPartyProtocol(payload.partyProtocol) || (!createsParty && payload.partyProtocol < (room.partyProtocol || 1))) return cb?.({ ok:false, error:"party_update_required" });
        profile = authenticatedBoardProfile(socket, payload.profile);
        if(!profile) return cb?.({ ok:false, error:"auth_required" });
      }
      if(!room && wantsCreate){
        room = createBoardRoom(roomCode || makeBoardRoomCode(), profile);
        if(createsParty){
          room.mode = "foxy-party";
          room.partyProtocol = payload.partyProtocol;
          room.maxPlayers = partyCapacity(payload.partyProtocol);
          room.roomName = `弗克西派對・${profile.name}`;
        }
        roomCode = room.roomCode;
      }
      if(!room){
        return cb?.({ ok:false, error:"not_found" });
      }
      if(room.status === "playing" && (room.mode === "foxy-party" || !payload.allowPlayingJoin)){
        return cb?.({ ok:false, error:"playing" });
      }
      if(room.campaignId && room.status === "playing"){
        return cb?.({ ok:false, error:"campaign_locked" });
      }
      const joined = room.campaignId
        ? joinBoardCampaignRoom(room, profile, socket.id)
        : upsertBoardPlayer(room, profile, socket.id);
      if(!joined.ok) return cb?.({ ok:false, error:joined.error || "join_failed" });
      if(room.mode === "foxy-party") room.sockets.get(socket.id).partyProtocol = payload.partyProtocol;
      socket.data.boardRoomCode = room.roomCode;
      socket.data.boardProfile = profile;
      socket.join(`board:${room.roomCode}`);
      emitBoardLobby(room);
      return cb?.({ ok:true, lobby: serializeBoardLobby(room), rooms: serializeBoardRoomList() });
    }catch(e){
      console.error("[BOARD_JOIN_ROOM] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_LEAVE_ROOM", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(room){
        room.sockets.delete(socket.id);
        const meta = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
        const player = room.players.find((item) => Number(item.userId) === Number(meta.userId));
        if(player){
          if(room.campaignId && room.campaignMode === "gather"){
            player.online = false; player.ready = false;
            emitBoardLobby(room);
          }else if(room.campaignId){
            player.clientId = `board-proxy-${room.campaignId}-${player.userId}`;
            player.isCPU = true;
            player.isProxyCPU = true;
            player.proxyOwnerUserId = Number(player.userId || 0);
            player.ready = true;
            player.online = true;
            if(room.status === "playing"){
              room.campaignStartedHumanUserIds = (room.campaignStartedHumanUserIds || [])
                .filter((userId) => Number(userId) !== Number(player.userId));
            }
            emitBoardLobby(room);
          }else{
            player.online = false;
          }
        }
        socket.leave(`board:${room.roomCode}`);
        cleanupBoardRoom(room.roomCode);
      }
      socket.data.boardRoomCode = null;
      return cb?.({ ok:true });
    }catch(e){
      console.error("[BOARD_LEAVE_ROOM] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_LOBBY_READY", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      const player = room.players.find((item) => Number(item.userId) === Number(profile.userId));
      if(!player) return cb?.({ ok:false, error:"not_joined" });
      player.ready = typeof payload.ready === "boolean" ? payload.ready : !player.ready;
      room.chat.push({ system:true, text:`${player.name}${player.ready ? "已準備完成" : "取消了準備"}`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitBoardLobby(room);
      return cb?.({ ok:true, lobby: serializeBoardLobby(room) });
    }catch(e){
      console.error("[BOARD_LOBBY_READY] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_LOBBY_CHAT", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      const text = String(payload.text || "").trim().slice(0, 240);
      if(!text) return cb?.({ ok:false, error:"empty" });
      room.chat.push({ name:profile.name, avatar:profile.avatar, userId:profile.userId, text, ts:Date.now() });
      room.updatedAt = Date.now();
      emitBoardLobby(room);
      return cb?.({ ok:true });
    }catch(e){
      console.error("[BOARD_LOBBY_CHAT] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_ADD_CPU", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.campaignId) return cb?.({ ok:false, error:"campaign_fixed_roster" });
      const profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      if(Number(room.hostUserId) !== Number(profile.userId)){
        return cb?.({ ok:false, error:"host_only" });
      }
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      if(room.players.length >= Number(room.maxPlayers || 4)) return cb?.({ ok:false, error:"full" });
      const cpu = createBoardCpuPlayer(room);
      room.players.push(cpu);
      room.players.forEach((item) => {
        item.isHost = Number(item.userId) === Number(room.hostUserId);
      });
      room.chat.push({ system:true, text:`${cpu.name} 已加入等待室。`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitBoardLobby(room);
      return cb?.({ ok:true, lobby: serializeBoardLobby(room), rooms: serializeBoardRoomList() });
    }catch(e){
      console.error("[BOARD_ADD_CPU] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_REMOVE_CPU", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.campaignId) return cb?.({ ok:false, error:"campaign_fixed_roster" });
      const profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      if(Number(room.hostUserId) !== Number(profile.userId)){
        return cb?.({ ok:false, error:"host_only" });
      }
      if(room.status !== "waiting") return cb?.({ ok:false, error:"not_waiting" });
      const targetUserId = Number(payload.userId);
      const target = room.players.find((player) => Number(player.userId) === targetUserId);
      if(!boardPlayerIsCpu(target)) return cb?.({ ok:false, error:"cpu_only" });
      room.players = room.players.filter((player) => Number(player.userId) !== targetUserId);
      room.players.forEach((item) => {
        item.isHost = Number(item.userId) === Number(room.hostUserId);
      });
      room.chat.push({ system:true, text:`${target.name} 已離開等待室。`, ts:Date.now() });
      room.updatedAt = Date.now();
      emitBoardLobby(room);
      return cb?.({ ok:true, lobby: serializeBoardLobby(room), rooms: serializeBoardRoomList() });
    }catch(e){
      console.error("[BOARD_REMOVE_CPU] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_START_GAME", async (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      if(Number(room.hostUserId) !== Number(profile.userId)){
        return cb?.({ ok:false, error:"host_only" });
      }
      if(room.mode === "foxy-party"){
        const member = room.sockets.get(socket.id);
        const verified = authenticatedBoardProfile(socket, payload.profile);
        if(!verified || Number(verified.userId) !== Number(member?.userId) ||
          Number(member.userId) !== Number(room.hostUserId) || member.clientId !== verified.clientId){
          return cb?.({ ok:false, error:"host_only" });
        }
        if(room.status !== "waiting") return cb?.({ ok:false, error:"playing" });
        const humans = room.players.filter((player) => !boardPlayerIsCpu(player));
        const currentSockets = [...room.sockets.values()];
        if(humans.some(player => !currentSockets.some(meta =>
          supportedPartyProtocol(meta.partyProtocol) && meta.partyProtocol >= (room.partyProtocol || 1) && Number(meta.userId) === Number(player.userId) &&
          meta.clientId === player.clientId))){
          return cb?.({ ok:false, error:"party_update_required" });
        }
        const host = humans.find((player) => Number(player.userId) === Number(room.hostUserId));
        if(!host || humans.some(player => !player.online || (player !== host && !player.ready))){
          return cb?.({ ok:false, error:"not_all_ready" });
        }
        const partyRoundId = crypto.randomUUID();
        room.partyRoundId = partyRoundId;
        const players = [host, ...humans.filter(player => player !== host)].map(player => ({
          id: String(player.userId), userId: player.userId, clientId: player.clientId,
          name: player.name, isCPU: false, coins: 0, inventory: { items: {} }, location: { kind: "party" },
        }));
        room.gamePayload = { schemaVersion: 2, roomCode, battleState: null, gameState: {
          mode: room.mode, partyRoundId, seed: partyRoundId, phase: "main", round: 1,
          currentPlayerIndex: 0, players, fightingEventSequence: 0, ...(room.partyProtocol === 3 ? { partyProtocol: 3 } : {}),
        } };
        room.gameVersion = Number(room.gameVersion || 0) + 1;
        room.gameUpdatedAt = Date.now();
      }
      if(room.campaignId){
        if(!boardCampaignMembersPresent(room)) return cb?.({ ok:false, error:"campaign_members_missing" });
        const joinedHumans = room.players.filter((player) => !boardPlayerIsCpu(player));
        const notReady = joinedHumans.filter((player) => !player.ready);
        if(notReady.length) return cb?.({ ok:false, error:"not_all_ready" });
        const campaign = await readBoardCampaignForOpen(room.campaignId);
        if(Number(campaign.revision) !== Number(room.campaignRevision)) return cb?.({ ok:false, error:"revision_conflict", revision:campaign.revision });
        room.gamePayload = assembleBoardCampaignPayload(campaign, room);
        if(!isValidBoardSavePayload(room.gamePayload)) return cb?.({ ok:false, error:"campaign_assemble_failed" });
        room.gameVersion = Math.max(1, Number(room.gameVersion || 0) + 1);
        room.gameUpdatedAt = Date.now();
        room.campaignStartedHumanUserIds = joinedHumans.map((player) => Number(player.userId));
        for(const meta of room.sockets.values()) meta.campaignNavigationPending = true;
      }
      room.status = "playing";
      room.updatedAt = Date.now();
      emitBoardLobby(room);
      io.to(`board:${room.roomCode}`).emit("BOARD_NAV_GAME", { roomCode: room.roomCode, lobby: serializeBoardLobby(room) });
      return cb?.({ ok:true });
    }catch(e){
      console.error("[BOARD_START_GAME] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_PARTY_RETURN", (message = {}, cb) => {
    const roomCode = sanitizeBoardRoomCode(message?.roomCode || "");
    const room = boardRooms.get(roomCode);
    const meta = room?.sockets.get(socket.id);
    const profile = authenticatedBoardProfile(socket);
    if(!profile || !meta || Number(meta.userId) !== Number(profile.userId) ||
      meta.clientId !== profile.clientId || Number(room.hostUserId) !== Number(meta.userId)){
      return cb?.({ ok:false, error:"host_only" });
    }
    const t = room.gamePayload?.gameState?.activeFightingTournament;
    if(room.mode !== "foxy-party" || room.status !== "playing" || !room.partyRoundId ||
      message.partyRoundId !== room.partyRoundId){
      return cb?.({ ok:false, error:"party_round_not_finished" });
    }
    const canReturn = t
      ? t.status === "resuming" && t.source?.kind === "party" &&
        t.source.partyRoundId === room.partyRoundId && t.eventId === message.eventId
      : message.eventId === undefined;
    if(!canReturn){
      return cb?.({ ok:false, error:"party_round_not_finished" });
    }
    const partyRoundId = room.partyRoundId;
    room.gamePayload = null;
    room.partyRoundId = null;
    room.gameVersion = Number(room.gameVersion || 0) + 1;
    room.status = "waiting";
    room.updatedAt = Date.now();
    room.players.forEach(player => { player.ready = false; });
    emitBoardLobby(room);
    io.to(`board:${roomCode}`).emit("BOARD_NAV_LOBBY", { roomCode, partyRoundId, lobby: serializeBoardLobby(room) });
    return cb?.({ ok:true });
  });

  socket.on("BOARD_JOIN_GAME", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      let profile = normalizeBoardProfile(payload.profile || socket.data.boardProfile || {});
      if(room.mode === "foxy-party"){
        const offeredProtocol = payload.partyProtocol ?? room.sockets.get(socket.id)?.partyProtocol;
        if(!supportedPartyProtocol(offeredProtocol) || offeredProtocol < (room.partyProtocol || 1)){
          return cb?.({ ok:false, error:"party_update_required" });
        }
        profile = authenticatedBoardProfile(socket, payload.profile);
        if(!profile) return cb?.({ ok:false, error:"auth_required" });
        if(room.status !== "playing" || !room.gamePayload?.gameState?.players.some(player =>
          Number(player.userId) === Number(profile.userId))){
          return cb?.({ ok:false, error:"party_not_member" });
        }
      }
      let joined = null;
      let discardedFightingCapability = false;
      if(room.campaignId && room.status === "playing"){
        const allowed = (room.campaignStartedHumanUserIds || []).some((userId) => Number(userId) === Number(profile.userId));
        const existing = room.players.find((player) => Number(player.userId) === Number(profile.userId));
        if(!allowed || !existing || boardPlayerIsCpu(existing)) return cb?.({ ok:false, error:"campaign_locked" });
        const activeConnection = Array.from(room.sockets.entries()).find(([activeSocketId, meta]) => (
          activeSocketId !== socket.id
          && Number(meta?.userId) === Number(profile.userId)
        ));
        if(activeConnection){
          const [activeSocketId, activeMeta] = activeConnection;
          const canTakeOverCampaignNavigation = activeMeta?.campaignNavigationPending === true
            && String(activeMeta?.clientId || "") === String(profile.clientId || "");
          if(!canTakeOverCampaignNavigation) return cb?.({ ok:false, error:"campaign_already_connected" });
          room.sockets.delete(activeSocketId);
          discardedFightingCapability = !!room.fightingCapabilities?.delete(activeSocketId) || discardedFightingCapability;
          const launcherSocket = io.sockets.sockets.get(activeSocketId);
          if(launcherSocket){
            launcherSocket.leave(`board:${room.roomCode}`);
            launcherSocket.data.boardRoomCode = "";
          }
        }
        clearBoardCampaignDisconnectTimer(room, profile.userId);
        Object.assign(existing, profile, { online:true, isCPU:false, isProxyCPU:false });
        room.sockets.set(socket.id, { userId:existing.userId, clientId:existing.clientId });
        joined = { ok:true, player:existing, reconnected:true };
      }else{
        for(const [activeSocketId, activeMeta] of Array.from(room.sockets.entries())){
          const sameUser = Number(activeMeta?.userId) === Number(profile.userId);
          const sameClient = String(activeMeta?.clientId || "") === String(profile.clientId || "");
          if(activeSocketId === socket.id || (!sameUser && !sameClient)) continue;
          room.sockets.delete(activeSocketId);
          discardedFightingCapability = !!room.fightingCapabilities?.delete(activeSocketId) || discardedFightingCapability;
          const previousSocket = io.sockets.sockets.get(activeSocketId);
          if(previousSocket){
            previousSocket.emit("BOARD_SOCKET_FENCED", { roomCode:room.roomCode, reason:"newer_connection" });
            previousSocket.leave(`board:${room.roomCode}`);
            previousSocket.data.boardRoomCode = "";
          }
        }
        joined = upsertBoardPlayer(room, profile, socket.id);
      }
      if(!joined.ok) return cb?.({ ok:false, error:joined.error || "join_failed" });
      socket.data.boardRoomCode = room.roomCode;
      socket.data.boardProfile = profile;
      socket.join(`board:${room.roomCode}`);
      const socketMeta = room.sockets.get(socket.id) || profile;
      if(room.mode === "foxy-party") socketMeta.partyProtocol = supportedPartyProtocol(payload.partyProtocol) ? Math.max(payload.partyProtocol, room.partyProtocol || 1) : (room.partyProtocol || 1);
      const worldBindingChanged = rebindBoardWorldClientAfterJoin(room, socket, joined.player);
      boardStateSender.reset(socket, payload.stateEncoding);
      const canSeedState = boardSocketIsRoomHost(room, socketMeta);
      const knownVersion = Math.max(0, Number(payload.knownVersion || 0));
      const hasPendingState = payload.hasPendingState === true;
      const canResumePendingState = !worldBindingChanged && !!room.gamePayload && hasPendingState && (
        Number(room.gameVersion || 0) === knownVersion
        || (
          Number(room.gameVersion || 0) === knownVersion + 1
          && String(room.gameSourceClientId || "") === String(profile.clientId || "")
        )
      );
      socket.emit("BOARD_LOBBY", { lobby: serializeBoardLobby(room) });
      if(room.gamePayload && !canResumePendingState){
        boardStateSender.send(socket, {
          roomCode: room.roomCode,
          payload: room.gamePayload,
          version: room.gameVersion,
          sourceClientId: room.gameSourceClientId || "",
        }, { full: true });
      }else if(!room.gamePayload){
        socket.to(`board:${room.roomCode}`).emit("BOARD_STATE_REQUEST", { roomCode: room.roomCode, requesterClientId: profile.clientId });
      }
      emitBoardLobby(room);
      if(worldBindingChanged){
        const packet = { roomCode:room.roomCode, payload:room.gamePayload, version:room.gameVersion, sourceClientId:room.gameSourceClientId, reason:"player-identity-rebound" };
        const peers = io.sockets.adapter.rooms.get(`board:${room.roomCode}`);
        let text;
        for(const peerId of peers || []){
          if(peerId === socket.id || !room.sockets.has(peerId)) continue;
          const peer = io.sockets.sockets.get(peerId);
          if(!peer) continue;
          text ??= JSON.stringify(room.gamePayload);
          boardStateSender.send(peer, packet, { full:true, text });
        }
      }
      if(worldBindingChanged || discardedFightingCapability) boardFighting.emitCapabilities(room);
      return cb?.({
        ok:true,
        lobby: serializeBoardLobby(room),
        hasState: !!room.gamePayload,
        stateCurrent: canResumePendingState,
        canSeedState,
        version: room.gameVersion,
      });
    }catch(e){
      console.error("[BOARD_JOIN_GAME] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_GAME_STATE", (message = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(message.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(room.mode === "foxy-party" || message.payload?.gameState?.mode === "foxy-party"){
        return cb?.({ ok:false, error:"party_authority_only" });
      }
      const socketMeta = room.sockets.get(socket.id);
      if(!socketMeta) return cb?.({ ok:false, error:"stale_socket", version:Number(room.gameVersion || 0) });
      let payload = message.payload;
      if(!isValidBoardSavePayload(payload)) return cb?.({ ok:false, error:"invalid_payload" });
      payload = boardPayloadWithCurrentAvatars(room, payload);
      const sourceClientId = String(socketMeta.clientId || "");
      if(!canAcceptBoardGameStateUpdate(room, socket, sourceClientId, payload, message.reason || "")){
        return cb?.({ ok:false, error:"not_your_turn" });
      }
      const currentVersion = Math.max(0, Number(room.gameVersion || 0));
      const declaredVersion = Number(message.version);
      const declaredBaseVersion = Number(message.baseVersion);
      const baseVersion = Number.isFinite(declaredBaseVersion)
        ? declaredBaseVersion
        : (Number.isFinite(declaredVersion) ? declaredVersion - 1 : -1);
      const nextVersion = currentVersion + 1;
      if(baseVersion !== currentVersion || (Number.isFinite(declaredVersion) && declaredVersion !== nextVersion)){
        return cb?.({ ok:false, error:"stale_version", version:currentVersion });
      }
      payload = boardPayloadWithPreservedSettings(room, socket, payload, message.reason || "");
      if(room.campaignId && Number(room.campaignRevision) > 0) payload.campaignContext = boardCampaignContextForRoom(room);
      else if(payload.campaignContext) { payload = { ...payload }; delete payload.campaignContext; }
      const version = nextVersion;
      room.gamePayload = payload;
      room.gameVersion = version;
      room.gameSourceClientId = sourceClientId;
      room.gameUpdatedAt = Date.now();
      room.updatedAt = Date.now();
      boardStateSender.broadcast(io, socket, { roomCode: room.roomCode, payload, version, sourceClientId, reason: message.reason || "" });
      boardFighting.emitCapabilities(room);
      return cb?.({ ok:true, version });
    }catch(e){
      console.error("[BOARD_GAME_STATE] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_GAME_EVENT", (message = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(message.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      const socketMeta = room.sockets.get(socket.id);
      if(!socketMeta) return cb?.({ ok:false, error:"stale_socket", stateVersion:Number(room.gameVersion || 0) });
      const event = message.event;
      if(!isValidBoardGameEvent(event)) return cb?.({ ok:false, error:"invalid_event" });
      const sourceClientId = String(socketMeta.clientId || "");
      if(!canAcceptBoardGameEvent(room, socket, sourceClientId)){
        return cb?.({ ok:false, error:"not_your_turn" });
      }
      const sequence = Math.max(0, Number(room.gameEventVersion || 0)) + 1;
      room.gameEventVersion = sequence;
      room.updatedAt = Date.now();
      socket.to(`board:${room.roomCode}`).emit("BOARD_GAME_EVENT", {
        roomCode: room.roomCode,
        event,
        sequence,
        stateVersion: Number(room.gameVersion || 0),
        sourceClientId,
      });
      return cb?.({ ok:true, sequence, stateVersion:Number(room.gameVersion || 0) });
    }catch(e){
      console.error("[BOARD_GAME_EVENT] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

  socket.on("BOARD_STATE_REQUEST", (payload = {}, cb) => {
    try{
      const roomCode = sanitizeBoardRoomCode(payload.roomCode || socket.data.boardRoomCode || "");
      const room = boardRooms.get(roomCode);
      if(!room) return cb?.({ ok:false, error:"not_found" });
      if(!room.sockets.has(socket.id)) return cb?.({ ok:false, error:"stale_socket", version:Number(room.gameVersion || 0) });
      if(room.gamePayload){
        boardStateSender.send(socket, {
          roomCode: room.roomCode,
          payload: room.gamePayload,
          version: room.gameVersion,
          sourceClientId: room.gameSourceClientId || "",
        }, { full: true });
      }else{
        socket.to(`board:${room.roomCode}`).emit("BOARD_STATE_REQUEST", { roomCode: room.roomCode, requesterClientId: payload.requesterClientId || "" });
      }
      return cb?.({ ok:true, version:Number(room.gameVersion || 0) });
    }catch(e){
      console.error("[BOARD_STATE_REQUEST] error:", e);
      return cb?.({ ok:false, error:String(e?.message || e) });
    }
  });

// ===== Social auth (for friend dock presence / DM routing) =====
socket.on("SOCIAL_AUTH", async ({ secret, deviceId }, cb) => {
  try{
    const prof = currentSharedAvatarProfile(await getProfileBySecret(String(secret||"").trim()));
    if(!prof) return cb?.({ ok:false, error:"bad secret" });

    const uid = Number(prof.user_id);

const did = String(deviceId||"").trim();
const existing = loginLocks.get(uid);
if(existing){
  const sockets = existing.sockets ? existing.sockets.size : 0;
  const last = Number(existing.lastSeen||0) || 0;
  const active = (sockets>0) || ((Date.now()-last) <= LOGIN_LOCK_GRACE_MS);
  const bound = String(existing.deviceId||"");
  if(active && bound && did && bound !== did){
    // 擠下線模式：新裝置登入 → 強制把舊裝置踢下線，並把登入轉移到新裝置
    lockKickOthers(uid, socket.id, "takeover", did);
  }
}
lockTouch(uid, did, socket.id);

    socket.data.userId = uid;
    socket.data.socialProfile = { userId:uid, name:String(prof.name || ""), avatar:Number(prof.avatar) || 1 };
    markOnline(uid, socket.id);

    publishSharedAvatar(prof, String(secret || '').trim());

    return cb?.({ ok:true, me:{ userId: uid, name: prof.name || "", avatar: Number(prof.avatar)||1 } });
  }catch(e){
    console.error("[SOCIAL_AUTH] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

// ===== Presence update (page/scene) =====
// Can be sent from any page (including game.html) to mark user online and set their current page.
socket.on("PRESENCE_SET", async ({ secret, page, deviceId }, cb) => {
  try{
    const prof = currentSharedAvatarProfile(await getProfileBySecret(String(secret||"").trim()));
    if(!prof) return cb?.({ ok:false, error:"bad secret" });

    const uid = Number(prof.user_id);

const did = String(deviceId||"").trim();
const existing = loginLocks.get(uid);
if(existing){
  const sockets = existing.sockets ? existing.sockets.size : 0;
  const last = Number(existing.lastSeen||0) || 0;
  const active = (sockets>0) || ((Date.now()-last) <= LOGIN_LOCK_GRACE_MS);
  const bound = String(existing.deviceId||"");
  if(active && bound && did && bound !== did){
    // 擠下線模式：新裝置更新 presence → 踢掉舊裝置，並把登入轉移到新裝置
    lockKickOthers(uid, socket.id, "takeover", did);
  }
}
lockTouch(uid, did, socket.id);

    socket.data.userId = uid;
    socket.data.socialProfile = { userId:uid, name:String(prof.name || ""), avatar:Number(prof.avatar) || 1 };
    markOnline(uid, socket.id);

    const p = normalizePresencePage(page);
    if(p) userPage.set(uid, p);

    // notify this user's friends to refresh status (best-effort)
    try{
      const stats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
      const client = (stats.client && typeof stats.client==="object") ? stats.client : (stats.client = {});
      ensureSocial(client);
      const fs = client.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0);
      for(const fid of fs){
        emitToUser(fid, "FRIENDS_DIRTY", { by:"presence", userId: uid });
      }
    }catch(_){}

    return cb?.({ ok:true });
  }catch(e){
    console.error("[PRESENCE_SET] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});


socket.on("FRIENDS_GET", async ({ secret, launcher } = {}, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });

    const stats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const client = (stats.client && typeof stats.client==="object") ? stats.client : (stats.client = {});
    ensureSocial(client);

    const myId = Number(prof.user_id);
    const friends = client.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0);
    const reqIn = client.social.friend_in.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==myId);
    const reqOut = client.social.friend_out.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==myId);

    const wantIds = Array.from(new Set([...friends, ...reqIn, ...reqOut]));
    if(!wantIds.length){
      return cb?.({ ok:true, friends:[], requestsIn:[], requestsOut:[] });
    }

    const r = await pool.query(
      "SELECT user_id, name, avatar, jsonb_build_object('launcherOwnedV1', stats->'launcherOwnedV1', 'launcherAppearanceV1', stats->'launcherAppearanceV1', 'launcherCardV1', stats->'launcherCardV1', 'client', jsonb_build_object('shop', stats#>'{client,shop}')) AS stats FROM player_profiles WHERE user_id = ANY($1::int[])",
      [wantIds]
    );
    const rows = await withDisplayNames(pool, r.rows || []);
    const byId = new Map(rows.map(x=>[Number(x.user_id), x]));
    const visibleAvatar = x => launcherProfileShop.launcherAvatarForRow(x);

    const friendList = friends
      .map(id=>{
        const x = byId.get(id);
        if(!x) return null;
        const uid = Number(x.user_id);
        return {
          userId: uid,
          name: String(x.name||""),
          avatar: visibleAvatar(x),
          online: isOnline(uid),
          page: userPage.get(uid) || "",
          activity: (isOnline(uid)
            ? ((userPage.get(uid)||"")==="game" ? "遊戲中" : "線上")
            : "離線")
        };
      })
      .filter(Boolean);

    const reqInList = reqIn
      .map(id=>{
        const x = byId.get(id);
        if(!x) return null;
        const uid = Number(x.user_id);
        return { userId: uid, name: String(x.name||""), avatar: visibleAvatar(x), online: isOnline(uid) };
      })
      .filter(Boolean);

    const reqOutList = reqOut
      .map(id=>{
        const x = byId.get(id);
        if(!x) return null;
        const uid = Number(x.user_id);
        return { userId: uid, name: String(x.name||""), avatar: visibleAvatar(x), online: isOnline(uid) };
      })
      .filter(Boolean);

    return cb?.({ ok:true, friends: friendList, requestsIn: reqInList, requestsOut: reqOutList });
  }catch(e){
    console.error("[FRIENDS_GET] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});


// =========================
// Lobby Invite Flow
//  - LOBBY_INVITE_SEND: sender invites friend to roomId
//  - LOBBY_INVITE_RESPOND: receiver accept / reject / mute5
// =========================
function marinefordInviteSockets(userId){
  return [...(onlineUsers.get(userId) || [])]
    .map(sid=>io.sockets.sockets.get(sid))
    .filter(peer=>peer?.connected && Number(peer.data.socialProfile?.userId)===userId);
}
function emitMarinefordInvite(userId,event,payload){
  for(const peer of marinefordInviteSockets(userId)) peer.emit(event,payload);
}

socket.on("LOBBY_INVITE_SEND", async ({ secret, toUserId, roomId, mode }, cb) => {
  try{
    pruneLobbyInvites();

    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });

    const fromId = Number(prof.user_id);
    const toId = Number(toUserId);
    const rid = String(roomId||"").trim().toUpperCase();
    const requestedMode = String(mode||"card").trim().toLowerCase();
    const inviteMode = requestedMode === "marineford" ? "marineford" : requestedMode === "board" ? "board" : (requestedMode === "chess" ? "chess" : "card");

    if(!(fromId>0)) return cb?.({ ok:false, error:"bad from" });
    if(!(toId>0)) return cb?.({ ok:false, error:"bad to" });
    if(!rid) return cb?.({ ok:false, error:"no room" });
    if(toId === fromId) return cb?.({ ok:false, error:"cannot invite self" });

    // verify the matching game room exists and is still waiting
    const room = inviteMode === "marineford" ? marinefordRuntime.rooms.get(rid) : inviteMode === "board" ? boardRooms.get(rid) : (inviteMode === "chess" ? chessRooms.get(rid) : rooms.get(rid));
    if(!room) return cb?.({ ok:false, error:"room not found" });
    if(inviteMode === "marineford"){
      if(room.state || room.seats.length>=6) return cb?.({ok:false,error:"房間已開始或已滿"});
      if(!room.seats.some(p=>!p.cpu&&Number(p.userId)===fromId)) return cb?.({ok:false,error:"不在此房間"});
    }else if(inviteMode === "board"){
      if(room.status !== "waiting") return cb?.({ ok:false, error:"room already started" });
      const senderInRoom = (room.players || []).some(player => Number(player?.userId) === fromId && !boardPlayerIsCpu(player));
      if(!senderInRoom) return cb?.({ ok:false, error:"not room member" });
    }else if(inviteMode === "chess"){
      if(room.status !== "waiting") return cb?.({ ok:false, error:"room already started" });
      const senderInRoom = (room.players || []).some(player => Number(player?.userId) === fromId && !player?.isCPU);
      if(!senderInRoom) return cb?.({ ok:false, error:"not room member" });
    }else if(room.phase !== 'lobby'){
      return cb?.({ ok:false, error:"room already started" });
    }

    // only allow inviting friends
    const stats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const client = (stats.client && typeof stats.client==="object") ? stats.client : (stats.client = {});
    ensureSocial(client);
    const friends = new Set(client.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0));
    if(!friends.has(toId)) return cb?.({ ok:false, error:"not friends" });

    // receiver online?
    const inviteOnline = inviteMode === "marineford" ? marinefordInviteSockets(toId).length>0 : isOnline(toId);
    if(!inviteOnline) return cb?.({ ok:false, error:"offline" });

    // receiver muted?
    const rem = lobbyInviteMuteRemainingMs(toId);
    if(rem>0) return cb?.({ ok:false, error:"muted", remainingMs: rem });

    // generate invite
    const inviteId = crypto.randomBytes(4).toString('hex');
    const now = Date.now();
    const inv = {
      inviteId,
      fromId,
      fromName: String(prof.name||""),
      fromAvatar: Number(prof.avatar)||1,
      toId,
      roomId: rid,
      mode: inviteMode,
      createdAt: now,
      expiresAt: now + 120000, // 2 min
    };
    lobbyInvites.set(inviteId, inv);

    const emitInvite = inviteMode === "marineford" ? emitMarinefordInvite : emitToUser;
    emitInvite(toId, "EMIT", {
      type: inviteMode === "marineford" ? "marineford_lobby_invite" : inviteMode === "board" ? "board_lobby_invite" : (inviteMode === "chess" ? "chess_lobby_invite" : "lobby_invite"),
      invite: {
        inviteId,
        fromId,
        fromName: inv.fromName,
        fromAvatar: inv.fromAvatar,
        roomId: rid,
        mode: inviteMode,
        createdAt: now,
        expiresAt: inv.expiresAt,
      }
    });

    return cb?.({ ok:true, inviteId });
  }catch(e){
    console.error("[LOBBY_INVITE_SEND] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

socket.on("LOBBY_INVITE_RESPOND", async ({ secret, inviteId, action }, cb) => {
  try{
    pruneLobbyInvites();

    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);

    const id = String(inviteId||"").trim();
    const act = String(action||"").trim().toLowerCase();
    const inv = lobbyInvites.get(id);
    if(!inv) return cb?.({ ok:false, error:"invite not found" });
    if(Number(inv.toId)!==myId) return cb?.({ ok:false, error:"not receiver" });

    const emitReply = inv.mode === "marineford" ? emitMarinefordInvite : emitToUser;

    if(act === 'mute5'){
      lobbyInvites.delete(id);
      const until = Date.now() + 5*60*1000;
      lobbyInviteMuteUntil.set(myId, until);
      emitReply(Number(inv.fromId), "EMIT", { type:"toast", text:`${String(prof.name||'對方')} 已暫停接收遊戲邀請 5 分鐘` });
      return cb?.({ ok:true, mutedUntil: until });
    }

    if(act === 'reject'){
      lobbyInvites.delete(id);
      emitReply(Number(inv.fromId), "EMIT", { type:"toast", text:`${String(prof.name||'對方')} 已拒絕遊戲邀請` });
      return cb?.({ ok:true });
    }

    if(act !== 'accept') return cb?.({ ok:false, error:"bad action" });

    // verify the corresponding card/Board room still exists and is waiting
    const storedMode = String(inv.mode||"card");
    const inviteMode = storedMode === "marineford" ? "marineford" : storedMode === "board" ? "board" : (storedMode === "chess" ? "chess" : "card");
    const room = inviteMode === "marineford" ? marinefordRuntime.rooms.get(inv.roomId) : inviteMode === "board" ? boardRooms.get(String(inv.roomId)) : (inviteMode === "chess" ? chessRooms.get(String(inv.roomId)) : rooms.get(String(inv.roomId)));
    if(!room) return cb?.({ ok:false, error:"room not found" });
    if(inviteMode === "marineford"){
      if(room.state || room.seats.length>=6) return cb?.({ok:false,error:"房間已開始或已滿"});
      if(!room.seats.some(p=>!p.cpu&&Number(p.userId)===inv.fromId)) return cb?.({ok:false,error:"邀請者已離開房間"});
    }else if(inviteMode === "board"){
      if(room.status !== "waiting") return cb?.({ ok:false, error:"room already started" });
    }else if(inviteMode === "chess"){
      if(room.status !== "waiting") return cb?.({ ok:false, error:"room already started" });
    }else if(room.phase !== 'lobby'){
      return cb?.({ ok:false, error:"room already started" });
    }

    lobbyInvites.delete(id);
    emitReply(Number(inv.fromId), "EMIT", { type:"toast", text:`${String(prof.name||'好友')} 已接受邀請` });
    return cb?.({ ok:true, roomId: String(inv.roomId), mode: inviteMode });
  }catch(e){
    console.error("[LOBBY_INVITE_RESPOND] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});


// Send friend request by display name (requires target confirmation)
socket.on("FRIEND_ADD_BY_NAME", async ({ secret, name }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);

    const targetName = String(name||"").trim();
    if(!targetName) return cb?.({ ok:false, error:"no name" });

    const t = await pool.query(
      "SELECT user_id, name, avatar, stats FROM player_profiles WHERE lower(btrim(name)) = lower(btrim($1)) LIMIT 1",
      [targetName]
    );
    if(!t.rows.length) return cb?.({ ok:false, error:"not found" });
    const other = (await withDisplayNames(pool, [t.rows[0]]))[0];
    const otherId = Number(other.user_id);
    if(otherId === myId) return cb?.({ ok:false, error:"cannot add self" });

    // load my stats
    const myStats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const myClient = (myStats.client && typeof myStats.client==="object") ? myStats.client : (myStats.client = {});
    ensureSocial(myClient);

    // load other stats
    const oStats = (other.stats && typeof other.stats==="object") ? other.stats : {};
    const oClient = (oStats.client && typeof oStats.client==="object") ? oStats.client : (oStats.client = {});
    ensureSocial(oClient);

    // already friends?
    if(myClient.social.friends.includes(otherId)) return cb?.({ ok:false, error:"already friends" });

    // if I already sent request
    if(myClient.social.friend_out.includes(otherId)) return cb?.({ ok:false, error:"request already sent" });

    // if other already requested me -> auto accept? keep explicit confirm, so treat as: add to my incoming and show confirm
    // We'll still create symmetrical in/out if not exists.
    if(!myClient.social.friend_out.includes(otherId)) myClient.social.friend_out.push(otherId);
    if(!oClient.social.friend_in.includes(myId)) oClient.social.friend_in.push(myId);

    // clean duplicates
    myClient.social.friend_out = Array.from(new Set(myClient.social.friend_out.map(n=>Number(n)).filter(n=>Number.isFinite(n)&&n>0)));
    oClient.social.friend_in = Array.from(new Set(oClient.social.friend_in.map(n=>Number(n)).filter(n=>Number.isFinite(n)&&n>0)));

    await updateProfileSocial(pool, myId, myClient.social);
    await updateProfileSocial(pool, otherId, oClient.social);

    // notify online friend docks
    emitToUser(myId, "FRIENDS_DIRTY", { by:"request_out", userId: otherId });
    emitToUser(otherId, "FRIENDS_DIRTY", { by:"request_in", userId: myId });

    return cb?.({ ok:true, pending:true, to:{ userId: otherId, name:String(other.name||""), avatar:launcherProfileShop.launcherAvatarForRow(other), online:isOnline(otherId) } });
  }catch(e){
    console.error("[FRIEND_ADD_BY_NAME] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});



// Accept incoming friend request (userId = requester)
socket.on("FRIEND_REQUEST_ACCEPT", async ({ secret, userId }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);
    const otherId = Number(userId);
    if(!(Number.isFinite(otherId) && otherId>0) || otherId===myId) return cb?.({ ok:false, error:"bad userId" });

    // my stats
    const myStats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const myClient = (myStats.client && typeof myStats.client==="object") ? myStats.client : (myStats.client = {});
    ensureSocial(myClient);

    // other profile
    const t = await pool.query("SELECT user_id, name, avatar, stats FROM player_profiles WHERE user_id=$1 LIMIT 1", [otherId]);
    if(!t.rows.length) return cb?.({ ok:false, error:"not found" });
    const other = t.rows[0];

    const oStats = (other.stats && typeof other.stats==="object") ? other.stats : {};
    const oClient = (oStats.client && typeof oStats.client==="object") ? oStats.client : (oStats.client = {});
    ensureSocial(oClient);

    // must have incoming request
    if(!myClient.social.friend_in.includes(otherId)) return cb?.({ ok:false, error:"no incoming request" });

    // remove pending
    myClient.social.friend_in = myClient.social.friend_in.filter(n=>Number(n)!==otherId);
    oClient.social.friend_out = oClient.social.friend_out.filter(n=>Number(n)!==myId);

    // add friends mutual
    if(!myClient.social.friends.includes(otherId)) myClient.social.friends.push(otherId);
    if(!oClient.social.friends.includes(myId)) oClient.social.friends.push(myId);

    // dedupe
    myClient.social.friends = Array.from(new Set(myClient.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n)&&n>0)));
    oClient.social.friends = Array.from(new Set(oClient.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n)&&n>0)));

    await updateProfileSocial(pool, myId, myClient.social);
    await updateProfileSocial(pool, otherId, oClient.social);

    emitToUser(myId, "FRIENDS_DIRTY", { by:"accept", userId: otherId });
    emitToUser(otherId, "FRIENDS_DIRTY", { by:"accept", userId: myId });

    return cb?.({ ok:true });
  }catch(e){
    console.error("[FRIEND_REQUEST_ACCEPT] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

// Decline incoming friend request (userId = requester)
socket.on("FRIEND_REQUEST_DECLINE", async ({ secret, userId }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);
    const otherId = Number(userId);
    if(!(Number.isFinite(otherId) && otherId>0) || otherId===myId) return cb?.({ ok:false, error:"bad userId" });

    // my stats
    const myStats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const myClient = (myStats.client && typeof myStats.client==="object") ? myStats.client : (myStats.client = {});
    ensureSocial(myClient);

    if(!myClient.social.friend_in.includes(otherId)) return cb?.({ ok:false, error:"no incoming request" });

    // other profile
    const t = await pool.query("SELECT user_id, stats FROM player_profiles WHERE user_id=$1 LIMIT 1", [otherId]);
    if(!t.rows.length){
      // still remove on my side
      myClient.social.friend_in = myClient.social.friend_in.filter(n=>Number(n)!==otherId);
      await updateProfileSocial(pool, myId, myClient.social);
      return cb?.({ ok:true });
    }
    const other = t.rows[0];
    const oStats = (other.stats && typeof other.stats==="object") ? other.stats : {};
    const oClient = (oStats.client && typeof oStats.client==="object") ? oStats.client : (oStats.client = {});
    ensureSocial(oClient);

    myClient.social.friend_in = myClient.social.friend_in.filter(n=>Number(n)!==otherId);
    oClient.social.friend_out = oClient.social.friend_out.filter(n=>Number(n)!==myId);

    await updateProfileSocial(pool, myId, myClient.social);
    await updateProfileSocial(pool, otherId, oClient.social);

    emitToUser(myId, "FRIENDS_DIRTY", { by:"decline", userId: otherId });
    emitToUser(otherId, "FRIENDS_DIRTY", { by:"decline", userId: myId });

    return cb?.({ ok:true });
  }catch(e){
    console.error("[FRIEND_REQUEST_DECLINE] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

socket.on("FRIEND_REMOVE", async ({ secret, userId }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);
    const otherId = Number(userId);
    if(!Number.isFinite(otherId) || otherId<=0) return cb?.({ ok:false, error:"bad userId" });

    const myStats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const myClient = (myStats.client && typeof myStats.client==="object") ? myStats.client : (myStats.client = {});
    ensureSocial(myClient);
    myClient.social.friends = myClient.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==otherId);
    myClient.social.friend_in = myClient.social.friend_in.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==otherId);
    myClient.social.friend_out = myClient.social.friend_out.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==otherId);
    await updateProfileSocial(pool, myId, myClient.social);

    // mutual remove if other exists
    const t = await pool.query("SELECT stats FROM player_profiles WHERE user_id=$1", [otherId]);
    if(t.rows.length){
      const oStats = (t.rows[0].stats && typeof t.rows[0].stats==="object") ? t.rows[0].stats : {};
      const oClient = (oStats.client && typeof oStats.client==="object") ? oStats.client : (oStats.client = {});
      ensureSocial(oClient);
      oClient.social.friends = oClient.social.friends.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==myId);
      oClient.social.friend_in = oClient.social.friend_in.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==myId);
      oClient.social.friend_out = oClient.social.friend_out.map(n=>Number(n)).filter(n=>Number.isFinite(n) && n>0 && n!==myId);
      await updateProfileSocial(pool, otherId, oClient.social);
    }

    emitToUser(myId, "FRIENDS_DIRTY", { by:"remove", userId: otherId });
    emitToUser(otherId, "FRIENDS_DIRTY", { by:"remove", userId: myId });

    return cb?.({ ok:true });
  }catch(e){
    console.error("[FRIEND_REMOVE] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

socket.on("DM_HISTORY", async ({ secret, withUserId, limit }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);
    const otherId = Number(withUserId);
    if(!Number.isFinite(otherId) || otherId<=0) return cb?.({ ok:false, error:"bad withUserId" });

    const L = Math.max(10, Math.min(80, Number(limit)||50));
    const a = Math.min(myId, otherId);
    const b = Math.max(myId, otherId);

    const r = await pool.query(
      "SELECT id,a_id,b_id,from_id,body,created_at FROM dm_messages WHERE a_id=$1 AND b_id=$2 ORDER BY created_at DESC LIMIT $3",
      [a,b,L]
    );
    const msgs = (r.rows||[]).map(m=>({
      id: String(m.id),
      from: Number(m.from_id),
      body: String(m.body||""),
      ts: Number(m.created_at)||0
    })).reverse();

    return cb?.({ ok:true, messages: msgs });
  }catch(e){
    console.error("[DM_HISTORY] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});

socket.on("DM_SEND", async ({ secret, toUserId, body }, cb) => {
  try{
    const prof = await getProfileBySecret(String(secret||"").trim());
    if(!prof) return cb?.({ ok:false, error:"bad secret" });
    const myId = Number(prof.user_id);
    const otherId = Number(toUserId);
    const msg = String(body||"").trim();
    if(!Number.isFinite(otherId) || otherId<=0) return cb?.({ ok:false, error:"bad toUserId" });
    if(!msg) return cb?.({ ok:false, error:"empty" });
    if(msg.length > 400) return cb?.({ ok:false, error:"too long" });

    // (optional) only allow to friends
    const stats = (prof.stats && typeof prof.stats==="object") ? prof.stats : {};
    const client = (stats.client && typeof stats.client==="object") ? stats.client : (stats.client = {});
    ensureSocial(client);
    if(!client.social.friends.includes(otherId)){
      return cb?.({ ok:false, error:"not friends" });
    }

    const a = Math.min(myId, otherId);
    const b = Math.max(myId, otherId);
    const now = Date.now();
    const ins = await pool.query(
      "INSERT INTO dm_messages(a_id,b_id,from_id,body,created_at) VALUES($1,$2,$3,$4,$5) RETURNING id",
      [a,b,myId,msg,now]
    );

    const payload = { id:String(ins.rows[0].id), from: myId, to: otherId, body: msg, ts: now };

    // ✅ 修正：避免「送出者」在前端同時做 optimistic append + 收到 DM_NEW 再 append 造成重複。
    // 送出者會以 callback(res.message) 自己渲染一次即可。
    // 收到者才需要 DM_NEW 推播。
    emitToUser(otherId, "DM_NEW", payload);

    return cb?.({ ok:true, message: payload });
  }catch(e){
    console.error("[DM_SEND] error:", e);
    return cb?.({ ok:false, error:String(e?.message||e) });
  }
});


// =====================
// AUTH: 註冊 / 登入
// =====================

// 註冊：建立 users + 建立 player_profiles 並綁 user_id，回傳 secret
socket.on("AUTH_REGISTER", async ({ username, password, deviceId }, cb) => {
  try {
    username = String(username || "").trim().toLowerCase();
    password = String(password || "");

    if (!username || username.length < 3 || username.length > 24) {
      return cb?.({ ok: false, error: "username length 3~24" });
    }
    if (!/^[a-z0-9_]+$/.test(username)) {
      return cb?.({ ok: false, error: "username only a-z 0-9 _" });
    }
    if (!password || password.length < 6 || password.length > 72) {
      return cb?.({ ok: false, error: "password length 6~72" });
    }

    // 1) username 是否被用過
    const exist = await pool.query("SELECT id FROM users WHERE username=$1", [username]);
    if (exist.rows.length) return cb?.({ ok: false, error: "username taken" });

    // 2) 建 user
    const password_hash = await bcrypt.hash(password, 10);
    const u = await pool.query(
      "INSERT INTO users(username, password_hash) VALUES($1,$2) RETURNING id, username",
      [username, password_hash]
    );
    const userId = u.rows[0].id;

    // 3) 建 profile 並綁定 user_id（產生一組永久 secret）
    const secret = crypto.randomBytes(24).toString("hex");

    await pool.query(
      `
      INSERT INTO player_profiles(secret, user_id, name, avatar, stats, titles, bounties, recent_matches)
      VALUES($1, $2, '', '', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb)
      `,
      [secret, userId]
    );

    lockTouch(userId, deviceId, socket.id);

    return cb?.({ ok: true, username, secret });
  } catch (err) {
    console.error("[AUTH_REGISTER] error:", err);
    return cb?.({ ok: false, error: String(err.message || err) });
  }
});

// 登入：驗證密碼 → 找到該 user 綁定的 player_profiles.secret → 回傳 secret
socket.on("AUTH_LOGIN", async ({ username, password, deviceId }, cb) => {
  try {
    username = String(username || "").trim().toLowerCase();
    password = String(password || "");

    if (!username || !password) return cb?.({ ok: false, error: "missing credentials" });

    // 1) 找 user
    const u = await pool.query(
      "SELECT id, username, password_hash FROM users WHERE username=$1",
      [username]
    );
    if (!u.rows.length) return cb?.({ ok: false, error: "invalid username/password" });

    // 2) 比對密碼
    const user = u.rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return cb?.({ ok: false, error: "invalid username/password" });



// =============================
// ✅ Single-session lock: same account cannot login from another device while active
// =============================
const did = String(deviceId||"").trim();
const existing = loginLocks.get(Number(user.id));
if(existing){
  const sockets = existing.sockets ? existing.sockets.size : 0;
  const last = Number(existing.lastSeen||0) || 0;
  const active = (sockets>0) || ((Date.now()-last) <= LOGIN_LOCK_GRACE_MS);
  const bound = String(existing.deviceId||"");
  if(active && bound && did && bound !== did){
    // 擠下線模式：新裝置登入 → 強制踢掉舊裝置，並把登入轉移到新裝置
    lockKickOthers(Number(user.id), socket.id, "takeover", did);
  }
}
// lock to this deviceId (or bind if first time)
lockTouch(Number(user.id), did, socket.id);    // 3) 拿這個帳號對應的 secret
    const p = await pool.query("SELECT secret FROM player_profiles WHERE user_id=$1", [user.id]);

    // 理論上一定有（因為註冊就建了），但保底處理
    let secret;
    if (p.rows.length) {
      secret = p.rows[0].secret;
    } else {
      secret = crypto.randomBytes(24).toString("hex");
      await pool.query(
        `
        INSERT INTO player_profiles(secret, user_id, name, avatar, stats, titles, bounties, recent_matches)
        VALUES($1, $2, '', '', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb)
        `,
        [secret, user.id]
      );
    }

    return cb?.({ ok: true, username: user.username, secret });
  } catch (err) {
    console.error("[AUTH_LOGIN] error:", err);
    return cb?.({ ok: false, error: String(err.message || err) });
  }
});


// ====== 雲端個人頁：取得 ======
socket.on("PROFILE_GET", async ({ secret }, cb) => {
  if (!secret) return cb?.({ ok: false, error: "no secret" });

  try {
    const { rows } = await pool.query(
      "SELECT * FROM player_profiles WHERE secret=$1",
      [secret]
    );
    cb?.({ ok: true, profile: launcherProfileShop.toGameProfile(rows[0]) });
  } catch (err) {
  console.error("[PROFILE_GET] db error:", err);
  cb?.({ ok: false, error: String(err.message || err) });
}
});

// The launcher receives a narrow profile view. Friend visits require the
// requesting account's secret and an accepted friendship; no social/private
// stats or account secret leave this endpoint.
socket.on("LAUNCHER_PROFILE_GET", async ({ secret, userId = 0, crewContentRevision } = {}, cb) => {
  try {
    const boardSummaryForUser = async (targetId) => {
      const campaigns = await boardCampaignsForIdentity({ userId: targetId });
      const latest = campaigns[0] || null;
      const member = latest?.members?.find((entry) => Number(entry.userId) === targetId);
      return {
        available: true,
        campaigns: campaigns.length,
        latestSavedAt: latest ? Number(latest.updatedAt || 0) || null : null,
        crewCount: Array.isArray(member?.latest?.crew) ? member.latest.crew.length : 0,
        bounty: Math.max(0, Number(member?.latest?.bounty || 0)),
        source: 'saved-campaign'
      };
    };
    cb?.(await launcherProfileShop.getLauncherProfile(pool, String(secret || '').trim(), userId, boardSummaryForUser, { crewContentRevision }));
  } catch (error) {
    console.error('[LAUNCHER_PROFILE_GET] error:', error);
    cb?.({ ok: false, error: 'profile unavailable' });
  }
});

socket.on("LAUNCHER_SHOP_GET", async ({ secret, preview = false, crewContentRevision } = {}, cb) => {
  try { cb?.(await launcherProfileShop.getLauncherShop(pool, String(secret || '').trim(), preview === true, { crewContentRevision })); }
  catch (error) { console.error('[LAUNCHER_SHOP_GET] error:', error); cb?.({ ok: false, error: 'shop unavailable' }); }
});

for (const [eventName, action] of [['LAUNCHER_SHOP_BUY', 'buy'], ['LAUNCHER_SHOP_EQUIP', 'equip']]) {
  socket.on(eventName, async ({ secret, itemId, crewContentRevision } = {}, cb) => {
    try {
      const normalizedSecret = String(secret || '').trim();
      const result = await launcherProfileShop.changeLauncherItem(pool, normalizedSecret, itemId, action, { crewContentRevision });
      cb?.(result);
      if (result.ok && action === 'equip' && /^ava-/.test(String(itemId))) {
        try {
          await refreshSharedAvatar(normalizedSecret);
        } catch (error) { console.warn('[LAUNCHER_SHOP_EQUIP] friend refresh failed:', error); }
      }
    } catch (error) {
      console.error(`[${eventName}] error:`, error);
      cb?.({ ok: false, error: 'shop unavailable' });
    }
  });
}

socket.on('LAUNCHER_DECORATION_PLACEMENT_SET', async ({ secret, slot, placement, crewContentRevision } = {}, cb) => {
  try { cb?.(await launcherProfileShop.setLauncherDecorationPlacement(pool, String(secret || '').trim(), slot, placement, { crewContentRevision })); }
  catch (error) { console.error('[LAUNCHER_DECORATION_PLACEMENT_SET] error:', error); cb?.({ ok: false, error: 'placement unavailable' }); }
});

socket.on('LAUNCHER_BGM_PLAYLIST_SET', async ({ secret, bgmIds, crewContentRevision } = {}, cb) => {
  try { cb?.(await launcherProfileShop.setLauncherBgmPlaylist(pool, String(secret || '').trim(), bgmIds, { crewContentRevision })); }
  catch (error) { console.error('[LAUNCHER_BGM_PLAYLIST_SET] error:', error); cb?.({ ok: false, error: 'playlist unavailable' }); }
});

socket.on('LAUNCHER_ROOM_SET', async ({ secret, revision, sceneId, placements, characters, scenes, capacityVersion, crewContentRevision } = {}, cb) => {
  try {
    cb?.(await launcherProfileShop.setLauncherRoom(pool, String(secret || '').trim(),
      { revision, sceneId, placements, characters, ...(scenes === undefined ? {} : { scenes }), capacityVersion }, { crewContentRevision }));
  } catch (error) {
    console.error('[LAUNCHER_ROOM_SET] error:', error);
    cb?.({ ok: false, error: 'room unavailable' });
  }
});

socket.on('LAUNCHER_LIFE_GET', async ({ secret, crewContentRevision } = {}, cb) => {
  try { cb?.(await launcherLife.getLauncherLife(pool, String(secret || '').trim(), undefined, { crewContentRevision })); }
  catch (error) { console.error('[LAUNCHER_LIFE_GET] error:', error); cb?.({ ok: false, error: 'life unavailable' }); }
});
socket.on('LAUNCHER_LIFE_COMMAND', async ({ secret, requestId, expectedRevision, type, payload, crewContentRevision } = {}, cb) => {
  try {
    const command = { requestId, expectedRevision, type, payload };
    const normalizedSecret = String(secret || '').trim();
    if (launcherProfileCommand.isProfileCommand(command)) {
      const result = await launcherProfileCommand.commandLauncherProfile(pool, normalizedSecret, command, { crewContentRevision });
      cb?.(result);
      if (result.ok && (payload.operation === 'card.set' || payload.operation === 'shop.equip' && /^ava-/.test(payload.itemId))) {
        try {
          await refreshSharedAvatar(normalizedSecret);
        } catch (error) { console.warn('[LAUNCHER_PROFILE_COMMAND] friend refresh failed:', error); }
      }
      return;
    }
    cb?.(await launcherLife.commandLauncherLife(pool, normalizedSecret, command, undefined, { crewContentRevision }));
  }
  catch (error) { console.error('[LAUNCHER_LIFE_COMMAND] error:', error); cb?.({ ok: false, error: 'life unavailable' }); }
});

for (const [eventName, handler] of [
  ['LAUNCHER_CHARACTER_GET', (secret, itemId, capability) => launcherProfileShop.getLauncherCharacter(pool, secret, itemId, undefined, capability)],
  ['LAUNCHER_CHARACTER_WORK_START', (secret, itemId, capability) => launcherProfileShop.startLauncherCharacterWork(pool, secret, itemId, undefined, capability)],
  ['LAUNCHER_CHARACTER_WORK_CLAIM', (secret, itemId, capability) => launcherProfileShop.claimLauncherCharacterWork(pool, secret, itemId, undefined, capability)]
]) {
  socket.on(eventName, async ({ secret, itemId, crewContentRevision } = {}, cb) => {
    try { cb?.(await handler(String(secret || '').trim(), itemId, { crewContentRevision })); }
    catch (error) { console.error(`[${eventName}] error:`, error); cb?.({ ok: false, error: 'character unavailable' }); }
  });
}
socket.on('LAUNCHER_CHARACTER_INTERACT', async ({ secret, itemId, action, crewContentRevision } = {}, cb) => {
  try { cb?.(await launcherProfileShop.interactLauncherCharacter(pool, String(secret || '').trim(), itemId, action, undefined, { crewContentRevision })); }
  catch (error) { console.error('[LAUNCHER_CHARACTER_INTERACT] error:', error); cb?.({ ok: false, error: 'character unavailable' }); }
});

socket.on('LAUNCHER_CARD_SET', async ({ secret, displayName, tagline, avatarId, crewContentRevision } = {}, cb) => {
  try {
    const normalizedSecret = String(secret || '').trim();
    const result = await launcherProfileShop.setLauncherCard(pool, normalizedSecret, { displayName, tagline, avatarId }, { crewContentRevision });
    cb?.(result);
    if (result.ok) {
      try {
        await refreshSharedAvatar(normalizedSecret);
      } catch (error) { console.warn('[LAUNCHER_CARD_SET] friend refresh failed:', error); }
    }
  } catch (error) {
    console.error('[LAUNCHER_CARD_SET] error:', error);
    cb?.({ ok: false, error: 'card unavailable' });
  }
});

// Announcement content is authenticated and release-filtered by the service.
socket.on('LAUNCHER_ANNOUNCEMENTS_GET', async (request = {}, cb) => {
  try {
    const { secret, crewContentRevision, ...query } = request && typeof request === 'object' && !Array.isArray(request) ? request : {};
    cb?.(await launcherAnnouncements.get(pool, secret, query, { crewContentRevision }));
  } catch (error) { console.error('[LAUNCHER_ANNOUNCEMENTS_GET] error:', error); cb?.({ ok: false, error: 'announcements unavailable' }); }
});
socket.on('LAUNCHER_ANNOUNCEMENT_READ', async (request = {}, cb) => {
  try {
    const { secret, crewContentRevision, ...payload } = request && typeof request === 'object' && !Array.isArray(request) ? request : {};
    cb?.(await launcherAnnouncements.read(pool, secret, payload, { crewContentRevision }));
  } catch (error) { console.error('[LAUNCHER_ANNOUNCEMENT_READ] error:', error); cb?.({ ok: false, error: 'announcements unavailable' }); }
});

socket.on('LAUNCHER_COMMENTS_GET', async ({ secret, userId = 0, beforeId = 0 } = {}, cb) => {
  try { cb?.(await launcherGuestbook.getLauncherComments(pool, String(secret || '').trim(), userId, beforeId)); }
  catch (error) { console.error('[LAUNCHER_COMMENTS_GET] error:', error); cb?.({ ok: false, error: 'comments unavailable' }); }
});

socket.on('LAUNCHER_COMMENT_POST', async ({ secret, userId = 0, body, styleId, requestId } = {}, cb) => {
  try { cb?.(await launcherGuestbook.postLauncherComment(pool, String(secret || '').trim(), userId, body, styleId, requestId)); }
  catch (error) { console.error('[LAUNCHER_COMMENT_POST] error:', error); cb?.({ ok: false, error: 'comment unavailable' }); }
});

socket.on('LAUNCHER_COMMENT_DELETE', async ({ secret, messageId } = {}, cb) => {
  try { cb?.(await launcherGuestbook.deleteLauncherComment(pool, String(secret || '').trim(), messageId)); }
  catch (error) { console.error('[LAUNCHER_COMMENT_DELETE] error:', error); cb?.({ ok: false, error: 'comment unavailable' }); }
});

// ====== 公開參觀：用 user_id 取得玩家資料（唯讀，不回 secret） ======
socket.on("PROFILE_PUBLIC_GET", async ({ userId } = {}, cb) => {
  try {
    const uid = Number(userId);
    if (!Number.isSafeInteger(uid) || uid <= 0) {
      return cb?.({ ok: false, error: "bad userId" });
    }

    const { rows } = await pool.query(
      `
      SELECT
        user_id,
        name,
        avatar,
        stats,
        updated_at
      FROM player_profiles
      WHERE user_id = $1
      LIMIT 1
      `,
      [uid]
    );

    const p = rows[0] ? (await withDisplayNames(pool, [rows[0]]))[0] : null;
    if (!p) return cb?.({ ok: false, error: "not found" });

    return cb?.({ ok: true, profile: launcherProfileShop.toCardPublicProfile(p) });
  } catch (err) {
    console.error("[PROFILE_PUBLIC_GET] error:", err);
    return cb?.({ ok: false, error: String(err.message || err) });
  }
});

// ====== 雲端個人頁：更新（永久安全版：局部更新 + stats 合併，不會洗掉 shop/bounties/titles） ======
socket.on("PROFILE_UPDATE", async ({ secret, patch }, cb) => {
  try {
    if (!secret || !patch) return cb?.({ ok: false, error: "missing payload" });

    const has = (k) => Object.prototype.hasOwnProperty.call(patch, k);

    // ✅ 沒傳就不改（避免其它頁只更新 stats 時把 name/avatar 洗成空字串）
    let nameParam   = has("name")   ? String(patch.name ?? "") : null;
    let avatarParam = has("avatar") ? String(patch.avatar ?? "") : null;

    // =============================
    // ✅ 名稱：全服唯一（大小寫不分、去頭尾空白）
    // =============================
    if (nameParam !== null) {
      const cleaned = String(nameParam).replace(/\s+/g, ' ').trim();
      if (!cleaned) return cb?.({ ok:false, error:"bad_name" });
      if (cleaned.length > 16) return cb?.({ ok:false, error:"bad_name" });

      // 查：是否已被其他人使用（secret 不同才算衝突）
      const dup = await pool.query(
        `SELECT 1 FROM player_profiles WHERE lower(btrim(name)) = lower(btrim($2)) AND secret <> $1 LIMIT 1`,
        [secret, cleaned]
      );
      if (dup.rows.length) return cb?.({ ok:false, error:"name_taken" });

      // 用清理後的名字寫入（避免 "  路飛  " 這種）
      nameParam = cleaned;
    }

    // Only an explicit avatar-picker action changes a shared equipped avatar.
    // Legacy autosaves can contain a stale/default avatar; preserve the selection.
    if (patch.avatarSelection === true) {
      const chosen = Number(patch.avatar);
      if (!Number.isSafeInteger(chosen) || chosen < 1 || chosen > launcherProfileShop.LAUNCHER_AVATAR_MAX) return cb?.({ ok:false, error:'invalid_avatar' });
      const equipped = await launcherProfileShop.changeLauncherItem(pool, secret, `ava-${chosen}`, 'equip', { crewContentRevision:1 });
      if (!equipped.ok) return cb?.(equipped);
      avatarParam = null;
    } else if (avatarParam !== null) {
      const current = await pool.query('SELECT stats FROM player_profiles WHERE secret=$1', [secret]);
      if (current.rows[0]?.stats?.launcherAppearanceV1 || current.rows[0]?.stats?.launcherCardV1 || Number(avatarParam) > 50) avatarParam = null;
    }

    // ✅ stats：JSONB 合併（保留 stats.client.shop / stats.client.titles / …）
    const statsParam = has("stats") ? JSON.stringify(sanitizeProfileStats(launcherProfileShop.sanitizeLauncherStatsPatch(sanitizeChessStatsPatch(patch.stats)))) : null;

    // ✅ JSON 欄位：沒傳就保留；有傳才覆蓋
    const titlesParam   = has("titles")         ? JSON.stringify(patch.titles ?? []) : null;
    const bountiesParam = has("bounties")       ? JSON.stringify(patch.bounties ?? []) : null;
    const recentParam   = has("recent_matches") ? JSON.stringify(patch.recent_matches ?? []) : null;

    const { rows } = await pool.query(
      `
      INSERT INTO player_profiles
        (secret, name, avatar, stats, titles, bounties, recent_matches)
      VALUES
        (
          $1,
          COALESCE($2, ''),                 -- insert 時保底（但 update 時不會亂改）
          COALESCE($3, ''),
          COALESCE($4::jsonb, '{}'::jsonb),
          COALESCE($5::jsonb, '[]'::jsonb),
          COALESCE($6::jsonb, '[]'::jsonb),
          COALESCE($7::jsonb, '[]'::jsonb)
        )
      ON CONFLICT (secret) DO UPDATE SET
        name = COALESCE($2, player_profiles.name),
        avatar = COALESCE($3, player_profiles.avatar),

        stats = ${PROFILE_STATS_SQL},

        titles = COALESCE($5::jsonb, player_profiles.titles),
        bounties = COALESCE($6::jsonb, player_profiles.bounties),
        recent_matches = COALESCE($7::jsonb, player_profiles.recent_matches),

        updated_at = now()
      RETURNING *;
      `,
      [secret, nameParam, avatarParam, statsParam, titlesParam, bountiesParam, recentParam]
    );

    if ((nameParam !== null || patch.avatarSelection === true) && rows[0]?.user_id) {
      publishSharedAvatar(launcherProfileShop.toGameProfile(rows[0]), secret);
      const uid = Number(rows[0].user_id);
      const friendIds = rows[0].stats?.client?.social?.friends || [];
      for (const id of [uid, ...friendIds]) emitToUser(Number(id), "FRIENDS_DIRTY", { by:"profile", userId:uid });
    }
    cb?.({ ok: true, profile: launcherProfileShop.toGameProfile(rows[0]) });
  } catch (err) {
    console.error("[PROFILE_UPDATE] error:", err);
    // 23505 = unique_violation（若有建 unique index）
    if (String(err?.code || '') === '23505') {
      return cb?.({ ok:false, error:'name_taken' });
    }
    cb?.({ ok: false, error: String(err.message || err) });
  }
});


// =====================
// MATCH HISTORY（方案B）
// =====================

// 1) 結算頁寫入「這局有哪些人/名次/金幣」（一局一筆，match_key 去重）
socket.on("MATCH_HISTORY_WRITE", async ({ matchKey, endedAt, players }, cb) => {
  try{
    matchKey = String(matchKey || "").trim();
    endedAt = Number(endedAt || 0);
    if(!matchKey) return cb?.({ ok:false, error:"bad matchKey" });
    if(!Number.isFinite(endedAt) || endedAt<=0) endedAt = Date.now();
    if(!Array.isArray(players) || !players.length) return cb?.({ ok:false, error:"bad players" });

    // 瘦身 + 防呆（只留你要的欄位）
// 重要：userId 若前端沒帶到（=0），這裡會嘗試用「room / seatId」補齊
const slimRaw = players
  .map(p=>({
    seatId: Number(p?.seatId ?? p?.id ?? p?.playerId ?? 0) || 0,
    userId: Number(p?.userId || 0) || 0,
    name: String(p?.name || "").slice(0, 32),
    avatar: String(p?.avatar ?? ""),
    place: Number(p?.place || 0) || 0,
    coins: Number(p?.coins || 0) || 0,
  }))
  .filter(p=>p.place>0 && p.coins>=0); // place>=1

// 依 matchKey 解析 roomId（matchKey 格式："<roomId>|<season>|<endedAt>"）
const roomIdFromKey = String(matchKey).split("|")[0] || "";
const room = roomIdFromKey ? rooms.get(roomIdFromKey) : null;

// 若 room 存在：用 room.sockets(meta.playerId + meta.secret) 反查 user_id，補齊 slimRaw.userId
let seatIdToUser = new Map();
if (room && room.sockets){
  // 建 seatId -> secret
  const seatIdToSecret = new Map();
  for (const [,meta] of room.sockets){
    const sid = Number(meta?.playerId ?? -1);
    const sec = String(meta?.secret || "").trim();
    if (sid>=0 && sec) seatIdToSecret.set(sid, sec);
  }

  // 批次查 secret -> user_id/name/avatar
  const secrets = Array.from(new Set(Array.from(seatIdToSecret.values())));
  if (secrets.length){
    try{
      const { rows: profs } = await pool.query(
        `SELECT secret, user_id, name, avatar FROM player_profiles WHERE secret = ANY($1::text[])`,
        [secrets]
      );
      const bySecret = new Map((profs||[]).map(r=>[String(r.secret), r]));
      for (const [sid, sec] of seatIdToSecret.entries()){
        const pr = bySecret.get(sec);
        if (pr){
          seatIdToUser.set(sid, {
            userId: Number(pr.user_id||0) || 0,
            name: String(pr.name||"").slice(0,32),
            avatar: String(pr.avatar ?? "")
          });
        }
      }
    }catch(e){
      console.error("[MATCH_HISTORY_WRITE] enrich userId failed:", e);
    }
  }
}

const slim = slimRaw.map(p=>{
  if(!p.userId && p.seatId && seatIdToUser.has(p.seatId)){
    const filled = seatIdToUser.get(p.seatId);
    return { ...p,
      userId: filled.userId || 0,
      name: p.name || filled.name || p.name,
      avatar: p.avatar || filled.avatar || p.avatar
    };
  }
  return p;
});

    if(!slim.length) return cb?.({ ok:false, error:"empty slim players" });

    await pool.query(
      `
      INSERT INTO match_history(match_key, ended_at, players, rp_map)
      VALUES($1, $2, $3::jsonb, '{}'::jsonb)
      ON CONFLICT (match_key) DO UPDATE SET
        ended_at = EXCLUDED.ended_at,
        players  = EXCLUDED.players
      `,
      [matchKey, endedAt, JSON.stringify(slim)]
    );

    return cb?.({ ok:true });
  }catch(err){
    console.error("[MATCH_HISTORY_WRITE] error:", err);
    return cb?.({ ok:false, error:String(err.message || err) });
  }
});

// 2) 結算頁回寫「自己的本局 RP」（只改 rp_map 裡的自己那格）
socket.on("MATCH_HISTORY_RP_PATCH", async ({ matchKey, userId, deltaRP }, cb) => {
  try{
    matchKey = String(matchKey || "").trim();
    const uid = Number(userId || 0);
    const d = Number(deltaRP || 0);
    if(!matchKey) return cb?.({ ok:false, error:"bad matchKey" });
    if(!Number.isFinite(uid) || uid<=0) return cb?.({ ok:false, error:"bad userId" });
    if(!Number.isFinite(d)) return cb?.({ ok:false, error:"bad deltaRP" });

    await pool.query(
      `
      UPDATE match_history
      SET rp_map = COALESCE(rp_map, '{}'::jsonb) || jsonb_build_object($2::text, $3)
      WHERE match_key = $1
      `,
      [matchKey, uid, d]
    );

    return cb?.({ ok:true });
  }catch(err){
    console.error("[MATCH_HISTORY_RP_PATCH] error:", err);
    return cb?.({ ok:false, error:String(err.message || err) });
  }
});

// 3) 取某玩家最近 N 局（給個人頁最近10局）
socket.on("MATCH_HISTORY_RECENT", async ({ userId, limit }, cb) => {
  try{
    const uid = Number(userId || 0);
    const lim = Math.max(1, Math.min(50, Number(limit || 10) || 10));
    if(!Number.isFinite(uid) || uid<=0) return cb?.({ ok:false, error:"bad userId" });

    const needle = JSON.stringify([{ userId: uid }]);

    const { rows } = await pool.query(
      `
      SELECT match_key, ended_at, players, rp_map
      FROM match_history
      WHERE players @> $1::jsonb
      ORDER BY ended_at DESC NULLS LAST
      LIMIT $2
      `,
      [needle, lim]
    );

    const list = (rows || []).map(r=>{
      const players = Array.isArray(r.players) ? r.players : [];
      const me = players.find(p => Number(p?.userId||0) === uid) || null;
      const rpMap = (r.rp_map && typeof r.rp_map === 'object') ? r.rp_map : {};
      const myRp = (rpMap && Object.prototype.hasOwnProperty.call(rpMap, String(uid))) ? Number(rpMap[String(uid)]) : null;

      return {
        matchKey: r.match_key,
        endedAt: Number(r.ended_at || 0) || 0,
        playerCount: players.length,
        myPlace: Number(me?.place || 0) || 0,
        myCoins: Number(me?.coins || 0) || 0,
        myRp, // 可能 null（尚未回寫）
      };
    });

    return cb?.({ ok:true, list });
  }catch(err){
    console.error("[MATCH_HISTORY_RECENT] error:", err);
    return cb?.({ ok:false, error:String(err.message || err) });
  }
});

// 4) 取單局完整資料（點擊最近10局 → 彈窗顯示所有人）
socket.on("MATCH_HISTORY_GET", async ({ matchKey }, cb) => {
  try{
    matchKey = String(matchKey || "").trim();
    if(!matchKey) return cb?.({ ok:false, error:"bad matchKey" });

    const { rows } = await pool.query(
      `SELECT match_key, ended_at, players, rp_map FROM match_history WHERE match_key=$1 LIMIT 1`,
      [matchKey]
    );
    const r = rows[0] || null;
    if(!r) return cb?.({ ok:false, error:"not found" });

    return cb?.({ ok:true, match:{
      matchKey: r.match_key,
      endedAt: Number(r.ended_at || 0) || 0,
      players: Array.isArray(r.players) ? r.players : [],
      rpMap: (r.rp_map && typeof r.rp_map==='object') ? r.rp_map : {},
    }});
  }catch(err){
    console.error("[MATCH_HISTORY_GET] error:", err);
    return cb?.({ ok:false, error:String(err.message || err) });
  }
});
// ====== 段位排行榜：回傳所有玩家段位（供 profile.html 點段位圖時顯示） ======
socket.on("RANK_LEADERBOARD", async ({ limit=200 } = {}, cb) => {
  try {
    const lim = Math.max(1, Math.min(500, Number(limit)||200));

    // rank 在 stats.client.rank
const { rows } = await pool.query(
  `
  SELECT
    user_id,
    name,
    avatar,
    stats->'client'->'rank' AS rank
  FROM player_profiles
  ORDER BY
    COALESCE((stats->'client'->'rank'->>'tier')::int, 0) DESC,
    COALESCE((stats->'client'->'rank'->>'rp')::int, 0) DESC,
    updated_at DESC
  LIMIT $1
  `,
  [lim]
);

    cb?.({ ok:true, list: rows || [] });
  } catch (err) {
    console.error("[RANK_LEADERBOARD] error:", err);
    cb?.({ ok:false, error: String(err.message || err) });
  }
});


// ====== 房間清單：等待室公開列表 ======
socket.on("ROOM_LIST_GET", (_payload = {}, cb) => {
  try{
    cb?.({ ok:true, rooms: buildRoomList() });
  }catch(err){
    cb?.({ ok:false, error: String(err?.message || err) });
  }
});

// ====== 斷線回來：用 secret 找回自己所在房間（不需要 roomId） ======
// start.html 會在登入後呼叫，若找到就自動 JOIN_ROOM。
// 回傳：{ ok:true, roomId, phase }
socket.on("RESUME_ROOM", (payload = {}, cb) => {
  try{
    const sec = String(payload?.secret || "").trim();
    if (!sec) return cb?.({ ok:false, error:"no secret" });

    let found = null;
    for (const [rid, room] of rooms.entries()){
      const ph = String(room?.phase || "");
      if (ph !== 'lobby' && ph !== 'playing') continue;
      const arr = room?.state?.players || [];
      const hit = Array.isArray(arr) ? arr.find(p => p && String(p.secret||"") === sec) : null;
      if (!hit) continue;
      // 優先：playing > lobby
      if (!found) found = { roomId: rid, phase: ph };
      else if (found.phase !== 'playing' && ph === 'playing') found = { roomId: rid, phase: ph };
    }

    if (!found) return cb?.({ ok:true, roomId:"", phase:"" });
    cb?.({ ok:true, roomId: found.roomId, phase: found.phase });
  }catch(err){
    cb?.({ ok:false, error: String(err?.message || err) });
  }
});


// ====== 遊戲整場（多局）結算完成：封存房間，禁止再 RESUME 回來 ======
socket.on("ROOM_FINISHED", (payload = {}, cb) => {
  try{
    const rid = String(payload?.roomId || joinedRoom || "").trim();
    if(!rid) return cb?.({ ok:false, error:"no roomId" });

    const room = rooms.get(rid);
    if(!room) return cb?.({ ok:true, gone:true });

    // 標記為 ended：RESUME_ROOM 只會找 lobby/playing，所以後續不會再被自動接回
    room.phase = 'ended';
    room.endedAt = Date.now();

    // 1 分鐘後直接刪房（避免使用者回到 start/profile/shop 又被舊房間牽回）
    if(room._endedTimer){
      try{ clearTimeout(room._endedTimer); }catch{}
      room._endedTimer = null;
    }
    room._endedTimer = setTimeout(()=>{
      try{
        rooms.delete(rid);
        broadcastRoomList();
      }catch(e){
        console.error("[ROOM_FINISHED] delete error:", e);
      }
    }, 60 * 1000);

    try{ broadcastRoomList(); }catch{}
    cb?.({ ok:true });
  }catch(err){
    cb?.({ ok:false, error: String(err?.message || err) });
  }
});

socket.on("JOIN_ROOM", async (payload = {}) => {

  const {
  roomId,
  displayName = "",
  avatar = 1,
  secret = "",
  pid,
  cpuCount,        // ← 接收從前端傳來的 CPU 數量

  // ✅ 新增：稱號（等待室顯示）
  title = "",
  titleTier = 1,
// ✅ 新增：段位（可由前端帶；沒帶就 DB 撈）
  rank = null,
} = payload;

    if (!roomId) return;


// 建房：暫給 1 位座位（真正開始時會重建）
let room = rooms.get(roomId);
if (!room && payload.resumeOnly === true) {
  socket.emit('ROOM_UNAVAILABLE', { roomId, reason: 'expired' });
  return;
}
if (!room) {
  const safeCpu = typeof cpuCount === "number"
    ? Math.max(0, Math.min(3, cpuCount))  // 限制在 0~5
    : 0;

  room = {
    state: createInitialState(1),
    sockets: new Map(),
    host: null,
    lobbyReady: {},
    phase: 'lobby',          // 目前還在等待室階段
    cpuCount: safeCpu,       // ← 新增：這個房間預計的 CPU 人數
  };
  rooms.set(roomId, room);
  broadcastRoomList();
}

// ✅ 若之前因為全員暫離而排了刪房倒數，這裡有人回來就取消
if(room && room._emptyTimer){
  try{ clearTimeout(room._emptyTimer); }catch{}
  room._emptyTimer = null;
  room._emptySince = 0;
}

const st = room.state;
let sec = secret || "";

// ★ 0) 若帶有 secret，且 state 裡已有同 secret 的玩家 → 視為「重連」
let myId = null;
if (sec) {
  const found = (st.players || []).find(p => p && p.secret === sec);
  if (found) myId = found.id;
}

// ✅ 重連到遊戲中：若玩家先前被 CPU 接管，回來就拿回控制權
if (myId != null && room && room.phase === 'playing') {
  try{
    const p0 = room.state?.players?.[myId];
    if(p0){
      setPlayerAutoControl(room, myId, false, "reconnect");

      // ✅ 重新連線：清掉「斷線中」標記，並立刻廣播讓其他人看到
      if(!p0.client || typeof p0.client !== "object") p0.client = {};
      p0.client.offline = false;
      p0.client.offlineSince = 0;
      p0.offline = false;
      p0.offlineSince = 0;

      clearOfflineTimer(room, myId);
      emitRoomToast(room, `✅ ${p0.client?.displayName || p0.displayName || '玩家'} 已重新連線，恢復真人操控`);
      try{ broadcastState(room); }catch{}
      armRoomWatchdogs(roomId);
    }
  }catch{}
}

// ★ 判斷房間是否已經在遊戲中
const gameStarted = (room.phase === 'playing');

// ★ 如果遊戲已經開始，而且沒找到舊座位，就拒絕中途加入
if (gameStarted && myId == null) {
  io.to(socket.id).emit('EMIT', {
    type: 'toast',
    text: '本局已經開始，無法中途加入，請等下一局。'
  });
  return;
}

// ★ 1) 沒找到舊座位時：找第一個未綁 client 的位置（只會在 lobby 階段發生）
if (myId == null) {
  for (const p of st.players) {
    if (!p.client) { myId = p.id; break; }
  }
}

// ★ 2) 若都滿就新增一格座位（等待室用）
if (myId == null) {
  // 房間上限：最多 6 位（等待室只算真人座位；CPU 之後開始時再補）
  if (st.players.length >= MAX_ROOM_PLAYERS) {
    io.to(socket.id).emit('EMIT', { type:'toast', text:`房間已滿（${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS}）` });
    return;
  }

  myId = st.players.length;
  st.players.push({
    id: myId,
    alive: true,
    protected: false,
    dodging: false,
    frozen: false,
    hand: null,
    tempDraw: null,
    gold: 0,
    skipNext: false
  });
}


    // ★ 若這次才產生 secret → 給一個新的
    if (!sec) sec = Math.random().toString(36).slice(2);

    // 寫入玩家 meta（state 端），順便記住 secret
const p = st.players[myId];

let sharedAvatar = avatar;
let pickedTitle = String(title || "").trim();
let pickedTier  = Number(titleTier || 1) || 1;

// ✅ 段位：只讀雲端（忽略 payload.rank，避免本地舊資料覆蓋）
let pickedRank = null;

// ✅ 若 payload 沒帶稱號（或為空），或沒帶 rank，就用 secret 去雲端撈
if ((!pickedTitle || !pickedRank) && sec) {
  try {
    const r = await pool.query(
      "SELECT avatar, stats FROM player_profiles WHERE secret=$1",
      [sec]
    );
    if (r.rows[0]) sharedAvatar = launcherProfileShop.launcherAvatarForRow(r.rows[0]);
    const client = r.rows?.[0]?.stats?.client;

    // --- title ---
    if (!pickedTitle) {
      const dbTitle = String(client?.titles?.equipped || "").trim();
      const dbTier  = Number(client?.titles?.equippedTier || 1) || 1;
      if (dbTitle) {
        pickedTitle = dbTitle;
        pickedTier = dbTier;
      }
    }

    // --- rank ---
    if (!pickedRank) {
      const dbRank = client?.rank;
      if (dbRank && typeof dbRank === "object") {
        pickedRank = dbRank;
      }
    }
  } catch (e) {
    console.error("[JOIN_ROOM] load title/rank from DB failed:", e?.message || e);
  }
}


const safeTitle = String(pickedTitle || "").trim().slice(0, 18);
const safeTier  = Math.max(1, Math.min(6, Number(pickedTier || 1) || 1));

// ✅ rank 防呆
const safeRank = (pickedRank && typeof pickedRank === "object") ? pickedRank : null;

p.client = { displayName, avatar:sharedAvatar, pid, title: safeTitle, titleTier: safeTier, rank: safeRank, offline:false, offlineSince:0 };
p.displayName = displayName;
p.avatar = sharedAvatar;
p.secret = sec;

p.title = safeTitle;
p.titleTier = safeTier;

// ✅ 新增：段位（等待室/遊戲都吃得到）
p.rank = safeRank;


    // 第一位為房主
    if (room.host == null) room.host = myId;

    // 先把「同一個玩家 + 同一個 secret」舊的 socket 清掉
    // 避免一個人重連後房間裡還掛著多個連線
    for (const [sid, meta] of room.sockets) {
      if (meta.playerId === myId && meta.secret === sec) {
        room.sockets.delete(sid);
      }
    }

    // 建 socket meta（之後驗章 / START_GAME 會用）
    room.sockets.set(socket.id, {
      playerId: myId,
      secret: sec,
      displayName: (displayName || "").trim() || `P${myId + 1}`,
      avatar: Number(sharedAvatar) || 1,
    });

    joinedRoom = roomId;
    socket.join(roomId);
    socket.emit("JOINED", { playerId: myId, secret: sec });

    // 等待室 ready 狀態（預設未準備）
    room.lobbyReady[myId] = room.lobbyReady[myId] ?? false;

    broadcastLobby(roomId);
    broadcastRoomList();
    broadcastState(room);

    // ✅ 若這是一個「正在進行中的遊戲」且前端要求立即進 game（斷線回復 / 重新登入）
    // 為了避免 game.html 自己 JOIN_ROOM 時被硬跳，這個只在 wantNav=true 才送。
    try{
      if (room.phase === 'playing' && payload?.wantNav) {
        io.to(socket.id).emit('EMIT', { type:'nav_game', roomId });
      }
    }catch(_){ }
  });

socket.on("TAKE_BACK_CONTROL", ({ roomId, playerId, secret } = {}, cb) => {
  try{
    const room = rooms.get(String(roomId || "").trim());
    if(!room) return cb?.({ ok:false, error:"room not found" });

    const ok = Array.from(room.sockets.values()).some(
      m => Number(m.playerId) === Number(playerId) && String(m.secret || "") === String(secret || "")
    );
    if(!ok) return cb?.({ ok:false, error:"auth failed" });

    const p = room.state?.players?.[playerId];
    if(!p) return cb?.({ ok:false, error:"player not found" });

    setPlayerAutoControl(room, playerId, false, "manual");
    emitRoomToast(room, `✅ ${p.client?.displayName || p.displayName || "玩家"} 已拿回控制權`);

    try{ armRoomWatchdogs(roomId); }catch{}
    return cb?.({ ok:true });
  }catch(e){
    console.error("[TAKE_BACK_CONTROL] error:", e);
    return cb?.({ ok:false, error:String(e?.message || e) });
  }
});

  socket.on("ACTION", (action = {}) => {
    const { roomId, playerId, secret, type } = action;
    const room = rooms.get(roomId);
    if (!room) return;

    // 驗章
    const ok = Array.from(room.sockets.values()).some(m => m.playerId === playerId && m.secret === secret);
    if (!ok) return socket.emit("ERROR", { message: "驗證失敗" });

    if (type === 'PRESENTATION_READY') {
      const sender = room.sockets.get(socket.id);
      if (!sender || sender.playerId !== playerId || sender.secret !== secret) return;
      if (cardPresentationReady.acknowledge(room, playerId, action.payload)) {
        broadcastState(room);
        if (!cardPresentationReady.waiting(room)) {runCpuLoop(roomId);armRoomWatchdogs(roomId);}
      }
      return;
    }
    if (type === 'VENUE_READY') {
      const sender = room.sockets.get(socket.id);
      if (!sender || sender.playerId !== playerId || sender.secret !== secret) return;
      if (cardVenueReady.acknowledge(room, playerId, action.payload)) {
        broadcastState(room);
        if (!cardVenueReady.waiting(room)) {
          runCpuLoop(roomId);
          armRoomWatchdogs(roomId);
        }
      }
      return;
    }
    if ((cardVenueReady.waiting(room) || cardPresentationReady.waiting(room)) && !['TAKE_BACK_CONTROL','LOBBY_KICK'].includes(type)) {
      socket.emit('EMIT', {type:'toast', text:cardVenueReady.waiting(room)?'等待所有玩家看完本局場地後開始':'等待所有玩家看完動畫或卡牌後繼續'});
      return;
    }

try{
  const p = room.state?.players?.[playerId];
  if(p && p.isCPU){
    setPlayerAutoControl(room, playerId, false, "manual");
    emitRoomToast(room, `✅ ${p.client?.displayName || p.displayName || "玩家"} 已拿回控制權`);
  }
}catch{}



    // ✅ 任一動作都重置 watchdog，避免掛機卡死
    try{ armRoomWatchdogs(roomId); }catch{}

    if (type === 'TAKE_BACK_CONTROL') {
      const p = room.state?.players?.[playerId];
      if (!p) return;

      setPlayerAutoControl(room, playerId, false, 'manual');
      emitRoomToast(room, `✅ ${p.client?.displayName || p.displayName || "玩家"} 已拿回控制權`);

      try{ armRoomWatchdogs(roomId); }catch{}
      return;
    }

    // 等待室：準備 / 取消
    if (type === 'LOBBY_READY' || type === 'LOBBY_UNREADY'){
      room.lobbyReady = room.lobbyReady || {};
      room.lobbyReady[playerId] = (type === 'LOBBY_READY');
      broadcastLobby(roomId);
      return;
    }

if (type === 'HOST_SKIP_CPU') {
  if (room.host !== playerId) {
    socket.emit('EMIT', { type:'toast', text:'只有房主可以使用一鍵跳過' });
    return;
  }

  if (!canHostSkipCpu(room, playerId)) {
    socket.emit('EMIT', { type:'toast', text:'目前還有真人存活，不能一鍵跳過' });
    return;
  }

  room._cpuFastForward = true;
  io.to(roomId).emit('EMIT', { type:'toast', text:'房主已啟用 CPU 快速跳過' });

  try{ broadcastState(room); }catch{}
  try{ runCpuLoop(roomId); }catch{}
  try{ armRoomWatchdogs(roomId); }catch{}
  return;
}

    // 等待室：文字聊天（所有在等待室的人都看得到）
    // 前端送：{ type:'LOBBY_CHAT', text }
    if (type === 'LOBBY_CHAT'){
      // 只允許在 lobby 階段聊天
      if (room.phase && room.phase !== 'lobby'){
        return;
      }

      const raw = String(action?.text || "").replace(/\s+/g, " ").trim();
      if (!raw) return;

      const msg = raw.slice(0, 160); // 最多 160 字
      room.lobbyChat = Array.isArray(room.lobbyChat) ? room.lobbyChat : [];

      // 取得發送者資料
      const st = room.state;
      const p = (st?.players || []).find(x => x && x.id === playerId) || null;
      const name = (p?.client?.displayName || p?.displayName || `P${playerId+1}`).toString();
      const avatar = Number(p?.client?.avatar ?? p?.avatar ?? 1) || 1;

      room.lobbyChat.push({
        ts: Date.now(),
        pid: playerId,
        name,
        avatar,
        text: msg,
      });

      // 保留最近 60 則
      if (room.lobbyChat.length > 60){
        room.lobbyChat = room.lobbyChat.slice(room.lobbyChat.length - 60);
      }

      broadcastLobby(roomId);
      return;
    }

    // 等待室：房主踢人（只在 waiting lobby 生效）
    // 前端送：{ type:'LOBBY_KICK', targetPlayerId }
    if (type === 'LOBBY_KICK'){
      if (room.host !== playerId) {
        io.to(socket.id).emit('EMIT', { type:'toast', text:'只有房主可以踢人' });
        return;
      }

      const targetPlayerId = Number(action?.targetPlayerId);
      if (!Number.isFinite(targetPlayerId)) {
        io.to(socket.id).emit('EMIT', { type:'toast', text:'踢人失敗：targetPlayerId 錯誤' });
        return;
      }

      // 不允許踢自己
      if (targetPlayerId === playerId) {
        io.to(socket.id).emit('EMIT', { type:'toast', text:'不能踢自己' });
        return;
      }

      // 找出目標 socket（可能理論上有多個 sid，保險起見全刪）
      const kickSids = [];
      for (const [sid, meta] of room.sockets.entries()){
        if (meta?.playerId === targetPlayerId) kickSids.push(sid);
      }

      if (!kickSids.length){
        io.to(socket.id).emit('EMIT', { type:'toast', text:'踢人失敗：玩家已不在房間' });
        return;
      }

      // 從等待室移除（socket map + ready 狀態）
      for (const sid of kickSids){
        try{ room.sockets.delete(sid); }catch{}
        try{ if (room.lobbyReady) delete room.lobbyReady[targetPlayerId]; }catch{}

        // 讓對方端立即回到「選房」
        try{ io.to(sid).emit('EMIT', { type:'lobby_kicked', roomId, by: playerId }); }catch{}
        try{ io.to(sid).emit('EMIT', { type:'toast', text:'你已被房主踢出房間' }); }catch{}

        // 讓 socket.io 也離開該房間（避免收到後續廣播）
        try{
          const s = io.sockets.sockets.get(sid);
          if (s && typeof s.leave === 'function') s.leave(roomId);
        }catch{}
      }

      // 重新選房主（理論上不會踢到 host，但保險）
      if (room.host === targetPlayerId){
        const all = [...room.sockets.values()];
        room.host = all.length ? all[0].playerId : null;
      }

      // 若房間沒人了就刪掉
      if (room.sockets.size === 0){
        rooms.delete(roomId);
        broadcastRoomList();
      } else {
        broadcastLobby(roomId);
        broadcastRoomList();
      }
      return;
    }

     // 等待室：房主開始 → 重建 state、對齊 playerId、廣播 nav_game
    if (type === 'START_GAME'){
      if (room.host !== playerId) {
        io.to(socket.id).emit('EMIT', { type:'toast', text:'只有房主可以開始遊戲' });
        return;
      }

      // ① 以「socket 的加入順序」作為座位順序；同時帶出名稱/頭像/secret（真人）
      const entries = Array.from(room.sockets.entries()); // [ [sid, meta], ... ]
const joined = entries.map(([sid, m]) => {
  const oldP = room.state?.players?.[m.playerId];

  const safeTitle = String(oldP?.client?.title ?? oldP?.title ?? "").trim().slice(0, 18);
  const safeTier  = Math.max(1, Math.min(6, Number(oldP?.client?.titleTier ?? oldP?.titleTier ?? 1) || 1));

  const safeRank0 = (oldP?.client?.rank ?? oldP?.rank ?? null);
  const safeRank  = (safeRank0 && typeof safeRank0 === "object") ? safeRank0 : null;

  return {
    sid,
    oldId: m.playerId,
    name: m.displayName || `P${m.playerId + 1}`,
    avatar: m.avatar || 1,
    secret: m.secret,

    title: safeTitle,
    titleTier: safeTier,

    // ✅ 新增：段位
    rank: safeRank,
  };
});


      const nHuman = joined.length;       // 真人數
      const cpuMax = Math.max(0, Math.min(MAX_ROOM_PLAYERS - nHuman, Number(room.cpuCount || 0) || 0)); // CPU 上限：總人數不超過 6
      const total = nHuman + cpuMax;      // 總人數 = 真人 + CPU

      // ★ 最低人數判斷：真人 + CPU 一起算
      if (total < 2){
        io.to(socket.id).emit('EMIT', {
          type:'toast',
          text:'至少需要 2 名玩家（包含 CPU）才能開始'
        });
        return;
      }

      // ② 必須全員 ready（只檢查真人，CPU 視為一開始就準備好）
      const notReady = joined.filter(j => !room.lobbyReady[j.oldId]);
      if (notReady.length){
        io.to(socket.id).emit('EMIT', { type:'toast', text:'還有玩家尚未準備' });
        return;
      }

      // ③ 依「總人數」重建 state
      const st = createInitialState(total);
      st.cpuCount = cpuMax;   // 之後如果要給引擎用，可以參考這個欄位

    // ④ 組一個「座位池」：把所有真人 & CPU 丟進來，等等一起洗牌
  const seatPool = [];

  // 先把真人塞進 seatPool
  for (let i = 0; i < nHuman; i++) {
    seatPool.push({ kind: 'human', data: joined[i] });
  }

  // 再把 CPU 佔位塞進 seatPool
  for (let i = 0; i < cpuMax; i++) {
    seatPool.push({ kind: 'cpu' });
  }

  // 小工具：Fisher–Yates 洗牌，讓座位順序隨機
  for (let i = seatPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [seatPool[i], seatPool[j]] = [seatPool[j], seatPool[i]];
  }

  // 預備：CPU 名稱 / 頭像、socket 新表、舊 id → 新 id 對照
  const cpuNames = ["克洛克達爾", "鷹眼密佛格", "小丑巴其"];
  const cpuAvatarIds = ["cpu1", "cpu2", "cpu3"];

  let cpuUsed = 0;                 // 已經用了第幾個 CPU 名稱
  const newSockets = new Map();    // sid → 新的 socket meta
  const idRemap = new Map();       // oldId → newPlayerId

// ⑤ 把 seatPool 實際寫進 st.players
for (let i = 0; i < seatPool.length; i++) {
  const seat = seatPool[i];
  const p = st.players[i];

  // 確保 player 自己的 id 也跟 index 對齊
  p.id = i;

  if (seat.kind === 'human') {
    const j = seat.data;

    // 真人：寫入名稱 / 頭像 / secret
p.client = {
  displayName: j.name,
  avatar: j.avatar,
  pid: null,
  title: j.title || "",
  titleTier: Math.max(1, Math.min(6, Number(j.titleTier || 1) || 1)),

  // ✅ 新增：段位
  rank: (j.rank && typeof j.rank === "object") ? j.rank : null,
};

p.title = j.title || "";
p.titleTier = Math.max(1, Math.min(6, Number(j.titleTier || 1) || 1));

// ✅ 新增：段位
p.rank = (j.rank && typeof j.rank === "object") ? j.rank : null;


    p.displayName = j.name;
    p.avatar = j.avatar;

    // ★ 關鍵：把舊的 secret 帶進來，讓之後重連可以靠 secret 找到你
    p.secret = j.secret;
    p.isCPU = false;

    // 建立 oldId → newId 對照（等一下要換 host、socket）
    idRemap.set(j.oldId, i);

    // 重建 socket meta（保留其它欄位）
    const oldMeta = room.sockets.get(j.sid) || {};
    newSockets.set(j.sid, {
      ...oldMeta,         // ← 正確語法：展開舊 meta
      playerId: i,
      secret: j.secret,
      displayName: j.name,
      avatar: j.avatar,
    });

    // 通知真人自己的新座位
    io.to(j.sid).emit('JOINED', { playerId: i, secret: j.secret });
  } else {
    // CPU：照順序發名字 / 頭像，但座位是已經洗過的 i
    const idx = cpuUsed++;
    const cpuName   = cpuNames[idx]     || `CPU ${idx + 1}`;
    const cpuAvatar = cpuAvatarIds[idx] || "cpu1";

    p.client = {
      displayName: cpuName,
      avatar: cpuAvatar,
      pid: null,
    };
    p.displayName = cpuName;
    p.avatar = cpuAvatar;
    p.isCPU = true;
    p.secret = null;  // CPU 不需要 secret
  }
}

// 把 room.sockets 換成新的（playerId 已經是洗過座位）
room.sockets = newSockets;

  // ⑥ host 也改成新座位（用 oldId → newId 對照）
  const newHost = idRemap.get(room.host);
  room.host = (newHost != null ? newHost : 0);

  // ⑦ 清空等待室 ready，寫回狀態並先廣播一版 STATE
  room.lobbyReady = {};
  room.state = st;
  room.phase = 'playing';
  cardVenueReady.begin(room);
  broadcastRoomList();
  broadcastState(room);

  // ★ 如果一開始就輪到 CPU，直接讓 CPU 先開始（含 2 秒 / 4 秒延遲）
  runCpuLoop(roomId);

  // ✅ 啟動 watchdog（斷線/掛機/互動卡死保護）
  armRoomWatchdogs(roomId);

  // ⑧ 導頁到 game.html（只會導真人的頁面，CPU 沒 socket）
  for (const [sid] of room.sockets) {
    io.to(sid).emit('EMIT', { type:'nav_game' });
  }
  return;
}




    // 遊戲中：下一局（只有房主或本局勝利玩家可以按）
     if (type === 'NEXT_ROUND') {
      const st = room.state;
      if(st?.final) return socket.emit('EMIT', {type:'toast',text:'整場已經結束，請查看結算畫面'});

      // 先確認這一局真的結束了
      const ended = typeof isRoundEnded === "function"
        ? isRoundEnded(st)
        : (st?.turnStep === "ended" || st?.turnStep === "end" || st?.turnStep === "score");

      if (!ended) {
        socket.emit('EMIT', { type: 'toast', text: '本局尚未結束' });
        return;
      }

      // 找出這一局的勝利玩家（還活著的）
const winners = new Set(st.players.filter(p => p.alive).map(p => p.id));
const hostPlayer = st?.players?.[room.host];
const hostIsCPU = !!(hostPlayer?.isCPU);

// 只有房主 / 本局勝者，或「房主已被接手成 CPU」時的任何玩家，才能開下一局
const can =
  hostIsCPU ||
  (room.host === playerId) ||
  winners.has(playerId);

if (!can) {
  socket.emit('EMIT', {
    type: 'toast',
    text: '只有房主或本局勝者可以開始下一局'
  });
  return;
}

      // 正式進入下一局
const ns = nextRound(st);
room.state = ns;
cardVenueReady.begin(room);
room._cpuFastForward = false;

// 新一局開始時，把「自動進下一局」計時器清掉，避免重複觸發
if (room._autoNextTimer) {
  try{ clearTimeout(room._autoNextTimer); }catch{}
  room._autoNextTimer = null;
}

broadcastState(room);
      // ★ 如果下一局起始玩家是 CPU，一樣讓 CPU 先動（含延遲）
      runCpuLoop(roomId);

      // ✅ 每局開始也重上 watchdog
      armRoomWatchdogs(roomId);
      return;

    }   // ★★★ 多這一行，把 NEXT_ROUND 的 if 收起來

    // 遊戲內其他行為 → 交給引擎（統一用 helper）
     // 遊戲內其他行為 → 交給引擎（統一用 helper）
    applyAndBroadcast(room, action, io);

    // ★ 玩家行動結束後，如果接下來輪到的是 CPU，就讓 CPU 自動行動（含 2 秒 / 4 秒延遲）
    runCpuLoop(roomId);

    // ✅ 動作結束後再 arm 一次（因為 state 可能已變 turn/pending）
    armRoomWatchdogs(roomId);
  });






  // ===== Lobby: leave room (explicit) =====
  // Client can leave waiting room without closing the page; we must remove the socket from room.sockets,
  // otherwise other players will still see them in lobby.
  socket.on("LEAVE_ROOM", (payload = {}, cb) => {
    try{
      const { roomId } = payload || {};
      const rid = String(roomId || joinedRoom || "").trim();
      if(!rid) return cb?.({ ok:false, error:"no roomId" });

      const room = rooms.get(rid);
      if(!room) {
        // still allow client to proceed
        joinedRoom = null;
        try{ socket.leave(rid); }catch{}
        return cb?.({ ok:true, gone:true });
      }

      // remove this socket from this room
      const meta = room.sockets.get(socket.id);
      room.sockets.delete(socket.id);

      // if lobby stage, also clear ready flag for that playerId
      if(meta && room.lobbyReady) delete room.lobbyReady[meta.playerId];

      // host transfer if needed
      if(room.host != null){
        const all = [...room.sockets.values()];
        room.host = all.length ? all[0].playerId : null;
      }

      // leave socket.io room & clear joinedRoom
      try{ socket.leave(rid); }catch{}
      if(joinedRoom === rid) joinedRoom = null;

      // if no human left, delete room to avoid stale rooms
      if(!cleanupRoomIfNoHumans(rid)){
        broadcastLobby(rid);
        broadcastRoomList();
      }
      return cb?.({ ok:true });
    }catch(e){
      console.error("[LEAVE_ROOM] error:", e);
      return cb?.({ ok:false, error:String(e?.message||e) });
    }
  });

  socket.on("disconnect", () => {
    // social presence
    try{ markOffline(socket.data?.userId, socket.id); }catch{}
    try{ lockRemoveSocket(socket.data?.userId, socket.id); }catch{}

    try{
      const boardCode = sanitizeBoardRoomCode(socket.data?.boardRoomCode || "");
      const boardRoom = boardRooms.get(boardCode);
      if(boardRoom){
        boardRoom.sockets.delete(socket.id);
        const meta = socket.data?.boardProfile || {};
        const player = boardRoom.players.find((item) => Number(item.userId) === Number(meta.userId));
        if(player) player.online = false;
        if(boardRoom.campaignId && player){
          boardRoom.updatedAt = Date.now();
          emitBoardLobby(boardRoom);
          scheduleBoardCampaignProxyTakeover(boardRoom, player.userId);
        }else{
          cleanupBoardRoom(boardRoom.roomCode);
        }
      }
    }catch(e){
      console.error("[BOARD disconnect] error:", e);
    }

    try{
      const chessCode = sanitizeChessRoomCode(socket.data?.chessRoomCode || "");
      const chessRoom = chessRooms.get(chessCode);
      if(chessRoom){
        const meta = chessRoom.sockets.get(socket.id);
        chessRoom.sockets.delete(socket.id);
        chessRoom.spectators.delete(socket.id);
        if(meta?.role === "player"){
          const player = chessRoom.players.find((item) => Number(item.userId) === Number(meta.userId));
          if(player && !player.isCPU) player.online = false;
        }
        refreshChessRoomPresence(chessRoom);
        if(chessRoom.players.every((player) => player.isCPU) && chessRoom.sockets.size === 0){
          chessRooms.delete(chessRoom.roomCode);
          emitChessRoomList();
        }else{
          emitChessLobby(chessRoom);
        }
      }
      socket.data.chessRoomCode = "";
    }catch(e){
      console.error("[CHESS disconnect] error:", e);
    }

    if (!joinedRoom) return;
    const room = rooms.get(joinedRoom);
    if (!room) return;

    const meta = room.sockets.get(socket.id);
    room.sockets.delete(socket.id);

    // ✅ 遊戲中斷線：給 grace 之後 CPU 接管，避免整場多局卡死
    try{
      ensureRoomResilience(room);
      if(room.phase === 'playing' && meta && meta.playerId != null){
        const pid2 = Number(meta.playerId);
        const p = room.state?.players?.[pid2];
        if(p){
          emitRoomToast(room, `⚠ ${p.client?.displayName || p.displayName || '玩家'} 連線中斷，${Math.round(OFFLINE_GRACE_MS/1000)} 秒內未回來將由 CPU 接管`);

          // ✅ 斷線中標記（讓其他玩家 UI 立刻看到）
          if(!p.client || typeof p.client !== "object") p.client = {};
          p.client.offline = true;
          p.client.offlineSince = Date.now();
          p.offline = true;
          p.offlineSince = p.client.offlineSince;

          try{ broadcastState(room); }catch{}

          clearOfflineTimer(room, pid2);

          const t = setTimeout(()=>{
            const r2 = rooms.get(joinedRoom);
            if(!r2 || r2.phase !== 'playing') return;
            const p2 = r2.state?.players?.[pid2];
            if(!p2) return;

            const sec2 = String(p2.secret || '').trim();
            if(sec2){
              const reconnected = Array.from(r2.sockets.values()).some(m=> String(m?.secret||'').trim() === sec2);
              if(reconnected) return;
            }

if(!p2.isCPU){
  setPlayerAutoControl(r2, pid2, true, "offline");
  emitRoomToast(r2, `⚠ ${p2.client?.displayName || p2.displayName || '玩家'} 未回來，已由 CPU 接管（直到整場結束/或玩家重連）`);
  try{ runCpuLoop(joinedRoom); }catch{}
  try{ armRoomWatchdogs(joinedRoom); }catch{}
}
          }, OFFLINE_GRACE_MS);

          room._offlineTimers.set(pid2, t);
        }
      }
    }catch(e){
      console.error("[disconnect takeover] error:", e);
    }

    if (meta && room.lobbyReady) delete room.lobbyReady[meta.playerId];

    // 房主斷線 → 交棒給目前第一位
    if (room.host != null){
      const all = [...room.sockets.values()];
      if (all.length) room.host = all[0].playerId;
    }

        // 如果沒有真人玩家就解散房間（CPU 不算真人）
    if(!cleanupRoomIfNoHumans(joinedRoom)){
      broadcastLobby(joinedRoom);
      broadcastRoomList();
      // ✅ 剩下的人繼續玩：重上 watchdog
      try{ armRoomWatchdogs(joinedRoom); }catch{}
    }
  });
});


const PORT = process.env.PORT || 8787;
server.listen(PORT, () => console.log("Server listening on", PORT));
