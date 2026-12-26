// AETHER APK module — full-stack APK from ONE Aether codebase.
// Strategy (offline-first, zero-deps):
//   1. Business logic in .ae  ->  compile to WASM (aether.cjs compile)
//   2. Wrap in WebView shell  ->  apk/shell/ (index.html loads out.wasm)
//   3. Ship AndroidManifest.xml + build notes (Gradle / Capacitor / Cordova)
// No native toolchain runs here; this module GENERATES all artifacts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aetherCompile } from '../aether-core.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(dir, '../..');  // aether-unified/

export function apkManifest({ appName = 'AetherApp', packageId = 'ae.aether.app', version = '1.0.0' } = {}) {
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageId}"
    android:versionCode="1"
    android:versionName="${version}">
    <uses-permission android:name="android.permission.INTERNET" />
    <application android:label="${appName}" android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;
}

export function apkShellHtml({ appName = 'AetherApp', wasmFile = 'app.wasm' } = {}) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${appName} — Aether APK</title>
<style>body{font-family:system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:16px}pre{background:#0b0e14;padding:12px;border-radius:8px}</style>
</head><body><h1>Æ ${appName}</h1><p>Aether logic: <code>${wasmFile}</code> (WASM, compiled from .ae)</p>
<pre id="out">booting…</pre>
<script>WebAssembly.instantiateStreaming(fetch('${wasmFile}')).then(r=>{document.getElementById('out').textContent='exports: '+Object.keys(r.instance.exports).join(', ');}).catch(e=>{document.getElementById('out').textContent='WASM load failed (serve over http): '+e;});</script>
</body></html>
`;
}

// Full pipeline: .ae -> .wasm + manifest + shell. Returns artifact paths.
export function apkBuild({ sourceAe, outDir, appName, packageId }) {
  const out = outDir || path.join(ROOT, 'apk', 'dist');
  fs.mkdirSync(out, { recursive: true });
  const wasmPath = path.join(out, 'app.wasm');
  const compiled = aetherCompile(sourceAe, wasmPath, 120000);
  if (compiled.status !== 0) return { ok: false, error: (compiled.stdout || '') + '\n' + (compiled.stderr || '') };
  fs.writeFileSync(path.join(out, 'AndroidManifest.xml'), apkManifest({ appName, packageId }));
  fs.writeFileSync(path.join(out, 'index.html'), apkShellHtml({ appName }));
  fs.writeFileSync(path.join(out, 'BUILD-NOTES.txt'),
`Aether APK build — ${appName || 'AetherApp'}
1. Logic: ${sourceAe} -> app.wasm (Aether self-hosting compiler)
2. Preview: serve this folder over http (e.g. npx serve .) and open index.html
3. Ship as APK: wrap index.html+app.wasm with Capacitor/Cordova, OR drop app.wasm into an Android WebView project using AndroidManifest.xml as a starting point.
`);
  return { ok: true, outDir: out, wasm: wasmPath, log: compiled.stdout };
}
