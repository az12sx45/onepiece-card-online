# iOS full fighting candidate72 pipeline

Status: BUILD_SCAFFOLD_PENDING_FINAL_OWNER_PRODUCTS_AND_ACTUAL_FULL_LINK.
This is a separate worktree/branch from the frozen native candidate0272448:
`D:/Codex_Release_Worktrees/board-fighting-ios-full-20261130`, branch
`candidate/board-fighting-ios-full-20261130`. The prior syntax/native evidence
and source remain unchanged. No full IPA exists yet at this scaffold stage.

## Reused source and real full-build path

The baseline is exact host71 CI96cd5cc6 with all retained candidate/project and
bundle-resources bytes, plus the verified native fighting bridge at0272448.
The existing SHA-pinned Godot4.7.2 editor/iOS template, GodotJS archive and
godot-cpp are reused. The build actually compiles the arm64 native dylib with
SCons, exports an Xcode project, invokes unsigned xcodebuild, verifies extension
symbols/architectures, constructs the App and packages one IPA. The narrow
Foundation/WebKit/header/bridge syntax gate is separate evidence.

The new feature-only workflow is `ios-fighting-full-v072.yml`. Its checkout
materializes only candidate/native, project, bundle-resources, tools and tests
(plus the necessary candidate-level metadata). These are the original App's
necessary bundled resources, fetched once for the build. It does not mirror
the One Piexel client or its fighting artwork/audio. It invokes neither
prepare_ci_storage.py nor save_ci_release.py, creates no release, changes no
repository visibility, deletes no old artifact/asset and has no deploy step.
It uploads bounded diagnostics and exactly one unsigned candidate IPA for one
day; artifact quota failure is a failure to deliver, not permission to delete
unrelated artifacts or publish elsewhere.

All Windows scaffold/fixture/SDK/cache/output work is under D:. C: tools are
read only; process TEMP/TMP are set only for the child command. Mac build data,+dependencies and caches use the runner's isolated temporary directories.

## Candidate identity and update profile

- App bundle: `tw.rihdi.po.native.ios`, retained.
- Project/game save namespace: existing PIRATE ODYSSEY project, retained.
- Keychain service: `tw.rihdi.po.native.session.v1`, retained.
- CFBundleVersion72 is a candidate-only App number, not a formal public counter.
- hostBuild72 has a new deterministic base and new allowlist union. It uses
  `user://po-ios-board-program/host-72` and the host-72 candidate channel.
- The old host71 program state/CAS/save files are not read, moved, renamed or
  cleared by this preparation. The gameplay/account save namespace is unchanged.
- No formal game update sequence is allocated and no channel/pointer is written.
- Unsigned packaging never requests Apple account credentials. Owner signing
  must use the original Apple identity/bundle for an overwrite; actual private
  save/account continuity still needs device acceptance.

The repository keeps the source profile/export preset at71. Only the isolated
build copy is changed to72. The final base is derived only after actual export
and exact retained-GDC replacement from the actual complete effective target
bytes. Source authorities are recorded separately, not substituted for content
identity. Existing25 targets stay allowed; declared new targets are added.
native-modal-bridge.js already exists in25, so markup+adapter+media index make28,
unless the final owner product set declares another target. No count is guessed.

## Minimum final input contract

Root supplies final owned product bytes under candidate/project, updates their
input-sha256 entries and supplies candidate/fighting-products-v072.json. This
plan has exactly these fields:

| Field | Value |
| --- | --- |
| schemaVersion | 1 |
| platform | ios |
| candidateBuild / hostBuild | 72 /72 |
| ownerSealSha256 | Actual final owner product seal SHA256 |
| providerVersion | Pinned non-secret provider version, up to128 ASCII identifier bytes |
| newTargets | Map of new packed target names to bounded byte limits |
| products | Exact final source descriptors |
| expectedResourceCount | Exact old25 plus declared new targets |
| baselineAuthoritySha256 | Exact fresh signed current host71 baseline evidence SHA256 |
| retainedPacked | Exact unchanged old GDC target to payloadPath/bytes/sha256 map |
| bundledAssets | Separate two owned PNG descriptors: path/bytes/sha256 |

