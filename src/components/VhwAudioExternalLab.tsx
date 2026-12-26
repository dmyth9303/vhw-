import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Bluetooth,
  Cpu,
  Headphones,
  Mic,
  MicOff,
  Play,
  Radio,
  ShieldCheck,
  Sliders,
  Speaker,
  Square,
  Upload,
  Usb,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  analyzeExternalDeviceLink,
  AudioDspFrameMetrics,
  AudioDspSettings,
  ExternalDeviceType,
  processAudioDspFrame,
  synthesizeTestAudioFrame,
  VocalModMode,
} from '../engine/vhwAudioExternalEngine';

// ─── 1. Real-Time Audio DSP, Mic Noise Reduction, Vocal Modulator & Speaker Auto-Master ─

export const AudioDspStudioPanel: React.FC = () => {
  const [settings, setSettings] = useState<AudioDspSettings>({
    noiseReductionPct: 82,
    vocalMode: 'studio-clear',
    vocalEnhancePct: 76,
    autoMusicMaster: true,
    bassBoostDb: 4.5,
    clarityAirDb: 4.0,
    stereoWidth: 1.35,
    bypassVhw: false,
  });

  const [metrics, setMetrics] = useState<AudioDspFrameMetrics>({
    inputRmsDb: -16.8,
    outputRmsDb: -13.9,
    noiseFloorReductionDb: 11.4,
    estimatedSnrGainDb: 11.8,
    peakCeilingDbfs: -0.6,
    clipPreventedSamples: 0,
    dspElapsedMs: 0.45,
  });

  const [micActive, setMicActive] = useState(false);
  const [monitorSpeakers, setMonitorSpeakers] = useState(false);
  const [synthPlaying, setSynthPlaying] = useState(false);
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState(
    'Live 24-band DSP visualizer active. Click "Play Live Audio Test" or "Enable Live Mic" to hear real-time VHW processing on your speakers.'
  );

  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Web Audio API refs for real audible playback & live microphone DSP
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const fileElRef = useRef<HTMLAudioElement | null>(null);
  const fileUrlRef = useRef<string | null>(null);
  const liveNodesRef = useRef<{
    hpf?: BiquadFilterNode;
    bass?: BiquadFilterNode;
    presence?: BiquadFilterNode;
    comp?: DynamicsCompressorNode;
    outGain?: GainNode;
    oscNodes?: OscillatorNode[];
  }>({});

  const ensureAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new Ctx() as AudioContext;
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  // Sync live Web Audio biquad/compressor parameters whenever sliders or bypass change
  useEffect(() => {
    const nodes = liveNodesRef.current;
    if (!nodes.hpf || !nodes.bass || !nodes.presence || !nodes.comp) return;
    if (settings.bypassVhw) {
      nodes.hpf.frequency.value = 10;
      nodes.bass.gain.value = 0;
      nodes.presence.gain.value = 0;
      nodes.comp.ratio.value = 1;
    } else {
      nodes.hpf.frequency.value = 25 + (settings.noiseReductionPct / 100) * 85;
      nodes.bass.gain.value = settings.bassBoostDb;
      const modeBoost =
        settings.vocalMode === 'warm-radio'
          ? 2.0
          : settings.vocalMode === 'studio-clear'
          ? 3.5
          : settings.vocalMode === 'cyber-vocoder'
          ? 6.0
          : 2.5;
      nodes.presence.gain.value = settings.clarityAirDb + (settings.vocalEnhancePct / 100) * modeBoost;
      nodes.comp.ratio.value = settings.autoMusicMaster ? 4.5 : 1.5;
    }
  }, [settings]);

  const stopAllLiveAudio = useCallback(() => {
    liveNodesRef.current.oscNodes?.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore already stopped
      }
    });
    liveNodesRef.current = {};
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    micAnalyserRef.current = null;
    if (fileElRef.current) {
      fileElRef.current.pause();
    }
    setMicActive(false);
    setSynthPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllLiveAudio();
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopAllLiveAudio]);

  const buildLiveDspChain = (ctx: AudioContext, connectToSpeakers: boolean) => {
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 85;

    const bass = ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 160;
    bass.gain.value = settingsRef.current.bassBoostDb;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.Q.value = 1.1;
    presence.gain.value = settingsRef.current.clarityAirDb;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.knee.value = 12;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;

    const outGain = ctx.createGain();
    outGain.gain.value = connectToSpeakers ? 0.42 : 0.0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;

    hpf.connect(bass);
    bass.connect(presence);
    presence.connect(comp);
    comp.connect(analyser);
    analyser.connect(outGain);
    outGain.connect(ctx.destination);

    liveNodesRef.current = { hpf, bass, presence, comp, outGain };
    micAnalyserRef.current = analyser;
    return hpf;
  };

  const toggleLiveMic = async () => {
    if (micActive) {
      stopAllLiveAudio();
      setAudioStatus('Microphone stopped. Synthetic DSP stream resumed.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioStatus('Microphone API unavailable in this browser; live DSP synthesizer remains active.');
      return;
    }
    try {
      stopAllLiveAudio();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const ctx = ensureAudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const entry = buildLiveDspChain(ctx, monitorSpeakers);
      src.connect(entry);
      micStreamRef.current = stream;
      setMicActive(true);
      setAudioStatus(
        monitorSpeakers
          ? 'Live Microphone active + routed to speakers (use headphones to avoid feedback).'
          : 'Live Microphone active — filtering hum/noise & analyzing live vocal spectrum (speaker monitor muted to prevent feedback).'
      );
    } catch (err: any) {
      setAudioStatus(`Microphone blocked or unavailable (${err?.message || 'denied'}).`);
    }
  };

  const toggleMonitorSpeakers = () => {
    setMonitorSpeakers((prev) => {
      const next = !prev;
      if (liveNodesRef.current.outGain) {
        liveNodesRef.current.outGain.gain.value = next ? 0.42 : 0.0;
      }
      return next;
    });
  };

  const toggleAudibleSynthTest = () => {
    if (synthPlaying) {
      stopAllLiveAudio();
      setAudioStatus('Audible speaker test stopped.');
      return;
    }
    stopAllLiveAudio();
    const ctx = ensureAudioContext();
    const entry = buildLiveDspChain(ctx, true);

    // Rich harmonic vocal+music chord test tone so user can hear VHW EQ/Limiter/Modulation live on speakers/BT
    const freqs = [110, 164.81, 220, 329.63];
    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freqs[i];
      g.gain.value = i === 0 ? 0.16 : 0.08;
      osc.connect(g);
      g.connect(entry);
      osc.start();
      oscs.push(osc);
    }
    liveNodesRef.current.oscNodes = oscs;
    setSynthPlaying(true);
    setAudioStatus(
      'Playing live harmonic music/vocal test through your speakers/Bluetooth audio — toggle "VHW Active / Bypass" or adjust Bass & Clarity to hear the real-time difference.'
    );
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopAllLiveAudio();
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setLoadedFileName(file.name);

    const ctx = ensureAudioContext();
    const el = new Audio(url);
    el.crossOrigin = 'anonymous';
    el.loop = true;
    fileElRef.current = el;
    const src = ctx.createMediaElementSource(el);
    const entry = buildLiveDspChain(ctx, true);
    src.connect(entry);
    el.play().catch(() => {});
    setSynthPlaying(true);
    setAudioStatus(`Routing "${file.name}" live through VHW Speaker Auto-Master & Vocal EQ.`);
  };

  // Continuous 30 FPS DSP + Dual-Layer Spectrum & Waveform Canvas Loop
  useEffect(() => {
    let rafId = 0;
    let tick = 0;
    const liveBuf = new Float32Array(512);

    const loop = () => {
      tick++;
      const cvs = specCanvasRef.current;
      if (cvs && tick % 2 === 0) {
        const sampleRate = 44100;
        let leftIn: Float32Array;
        let rightIn: Float32Array;

        if (micAnalyserRef.current) {
          micAnalyserRef.current.getFloatTimeDomainData(liveBuf);
          leftIn = liveBuf;
          rightIn = liveBuf;
        } else {
          const synth = synthesizeTestAudioFrame(512, sampleRate, tick * 0.032, 0.095);
          leftIn = synth.left;
          rightIn = synth.right;
        }

        const res = processAudioDspFrame(leftIn, rightIn, sampleRate, settingsRef.current);

        const dpr = window.devicePixelRatio || 1;
        const w = cvs.clientWidth || 520;
        const h = 176;
        if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
          cvs.width = Math.round(w * dpr);
          cvs.height = Math.round(h * dpr);
        }
        const ctx = cvs.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#090C12';
          ctx.fillRect(0, 0, w, h);

          // Horizontal dB grid lines
          ctx.strokeStyle = '#1E2738';
          ctx.lineWidth = 1;
          for (let g = 1; g <= 3; g++) {
            const gy = (h * g) / 4;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
            ctx.stroke();
          }

          // 24-band Spectrum Bars: Amber outline = Raw Input, Cyan/Emerald fill = VHW Processed
          const padX = 14;
          const barAreaW = w - padX * 2;
          const barW = barAreaW / res.outSpectrum.length;
          for (let i = 0; i < res.outSpectrum.length; i++) {
            const x = padX + i * barW + 2;
            const bw = Math.max(4, barW - 4);
            const rawH = res.rawSpectrum[i] * (h - 32);
            const outH = res.outSpectrum[i] * (h - 32);

            // Raw noisy spectrum ghost bar
            ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
            ctx.fillRect(x, h - 18 - rawH, bw, rawH);

            // VHW processed clean spectrum bar
            ctx.fillStyle = settingsRef.current.bypassVhw ? '#64748B' : i < 7 ? '#10B981' : '#22D3EE';
            ctx.fillRect(x + 1, h - 18 - outH, Math.max(2, bw - 2), outH);
          }

          // Real-time processed waveform overlay along top band
          ctx.strokeStyle = settingsRef.current.bypassVhw
            ? 'rgba(148, 163, 184, 0.7)'
            : 'rgba(16, 185, 129, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          const waveMid = 34;
          const step = Math.max(1, Math.floor(res.leftOut.length / Math.max(60, w * 0.5)));
          for (let i = 0; i < res.leftOut.length; i += step) {
            const px = (i / res.leftOut.length) * w;
            const py = waveMid - res.leftOut[i] * 28;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Legend labels
          ctx.fillStyle = '#94A3B8';
          ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
          ctx.fillText('65 Hz', padX, h - 4);
          ctx.fillText('Vocal 1–4 kHz', w * 0.44, h - 4);
          ctx.fillText('12 kHz Air', w - 72, h - 4);
          ctx.restore();
        }

        if (tick % 10 === 0) {
          setMetrics(res.metrics);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const vocalModes: Array<{ id: VocalModMode; label: string }> = [
    { id: 'studio-clear', label: 'Studio Clear' },
    { id: 'warm-radio', label: 'Warm Radio' },
    { id: 'pitch-up', label: 'Pitch +20%' },
    { id: 'pitch-down', label: 'Deep -18%' },
    { id: 'cyber-vocoder', label: 'Vocoder Mod' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Live Spectrum + Mic/Speaker/File I/O */}
      <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2.5">
          <h3 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <AudioLines className="w-4 h-4 text-cyan-400" />
            <span>Real-Time Mic Noise Reduction, Vocal Modulator &amp; Speaker Master</span>
          </h3>
          <button
            onClick={() => setSettings((s) => ({ ...s, bypassVhw: !s.bypassVhw }))}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
              settings.bypassVhw
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {settings.bypassVhw ? 'A/B: RAW BYPASS' : 'A/B: VHW DSP ACTIVE'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleLiveMic}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
              micActive
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-[#161E2E] text-cyan-300 border-[#1E2738] hover:border-cyan-500/40'
            }`}
          >
            {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{micActive ? 'Stop Live Mic' : 'Enable Live Mic'}</span>
          </button>

          <button
            onClick={toggleAudibleSynthTest}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              synthPlaying
                ? 'bg-amber-500 text-[#041318]'
                : 'bg-cyan-500 text-[#041318] hover:bg-cyan-400'
            }`}
          >
            {synthPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{synthPlaying ? 'Stop Speaker Audio' : 'Play Live Audio Test'}</span>
          </button>

          <label className="px-3 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs font-medium text-slate-200 hover:border-cyan-500/40 flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span>{loadedFileName ? 'Switch Audio Track' : 'Enhance Local Audio File'}</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleAudioFileUpload}
              className="hidden"
            />
          </label>

          {micActive && (
            <button
              onClick={toggleMonitorSpeakers}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border flex items-center gap-1 ${
                monitorSpeakers
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'bg-[#090C12] text-slate-400 border-[#1E2738]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>{monitorSpeakers ? 'Monitor ON' : 'Monitor Muted'}</span>
            </button>
          )}
        </div>

        <div className="text-[11px] font-mono text-slate-400">{audioStatus}</div>

        <canvas
          ref={specCanvasRef}
          className="w-full h-[176px] rounded-lg border border-[#1E2738] block"
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">NOISE FLOOR CUT</div>
            <div className="text-emerald-300 font-bold">-{metrics.noiseFloorReductionDb} dB</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">VOCAL SNR GAIN</div>
            <div className="text-cyan-300 font-bold">+{metrics.estimatedSnrGainDb} dB</div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">OUT RMS / CEILING</div>
            <div className="text-slate-200 font-bold">
              {metrics.outputRmsDb} / {metrics.peakCeilingDbfs} dB
            </div>
          </div>
          <div className="bg-[#090C12] border border-[#1E2738] rounded p-2">
            <div className="text-[10px] text-slate-400">DSP FRAME TIME</div>
            <div className="text-amber-300 font-bold">{metrics.dspElapsedMs} ms</div>
          </div>
        </div>
      </div>

      {/* Right: Vocal Modulator & Speaker Auto-Master Controls */}
      <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
          <h4 className="text-sm font-semibold text-[#E6EDF7] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>Vocal Filter, Modulator &amp; Speaker Auto-EQ</span>
          </h4>
          <Volume2 className="w-4 h-4 text-slate-400" />
        </div>

        <div className="space-y-2">
          <div className="text-xs text-slate-400">Real-Time Vocal Modulation &amp; Presence Profile</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {vocalModes.map((m) => (
              <button
                key={m.id}
                onClick={() => setSettings((s) => ({ ...s, vocalMode: m.id }))}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                  settings.vocalMode === m.id
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-[#090C12] text-slate-400 border-[#1E2738] hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Adaptive Mic Noise &amp; Hum Reduction</span>
              <span className="font-mono text-emerald-300 tabular-nums">
                {settings.noiseReductionPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={settings.noiseReductionPct}
              onChange={(e) =>
                setSettings((s) => ({ ...s, noiseReductionPct: Number(e.target.value) }))
              }
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Vocal Enhancement / Modulation Depth</span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {settings.vocalEnhancePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={settings.vocalEnhancePct}
              onChange={(e) =>
                setSettings((s) => ({ ...s, vocalEnhancePct: Number(e.target.value) }))
              }
              className="w-full accent-cyan-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Speaker Bass</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {settings.bassBoostDb > 0 ? `+${settings.bassBoostDb}` : settings.bassBoostDb} dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={12}
                step={0.5}
                value={settings.bassBoostDb}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, bassBoostDb: Number(e.target.value) }))
                }
                className="w-full accent-cyan-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Clarity / Air</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {settings.clarityAirDb > 0 ? `+${settings.clarityAirDb}` : settings.clarityAirDb} dB
                </span>
              </div>
              <input
                type="range"
                min={-6}
                max={12}
                step={0.5}
                value={settings.clarityAirDb}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, clarityAirDb: Number(e.target.value) }))
                }
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Mid-Side Stereo Speaker Widener</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {settings.stereoWidth.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={1.8}
              step={0.05}
              value={settings.stereoWidth}
              onChange={(e) =>
                setSettings((s) => ({ ...s, stereoWidth: Number(e.target.value) }))
              }
              className="w-full accent-amber-500"
            />
          </div>

          <div className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <div>
              <div className="text-xs font-medium text-[#E6EDF7]">
                Auto Music &amp; Speaker Loudness Master
              </div>
              <div className="text-[11px] text-slate-400">
                Normalizes tracks to -14 dB RMS with zero-clip soft limiting.
              </div>
            </div>
            <button
              onClick={() =>
                setSettings((s) => ({ ...s, autoMusicMaster: !s.autoMusicMaster }))
              }
              className={`px-3 py-1 rounded text-xs font-mono font-bold border ${
                settings.autoMusicMaster
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#161E2E] text-slate-400 border-[#1E2738]'
              }`}
            >
              {settings.autoMusicMaster ? 'AUTO ON' : 'MANUAL'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── 2. External Device Hyper-Link Optimizer (Drones, BT Speakers, Wi-Fi/Hotspot, Mesh) ─

export const ExternalDeviceLinksPanel: React.FC = () => {
  const [deviceType, setDeviceType] = useState<ExternalDeviceType>('fpv-drone');
  const [distanceMeters, setDistanceMeters] = useState(850);
  const [interferencePct, setInterferencePct] = useState(32);
  const [adaptiveFecEnabled, setAdaptiveFecEnabled] = useState(true);
  const [vhwDualBandMlo, setVhwDualBandMlo] = useState(true);
  const [bridgeLog, setBridgeLog] = useState(
    'Ready to pair external Bluetooth speakers, WebUSB drone ground stations, or WebSerial telemetry radios where browser permissions allow.'
  );

  const report = useMemo(
    () =>
      analyzeExternalDeviceLink({
        deviceType,
        distanceMeters,
        interferencePct,
        adaptiveFecEnabled,
        vhwDualBandMlo,
      }),
    [deviceType, distanceMeters, interferencePct, adaptiveFecEnabled, vhwDualBandMlo]
  );

  const handleSelectDevice = (type: ExternalDeviceType) => {
    setDeviceType(type);
    if (type === 'fpv-drone') setDistanceMeters(850);
    else if (type === 'bt-speaker') setDistanceMeters(14);
    else if (type === 'wifi-hotspot') setDistanceMeters(22);
    else setDistanceMeters(240);
  };

  const handleBridgeRequest = async (kind: 'bluetooth' | 'usb' | 'serial') => {
    const nav = navigator as any;
    try {
      if (kind === 'bluetooth') {
        if (!nav.bluetooth?.requestDevice) {
          setBridgeLog('Web Bluetooth unavailable in this sandbox; OS-paired Bluetooth speakers automatically receive VHW Web Audio output.');
          return;
        }
        const dev = await nav.bluetooth.requestDevice({ acceptAllDevices: true });
        setBridgeLog(`Connected BLE device: ${dev.name || dev.id}`);
      } else if (kind === 'usb') {
        if (!nav.usb?.requestDevice) {
          setBridgeLog('WebUSB unavailable in this browser context; drone telemetry optimizer running in deterministic RF link mode.');
          return;
        }
        const dev = await nav.usb.requestDevice({ filters: [] });
        setBridgeLog(`Paired WebUSB telemetry bridge: ${dev.productName || 'USB Device'}`);
      } else {
        if (!nav.serial?.requestPort) {
          setBridgeLog('WebSerial unavailable here; MAVLink/telemetry link model remains active.');
          return;
        }
        await nav.serial.requestPort();
        setBridgeLog('Serial telemetry port authorized for MAVLink/drone ground link.');
      }
    } catch (err: any) {
      setBridgeLog(`Device pairing canceled or blocked: ${err?.message || 'Permission declined'}`);
    }
  };

  const maxDist =
    deviceType === 'fpv-drone' ? 4000 : deviceType === 'mesh-relay' ? 900 : deviceType === 'wifi-hotspot' ? 120 : 60;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Device Profile & Link Parameters */}
      <div className="lg:col-span-5 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E2738] pb-2.5">
          <h3 className="text-sm font-semibold text-[#E6EDF7]">
            External Device Hyper-Link Controller
          </h3>
          <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
            Health {report.linkHealthScore}/100
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'fpv-drone' as const, label: 'FPV / Auto Drone', icon: Radio },
            { id: 'bt-speaker' as const, label: 'Bluetooth Speaker', icon: Speaker },
            { id: 'wifi-hotspot' as const, label: 'Wi-Fi / Hotspot', icon: Wifi },
            { id: 'mesh-relay' as const, label: 'Peer Mesh Relay', icon: Cpu },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectDevice(item.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-2 text-left ${
                  deviceType === item.id
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                    : 'bg-[#090C12] text-slate-400 border-[#1E2738] hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Link Range / Separation</span>
              <span className="font-mono text-slate-200 tabular-nums">{distanceMeters} m</span>
            </div>
            <input
              type="range"
              min={2}
              max={maxDist}
              step={maxDist > 500 ? 25 : 2}
              value={Math.min(distanceMeters, maxDist)}
              onChange={(e) => setDistanceMeters(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400 mb-1">
              <span>RF Congestion / Urban Interference</span>
              <span className="font-mono text-amber-300 tabular-nums">{interferencePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              step={1}
              value={interferencePct}
              onChange={(e) => setInterferencePct(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <span className="text-slate-300">Adaptive Reed-Solomon FEC Recovery</span>
            <button
              onClick={() => setAdaptiveFecEnabled((v) => !v)}
              className={`px-2.5 py-1 rounded font-mono font-bold border ${
                adaptiveFecEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#161E2E] text-slate-400 border-[#1E2738]'
              }`}
            >
              {adaptiveFecEnabled ? 'FEC ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between bg-[#090C12] border border-[#1E2738] rounded-lg px-3 py-2">
            <span className="text-slate-300">Dual-Band MLO / Hi-Res Codec Pacing</span>
            <button
              onClick={() => setVhwDualBandMlo((v) => !v)}
              className={`px-2.5 py-1 rounded font-mono font-bold border ${
                vhwDualBandMlo
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'bg-[#161E2E] text-slate-400 border-[#1E2738]'
              }`}
            >
              {vhwDualBandMlo ? 'MLO ON' : 'SINGLE'}
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-[#1E2738] space-y-2">
          <div className="text-[11px] text-slate-400">Live Browser Hardware Bridges</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => handleBridgeRequest('bluetooth')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-cyan-300 hover:border-cyan-500/40 flex items-center gap-1"
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>Pair BLE</span>
            </button>
            <button
              onClick={() => handleBridgeRequest('usb')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-emerald-300 hover:border-emerald-500/40 flex items-center gap-1"
            >
              <Usb className="w-3.5 h-3.5" />
              <span>WebUSB Drone</span>
            </button>
            <button
              onClick={() => handleBridgeRequest('serial')}
              className="px-2.5 py-1.5 rounded-lg bg-[#161E2E] border border-[#1E2738] text-xs text-slate-200 hover:border-cyan-500/40 flex items-center gap-1"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>MAVLink Serial</span>
            </button>
          </div>
          <div className="text-[11px] font-mono text-slate-400">{bridgeLog}</div>
        </div>
      </div>

      {/* Right: Ordinary Hardware vs VHW Optimized Link Comparison */}
      <div className="lg:col-span-7 bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-4">
        <div className="border-b border-[#1E2738] pb-2.5">
          <h3 className="text-sm font-semibold text-[#E6EDF7]">{report.deviceLabel}</h3>
          <div className="text-xs font-mono text-cyan-300 mt-0.5">{report.protocolStack}</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs tabular-nums">
          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
            <div className="text-[10px] text-slate-400">CONTROL / AUDIO LATENCY</div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-400">Ordinary:</span>
              <span className="text-amber-300 font-bold">{report.ordinaryLatencyMs} ms</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-300">VHW Link:</span>
              <span className="text-emerald-300 text-base font-bold">{report.vhwLatencyMs} ms</span>
            </div>
            <div className="text-[11px] text-cyan-300">
              -{report.latencyReductionPct}% lower latency
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5">
            <div className="text-[10px] text-slate-400">EFFECTIVE BITRATE / CODEC</div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-400">Ordinary:</span>
              <span className="text-slate-300 font-bold">{report.ordinaryBitrateLabel}</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-300">VHW Link:</span>
              <span className="text-cyan-300 text-base font-bold">{report.vhwBitrateLabel}</span>
            </div>
            <div className="text-[11px] text-emerald-300">
              Safe Range: {report.safeRangeMeters.toLocaleString()} m
            </div>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400">PACKET LOSS AFTER ADAPTIVE FEC</span>
              <span className="text-emerald-300 font-bold">
                {report.ordinaryPacketLossPct}% → {report.vhwPacketLossPct}%
              </span>
            </div>
            <div className="space-y-2 pt-1">
              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-0.5">
                  <span>Ordinary Uncoded Radio Drop Rate</span>
                  <span>{report.ordinaryPacketLossPct}%</span>
                </div>
                <div className="h-2 bg-[#161E2E] rounded overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.min(100, report.ordinaryPacketLossPct * 2)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                  <span>VHW Adaptive FEC + Diversity Residual Loss</span>
                  <span className="text-emerald-300">{report.vhwPacketLossPct}%</span>
                </div>
                <div className="h-2 bg-[#161E2E] rounded overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.max(2, Math.min(100, report.vhwPacketLossPct * 2))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 flex items-start gap-2.5 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{report.physicsNote}</p>
        </div>
      </div>
    </div>
  );
};
