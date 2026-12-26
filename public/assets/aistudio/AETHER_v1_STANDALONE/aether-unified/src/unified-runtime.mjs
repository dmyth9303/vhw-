// AETHER UNIFIED RUNTIME — one import for every domain.
// lang/os/apk/llm/fullstack/lightnet/quantum/photonic all hang off Aether.
import * as core from './aether-core.mjs';
import * as os from './modules/os.mjs';
import * as apk from './modules/apk.mjs';
import * as llm from './modules/llm.mjs';
import * as fullstack from './modules/fullstack.mjs';
import * as lightnet from './modules/lightnet.mjs';
import * as quantum from './modules/quantum.mjs';
import * as photonic from './modules/photonic.mjs';

export const AetherUnified = { core, os, apk, llm, fullstack, lightnet, quantum, photonic };

export function unifiedStatus() {
  llm.llmSeedDefaults();
  lightnet.lightnetSeed();
  return {
    unified: '1.1.0',
    lang: { runtime: 'aether.cjs', file: core.AETHER_CJS },
    os: os.osStatus(),
    llm: llm.llmStats(),
    lightnet: lightnet.lightnetStatus(),
    photonic: photonic.photonicStatus(),
    quantum: { simulator: 'state-vector', deterministic: true },
    fullstack: { backend: 'routes+embedded-db', frontend: 'template+pwa', theme: fullstack.AETHER_THEME },
  };
}