Each product descriptor is `{projectPath,packedPath,bytes,sha256}` with optional
paired `{packedBytes,packedSha256}`. Paths are root program names, without
directories or traversal. Raw .gd maps to .gdc; JavaScript/shader paths stay the
same. Supplied compiled fingerprints are enforced after the real export.
Required owned sources are original-core.js, native-game-runtime.js,
native_app_stage.gd, native-fighting-markup.js, native-modal-bridge.js and
po_fighting_bridge_adapter.gd and native-media-index.json, plus any additional
dependency declared by the owner. New markup JS, adapter GDC and the exact
media-index JSON must be included in newTargets. Root also
needs to preserve/overlay any other current PUBLIC program updates absent from
the old embedded host71 baseline, so the full App does not regress those files.

bundledAssets is a separate artwork layer, outside the program allowlist/base.
Its exact paths are images/board/events/foxy_pk_card_v1.png and
images/board/items/evolution_material_chest.png. Final full owner hashes and
actual bytes are mandatory. Their ios-media.json leaves are exactly
`{kind:"image",size:bytes,sha256,bundled:true}`. The isolated exporter keeps raw
PNG bytes and explicitly includes both paths. Actual PCK paths are the same
names prefixed res://. No final image has been copied from an unsealed draft.

The existing iOS route is IOSServices -> PoNativeAssets (ios_assets.gd), then
native_asset_cache.resolve_image -> catalog -> SHA-named user blob -> SHA/size
verification -> load_png_from_buffer -> ImageTexture -> asset_ready. Plain PCK
presence cannot satisfy this route. The new host resolver seeds only a catalog
entry marked bundled:true under images/ into that same verified user-cache
callback. Catalog and seed body must match before it replaces a blob. It keeps
the existing remote pinned-CAS fallback for other media.

This seed is a host72 input, not proof that host71 can receive new artwork. The
host72 now adds exactly native-media-index.json to the existing signed program
profile. Only ios/build72 gets that JSON-name exception; other JSON names and
host71 are rejected. The JSON bytes are part of the actual packed base and of
every later exact signed program file set. No generic JSON extension is opened.

ios_board_update.read_media_index only reads after prepare_board selected the
mounted program. It verifies the mounted RSA envelope again, finds that exact
row and rechecks the current resource size/SHA. Bundled bytes are compared with
the setup-time base row. ios_host calls ios_assets.prepare_board_media before
starting Stage; malformed data invokes fail_board and refuses launch. Actual
rollback keeps the next-process boundary; mounted packs are not falsely claimed
to unmount in place. Card/Chess/Marineford retain their earlier path.

The index schema is exactly {schemaVersion:1,game:"board",files:[{path,kind,
bytes,sha256}]}. At most4096 rows/2MiB, each image at most64MiB. Paths are safe
lowercase images/ relative png/webp/jpg/jpeg, and kind is image only. Unknown,
URL/file/bundled fields, duplicate keys/paths and malformed hashes are rejected.
Owner JSON uses recursively sorted keys, no whitespace, optional one final LF;
schema numbers are integers. Catalog changes are atomic after full validation.
Unchanged builtins remain fallback. Only identical hashes retain bundled seed;
a future replacement SHA uses the fixed existing SHA-CAS and cache decoder.
This enables the index/descriptor path for future signed game content updates;
actual later public CAS delivery and device update/save acceptance remain tests
of the real released content. This candidate publishes no CAS or pointer.

retainedPacked must exactly contain every old25 GDC target that final products
do not replace. Each payloadPath is program-baseline-71/<target>, holding the
actual fresh signed current bytes. Retained JS/shader bytes go into their normal
project source paths. No raw source is guessed from a compiled GDC. After real
export, the actual Godot PCKPacker rewrites the original pack, replacing only
these GDC payloads and the finalized profile; all other resource/remap bytes and
the complete entry set must compare equal. The verifier lists actual immutable
remap fingerprints and independently rechecks them in the final IPA.

The separate host71-immutable-scripts.json was freshly derived from the actual
retained IPA (fresh whole-IPA SHA59cc1cf1..., CI96cd5cc6...), with211 GDC and211
remap records. The final gates also compare these originals: only the four new
host GDCs (ios_assets/update/transport/host) and effective program GDCs are
declared exceptions; all other old GDCs and every old remap must match. Effective
programs are separately checked against fresh signed current authority and
final products. Counts come from the actual pack, not a presumed33.

