#!/usr/bin/env bash
set -euo pipefail
test "$(uname -s)" = Darwin || { echo 'Apple SDK checks require macOS/Xcode' >&2; exit 2; }
test "$#" = 1 || { echo 'Pass a new isolated QA output directory' >&2; exit 2; }
source_root="$(cd "$(dirname "$0")/.." && pwd)"
test ! -e "$1" || { echo 'QA directory already exists' >&2; exit 2; }
mkdir -p "$1"
qa_root="$(cd "$1" && pwd)"
stage=starting
trap 'result=$?; python3 - "$qa_root/check-result.json" "$result" "$stage" <<'"'"'PY'"'"'
import datetime,json,sys
from pathlib import Path
Path(sys.argv[1]).write_text(json.dumps({"status":"PASS" if sys.argv[2]=="0" else "FAIL","exitCode":int(sys.argv[2]),"lastStage":sys.argv[3],"atUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"linkedApp":False,"physicalIOS":False,"signed":False},indent=2)+"\n")
PY
' EXIT
stage=portable-policy
xcrun clang++ -std=c++17 "$source_root/tests/fighting_policy_test.cpp" -o "$qa_root/policy-test"
"$qa_root/policy-test" | tee "$qa_root/policy-test.log"
stage=native-event-ledger
xcrun clang++ -std=c++17 "$source_root/tests/fighting_ledger_test.cpp" -o "$qa_root/ledger-test"
"$qa_root/ledger-test" | tee "$qa_root/ledger-test.log"
stage=foundation-contract
xcrun clang++ -std=c++17 -fobjc-arc -fblocks -framework Foundation -framework CoreFoundation "$source_root/tests/fighting_contract_test.mm" -o "$qa_root/contract-test"
"$qa_root/contract-test" "$source_root/tests/fighting_request_vectors.json" "$qa_root/character-vectors.json" | tee "$qa_root/contract-test.log"
stage=webkit-resource-policy
xcrun clang++ -std=c++17 -fobjc-arc -fblocks -framework Foundation -framework CoreFoundation -framework WebKit "$source_root/tests/fighting_webkit_policy_test.mm" -o "$qa_root/webkit-policy-test"
"$qa_root/webkit-policy-test" | tee "$qa_root/webkit-policy-test.log"
stage=ios-header-syntax
printf '#include "po_ios_fighting.h"\n' > "$qa_root/fighting-syntax.mm"
sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
xcrun --sdk iphoneos clang++ -target arm64-apple-ios15.0 -isysroot "$sdk" -std=c++17 -fobjc-arc -fblocks -Wall -Wextra -Werror=return-type -Werror=objc-method-access -fsyntax-only -I "$source_root/native" "$qa_root/fighting-syntax.mm" 2>&1 | tee "$qa_root/ios-header-syntax.log"
stage=pinned-godot-cpp-headers
python3 -B "$source_root/tests/prepare_fighting_godot_cpp.py" --out "$qa_root/godot-cpp" 2>&1 | tee "$qa_root/godot-cpp-generation.log"
cpp_root="$(cat "$qa_root/godot-cpp/root.txt")"
stage=actual-godot-bridge-syntax
xcrun --sdk iphoneos clang++ -target arm64-apple-ios15.0 -isysroot "$sdk" -std=c++17 -fobjc-arc -fblocks -Werror=return-type -Werror=objc-method-access -fsyntax-only -I "$source_root/native" -I "$cpp_root/include" -I "$cpp_root/gen/include" -I "$cpp_root/gdextension" "$source_root/native/po_ios_bridge.mm" 2>&1 | tee "$qa_root/ios-bridge-syntax.log"
stage=complete
printf '%s\n' 'PASS native policy/ledger, Foundation contract, WebKit resource policy and actual iOS header/bridge syntax. Not a linked app or physical-phone acceptance.'
