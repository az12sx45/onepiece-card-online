# New host72 native character/child-container candidate

Status: ACTUAL_MAC_CONTRACT_AND_IOS_COMPILE_PASS_NOT_UIKIT_RUNTIME_OR_DEVICE_ACCEPTANCE.
This is only the independent full-source branch; frozen native0272448 and its
previous Mac evidence remain unchanged.

The previous implementation already used a UIView added to the existing
UIWindow. It did not present a modal controller or open an external browser.
This revision uses a full-screen child UIViewController inside the existing
Godot/root controller's view, with addChild/didMove containment and balanced
willMove/removeFromParent teardown. It creates no UIWindow, presents no modal,
does not dismiss the root controller, and does not replace the Godot scene.
The original Stage remains below the fighting overlay.

Close removes the WebView, scripts/message handler, observer, view and child
controller before publishing the nonce-bound closed event. Native close/Escape,
app inactivity, owner disappearance and WebKit failures take that path. Rotation,
blur and hidden state release held inputs; actual UIKit lifecycle execution and
appearance/rotation feel still need simulator or device testing. Header/bridge
compilation is a separate gate and does not establish runtime containment.

Each player may optionally contain character as an ASCII string matching
`^[A-Za-z0-9._:-]{1,128}$`. Missing character retains legacy behavior; null,
non-string, empty, overlong and unsafe values are rejected. Only playerId, name,
controller and character are allowed in player objects. The native layer does
not hardcode a fighter roster or validate a winner. The pinned Board/viewer
owns roster membership and locked-character behavior.

The common19 vectors are included unchanged as
candidate/tests/fighting_request_vectors.json, SHA256
ef73d2393c9622663aa62dd6645cfb71e9cbda4cd54ff43ac3e5a29b1cdd6414.
The actual Foundation executable reads all vectors, emits expected/observed
results into character-vectors.json, and fails mismatches. Fixture IDs and ASCII
punctuation exercise request shape only, not the provider roster.

The bounded Mac native workflow now also accepts this independent full-source
branch. Its push paths are limited to native and native-check inputs, so unrelated
full-package helper changes do not rerun it. Root reviews/commits/pushes; this
agent does not publish, sign, install or request Apple credentials.

Actual Mac run46301483104 at commit2be5d11a0a31591bfde3bfbaa8e23e5d877bcdc3
passed policy57, ledger329, Foundation61, the common19 vectors, real WebKit
content-rule compilation, and actual arm64 iOS header/bridge syntax. Root's
receipt is ios/full-ipa/APPLE_CHILD_CHARACTER_CHECKS_PASS.json, SHA256
c00bb14df4f94ae4613911bcf49f79ae2271ef077706105d631f62f2bf080a12.
This is not linked-App, actual child UIKit lifecycle, simulator or phone proof.
The first new-vector check failed because of a duplicate local test variable;
its original logs remain in ci-run-46301200580. The test-only fix and rerun are
preserved separately, not described as a native product failure.