## Exact packed canonical base

The common domain is UTF-8 `PO-BOARD-PROGRAM-BASE-V1\n` (one trailing newline).
Its suffix is UTF-8 canonical JSON with recursively sorted keys, no whitespace:
`{schemaVersion:1,platform:"ios",hostBuild:72,files:[{path,bytes,sha256},...]}`.
Rows cover every actual effective program target, sorted by ordinal path; sizes
and SHA256 are read from the actual compiled/replaced PCK entry bytes. The base
is SHA256(domain bytes + canonical JSON bytes). Profile JSON, receipts, time,
machine paths and owner-seal hashes are excluded, preventing a circular identity.
Android uses the same domain/schema with platform android and its actual target
paths/bytes, so platform bases naturally differ.

Only the isolated build copy initially contains an explicit all-zero pending
base. The rewriter finalizes it before constructing the deliverable PCK, records
the actual row set, and the IPA verifier derives it again from the actual IPA.
The final pack/IPA gates explicitly reject a pending or nonmatching base.

Preflight hashes every declared candidate input and final product before SDK
downloads. The real export verifies every effective target, immutable GD remap,
source JavaScript/shader bytes and optional expected GDC hash. Post-build checks
read the actual ZIP/PCK, bundle/build, arm64 Mach-O, native framework entry/API
markers, engine metadata, all game targets, unchanged artwork/launcher resources
and the absence of an App signing/provisioning payload. The candidate never
marks physical play/save-overwrite accepted from those checks.

## Current checks and remaining work

Thirteen owned tiny profile/pack-gate fixture tests pass on Windows. They exercise
schema/identity rejection, required final products, file fingerprints, path
scope, transport bounds, new profile identity, JavaScript equality and adapter
remap/expected compiled-hash checks. The fixture GDSC-prefixed bytes are only
byte-gate data, not executable Godot bytecode or a linked App.

The shared sealed two-file reference matches Python canonical JSON, UTF-8 byte
length and domain LF for both platform bases. It is an algorithm fixture only.
Godot4.7.2 check-only parsed the exact new resolver and runtime-probe script.
An isolated source-runtime fixture also executed the real new resolver and
retained native_asset_cache with two synthetic3x2 PNGs: both reached
ImageTexture/asset_ready with zero network attempts. This was not final artwork,
compiled final GDC, actual PCK, iOS execution or screen appearance acceptance.

The actual Godot media fixture also executes the four changed host scripts with
an ephemeral in-memory generated RSA fixture key. Three isolated process phases
pass155 checks: real RSA/bad signature, corrupted CAS, actual signed PCK mount,
prepared active row size/hash reread, strict index rejection, replacement SHA
without old-seed reuse, real PNG/cache-to-texture callback, the actual host
refusal before Stage, next-process rollback and bundled restoration. No formal
signing key, real account, player save, public CAS transfer or IPA is involved.
The full Mac workflow repeats this against its pinned editor before App build.

The full builder additionally mounts the actual final PCK in an isolated
desktop Godot helper using the already pinned matching Mac GodotJS extension.
It verifies compiled-script bytes, exercises the actual compiled resolver/cache
and final PNG-to-ImageTexture callbacks without login, and blocks network
fallback. Full acceptance requires ios_product_root's inherited random_hex
method without starting _ready: eight32-byte calls, reporting only shape and
distinctness, never entropy values. Both the compiled-root and media checkpoints
must pass. No probe claims cryptographic-strength, UIKit or phone acceptance.

The workflow inventories simulator runtimes/devices and SDK framework variants
without creating or booting a simulator. Missing or uninspected simulator slices
are recorded explicitly; a device IPA and syntax checks are never simulator
acceptance, and this inventory does not block the device unsigned build.
It reads actual Mach-O LC_BUILD_VERSION platform IDs from each SDK binary/slice
(up to8 real object samples per static archive), alongside xcframework metadata.
An arm64 architecture alone is never used to infer a simulator platform. Five
small binary-parser fixtures passed; actual SDK evidence waits for the full job,
which already downloads those exact required SDKs once.

