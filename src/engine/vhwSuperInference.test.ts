import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_OPEN_LLM_CATALOG,
  analyzePromptForVhwGrounding,
  cleanLocalLlmOutput,
  critiqueAndScoreOutput,
  fuseVhwEnhancedOutput,
  inferDtypeFromOnnxFilename,
  measureRepetitionRatio,
  parseOnnxVersionsFromTree,
  safeEvaluateArithmetic,
  scanCodeForSecurityFindings,
} from './vhwSuperInference';
import { ENTERPRISE_HANDBOOK_DOC } from './realWorldTasks';

test('discovers all ONNX quantization versions and sums external .onnx_data shards accurately', () => {
  const tree = [
    { path: 'onnx/model.onnx', size: 180_000 },
    { path: 'onnx/model.onnx_data', size: 2_063_000_000 },
    { path: 'onnx/model_q4f16.onnx', size: 180_000 },
    { path: 'onnx/model_q4f16.onnx_data', size: 760_000_000 },
    { path: 'onnx/model_q4.onnx', size: 180_000 },
    { path: 'onnx/model_q4.onnx_data', size: 850_000_000 },
    { path: 'onnx/model_q8.onnx', size: 180_000 },
    { path: 'onnx/model_q8.onnx_data', size: 1_768_000_000 },
  ];
  const versions = parseOnnxVersionsFromTree(tree, 1_650_000_000);
  assert.equal(versions.length, 4);
  assert.equal(versions[0].dtype, 'q4f16');
  assert.equal(versions[0].recommended, true);
  assert.equal(versions[0].ramSafeNode, true);
  assert.equal(versions[0].extDataFile, 'onnx/model_q4f16.onnx_data');
  assert.ok(versions[0].totalBytes > 760_000_000);

  const q8 = versions.find((v) => v.dtype === 'q8');
  assert.ok(q8);
  assert.equal(q8.ramSafeNode, false);
});

test('maps all common ONNX filename conventions to canonical dtypes', () => {
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_q4f16.onnx'), 'q4f16');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_q4.onnx'), 'q4');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_int8.onnx'), 'int8');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_uint8.onnx'), 'uint8');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_bnb4.onnx'), 'bnb4');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_q8.onnx'), 'q8');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_quantized.onnx'), 'int8');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model_fp16.onnx'), 'fp16');
  assert.equal(inferDtypeFromOnnxFilename('onnx/model.onnx'), 'fp32');
});

test('evaluates safe arithmetic without eval and rejects malformed expressions', () => {
  assert.equal(safeEvaluateArithmetic('17 * 23'), 391);
  assert.equal(safeEvaluateArithmetic('(450 + 550) / 8'), 125);
  assert.equal(safeEvaluateArithmetic('2^16'), 65536);
  assert.equal(safeEvaluateArithmetic('10 / 0'), null);
  assert.equal(safeEvaluateArithmetic('process.exit(1)'), null);
});

test('static security taint analyzer catches all 4 OWASP flaws in Express route', () => {
  const vulnerable = `
    const JWT_SECRET = "sk_live_prod_98a7bc4410ff229e";
    app.post("/api/export/:file", async (req, res) => {
      const user = await db.query(\`SELECT * FROM users WHERE email = '\${req.query.email}'\`);
      const targetPath = path.join("/var/app/uploads", req.params.file);
      const data = fs.readFileSync(targetPath, "utf8");
      await fetch(req.body.webhookUrl, { method: "POST", body: data });
    });
  `;
  const findings = scanCodeForSecurityFindings(vulnerable);
  const cwes = new Set(findings.map((f) => f.cwe));
  assert.equal(cwes.has('CWE-89'), true);
  assert.equal(cwes.has('CWE-798'), true);
  assert.equal(cwes.has('CWE-22'), true);
  assert.equal(cwes.has('CWE-918'), true);
});

test('VHW grounding + fusion produces strictly higher verified quality score than flawed raw LLM output', () => {
  const prompt = 'Compute 17 * 23 and sqrt(256), and compute molar mass of H2SO4.';
  const grounding = analyzePromptForVhwGrounding(prompt);
  assert.ok(grounding.verifiedFacts.length >= 3);

  // Typical raw small-LLM hallucinated + repetitive response
  const badRaw =
    '17 * 23 is 381. The square root of 256 is 14. The molar mass of H2SO4 is 90 g/mol. ' +
    'The molar mass of H2SO4 is 90 g/mol. The molar mass of H2SO4 is 90 g/mol.';
  const rawScore = critiqueAndScoreOutput(prompt, badRaw, grounding, { isVhwPipeline: false });

  // VHW-enhanced fused output grounded with exact solvers + Aether VM + Own DC
  const enhanced = fuseVhwEnhancedOutput(
    'Here are the verified results: 17 * 23 equals 391, sqrt(256) equals 16, and sulfuric acid (H2SO4) has a molar mass of 98.078 g/mol.',
    grounding
  );
  const vhwScore = critiqueAndScoreOutput(prompt, enhanced, grounding, {
    isVhwPipeline: true,
    aetherVerified: true,
    dcShardVerified: true,
  });

  assert.ok(measureRepetitionRatio(badRaw) > 0.25);
  assert.ok(
    vhwScore.totalScore > rawScore.totalScore,
    `Expected VHW (${vhwScore.totalScore}) > Raw (${rawScore.totalScore})`
  );
  assert.ok(vhwScore.totalScore >= 90);
});

test('RGB24 Pixel Archive grounding packs long handbook and retrieves 2026 amendments cleanly', () => {
  const prompt =
    'Based ONLY on the 2026 Amendments for eu-central-1 HSM Tier-0 rotation, return rotationDays, controlCode, approvalQuorum, and totalFeeUsd.';
  const grounding = analyzePromptForVhwGrounding(prompt, ENTERPRISE_HANDBOOK_DOC);
  assert.equal(grounding.domain, 'rgb24-rag');
  assert.ok(grounding.ragResult);
  assert.equal(grounding.ragResult.crcVerified, true);
  assert.ok(grounding.compactContextBlock.includes('KMS-EU0-7741'));
});

test('cleanLocalLlmOutput strips thinking tags and duplicate lines', () => {
  const dirty = '<think>internal chain of thought</think>\nValid line one is clear and detailed.\nValid line one is clear and detailed.';
  const cleaned = cleanLocalLlmOutput(dirty);
  assert.equal(cleaned, 'Valid line one is clear and detailed.');
  assert.ok(ALL_OPEN_LLM_CATALOG.length >= 8);
});
