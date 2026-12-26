# Æ Aether v1.1 — Fully Independent Standalone

One folder. The **complete** Aether language, a next-generation desktop OS, your
adaptive convolution engine, your D-Myth video editor, the LLM, APK/WASM build
pipeline, full-stack, LightNet, quantum and photonic modules — plus a 3D + video
playground. **Zero external dependencies**: only Node.js built-ins and browser
APIs are used. No npm install, no CDN, no network (fetch is disabled).

## Requirements
- Node.js 18+ for CLI/tests, or a modern browser for the HTML shells. Nothing else.

## Start
```bash
bash start.sh              # verify all 14 subsystems, then serve the OS at :8080
node tests/verify-all.cjs  # verify only
```
Open **http://localhost:8080/** — that is **AetherOS Next**, the new default.
Both `os/AetherOS-Next.html` and `studio/Aether-Nexus-V2.html` also work from `file://`.

## What is actually here
| Path | What it is |
|---|---|
| `os/AetherOS-Next.html` | **New**: draggable/resizable window manager, taskbar, app grid, animated wallpaper, 8 integrated apps. |
| `studio/Aether-Nexus-V2.html` | Your improved fusion: full Aether engine + adaptive convolution studio. |
| `apps/asi-adaptive-convolution.ae` | Your convolution engine extracted to pure Aether source (1D/2D/3D conv, kernels, PSNR/SSIM/entropy, genetic evolution, field evolution, binary parsers, LLM/agent primitives). **41/41 in-language self-tests pass.** |
| `apps/D-Myth Studio.html` | Your advanced video editor, integrated as a native OS window. CDN-only extras (three.js/pdf.js/html2canvas) are disabled for zero-dependency; all native timeline/preview/MediaRecorder features remain. |
| `aether.cjs` | Full language engine: lexer, parser, interpreter, self-hosting Aether→WASM compiler, REPL, 26 v1.1 stdlib builtins. |
| `aether-unified/` | OS, APK, LLM, full-stack, LightNet, quantum, photonic modules + CLI + stdlib. |
| `studio/Aether-Nexus.html` | Flagship 3D + video playground: Fibonacci token lattice, chrono scrubber, WebM capture. |
| `apk/dist/` | Real compiled `app.wasm` + manifest + WebView shell. |
| `tools/`, `tests/` | Reproducible builders, syntax/integrity checks, browser-VM end-to-end harnesses, static server, 12-step verifier. |

## VHW + Network + gap closure
The full **25-device virtual hardware** surface (`vhw_gpu_compute`, `vhw_tpu_attend`,
`vhw_qpu_apply`, `vhw_lpu_transmit`, `vhw_lightnet_route`, `vhw_net_scrape`,
`vhw_cache_*`, `vhw_security_encrypt`, `vhw_profiler_sample`, `vhw_guardian_stat`,
`vhw_pixel_*`, `vhw_dot_*`, `vhw_all_stat`, …) is live in the language and surfaced in
the **System / VHW** app with real telemetry from `vhw_all_stat()` and clickable
device actions. The **Network** app adds Wi-Fi-style scan/connect, LightNet routing,
VHW traffic counters and a live signal chart; **Bluetooth** adds device discovery
and pairing. **Automation** provides triggers → actions with a scheduler, rule
persistence and a live EventBus log. An EventBus connects every subsystem, and a
real VFS (localStorage-backed) powers **Editor**, **HyperFS Files**, **Notes** and
optional folder mounting. Global shortcuts: **Ctrl+T** terminal, **Ctrl+N** notes,
**Ctrl+E** editor, **Ctrl+Shift+S** system.

## Gap closure — every unused source capability now has a UI
- **Inspect** — the V2 `inspect` toolkit: `parseWASM/DEX/ELF/PE/AXML`, `disasmX86`,
  `findPattern`, `hexDumpLine`, `byteEntropy` against selectable byte presets.
- **Forge** — `synthesizeIR` → IR tree, `repairApp` self-repair and `promptFill`.
- **Agent** — `missionPlan` task cards, `flowRoute`, `flowAggregate`, `toolSpec`,
  `ragScore` and `messagesToPrompt`.
- **Quantum** — `qInit/qH/qX/qCX/qMeasure/qBell` with live amplitude bars.
- **Chat** — conversation history driven by the convolutional local LLM.
- **Conv Studio** now has **stride**, image/drop upload via engine `toGray()`,
  `autoAdapt`, `ssimLite`, and 3D volume (`volumeSlice/Mip/Stats/Iso`).
- **Real Web Bluetooth** is used when available, with simulation fallback.
- Themes (dark/light/forest/aurora), notification center, desktop icons,
  full session save/restore (windows + theme + network + rules + files),
  reduced-motion support, a responsive layout, and EventBus cross-talk
  (`network:connected`, `conv:done`, `apk:built`, `chat:message`) are all live.

