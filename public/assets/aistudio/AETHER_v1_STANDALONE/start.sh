#!/usr/bin/env bash
# AETHER v1.1 STANDALONE — one command to verify and launch.
set -e
cd "$(dirname "$0")"
echo "╔══════════════════════════════════════════════╗"
echo "║  Æ AETHER v1.1 — SELF-CONTAINED LANGUAGE     ║"
echo "╚══════════════════════════════════════════════╝"
if ! command -v node >/dev/null 2>&1; then echo "Node.js is required (18+)."; exit 1; fi
echo "Node: $(node --version)  ·  dependencies: NONE"
echo
echo "[1/2] Verifying every subsystem…"
node tests/verify-all.cjs
echo
echo "[2/2] Launching zero-dependency server…"
echo "Open  http://localhost:8080/  (AetherOS Next — adaptive intelligence desktop)"
echo "Apps inside the OS: Terminal · Adaptive Conv Studio · Convolutional LLM ·"
echo "Nexus 3D/Video · D-Myth Studio · Files · APK/WASM Builder · Settings"
echo "Direct files: os/AetherOS-Next.html · studio/Aether-Nexus-V2.html (file:// works)."
node tools/serve.cjs 8080