Final owner product seal is still required before the real feature CI build.
Then Root reviews exact source, commits/pushes only this candidate branch and
the full Mac job compiles/links/packages the actual unsigned IPA. Full linked
result, artifact download/hash, signing/overwrite, physical iPhone, actual
WebRTC/fighting/touch/audio and old private save acceptance remain distinct.

## V5 fixed host/helper scope and withdrawn integration data

Foxy V3 was staged from code seal3a0dfdfc... with21 exact current-retained
targets and3 compiled/remap witnesses. Owner then withdrew that code because
actual LAN routing roomCode overwrote the fighting roomCode. It is not final or
build-ready. Its sidecar is WITHDRAWN/SUPERSEDED, provider remains pending, and
the build gate explicitly rejects that withdrawn seal even if relabeled.

The next V4 contract adds PUBLIC native_choice_modal.gdc/raw source alongside
markup, fighting modal and adapter. The host adds the exact signed media index.
The expected current union is therefore30, derived from actual base/new target
sets rather than a numeric lock. All four owned GD products require raw source,
expected compiled GDC and expected builtin remap bytes/SHA together. The
immutable verifier permits choice GDC only through that effective program set;
its old remap is still checked unchanged. Real Stage/unique active-loader update
execution waits for the V4 sealed source and is not passed by policy fixtures.

Fifteen current profile/authority/policy fixtures pass, including wrong owned
remaps, builtin-choice GDC replacement with fixed remap, missing Root contract,
pending/stale provider, wrong source and the withdrawn V3 seal. The real native
Mac gate and155 host-media Godot checks retain their separate original evidence.

FULL_PIPELINE_READY_V5 freezes host/helper files separately from integration
data. The input-sha manifest, plan, sidecar, owner products, retained payloads,
witnesses, image index/catalog and PNGs are integration transforms and will get
their own final fingerprints after Root provides the V4 seal/contract/provider.
The strict runtime index contains no source/art approval metadata. Historical ART_PENDING
and Root integration authority stay in the outside-project sidecar and travel
to build/IPA receipts. No full job is authorized by a draft sidecar.

## V6 API initialization and separate runtime checkpoints

The SDK initializes before the probe's GDScript can mount the PCK. V6 reads
only the actual PCK's .godot/.api_dumping/ .capi/.chash bodies into the isolated
helper before starting Godot, with per-file bytes/SHA. Header and utility
metadata are required; path traversal and oversized metadata fail before
launch. No large media, SDK library or App is mirrored. The actual SDK extension
metadata is referenced by its absolute path and retains its original relative
library resolution. The helper keeps its own project identity and no autoload.

The original71 PCK was measured to hold957 metadata files/611173bytes; its IPA
also held1304/699485bytes physically outside the PCK. V6 uses the actual PCK
bodies, never those counts as a fixed final72 requirement. The final IPA
verifier independently compares the full reported metadata set/count/bytes/SHA
against that same final PCK. A separate small API diagnostic is saved even if
the later engine checkpoint fails.

The production probe has explicit internal full and root-only checkpoints.
Root-only testing original71 is not accepted as media72/full IPA validation.
Full mode requires host72, actual tokenized zero-source roots, detached/no-ready
Crypto calls, the signed-media resolver and real PNG-to-texture callbacks. The
independent full verifier rejects root-only. Actual production-entry tests on
original71 passed the root-only checkpoint with exact PCK metadata prepared
before launch and the matching SDK observed by the OS. They separately proved
old71 full-mode rejection before media72 calls, missing/unsafe API rejection and
original SDK relative-library resolution. Original GDC bodies were neither
edited nor recompiled. Final72 PCK/root/media execution still awaits the real
candidate build; these original71 checks are not an IPA or phone receipt.


## V7 sealed Foxy V5 integration

The final input authority is the exact Mobile V5 seal
`32faf5cc6ce7c2e6931cd4f976164c8bc5b65250b18bea833831f25959ad1079`
and Root integration contract
`a94192e2a2baa0f9885f247a139aa617fbec0a70a3ae2ff61c4db75f93b37362`.
The actual union is 29 owner program targets plus the exact signed media index,
30 total. All four owner GDC/remap pairs and the 21 retained current iOS25
bodies are individually pinned. The canonical media index is 369 bytes,
SHA256 `febc41977b034e7d9bf9e2d1419ee48fe38462870ed7584129116a72a78e21ab`.
Its metadata contains no provenance, URL or approval fields.

