# OPFA source normals supplements

This directory compiles and installs a bounded source-backed normals correction.
It does not represent a complete port of all moves for the61 OPFA profiles.

## Supplied data

Five `*-normals.json` files and own-edition supplemental PNGs cover Luffy_v2,
Luffy_EastBlue, Sanji, Sanji_EastBlue and BoaHancock. There are41 move variants
(14 short-hop variants),27 animations and195 animation frames. The installer
wires26 distinct original states; Hancock202 is supplied as source data but its
directional continuation is not wired by this installer.

The9 previously proposed standing second-a routes contain only4 genuine
source200→201 routes. Kuma, Ivankov, Kid, Akainu and Doflamingo do not have that
standing route. No third-a or universal ABC continuation is manufactured.
Ordinary Sanji already had a genuine source201 and is also recompiled here.

`install-source-normals.mjs` exports:

```js
installSourceNormals(roster, descriptors)
```

The caller first vertically appends each supplemental PNG to that fighter's
existing texture, adds the old texture height to every supplemental frame y,
then calls the installer. The installer performs no I/O or registry creation.
The root-owned pack builder installs these patches before the existing registry
is initialized. Runtime moves contain whitelisted combat fields, not raw source
controllers, hashes or file paths.

## Source renderer and compiler

`render_source_timeline.py` exports:

```py
render_source_timeline(folder, definition, fit, timelines, output_png,
                       *, max_width=1024)
```

It accepts the compiler's raw AIR tuples and returns `anims`, `durations`,
`timelines`, `png`, `source` and `spriteRefs`. It reads real SFF/ACT sprite pixels,
applies source flips and offsets, and preserves every frame duration and pivot.
No body_sequence/pose fallback, generic animation substitution or generated
artwork is used. Transparent PCX palette pixels are canonicalized to RGBA zero;
visible source pixels are preserved.

The17 imported compiler Python sources are in `compiler/`.
`compiler-vendor-receipt.json` records the original source path and exact equal
SHA256 of each local copy. `compiler-provenance.json` records the dependencies
actually imported by the current generator. Scripts import their own local
`compiler/` directory, not another worktree. Pillow and the original local
OPFA SFF/ACT/AIR/CNS/DEF files remain necessary build inputs.

Build the source data without editing a game or pack:

```powershell
python .\compile_source_normals.py
python .\sanji-source-compile.py
python .\sanji-render-normals.py
node .\check-install-source-normals.cjs
python .\audit_source_physics.py
python .\write-source-review.py
```

The model check is tied to the locally retained exact bb205 character module
snapshot. It is a developer QA harness, not a player dependency.

## Runtime semantics

The installer reads the preserved source controllers before pruning evidence.
It derives the per-state air physics values and conditions rather than applying
one fixed velocity to all aerial moves. `source-physics-matrix.json/.txt` compares
the installed model to the original controllers with source path/line references.

- Luffy200/201: no added positional controller.
- Sanji200: source PosAdd x15 at tick0, fitted16 pixels. Sanji201: vx5 at tick5.
- Hancock200: vx2.5 tick6, drag.85 from tick7. Hancock201 reached from200:
  original +12 at the first two animation elements (ticks0 and3).
- Luffy600/601: on an aerial-target hit, x*=.8,y=-1.5 once. All require down
  released except Luffy_v2's601, which has no down gate.
- Luffy610: x*=.8,y=-2 once with down released; includes source short-hop push
  suppression against a crouching target.
- Luffy620: x*=.8,y=-2 once unless previous source state105. From105 it instead
  enters with vx=-2,vy=-4. Source600/610/620 add y=-50 on entry from3111.
- Sanji600/601/610: x*=.8,y=-1.5 once with down released, and source short-hop
  push suppression against a crouching target.
- Luffy1050: entry vx*=.6,vy=-1.5; source gravity.15 each tick from0.
- Short-hop helper690's creation gates are preserved through semantic fields.
  The root engine owns its recovery/lockout mapping and native tick-order tests.

Raw source Y values use negative upward. The root engine converts them. Relevant
semantic fields are `sourceAirPhysics.confirmedAirHit`,
`initialWhenPreviousSourceState`, `initialOffsetWhenPreviousSourceState`,
`shortHopBlock`, `suppressPush`, `voyageGravity` and `voyageShortHopMoves`.

Contact gates differ: East Blue Sanji200→201 and East Blue Luffy600→601 allow
whiffs after their original time threshold; ordinary Sanji600→601 requires a
true hit. ContactEquals1 retains the source equality timing where present.
Named special/super cancel mapping is incomplete. To retain already-shipped
Voyage access during repair, only baseline Luffy_v2/Sanji airLight/airHeavy
`cancelable:true` flags are copied to source600/610 and their short variants.
That compatibility access is not claimed to be full original-source equivalence.

## Checks and limits

`check-install-source-normals.cjs` verifies real pinned roster installation,
valid animation bounds/durations/hit windows, exact original53 preservation,
all short-hop targets and baseline compatibility flags.

`audit_source_physics.py` independently reads the original state controllers
and compares26 installed state models. `write-source-review.py` writes the
requested original-versus-old-draft matrix under the dedicated QA directory.

`check-real-cpu.cjs` loads unchanged, manifest-verified pack CPU and combat
modules in V8. Only presentation-only locale/backdrop imports are inert stubs.
It runs61 complete CPU games, checks numeric state/projectiles, finite match
completion and uninterrupted move duration, then compares600 CPU input ticks
for each of the original53 against bb205. Difficulty5's time-budgeted look-ahead
uses identical independent monotonic clocks for repeatability.

Source state headers, power gains, MoveType idle timing, sounds, Explod/palette
effects and uninstalled branches remain explicit source evidence. Static and
CPU model passes do not claim complete all-move coverage, rendering acceptance,
physical iOS acceptance or publication. The root owns native engine checks,
browser tests, final pack integration and release.
