# Isolated iOS Godot to native UIKit simulator candidate

This source is separate from frozen full host72 commit
`0008dab368fab6b281e9cc9dee7e78930c4b9316`. It does not update the full IPA,
game program targets, art, announcements, release pointers or any player device.
The source branch is `candidate/board-fighting-ios-simulator-20261130` and only
its own bounded simulator workflow can run. Root must review exact source pins
before committing/pushing it.

The small scene is a real Godot iOS App using Compatibility renderer. It has no
autoload, IOSServices, login, session call, Board game, art or GodotJS extension.
It instantiates the unchanged V8 `PoIOSBridge` and invokes only fighting methods.
The original full IPA separately proves the normal GodotJS/native common link;
this narrower test cannot claim the complete Board caller or real-account flow.

The normal request is `versusCpu`, P1 human/P2 CPU, no character fields. The native
bridge still creates its own nonce and loads only its fixed HTTPS entry. Ready
and closed must come from the real native poll ledger. No test code writes a
POFightingHost object, evaluates viewer JavaScript, intercepts content or injects
an engine/result. Requests retain the original strict origin/frame/nonce/types,
navigation and resource rules.

A separate simulator-only `PoFightingUIKitQA` extension inspects UIKit read only:
the original weak root/window/view identity, initial subview attachment, actual
`POFightingContainerController` containment and WKWebView/nonpersistent store.
It exposes one snapshot method and cannot open/navigate/evaluate/message/close a
WebView. The QA scene calls the original native close API, polls its true closed
event, then observes child/WK removal and the still-running original Godot node.
The native V8 implementation emits closed after teardown; it is never replaced.

## Build and dependency checks

Use pinned Godot4.7.2 (`ed1daf0bf`) and SCons4.11.1 plus the original pinned
godot-cpp `d7b6162249ed52796a8301d216c24ee71d68c2bf`. Its official `ios_simulator`
option selects iphonesimulator SDK and the simulator deployment flag/suffix.
Use `target=template_release ios_simulator=yes ios_min_version=16.0 -j3`.
The actual runner `platform.machine()` selects arm64 or x86_64, without choosing
a paid runner. Godot's simulator export supports Compatibility, not Mobile/Metal.

Before compiling any native code, extract only the required official release
engine simulator archive. Run actual `lipo -archs` and read the requested fat
slice's real Mach-O object headers for CPU type plus `LC_BUILD_VERSION` platform7.
The old inventory sampled x86_64 first; a plist claiming arm64 is insufficient.
The bounded parser accepts up to8 matching target-CPU objects in the selected
slice, examines at most256 ar member headers (including foreign-CPU objects),
and reads at most1MiB load commands per object, without a large lipo-thin duplicate.
Missing/wrong device-vs-simulator architecture fails closed.
Ordinary mixed-CPU ar archives skip foreign CPU objects while retaining the scan
bound; matching-CPU device objects still fail. No target within the bound is an
unknown/missing-within-bound proof failure, not an assertion that no such slice
exists anywhere in the archive.

Compile the unchanged native bridge and separate observer into simulator-only
xcframeworks, then make a real Godot iOS project-only export and xcodebuild:
`Release -sdk iphonesimulator -destination generic/platform=iOS Simulator
ARCHS=<actual runner> ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO
CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY= DEVELOPMENT_TEAM=`.
Read actual final App/native Mach-O headers again. Local ad-hoc signing (`-s -`)
applies only to this throwaway simulator App/frameworks and uses no Apple account,
keychain identity, certificate or provisioning. It does not sign the retained IPA.

## Runtime and resource bounds

The30-minute candidate-only job uses a standard macos-26-intel runner and at most3 native
compile jobs. It downloads only pinned build dependencies, not a mirrored game
client/media package. Native WK loads the actual public fixed entry and original
provider resources itself. There is no complete IPA rebuild or large game PCK copy.

Runtime creates a fresh named iPhone simulator and records/verifies its returned
UDID/name/runtime before every cleanup. It boots/installs/launches only that App
and simulator; there is no physical-device access or existing-simulator erasure.
The installed simctl help must support bounded stdout launch. The controller
captures actual before/ready/closed screenshots and own-App JSON within100 seconds,
then terminates/shuts down/deletes only that recorded simulator in finally.
Cleanup failure fails the job. No session/nonce values, account/key or user file
contents are logged. Only own reports/logs/screenshots, at most80 files/25MiB, are
uploaded for one day. No App, IPA, SDK, engine or original game assets are uploaded.

Passing must distinguish actual simulator lifecycle from complete Board/gameplay,
online matches, physical iPhone continuity and new artwork acceptance. Screenshots
are observed UI evidence; typed ready alone is not a claim of a full original match.
Until the actual candidate CI runs, this is prepared source, not runtime acceptance.

