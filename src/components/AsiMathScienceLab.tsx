import React, { useState } from 'react';
import { Atom, Calculator, Cpu, FlaskConical, Sliders } from 'lucide-react';
import {
  analyzeControlSystem,
  analyzeInformationTheory,
  choleskyDecomposition,
  jacobiSymmetricEigen,
  optimizeMultivariateBfgs,
  qrDecomposition,
  runDepolarizingNoiseAnalysis,
  runGroverSearch,
  solveFemTrussBridge,
  solveHeatPde1D,
  solveLinearSystemVerified,
  solveLorenzRk45,
  type BfgsObjectiveId,
} from '../engine/advancedMathSciEngine';
import {
  bioComplement,
  bioGcContent,
  bioTranscribeRna,
  bioTranslateProtein,
  computeFresnelOptics,
  fft1d,
  runBellCircuit,
  runGhzCircuit,
  runQftCircuit,
  simulateMziInterferometer,
  solveChemMolarMass,
  solveClimateForcing,
  solveOrbitalTwoBodyRk4,
  solveRelativity,
  solveRlcCircuit,
  symbolicDiff,
} from '../engine/universalComputeEngine';
import {
  ControlStepCanvas,
  FemTrussCanvas,
  HeatPdeCanvas,
  LorenzAttractorCanvas,
} from './ScientificCanvasPlots';

interface AsiMathScienceLabProps {
  mode: 'math' | 'quantum_control';
  onElapsed?: (ms: number) => void;
}

