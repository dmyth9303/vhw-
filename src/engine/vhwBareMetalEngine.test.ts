import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OS_ADAPTATION_PROFILES,
  buildBareMetalBootImage,
  buildOsInstallerArtifact,
  createBareMetalSystemState,
  dispatchGpuOrWifiOrBt,
  executeDmaTransfer,
  executeFullSystemCommand,
  romFlashInactiveSlot,
  romSwitchActiveSlot,
  romToggleWriteProtect,
  sdWriteSector,
  ssdTrimLba,
  ssdWriteLba,
  switchCpuIsaAndOs,
  type TargetOsId,
} from './vhwBareMetalEngine.ts';
import { createVirtualOsKernel } from './deepBinaryOsEngine.ts';

test('buildBareMetalBootImage produces valid MBR 0x55AA, GPT header, FAT32 VBR, and Multiboot2 magic', () => {
  const img = buildBareMetalBootImage({
    targetOs: 'bare-metal-sd',
    targetArch: 'aarch64',
    hostname: 'rpi5-vhw',
  });

  assert.equal(img.bytes.length, 2080 * 512);
  // MBR trailer 0x55 0xAA at offset 510..511
  assert.equal(img.bytes[510], 0x55);
  assert.equal(img.bytes[511], 0xaa);
  // Partition #1 bootable flag + FAT32 LBA type (0x0C)
  assert.equal(img.bytes[446], 0x80);
  assert.equal(img.bytes[446 + 4], 0x0c);

  // GPT header at LBA 1 (offset 512): "EFI PART"
  const gptMagic = new TextDecoder().decode(img.bytes.subarray(512, 520));
  assert.equal(gptMagic, 'EFI PART');

  // FAT32 Volume Boot Record at LBA 2048 (offset 1048576)
  const fatOff = 2048 * 512;
  assert.equal(img.bytes[fatOff + 510], 0x55);
  assert.equal(img.bytes[fatOff + 511], 0xaa);
  const fatType = new TextDecoder().decode(img.bytes.subarray(fatOff + 82, fatOff + 90));
  assert.equal(fatType, 'FAT32   ');

  // Multiboot2 magic at LBA 2049 + FDT magic at +32
  const view = new DataView(img.bytes.buffer);
  assert.equal(view.getUint32(2049 * 512, true), 0xe85250d6);
  assert.equal(view.getUint32(2049 * 512 + 32, false), 0xd00dfeed);
  assert.match(img.sha256, /^[0-9a-f]{64}$/);
});

test('buildOsInstallerArtifact generates authentic installers for every OS target', () => {
  const targets: TargetOsId[] = [
    'bare-metal-sd',
    'bare-metal-uefi',
    'linux',
    'windows',
    'macos',
    'android',
    'riscv-embedded',
  ];
  for (const osId of targets) {
    const art = buildOsInstallerArtifact(osId, osId === 'riscv-embedded' ? 'riscv64' : 'x86_64', {
      hostname: 'node-alpha',
    });
    assert.ok(art.fileName.length > 4);
    assert.match(art.sha256, /^[0-9a-f]{64}$/);
    assert.ok(art.installSteps.length >= 2);
    assert.ok(art.bytes.length > 100);
    assert.ok(OS_ADAPTATION_PROFILES[osId].syscallMap.length >= 4);
  }
});

