"use strict";

// List/open responses must not ask pg's JSONB parser to materialize every saved
// world and checkpoint. These are read projections only: persisted JSON is never
// rewritten, and explicit backup/legacy-branch copies still read their source.
const truth = (value) => `(${value} IS NOT NULL AND ${value} NOT IN ('null'::jsonb, 'false'::jsonb, '0'::jsonb, '\"\"'::jsonb))`;

function worldSummary(value, includePlayers = false) {
  const game = `(${value})->'gameState'`;
  const players = includePlayers ? `(SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'name', p.value->'name', 'location', p.value->'location',
    'coins', p.value->'coins', 'bounty', p.value->'bounty',
    'crew', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', c.value->'id', 'cardId', c.value->'cardId', 'instanceId', c.value->'instanceId',
      'name', c.value->'name', 'level', c.value->'level',
      'image', c.value->'image', 'imagePath', c.value->'imagePath', 'portrait', c.value->'portrait'
    ) ORDER BY c.ordinality), '[]'::jsonb)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.value->'crew')='array' THEN p.value->'crew' ELSE '[]'::jsonb END)
      WITH ORDINALITY c(value, ordinality) WHERE c.ordinality <= 6)
  ) ORDER BY p.ordinality), '[]'::jsonb)
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof((${game})->'players')='array' THEN (${game})->'players' ELSE '[]'::jsonb END)
    WITH ORDINALITY p(value, ordinality))` : `'[]'::jsonb`;
  return `jsonb_build_object(
    'gameState', jsonb_build_object(
      'boardData', CASE WHEN ${truth(`(${game})->'boardData'`)} THEN 'true'::jsonb ELSE (${game})->'boardData' END,
      'players', CASE WHEN jsonb_typeof((${game})->'players')='array' THEN ${players} ELSE 'null'::jsonb END,
      'round', (${game})->'round',
      'postgameWorld', jsonb_build_object('unlocked', (${game})->'postgameWorld'->'unlocked')
    ),
    'battleState', CASE WHEN ${truth(`(${value})->'battleState'`)} THEN 'true'::jsonb ELSE 'null'::jsonb END,
    'savedAt', (${value})->'savedAt', 'serverSavedAt', (${value})->'serverSavedAt'
  )`;
}

function checkpointSummary(value) {
  return `jsonb_build_object('revision', (${value})->'revision', 'savedAt', (${value})->'savedAt',
    'saveKind', (${value})->'saveKind', 'payload', ${worldSummary(`(${value})->'payload'`)})`;
}

function campaignProjection(worldField = null) {
  const current = worldField === 'payload' ? `doc."payload"` : worldSummary(`doc."payload"`, true);
  const base = worldField === 'basePayload' ? `doc."basePayload"` : worldSummary(`doc."basePayload"`, true);
  return `jsonb_build_object(
    'schemaVersion', doc."schemaVersion", 'campaignId', doc."campaignId",
    'revision', doc."revision", 'roomName', doc."roomName",
    'createdAt', doc."createdAt", 'updatedAt', doc."updatedAt",
    'parentCampaignId', doc."parentCampaignId", 'sourceRevision', doc."sourceRevision",
    'savedAt', doc."savedAt", 'saveKind', doc."saveKind", 'members', doc."members",
    'memberRecords', CASE WHEN jsonb_typeof(doc."memberRecords") IN ('object','array') THEN '{}'::jsonb ELSE 'null'::jsonb END,
    'payload', ${current}, 'basePayload', ${base},
    'backups', (SELECT COALESCE(jsonb_agg(${checkpointSummary('b.value')} ORDER BY b.ordinality), '[]'::jsonb)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(doc."backups")='array' THEN doc."backups" ELSE '[]'::jsonb END)
      WITH ORDINALITY b(value, ordinality)),
    'manualSave', CASE WHEN jsonb_typeof(doc."manualSave")='object' THEN ${checkpointSummary(`doc."manualSave"`)} ELSE 'null'::jsonb END,
    'branchRecords', (SELECT COALESCE(jsonb_object_agg(br.key, ${checkpointSummary('br.value')}), '{}'::jsonb)
      FROM jsonb_each(CASE WHEN jsonb_typeof(doc."branchRecords")='object' THEN doc."branchRecords" ELSE '{}'::jsonb END) br)
  )`;
}