Exact Godot4.7.2 exporter source confirms no separate simulator export preset is
registered. `application/export_project_only=true` returns after project/assets
generation, before the ordinary device archive path. The xcframework conversion
iterates all AvailableLibraries without requiring a device entry, modifies only
binary/library paths and retains SupportedPlatformVariant. Thus the chosen path
is ordinary `--export-release iOS` project-only followed by simulator xcodebuild;
that is source-supported, not an unexecuted claim of export/link success.
Source: `editor/export/editor_export_platform_apple_embedded.cpp` at exact commit
`ed1daf0bf001b61586d9930840f2f1394092c079`, lines1010–1049,1257–1298,2115–2117.
Cleanup success requires a fresh all-device JSON readback proving only the exact
created UDID absent after delete; delete exit0 alone is insufficient.
Godot's framework converter fills DTPlatformName from the platform SDK name;
the simulator-only converted framework may therefore retain iphoneos metadata.
The build result records actual App/framework DTPlatformName, DTSDKName and
CFBundleSupportedPlatforms alongside real selected-CPU Mach-O platform7.
Metadata is not rewritten speculatively; actual Xcode link and simctl execution
must establish whether the generated bundle is accepted.

The initial standard ARM runner attempt46345100251 stopped before native compile:
lipo did not list that runner architecture. The old helper had not saved its raw
architecture arrays/object diagnostics, so it does not prove total ARM absence.
The new helper preserves those observations before the unchanged dual lipo plus
actual-target/platform7 gate. This candidate uses the officially documented
standard Intel `macos-26-intel` label, not paid `-large` or `-xlarge`. It still
records actual uname/SDK/binary architecture at runtime. A successful Intel
simulator run will not be ARM simulator, complete Board or physical iPhone proof.
Official standard-runner references:
https://docs.github.com/en/actions/reference/runners/github-hosted-runners
https://github.blog/changelog/2026-02-26-macos-26-is-now-generally-available-for-github-hosted-runners/

Official source research receipt (QA only):
`D:/Codex_QA/board-fighting-hosts-20261130/ios/simulator/source-research/OFFICIAL_SIMULATOR_BUILD_RESEARCH_V1.json`
SHA256 `e84d9eba45f27de787ae285c8aacc36d9cdfb195df51b601d911f37691fcb1bf`.

The separate new unified game/art seal is still pending. The previous six-file
artwork-only plan was conditional; it must expand if the final Board/Core body
set or new image paths change. No new art is included in this QA App.
# V7 bounded install diagnostics after the real Intel attempt

Run46347149452 compiled and linked the actual x86_64 simulator App and both
unchanged native frameworks with Mach-O platform7. The fresh owned simulator
completed bootstatus, but the single install command exceeded60seconds.
Subsequent screenshot/cleanup commands also timed out. There was no launch,
typed ready, UIKit lifecycle acceptance or verified simulator deletion.
The original small evidence artifact and failure remain preserved separately.

The next isolated attempt records each fixed command's phase, elapsed time,
exit/timeout and bounded stdout/stderr. Limits are96commands,64KiB per stream
per command and1MiB total retained output. Read-only own-device states and host
load/memory diagnostics surround install. The install is still a single
attempt, now bounded at180seconds and requiring a real exit0. Actual Godot
ready/closed/child teardown and screenshot gates remain mandatory. Cleanup
still requires fresh ownership verification and exact own-UDID absence.
No global service restart, erase-all, unrelated device cleanup, fake ready or
native/policy/observer changes are introduced. Framework metadata differences
remain observations and do not establish the cause of this timeout.

## V8 preserve stderr help visibility

V7 run46349210788 linked the actual simulator App again, then failed before
creating a simulator: simctl help launch exited0 with stdout0bytes and its
1363-byte help text, including --stdout, in stderr. The new logger separated
both diagnostic streams but had returned only stdout to the existing probe.
This is a QA helper regression, not a missing installed simctl feature.

The command caller now receives stdout plus stderr, while diagnostics retain
the streams separately with the same bounds. A replay fixture uses the actual
captured stderr-only help. Native/observer/Godot caller, install180s single
attempt, fixed commands, readiness, ownership and cleanup gates are unchanged.
Neither V7 nor this source fix proves installation or a UIKit lifecycle pass.

## V9 exercise the main failure path before another simulator run

V8 run46350297179 linked the actual App again and passed the real help probe.
It then failed before create/boot/install: main's existing local phase variable
shadowed the V7 diagnostic phase function, causing UnboundLocalError in try,
except and finally. The UI loop local is now named ui_phase; the diagnostic
function and all operational gates are unchanged.

A separate TEST_ONLY fixture executes the exact frozen V8 main first (red),
then current main (green), with every external command/network/device state
mocked. Green means the planned fake boot failure reaches except and owned
cleanup while remaining the primary failure. It never supplies ready, closed
or a game result and makes no real simulator/deletion claim. Symtable confirms
phase is global in main again. The actual1363-byte stderr help replay and eight
bounded logger fixtures are retained and run against current source too.
Root must rerun the finite main fixture and review the source before CI push.