## AetherOS Next — window management
Every window (including D-Myth and the APK builder) is bounded to the desktop —
nothing can overflow the screen. Each has **minimize / snap-left / snap-right /
maximize-restore / close** controls, 8 edge/corner resize handles, drag-to-edge
snapping with a ghost preview, double-click-title maximize, taskbar buttons that
focus or minimize, and keyboard shortcuts: **Ctrl+W** close, **Ctrl+M** minimize,
**Ctrl+↑** maximize. Right-click the desktop for the context menu; the app grid
has live search (type + Enter). Windows are re-clamped on browser resize. Toasts
confirm minimize/close/build actions.

## AetherOS Next — what is inside
- **19 applications** — Terminal, Editor, System/VHW, Network, Bluetooth, Automation, Chat, Inspect, Forge, Agent, Quantum,
  Adaptive Conv Studio, Convolutional LLM, Nexus 3D, D-Myth Studio, HyperFS Files,
  Notes, APK Builder, Settings. Start menu with search + quick apps.
- **Terminal** — live Aether REPL; `help`, `engine`, `clear`.
- **APK / WASM Builder** — a 4-tab management console: **1 SOURCE** (4 templates,
  editor, live line/char/function stats, copy/clear), **2 BUILD** (package
  metadata + 7-stage pipeline with per-stage timing and a progress bar),
  **3 ARTIFACTS** (real `app.wasm`, `AndroidManifest.xml`, `index.html`,
  `BUILD-NOTES.txt` with individual download buttons), **4 LOG** (timestamped
  build log). The staged pipeline compiles the edited source with the in-browser
  self-hosting compiler and instantiates the result.
- **Adaptive Conv Studio** — loads your engine in-browser, shows the 41-check result,
  runs 2D convolution with 9 presets × 3 padding modes × dilation, master fusion,
  PSNR/edge/contrast/entropy metrics, genetic kernel evolution with a live
  convergence chart, and 1D impulse-signal convolution.
- **Convolutional LLM** — the fusion you asked for: token embeddings are convolved
  with an adaptive kernel, passed through `softmaxList`, and the resulting attention
  field drives next-token sampling from a local n-gram memory, with `routeModel`
  orchestration. The attention field is drawn as a live heatmap.
- **Nexus 3D / Video** — rotatable Fibonacci-sphere token lattice + WebM recording.
- **D-Myth Studio** — your editor, opened as a real OS window.
- **Files · APK/WASM Builder · Settings** — bundled assets, in-browser Aether→WASM
  compile + download, and full runtime/engine diagnostics.

## Unique technique — Chrono-Lattice
Token streams map onto a Fibonacci sphere, so code becomes a rotatable 3D lattice.
Execution releases a pulse through it and timestamps every output event; the
scrubber replays that exact timeline. The canvas is captured with `captureStream()`
+ `MediaRecorder` into a downloadable `.webm`. No libraries, no network.
The APK console compiles real Aether source to WebAssembly **in the browser**.

## v1.2 additions — unified language primitives
- `aether-unified/stdlib/aether-unified-v2.ae` — 100% Aether-written extensions:
  std::inspect (ZIP/DEX/ELF/PE/WASM/AXML/AST), std::forge (IR + repair), std::llm
  (toolSpec/routeModel/messagesToPrompt/ragScore), std::agent (missionPlan/flowRoute),
  VHW tensor + quantum cores, true 3D volume ops, SSIM/quality metrics.
- `node aether-unified/bin/aether-unified.mjs v2-selftest` runs all 40 checks.
- `node aether-unified/bin/aether-unified.mjs v2-demo` lists the new domains.
- `studio/Aether-Nexus-V2.html` — full browser studio with LLM Hub, VHW stack,
  wireless GPU fabric, APIs, MCP, flows, agents, 3D Studio and System Audit.

## VHW 100D substrate
- `studio/Aether-VHW-100D.html` — separate single-file inside-out 100D substrate (screens, pixels, cross-links, singularity core, free navigation, tiny Aether REPL, mesh presence). Fully offline.
- The integrated real version runs inside `studio/Aether-Nexus-V2.html` under the **VHW 100D** tab, with the whole system (LLM Hub, wireless fabric, MCP, OS, APK, agents) attached.

## Honesty note
The APK pipeline generates a real compiled `app.wasm`, manifest, WebView shell and
build notes — everything needed to wrap with an external Android SDK. It does not
produce a signed `.apk` here because that toolchain would be an external dependency.
The language, the convolution engine, the LLM fusion, the desktop and the 3D/video
shell are fully functional offline.