const LIST_PROJECTION = campaignProjection();
const CURRENT_PROJECTION = campaignProjection('payload');
const LEGACY_PROJECTION = campaignProjection('basePayload');
// Expand the large TOASTed envelope once per row in a Function Scan. Repeated
// root JSONB operators each detoast the entire world plus all saved checkpoints.
// The resulting fields are JSONB values, preserving the original JSON types.
const ROW_SOURCE = `board_campaigns stored CROSS JOIN LATERAL jsonb_to_record(
  CASE WHEN jsonb_typeof(stored.payload)='object' THEN stored.payload ELSE '{}'::jsonb END
) AS doc("schemaVersion" jsonb, "campaignId" jsonb, "revision" jsonb, "roomName" jsonb,
  "createdAt" jsonb, "updatedAt" jsonb, "parentCampaignId" jsonb, "sourceRevision" jsonb,
  "savedAt" jsonb, "saveKind" jsonb, "members" jsonb, "memberRecords" jsonb,
  "payload" jsonb, "basePayload" jsonb, "backups" jsonb, "manualSave" jsonb, "branchRecords" jsonb)`;
function listQuery(identityUserId = null) {
  const where = identityUserId == null ? '' : `WHERE EXISTS (
    SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(doc."members")='array' THEN doc."members" ELSE '[]'::jsonb END) member
    WHERE member->>'userId'=$1)`;
  return { text: `SELECT ${LIST_PROJECTION} AS payload FROM ${ROW_SOURCE} ${where} ORDER BY stored.updated_at DESC`,
    values: identityUserId == null ? [] : [String(Number(identityUserId))] };
}
function metadataQuery(campaignId) {
  return { text: `SELECT ${LIST_PROJECTION} AS payload FROM ${ROW_SOURCE} WHERE stored.campaign_id=$1 LIMIT 1`, values: [campaignId] };
}
function openQuery(campaignId, schemaVersion = 2) {
  // Match the established JavaScript Number(schemaVersion) contract, including
  // historical "2.0"/"02" values, without risky SQL numeric casts. The first
  // bounded metadata read chooses exactly one complete world for the next read.
  const selected = Number(schemaVersion) === 2 ? CURRENT_PROJECTION : LEGACY_PROJECTION;
  return { text: `SELECT ${selected} AS payload FROM ${ROW_SOURCE} WHERE stored.campaign_id=$1 LIMIT 1`, values: [campaignId] };
}
// Filesystem preview uses the same small read view after parsing one file, so it
// does not retain all complete envelopes while building the list either.
function summaryWorld(payload, includePlayers = false) {
  const game = payload?.gameState;
  return {
    gameState: {
      boardData: game?.boardData ? true : game?.boardData,
      players: Array.isArray(game?.players) ? (includePlayers ? game.players.map(player => ({
        name: player?.name, location: player?.location, coins: player?.coins, bounty: player?.bounty,
        crew: (Array.isArray(player?.crew) ? player.crew : []).slice(0, 6).map(card => ({
          id: card?.id, cardId: card?.cardId, instanceId: card?.instanceId,
          name: card?.name, level: card?.level, image: card?.image,
          imagePath: card?.imagePath, portrait: card?.portrait
        }))
      })) : []) : null,
      round: game?.round, postgameWorld: { unlocked: game?.postgameWorld?.unlocked }
    },
    battleState: payload?.battleState ? true : null,
    savedAt: payload?.savedAt, serverSavedAt: payload?.serverSavedAt
  };
}
const summaryCheckpoint = entry => entry && ({ revision: entry.revision, savedAt: entry.savedAt,
  saveKind: entry.saveKind, payload: summaryWorld(entry.payload) });
function summaryCampaign(campaign) {
  const result = {};
  for (const key of ['schemaVersion','campaignId','revision','roomName','createdAt','updatedAt',
    'parentCampaignId','sourceRevision','savedAt','saveKind','members']) result[key] = campaign[key];
  result.memberRecords = campaign.memberRecords && typeof campaign.memberRecords === 'object' ? {} : null;
  result.payload = Number(campaign.schemaVersion) === 2 ? summaryWorld(campaign.payload, true) : null;
  result.basePayload = Number(campaign.schemaVersion) === 2 ? null : summaryWorld(campaign.basePayload, true);
  result.backups = (campaign.backups || []).map(summaryCheckpoint);
  result.manualSave = summaryCheckpoint(campaign.manualSave);
  result.branchRecords = Object.fromEntries(Object.entries(campaign.branchRecords || {}).map(([key,entry]) => [key, summaryCheckpoint(entry)]));
  return result;
}
module.exports = { listQuery, metadataQuery, openQuery, summaryCampaign };