test('SD, NVMe SSD, ROM WP# lock/A-B switch, DMA, Wi-Fi, BT, and GPIO state transitions are deterministic', () => {
  let state = createBareMetalSystemState('bare-metal-uefi', 'x86_64');

  // SD Card write + IRQ increment
  const sdRes = sdWriteSector(state, 4096, 'BOOT_CONFIG=1', 'ConfigSector');
  assert.equal(sdRes.ok, true);
  state = sdRes.nextState;
  assert.equal(state.sdCard.sectors[4096].label, 'ConfigSector');
  assert.match(state.sdCard.sectors[4096].crc32, /^0x[0-9A-F]{8}$/);

  // NVMe SSD write + TRIM
  const ssdWr = ssdWriteLba(state, 99, 'MODEL_WEIGHTS_SLAB');
  assert.equal(ssdWr.ok, true);
  state = ssdWr.nextState;
  assert.ok(state.nvmeSsd.blocks[99]);
  const ssdTrim = ssdTrimLba(state, 99);
  assert.equal(ssdTrim.ok, true);
  state = ssdTrim.nextState;
  assert.equal(state.nvmeSsd.blocks[99], undefined);
  assert.ok(state.nvmeSsd.trimmedLbas.includes(99));

  // ROM hardware WP# lock enforcement
  const lockedFlash = romFlashInactiveSlot(state, 'vhw-fw-3.0');
  assert.equal(lockedFlash.ok, false);
  state = romToggleWriteProtect(state);
  assert.equal(state.romFlash.wpLocked, false);
  const unlockedFlash = romFlashInactiveSlot(state, 'vhw-fw-3.0');
  assert.equal(unlockedFlash.ok, true);
  state = romSwitchActiveSlot(unlockedFlash.nextState);
  assert.equal(state.romFlash.activeSlot, 'B');
  assert.equal(state.romFlash.slotB.version, 'vhw-fw-3.0');

  // Zero-copy DMA + CPU ISA adaptation + Wi-Fi/BT/GPIO
  state = executeDmaTransfer(state, 'NVMe0', 'GPU_VRAM', 16384);
  assert.equal(state.ramDma.dmaRing[0].bytes, 16384);
  state = switchCpuIsaAndOs(state, 'linux', 'riscv64');
  assert.equal(state.cpuHal.isa, 'riscv64');
  assert.equal(state.activeOs, 'linux');

  state = dispatchGpuOrWifiOrBt(state, { kind: 'wifi-tx', band: '6GHz', channel: 69, mode: 'AP', ssid: 'VHW-LAB' });
  assert.equal(state.wifiNic.channel, 69);
  state = dispatchGpuOrWifiOrBt(state, { kind: 'bt-adv', peerName: 'PixelNode-BT' });
  assert.equal(state.bluetoothHci.pairedPeers[0].name, 'PixelNode-BT');
  state = dispatchGpuOrWifiOrBt(state, { kind: 'gpio-toggle', pin: 0 });
  assert.equal(state.busPeripherals.gpio[0].level, 0);
});

test('executeFullSystemCommand orchestrates HAL, OS Microkernel, Binary Forensics, and .vhw runtime', () => {
  let hw = createBareMetalSystemState('linux', 'x86_64');
  let kernel = createVirtualOsKernel();

  const r1 = executeFullSystemCommand('sd.write 3000 HELLO_VHW', hw, kernel);
  assert.equal(r1.ok, true);
  assert.equal(r1.subsystem, 'hal');
  hw = r1.nextHardwareState;
  assert.ok(hw.sdCard.sectors[3000]);

  const r2 = executeFullSystemCommand('bin elf64', hw, kernel);
  assert.equal(r2.ok, true);
  assert.equal(r2.subsystem, 'binary-forensics');
  assert.ok(r2.binaryReport);
  kernel = r2.nextKernelState;
  assert.ok(kernel.processes.some((p) => p.name.includes('elf')));

  const r3 = executeFullSystemCommand('os ps', hw, kernel);
  assert.equal(r3.ok, true);
  assert.equal(r3.subsystem, 'os-kernel');
  assert.ok(r3.outputLines.some((l) => l.includes('PID')));

  const r4 = executeFullSystemCommand('vhw print("sys=" + str(6 * 7))', hw, kernel);
  assert.equal(r4.ok, true);
  assert.equal(r4.subsystem, 'vhw-vm');
  assert.ok(r4.outputLines.includes('sys=42'));
});