export const AsiMathScienceLab: React.FC<AsiMathScienceLabProps> = ({ mode, onElapsed }) => {
  // ── Mathematical Engineering state ──────────────────────────────────────
  const [diagScale, setDiagScale] = useState(6);
  const [offDiag, setOffDiag] = useState(2);
  const [lorenzRho, setLorenzRho] = useState(28);
  const [lorenzTEnd, setLorenzTEnd] = useState(16);
  const [pdeMethod, setPdeMethod] = useState<'crank-nicolson' | 'ftcs'>('crank-nicolson');
  const [pdeDt, setPdeDt] = useState(0.008);
  const [bfgsObj, setBfgsObj] = useState<BfgsObjectiveId>('rosenbrock');
  const [symExpr, setSymExpr] = useState('3*x^3 + sin(2*x) + exp(-0.5*x)');
  const [symEvalX, setSymEvalX] = useState(1.5);
  const [infoBias, setInfoBias] = useState(0.65);

  const [mathState, setMathState] = useState(() => {
    const A = [
      [6, 2, 1],
      [2, 5, 2],
      [1, 2, 4],
    ];
    return {
      qr: qrDecomposition(A),
      eig: jacobiSymmetricEigen(A),
      chol: choleskyDecomposition(A),
      lin: solveLinearSystemVerified(A, [9, 9, 7]),
      lorenz: solveLorenzRk45({ rho: 28, tEnd: 16, tol: 1e-6 }),
      pde: solveHeatPde1D({ method: 'crank-nicolson', nx: 48, steps: 70, dt: 0.008 }),
      bfgs: optimizeMultivariateBfgs('rosenbrock', [-1.2, 1.0], 120, 1e-7),
      diff: symbolicDiff('3*x^3 + sin(2*x) + exp(-0.5*x)', 'x', 1.5),
      fft: fft1d([1, 0.5, -0.5, -1, -0.5, 0.5, 1, 0.5]),
      info: analyzeInformationTheory([0.65, 0.2, 0.1, 0.05], [0.25, 0.25, 0.25, 0.25]),
    };
  });

  // ── Quantum, Control, Photonics & FEM state ─────────────────────────────
  const [groverQubits, setGroverQubits] = useState(4);
  const [groverTarget, setGroverTarget] = useState(11);
  const [noiseP, setNoiseP] = useState(0.005);
  const [qPreset, setQPreset] = useState<'grover' | 'bell' | 'ghz' | 'qft'>('grover');
  const [kp, setKp] = useState(24);
  const [ki, setKi] = useState(18);
  const [kd, setKd] = useState(5.5);
  const [trussLoadKn, setTrussLoadKn] = useState(80);
  const [trussHeightM, setTrussHeightM] = useState(2.2);
  const [betaSpeed, setBetaSpeed] = useState(0.866);
  const [chemFormula, setChemFormula] = useState('C6H12O6');
  const [dnaSeq, setDnaSeq] = useState('ATGCCGTGA');

  const [qcState, setQcState] = useState(() => ({
    grover: runGroverSearch(4, 11),
    bell: runBellCircuit(1024),
    ghz: runGhzCircuit(3, 1024),
    qft: runQftCircuit(3, 5, 1024),
    noise: runDepolarizingNoiseAnalysis(4, 0.005),
    ctrl: analyzeControlSystem({ massKg: 1.2, dampingNsM: 1.8, stiffnessNM: 12, kp: 24, ki: 18, kd: 5.5 }),
    fem: solveFemTrussBridge({ spanM: 6.0, heightM: 2.2, loadKn: 80, youngsGpa: 200, areaCm2: 16 }),
    rel: solveRelativity(0.866, 1.6726219e-27, 10),
    orb: solveOrbitalTwoBodyRk4(420, 7.66, 120, 45),
    mzi: simulateMziInterferometer(64, Math.PI / 2, 1550),
    fresnel: computeFresnelOptics(1.0, 1.468, 35),
    rlc: solveRlcCircuit(25, 18, 4.7, 500, 120),
    chem: solveChemMolarMass('C6H12O6'),
    bio: {
      comp: bioComplement('ATGCCGTGA'),
      gc: bioGcContent('ATGCCGTGA'),
      prot: bioTranslateProtein(bioTranscribeRna('ATGCCGTGA')),
    },
    climate: solveClimateForcing(425, 100),
  }));

  const recomputeMath = () => {
    const t0 = performance.now();
    const A = [
      [diagScale, offDiag, 1],
      [offDiag, Math.max(2, diagScale - 1), offDiag],
      [1, offDiag, Math.max(2, diagScale - 2)],
    ];
    let diff = mathState.diff;
    try {
      diff = symbolicDiff(symExpr, 'x', symEvalX);
    } catch {
      // preserve prior valid expression on syntax error
    }
    const p1 = Math.max(0.05, Math.min(0.9, infoBias));
    const rem = (1 - p1) / 3;
    setMathState({
      qr: qrDecomposition(A),
      eig: jacobiSymmetricEigen(A),
      chol: choleskyDecomposition(A),
      lin: solveLinearSystemVerified(A, [9, 9, 7]),
      lorenz: solveLorenzRk45({ rho: lorenzRho, tEnd: lorenzTEnd, tol: 1e-6 }),
      pde: solveHeatPde1D({ method: pdeMethod, nx: 48, steps: 70, dt: pdeDt }),
      bfgs: optimizeMultivariateBfgs(
        bfgsObj,
        bfgsObj === 'himmelblau' ? [0.1, 0.1] : [-1.2, 1.0],
        120,
        1e-7
      ),
      diff,
      fft: fft1d([1, 0.5, -0.5, -1, -0.5, 0.5, 1, 0.5]),
      info: analyzeInformationTheory([p1, rem * 1.6, rem * 0.9, rem * 0.5], [0.25, 0.25, 0.25, 0.25]),
    });
    onElapsed?.(Number((performance.now() - t0).toFixed(2)));
  };

  const recomputeQuantumControl = () => {
    const t0 = performance.now();
    const maxState = (1 << groverQubits) - 1;
    const target = Math.max(0, Math.min(maxState, groverTarget));
    let chem = qcState.chem;
    try {
      chem = solveChemMolarMass(chemFormula);
    } catch {
      // keep previous valid formula
    }
    setQcState({
      grover: runGroverSearch(groverQubits, target),
      bell: runBellCircuit(1024),
      ghz: runGhzCircuit(3, 1024),
      qft: runQftCircuit(3, 5, 1024),
      noise: runDepolarizingNoiseAnalysis(groverQubits, noiseP),
      ctrl: analyzeControlSystem({ massKg: 1.2, dampingNsM: 1.8, stiffnessNM: 12, kp, ki, kd }),
      fem: solveFemTrussBridge({ spanM: 6.0, heightM: trussHeightM, loadKn: trussLoadKn, youngsGpa: 200, areaCm2: 16 }),
      rel: solveRelativity(betaSpeed, 1.6726219e-27, 10),
      orb: solveOrbitalTwoBodyRk4(420, 7.66, 120, 45),
      mzi: simulateMziInterferometer(64, Math.PI / 2, 1550),
      fresnel: computeFresnelOptics(1.0, 1.468, 35),
      rlc: solveRlcCircuit(25, 18, 4.7, 500, 120),
      chem,
      bio: {
        comp: bioComplement(dnaSeq),
        gc: bioGcContent(dnaSeq),
        prot: bioTranslateProtein(bioTranscribeRna(dnaSeq)),
      },
      climate: solveClimateForcing(425, 100),
    });
    onElapsed?.(Number((performance.now() - t0).toFixed(2)));
  };

  if (mode === 'math') {
    return (
      <div className="space-y-4">
        {/* Top Action & Calibration Bar */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-cyan-400" />
              <span>Numerical Linear Algebra, Dormand-Prince RK45, Crank-Nicolson PDE &amp; BFGS Lab</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Certified FP64 solvers reporting exact orthogonality, eigenpair residuals, CFL stability, and quasi-Newton convergence.
            </p>
          </div>
          <button
            onClick={recomputeMath}
            className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
          >
            Solve Mathematical Suite
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Matrix Engineering: QR, Jacobi Eigen, Cholesky */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Matrix Decompositions (QR · Jacobi Eigen · Cholesky · Ax=b)
              </span>
              <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                κ₂ = {mathState.eig.conditionNumber} · {mathState.chol.positiveDefinite ? 'SPD' : 'Non-SPD'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="flex justify-between text-slate-400">
                  <span>Diagonal Dominance (a₁₁)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{diagScale}</span>
                </span>
                <input
                  type="range"
                  min={3}
                  max={14}
                  step={0.5}
                  value={diagScale}
                  onChange={(e) => setDiagScale(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
              <label className="space-y-1">
                <span className="flex justify-between text-slate-400">
                  <span>Symmetric Coupling (a₁₂)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{offDiag}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={0.25}
                  value={offDiag}
                  onChange={(e) => setOffDiag(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-1">
                <div className="text-slate-400 font-sans text-[11px]">Jacobi Eigenvalues λᵢ</div>
                <div className="text-cyan-300">[{mathState.eig.eigenvalues.map((v) => v.toFixed(3)).join(', ')}]</div>
                <div className="text-[11px] text-slate-500">
                  Max ||Av−λv||₂ = {mathState.eig.maxResidualNorm} ({mathState.eig.sweeps} sweeps)
                </div>
              </div>
              <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-1">
                <div className="text-slate-400 font-sans text-[11px]">QR &amp; Cholesky Residuals</div>
                <div className="text-emerald-300">||QᵀQ − I|| = {mathState.qr.orthogonalityError}</div>
                <div className="text-[11px] text-slate-500">
                  ||LLᵀ − A|| = {mathState.chol.positiveDefinite ? mathState.chol.reconstructionError : 'Non-SPD'}
                </div>
              </div>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 font-mono text-xs tabular-nums flex flex-wrap justify-between gap-2">
              <span className="text-slate-300">
                Ax = b → x = [{mathState.lin.x.map((v) => v.toFixed(4)).join(', ')}]
              </span>
              <span className="text-emerald-300">
                det={mathState.lin.determinant} · ||Ax−b||₂={mathState.lin.residualNormL2}
              </span>
            </div>
          </div>

          {/* Quasi-Newton BFGS + Symbolic Calculus + Information Theory */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Quasi-Newton BFGS Optimizer · Symbolic AST d/dx · Information Theory
              </span>
              <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                {mathState.bfgs.converged ? 'CONVERGED' : 'ITERATING'} · {mathState.bfgs.iterations} iters
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="block text-[11px] text-slate-400">BFGS Surface</span>
                <select
                  value={bfgsObj}
                  onChange={(e) => setBfgsObj(e.target.value as BfgsObjectiveId)}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-xs text-cyan-300"
                >
                  <option value="rosenbrock">Rosenbrock Banana</option>
                  <option value="himmelblau">Himmelblau Multi-Min</option>
                  <option value="quadratic_ill">Ill-Cond Quadratic</option>
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="block text-[11px] text-slate-400">Symbolic f(x) @ x = {symEvalX}</span>
                <div className="flex gap-1.5">
                  <input
                    value={symExpr}
                    onChange={(e) => setSymExpr(e.target.value)}
                    className="flex-1 bg-[#090C12] border border-[#1E2738] rounded-lg px-2.5 py-1.5 font-mono text-xs text-[#E6EDF7]"
                  />
                  <input
                    type="number"
                    step="0.25"
                    value={symEvalX}
                    onChange={(e) => setSymEvalX(Number(e.target.value))}
                    aria-label="Evaluation point x"
                    className="w-20 bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-xs text-cyan-300 tabular-nums"
                  />
                </div>
              </label>
            </div>

            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-3 space-y-1.5 font-mono text-xs tabular-nums">
              <div className="text-cyan-300">
                BFGS x* = ({mathState.bfgs.xStar[0]}, {mathState.bfgs.xStar[1]}) · f(x*) = {mathState.bfgs.fStar} · ||∇f|| = {mathState.bfgs.gradNorm}
              </div>
              <div className="text-emerald-300 break-all">
                d/dx = {mathState.diff.derivative} (f&apos;({mathState.diff.evalX}) = {mathState.diff.derivativeAtX})
              </div>
              <div className="text-slate-300 border-t border-[#1E2738] pt-1.5 flex flex-wrap justify-between gap-2">
                <span>
                  Shannon H(P)={mathState.info.shannonEntropyBits} bits · D_KL(P||U)={mathState.info.klDivergenceBits}
                </span>
                <span className="text-amber-300">
                  I(X;Y)={mathState.info.mutualInformationBits} bits · FFT Peak #{mathState.fft.peakBin}
                </span>
              </div>
            </div>

            <label className="block text-xs">
              <span className="flex justify-between text-slate-400 mb-1">
                <span>Primary Event Probability P(x₀) (Entropy vs Uniform)</span>
                <span className="font-mono text-slate-200 tabular-nums">{(infoBias * 100).toFixed(0)}%</span>
              </span>
              <input
                type="range"
                min={0.25}
                max={0.9}
                step={0.05}
                value={infoBias}
                onChange={(e) => setInfoBias(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>
          </div>

          {/* Dormand-Prince RK45 Lorenz Chaotic Attractor */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                Dormand-Prince RK45 Adaptive ODE (Lorenz Strange Attractor)
              </span>
              <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                MLE λ₁ = {mathState.lorenz.estimatedLyapunov} · Accepted {mathState.lorenz.acceptedSteps} / Rej {mathState.lorenz.rejectedSteps}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="flex justify-between text-slate-400">
                  <span>Rayleigh Number ρ</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{lorenzRho}</span>
                </span>
                <input
                  type="range"
                  min={14}
                  max={40}
                  step={1}
                  value={lorenzRho}
                  onChange={(e) => setLorenzRho(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
              <label className="space-y-1">
                <span className="flex justify-between text-slate-400">
                  <span>Integration Horizon T (s)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{lorenzTEnd}s</span>
                </span>
                <input
                  type="range"
                  min={8}
                  max={30}
                  step={2}
                  value={lorenzTEnd}
                  onChange={(e) => setLorenzTEnd(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>
            <LorenzAttractorCanvas data={mathState.lorenz} />
          </div>

          {/* 1D Heat Diffusion PDE (Crank-Nicolson vs FTCS CFL Stability) */}
          <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
              <span className="text-xs font-semibold text-[#E6EDF7]">
                1D Heat Diffusion PDE (∂u/∂t = α ∂²u/∂x²) · CFL Verifier
              </span>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  mathState.pde.stable ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                r = {mathState.pde.cflNumber} · {mathState.pde.stable ? 'STABLE' : 'CFL VIOLATION'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="block text-[11px] text-slate-400">Discretization Scheme</span>
                <select
                  value={pdeMethod}
                  onChange={(e) => setPdeMethod(e.target.value as 'crank-nicolson' | 'ftcs')}
                  className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-xs text-cyan-300"
                >
                  <option value="crank-nicolson">Crank-Nicolson (Implicit Tridiagonal)</option>
                  <option value="ftcs">FTCS Explicit (Stable iff r ≤ 0.5)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="flex justify-between text-slate-400">
                  <span>Time Step Δt</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{pdeDt}s</span>
                </span>
                <input
                  type="range"
                  min={0.002}
                  max={0.025}
                  step={0.001}
                  value={pdeDt}
                  onChange={(e) => setPdeDt(Number(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </label>
            </div>

            <HeatPdeCanvas data={mathState.pde} />
            <div className="text-[11px] font-mono text-slate-400 tabular-nums flex flex-wrap justify-between gap-2">
              <span>
                Thermal Energy ∫u dx: {mathState.pde.totalThermalEnergyInitial} → {mathState.pde.totalThermalEnergyFinal}
              </span>
              <span>
                Peak Temp: {mathState.pde.peakInitial} → {mathState.pde.peakFinal}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── MODE 2: Quantum, Control Systems, Photonics & 2D FEM Structural Lab ──
  const activeProbList =
    qPreset === 'grover'
      ? qcState.grover.probabilities
      : qPreset === 'bell'
      ? qcState.bell.probabilities
      : qPreset === 'ghz'
      ? qcState.ghz.probabilities
      : qcState.qft.probabilities;

  return (
    <div className="space-y-4">
      <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#E6EDF7] flex items-center gap-2">
            <Atom className="w-4 h-4 text-cyan-400" />
            <span>Multi-Qubit Quantum Grover/Noise · State-Space Control PID/Bode · 2D FEM Stiffness Lab</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Exact complex amplitudes up to 64 states, surface-code error thresholds, Kalman controllability, and direct stiffness matrix K·u=F mechanics.
          </p>
        </div>
        <button
          onClick={recomputeQuantumControl}
          className="px-4 py-2 rounded-lg bg-cyan-500 text-[#041318] text-xs font-bold hover:bg-cyan-400 whitespace-nowrap shrink-0"
        >
          Run Quantum, Control &amp; FEM Suite
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Multi-Qubit Quantum + Grover + Depolarizing Surface Code */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-[#E6EDF7]">
              Quantum Statevector &amp; Surface-Code Noise Channel
            </span>
            <div className="flex items-center gap-1">
              {(['grover', 'bell', 'ghz', 'qft'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setQPreset(p)}
                  className={`px-2 py-1 rounded text-[11px] font-mono uppercase border ${
                    qPreset === p
                      ? 'bg-cyan-500 text-[#041318] border-cyan-400 font-bold'
                      : 'bg-[#090C12] border-[#1E2738] text-slate-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">Grover Qubits</span>
              <select
                value={groverQubits}
                onChange={(e) => setGroverQubits(Number(e.target.value))}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-cyan-300"
              >
                <option value={3}>3Q (8 states)</option>
                <option value={4}>4Q (16 states)</option>
                <option value={5}>5Q (32 states)</option>
                <option value={6}>6Q (64 states)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">Marked |w⟩</span>
              <input
                type="number"
                min={0}
                max={(1 << groverQubits) - 1}
                value={groverTarget}
                onChange={(e) => setGroverTarget(Number(e.target.value))}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-[#E6EDF7] tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">Depolarizing p</span>
              <input
                type="number"
                step="0.001"
                min={0}
                max={0.2}
                value={noiseP}
                onChange={(e) => setNoiseP(Number(e.target.value))}
                className="w-full bg-[#090C12] border border-[#1E2738] rounded-lg px-2 py-1.5 font-mono text-amber-300 tabular-nums"
              />
            </label>
          </div>

          <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 text-[11px] font-mono tabular-nums space-y-1">
            <div className="text-cyan-300">
              Grover |{qcState.grover.markedBitstring}⟩ P = {(qcState.grover.markedProbability * 100).toFixed(2)}% in {qcState.grover.iterationsRun} optimal oracle iters
            </div>
            <div className={qcState.noise.belowFaultTolerantThreshold ? 'text-emerald-300' : 'text-rose-400'}>
              Depolarizing F={qcState.noise.stateFidelity} · Purity={qcState.noise.purity} · Surface-Code d=7 p_L={qcState.noise.logicalErrorRateDistance7} ({qcState.noise.belowFaultTolerantThreshold ? 'Below 1% FT Threshold' : 'Above Threshold'})
            </div>
          </div>

          <div className="space-y-1 max-h-[168px] overflow-y-auto pr-1 font-mono text-[11px]">
            {activeProbList.slice(0, 16).map((p) => (
              <div key={p.basis} className="flex items-center gap-2 tabular-nums">
                <span className="w-14 text-slate-300">|{p.basis}⟩</span>
                <div className="flex-1 h-2 bg-[#090C12] border border-[#1E2738] rounded overflow-hidden">
                  <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, p.prob * 100)}%` }} />
                </div>
                <span className="w-14 text-right text-emerald-300">{(p.prob * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Control Systems Engineering: State-Space PID + Bode Margins */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-[#E6EDF7] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              <span>State-Space Control · Kalman Rank · PID &amp; Bode Margins</span>
            </span>
            <span
              className={`text-[11px] font-mono tabular-nums ${
                qcState.ctrl.stable ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {qcState.ctrl.stable ? 'ROUTH STABLE' : 'UNSTABLE'} · PM {qcState.ctrl.phaseMarginDeg}°
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="flex justify-between text-slate-400">
                <span>Kp</span>
                <span className="font-mono text-cyan-300 tabular-nums">{kp}</span>
              </span>
              <input type="range" min={2} max={60} step={1} value={kp} onChange={(e) => setKp(Number(e.target.value))} className="w-full accent-cyan-500" />
            </label>
            <label className="space-y-1">
              <span className="flex justify-between text-slate-400">
                <span>Ki</span>
                <span className="font-mono text-emerald-300 tabular-nums">{ki}</span>
              </span>
              <input type="range" min={0} max={45} step={1} value={ki} onChange={(e) => setKi(Number(e.target.value))} className="w-full accent-emerald-500" />
            </label>
            <label className="space-y-1">
              <span className="flex justify-between text-slate-400">
                <span>Kd</span>
                <span className="font-mono text-amber-300 tabular-nums">{kd}</span>
              </span>
              <input type="range" min={0} max={20} step={0.5} value={kd} onChange={(e) => setKd(Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
          </div>

          <ControlStepCanvas data={qcState.ctrl} />
          <div className="text-[11px] font-mono text-slate-400 tabular-nums flex flex-wrap justify-between gap-2">
            <span>
              Kalman det(C)={qcState.ctrl.controllabilityDet} · ω_n={qcState.ctrl.naturalFreqRadS} rad/s · ζ={qcState.ctrl.dampingRatio}
            </span>
            <span>GM={qcState.ctrl.gainMarginDb} dB · SSE={qcState.ctrl.steadyStateError}</span>
          </div>
        </div>

        {/* 2D Finite-Element Truss Bridge Solver */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-[#E6EDF7] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>2D Finite-Element 5-Bar Truss Bridge (Global K·u = F)</span>
            </span>
            <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
              SF {qcState.fem.safetyFactorYield250Mpa}x · Res {qcState.fem.residualNorm}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="flex justify-between text-slate-400">
                <span>Midspan Load P</span>
                <span className="font-mono text-amber-300 tabular-nums">{trussLoadKn} kN</span>
              </span>
              <input type="range" min={20} max={240} step={10} value={trussLoadKn} onChange={(e) => setTrussLoadKn(Number(e.target.value))} className="w-full accent-amber-400" />
            </label>
            <label className="space-y-1">
              <span className="flex justify-between text-slate-400">
                <span>Truss Apex Height H</span>
                <span className="font-mono text-cyan-300 tabular-nums">{trussHeightM} m</span>
              </span>
              <input type="range" min={1.0} max={4.0} step={0.2} value={trussHeightM} onChange={(e) => setTrussHeightM(Number(e.target.value))} className="w-full accent-cyan-500" />
            </label>
          </div>

          <FemTrussCanvas data={qcState.fem} />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
            {qcState.fem.members.map((m) => (
              <div key={m.id} className="bg-[#090C12] border border-[#1E2738] rounded px-2 py-1.5">
                <div className="text-slate-400 truncate">{m.id}</div>
                <div className={m.state === 'TENSION' ? 'text-cyan-300' : 'text-amber-300'}>
                  {m.axialForceKn > 0 ? '+' : ''}
                  {m.axialForceKn} kN ({m.stressMpa} MPa)
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Relativity, Photonics, Chemistry, Genomics & Climate */}
        <div className="bg-[#10151F] border border-[#1E2738] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2738] pb-2">
            <span className="text-xs font-semibold text-[#E6EDF7] flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-cyan-400" />
              <span>Relativity, Photonics MZI, Chemistry &amp; Genomics</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              118 Elements · IPCC · RK4 Orbit
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">Relativity β=v/c</span>
              <input type="number" step="0.01" min={0} max={0.9999} value={betaSpeed} onChange={(e) => setBetaSpeed(Number(e.target.value))} className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-cyan-300 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">Formula</span>
              <input value={chemFormula} onChange={(e) => setChemFormula(e.target.value)} className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-[#E6EDF7]" />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-slate-400">DNA Strand</span>
              <input value={dnaSeq} onChange={(e) => setDnaSeq(e.target.value)} className="w-full bg-[#090C12] border border-[#1E2738] rounded px-2 py-1 font-mono text-[#E6EDF7]" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-0.5">
              <div className="text-cyan-300 font-sans font-semibold">Relativity &amp; LEO Orbit</div>
              <div className="text-slate-300">γ = {qcState.rel.gamma} · Δt = {qcState.rel.dilatedTimeSec}s</div>
              <div className="text-slate-500">LEO {qcState.orb.periapsisAltKm}–{qcState.orb.apoapsisAltKm} km (v_esc {qcState.orb.escapeVelocityKmS})</div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-0.5">
              <div className="text-emerald-300 font-sans font-semibold">Photonic MZI &amp; RLC</div>
              <div className="text-slate-300">1550nm T_bar={qcState.mzi.barTransmittance} · {qcState.mzi.matrixMacThroughputTops} TOPS</div>
              <div className="text-slate-500">Brewster {qcState.fresnel.brewsterDeg}° · RLC f₀={qcState.rlc.resonantHz} Hz</div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-0.5">
              <div className="text-amber-300 font-sans font-semibold">Stoichiometry &amp; Climate</div>
              <div className="text-slate-300">{qcState.chem.formula} = {qcState.chem.molarMassGPerMol} g/mol</div>
              <div className="text-slate-500">425ppm CO₂ → ΔF={qcState.climate.radiativeForcingWm2} W/m² (+{qcState.climate.projectedTempDeltaC}°C)</div>
            </div>
            <div className="bg-[#090C12] border border-[#1E2738] rounded-lg p-2.5 space-y-0.5">
              <div className="text-cyan-300 font-sans font-semibold">Genomics Translation</div>
              <div className="text-slate-300 truncate">Comp: {qcState.bio.comp} (GC {qcState.bio.gc}%)</div>
              <div className="text-slate-500">Protein: {qcState.bio.prot.proteinChain || '—'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
