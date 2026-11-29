# iOS Board fighting host candidate

Status: IMPLEMENTED_CANDIDATE_NOT_RELEASED. This isolated source is based on the
exact retained host71 CI commit `96cd5cc6a31c3d86dcafd74314dc77ae175ec9a3`.
It does not replace the installed App or change any game manifest.

## Godot API

The existing `/root/IOSServices.bridge` (`PoIOSBridge`) exposes:

| Method | Result |
| --- | --- |
| `fighting_available()` | bool: API capability, not viewer/network readiness |
| `fighting_open(request_json)` | JSON `{opened:true,nonce}` or `{opened:false,error}` |
| `fighting_poll(binding_json)` | JSON array of bounded events |
| `fighting_close(binding_json)` | JSON `{closed:bool}` |
| `fighting_update_room(binding_json)` | JSON `{updated:bool}` |
| `fighting_active()` | bool |

Open takes protocol1/eventId/matchId/role/mode/roomCode/p1/p2 and optional providerVersion (128-byte identifier). The nonce is
created by native `NSUUID`; caller-provided nonce, URLs, source code, storage or
credential fields are rejected. IDs and room codes allow ASCII letters, digits,
dot, colon, underscore and hyphen; IDs are at most96 bytes and room codes64.
Names support Unicode (64 UTF-16 units). JSON is limited to8192 UTF-8 bytes.

Poll and close require `{protocol:1,eventId,matchId,nonce}`. Room update also
requires roomCode and an active online opening. Every operation must use the
nonce returned by that opening. The common Godot adapter injects it, so Board's
outer API can retain its eventId/matchId shape. No JavaScript evaluator or
arbitrary URL method is exposed.

Close always queues a typed `closed` event, including the native close button,
backgrounding, failures, host disposal and returning to the launcher. A matching
poll drains that opening only. Closed history is bounded to8 openings with16
terminal messages each (128 total), and does not block a fresh opening after
scene disposal. The Godot adapter can relay the terminal batch through its own
Board-facing queue; stale binding calls cannot alter the current opening.

## Isolation and lifecycle

`POFightingWebGame` is separate from `POWebGame`. It creates a fresh nonpersistent
WKWebsiteDataStore and WKProcessPool. It does not read Keychain, account seed,
session-bootstrap.js, launcher storage or the normal game's WebView data store.
The original Card/Chess/Marineford implementation and storage identifiers are
retained. Existing web games cannot open while the fighting surface is active.

The main frame may navigate only to the HTTPS owned
`/board-fighting/index.html` entry, with no credentials or query. Subframes,
popups and camera/microphone permission are rejected. A WKContentRuleList must
compile and be installed before loading; it blocks resources by default and
allows the owned `/board-fighting/` tree and exact anonymous
`/api/board-fighting/provider` metadata URL, `www.one-piexel.gg`, HTTPS/WSS
`0.peerjs.com:443` under `/peerjs`, and blob/data modules. ICE is obtained from
the original fixed provider `/api/ice`; browser-managed STUN/TURN behavior is
outside the URL rule list. No TURN credentials are recorded in this candidate.

Document-start main-frame code installs a frozen `POFightingHost` containing only
the non-secret request and a bounded postMessage function. Native additionally
checks the actual WKWebView instance, handler, main frame, exact source URL,
event/match/nonce, type, schema and byte limit. Results are transport messages,
not proof of a winner; Board's control/peer-consensus logic remains authoritative.

The active queue has64 viewer entries plus at most two host error/closed entries
on overflow; closing keeps only the last16 in bounded history. Ready/start/result
are de-duplicated for one opening; expected providerVersion is checked when
supplied. Close destroys
the WebView, removes handlers/scripts and unregisters observers. Blur,
pagehide, hidden state and rotation dispatch `po-fighting-release-inputs` and
pause media. Native backgrounding closes the surface; rotation releases inputs
while Auto Layout resizes it. Room updates dispatch `po-fighting-room-update`.
The page must emit ready within30 seconds or native closes with error/closed.

## Verification and remaining gates

- Windows VS2019 compiled and ran the actual portable native policy:57 checks; actual bounded native EventLedger:329 checks.
- Node executed the exact document-start source extracted from the C++ raw
  string:35 checks, including bindings, frozen request, stale nonce, size,
  circular JSON, non-entry frames/origins and release events.
- Mac checks are implemented in `candidate/tests/check_fighting_ios.sh`: actual
  Foundation schema tests, WebKit content-rule compilation and arm64 iOS SDK
  header and full actual PoIOSBridge syntax against generated pinned Godot4.7
  C++ headers. Apple SDK checks have not been run on this Windows host.
- Actual Mac CI run46296065614 on candidate24a1e465 passed portable policy57,
  EventLedger329 and Foundation61. WebKit rule compilation then failed because
  its URL-filter parser does not support disjunctions. V4 uses separate fixed
  HTTPS/WSS, exact/prefix, default/443-port and blob/data rules without groups or
  alternation;36 source-boundary fixtures passed. Actual WebKit compilation must
  be repeated. The iOS header and full bridge stages were not reached in run1.
- Full Godot GDExtension linking, unsigned IPA packaging, signing/overwrite,
  physical iPhone, WebRTC two-player play, Canvas/audio/touch and old private
  save continuity remain unverified. Node/MSVC checks do not satisfy those gates.

Pinned Godot C++2,549,788-byte source archive and actual4.7 header generation
were verified locally; a first helper attempt used a nonexistent unversioned
API filename and is retained, then corrected to the actual extension_api-4-7.json.
The bounded feature-only CI workflow is prepared but not dispatched by this
agent; it uploads only small JSON/log diagnostics, never an IPA or SDK.
Its checkout materializes only `candidate/native` and `candidate/tests` in
default cone mode. It does not fetch the candidate's media or full App inputs;
the separate pinned Godot C++ header source remains a bounded CI dependency.

To run the bounded Apple checks on macOS/Xcode:

```sh
bash candidate/tests/check_fighting_ios.sh "$RUNNER_TEMP/po-fighting-ios-check"
```

No app bundle identity, project name, Keychain service, save path, host71 update
namespace, session bootstrap or installer metadata was changed. A future native
host overwrite must preserve `tw.rihdi.po.native.ios` and existing sandbox data;
this candidate has not performed that overwrite. Once the native API is present,
the owned viewer/locale and Board logic can be updated through their game-content
channel; this still requires real previous-installed-version acceptance.

No deletion or publication was performed. Retain source, tests, QA evidence and
the old host71 source/IPA for review and rollback.