The authority validator and independent IPA verifier share the same exact V5
validation. They retain the Root contract, provider equality, unpublished-only
scope and explicit withdrawn-V3 rejection. They additionally reject other
owner seals even if relabeled V5. Root's current original-frame-mask candidate
has no additional artwork approval block. Historical ART_PENDING evidence
remains historical; it does not impose an extra present build approval.
Formal publication is still outside this candidate build.

The candidate CI materializes the small program-products-foxy-v5 witness
folder required by the input manifest. It never materializes withdrawn V3
witnesses. No retained source, player storage, formal pointer or Apple account
is changed. The final runtime gate must execute the actual final exported
PCK with checkpoint=full. Local reconstructed host72 packs are useful separate
evidence and cannot substitute for the linked IPA or physical iOS acceptance.


## V8 explicit retained-payload root after actual Mac failure

Actual full Mac run 46339401173 at commit 3f54ee47 passed the 5,320-input
preflight, all 15 profile fixtures, and all 155 genuine Godot/RSA/media fixture checks. It
failed before native compilation because the isolated build project searched
for retained GDC payloads under its temporary parent instead of the verified
candidate checkout. No linked IPA, final pack checkpoint or device result was
produced. The original run log and diagnostic artifact remain preserved.

The source compiler now passes an explicit retained_root=candidate to profile
preparation. Source and build-copy defaults are unchanged for other callers;
there is no fallback, skipped hash check or retained-program recompilation.
Wrong/missing roots and missing/corrupt GDC fail closed. A 16th focused fixture
exercises a separate build project with an absent sibling payload directory,
requires exact source payloads, and verifies every retained fixture byte stays
unchanged. A separate actual V5/30-target build-copy preparation also passes
using all 12 original signed retained GDC payloads without copying them.

The always-run diagnostic collector now tolerates an existing empty log
directory, using find on actual log files so an early failure does not hide
media fixture evidence. Full native compilation/link, actual final PCK root
and media checkpoints, immutable-script/remap checks and independent IPA
readback remain mandatory. V7 and its failed CI are historical evidence.


## V9 exact Mobile V6 competition and three-image candidate

The historical V8 full IPA remains unchanged. This next candidate uses only
Mobile V6 owner seal
`0c11d38d307bd2517d7cbe5c8e6b731be50c0dd3eb2322fb522167444183653a`
and Root integration contract
`87d5072f545db7cdee87eb2f67b7b007cd8c3e6f881240f9d94e3421a6db2812`.
The authority validator requires exact candidate-foxy-v6, its exact owner seal,
the Root contract, matching observed provider, and unpublished scope. It still
rejects withdrawn V3, previous V5 even if relabeled, and pending providers.

The complete set remains 29 game targets plus native-media-index.json: 30.
The strict 531-byte canonical index has three rows: the generic competition
card49984, the new category reveal cardec519, and the chest12273. Runtime JSON
contains only schema/game/image descriptors. Provenance stays in the sidecar.
The exact approved third PNG path is now required for initial seed validation;
safe-path, type, count, byte and SHA checks remain. All other original catalog
entries are unchanged. No Board/native_asset_cache source is edited.

All four raw/GDC/remap pairs come from sealed V6. CI materializes only the V6
small compiled witness folder, while unchanged retained21/12 GDC and every old
remap remain byte-checked. The source-derived target base is
`409cc7da909d0eaf00047a89e737aa2840d87eaa14b4d8778f23a66c47118466`;
actual exported PCK and independent IPA readback must derive it again.
Full compiled-root, three real cache/decode/ImageTexture callbacks, immutable
scripts/remaps, complete link and package gates are unchanged and mandatory.

Native host72, App bundle/Keychain/save identity and signed game-update policy
are unchanged. The separate tiny simulator QA does not include this content.
The prepared player-facing bundledVersion is Board iOS v072; the existing
qaVersion stays a QA label and does not replace the installed release label.
No candidate is formally published or installed on a player's device. Old V5
native and package evidence does not prove the new V6 content, phone gameplay,
or old-save continuity. Root exact V9 plan/source review precedes candidate CI.
