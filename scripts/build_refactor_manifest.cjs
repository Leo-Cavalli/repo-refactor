#!/usr/bin/env node
/**
 * Repo Refactor — Deterministic Refactor Manifest Builder (0 LLM Tokens)
 * Consumes `.arch-visualizer/arch-data.json` (if present) and/or `repo-architect`'s
 * `check_arch_rules.cjs` (if installed), computes Blast Radius (inDegree + callers),
 * checks Test Coverage, classifies Waves (W0-W3) & Autonomy Zones (GREEN/YELLOW/RED),
 * and writes `.arch-visualizer/refactor-manifest.json`.
 *
 * Usage:
 *   node build_refactor_manifest.cjs <repoPath> [--dry-run] [--wave 0|1|2|3] [--prompt <batchId>] [--json]
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function getGitChangedFiles(absRepo) {
  try {
    const out = execFileSync('git', ['status', '--porcelain'], {
      cwd: absRepo,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    const list = [];
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let filePart = line.slice(3).trim();
      if (filePart.includes(' -> ')) filePart = filePart.split(' -> ').pop().trim();
      filePart = filePart.replace(/^"|"$/g, '').replace(/\\/g, '/');
      if (filePart) list.push(filePart);
    }
    return list;
  } catch {
    return [];
  }
}

function buildDiffWalkthrough(absRepo, repoData) {
  const changed = getGitChangedFiles(absRepo);
  const nodes = (repoData && Array.isArray(repoData.nodes)) ? repoData.nodes : [];
  const edges = (repoData && Array.isArray(repoData.edges)) ? repoData.edges : [];
  const inDegreeByFile = new Map();
  const nodeFileById = new Map();
  for (const n of nodes) {
    const nf = String(n.file || '').replace(/\\/g, '/').replace(/^\.\//, '');
    if (n.id && nf) nodeFileById.set(n.id, nf);
  }
  for (const e of edges) {
    const targetFile = nodeFileById.get(e.to || e.target);
    if (targetFile) inDegreeByFile.set(targetFile, (inDegreeByFile.get(targetFile) || 0) + 1);
  }

  const sensitiveRe = /(auth|billing|webhook|middleware|security|crypto|db\/schema|drizzle|prisma|next\.config)/i;
  const tiers = new Set();
  const containers = new Set();
  let maxBlast = 0;
  const sensitiveTouched = [];

  const fileDetails = changed.map((rel) => {
    const matchedNodes = nodes.filter((n) => String(n.file || '').replace(/\\/g, '/').replace(/^\.\//, '') === rel);
    for (const n of matchedNodes) {
      if (n.tier) tiers.add(`Tier ${n.tier}`);
      if (n.container) containers.add(n.container);
    }
    const blast = inDegreeByFile.get(rel) || 0;
    if (blast > maxBlast) maxBlast = blast;
    const isSensitive = sensitiveRe.test(rel);
    if (isSensitive) sensitiveTouched.push(rel);
    return { file: rel, blastRadius: blast, sensitive: isSensitive, elements: matchedNodes.length };
  });

  let riskScore = 1;
  if (changed.length >= 15 || maxBlast >= 10 || sensitiveTouched.length >= 3) riskScore = 5;
  else if (changed.length >= 8 || maxBlast >= 6 || sensitiveTouched.length >= 2) riskScore = 4;
  else if (changed.length >= 4 || maxBlast >= 3 || sensitiveTouched.length >= 1) riskScore = 3;
  else if (changed.length >= 1) riskScore = 2;

  return {
    changedCount: changed.length,
    riskScore,
    maxBlastRadius: maxBlast,
    touchedTiers: Array.from(tiers).sort(),
    touchedContainers: Array.from(containers).sort(),
    sensitiveFiles: sensitiveTouched,
    files: fileDetails
  };
}

function tryLoadPromptBuilder() {
  const candidates = [
    path.join(__dirname, '..', '..', 'repo-visualizer', 'resources', 'refactor-prompt-builder.js')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try { return require(c); } catch (e) {}
    }
  }
  return null;
}

function tryLoadArchAuditor() {
  const candidates = [
    path.join(__dirname, '..', '..', 'repo-architect', 'scripts', 'check_arch_rules.cjs')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try { return require(c); } catch (e) {}
    }
  }
  return null;
}

// Standalone fallback classifier if repo-visualizer is not installed alongside repo-refactor
function createFallbackBuilder() {
  const WAVE_META = {
    0: { id: 'W0', name: 'Onda 0 — Higiene & Semântica (@arch / .env)', risk: 'Mínimo' },
    1: { id: 'W1', name: 'Onda 1 — Contenção, Camadas & Fitness Functions', risk: 'Baixo/Médio' },
    2: { id: 'W2', name: 'Onda 2 — Decomposição Estrutural (God Files & Reuso)', risk: 'Médio' },
    3: { id: 'W3', name: 'Onda 3 — Design Profundo (OOP, Encapsulamento & Acoplamento)', risk: 'Alto' }
  };

  function norm(p) { return String(p || '').replace(/\\/g, '/').replace(/^\.\//, ''); }
  function sev(s) {
    const v = String(s || 'info').toLowerCase();
    return v === 'error' ? 'error' : v === 'warning' || v === 'warn' ? 'warning' : 'info';
  }
  function classifyWave(f) {
    const text = `${f.category || ''} ${f.pillar || ''} ${f.message || ''}`.toLowerCase();
    if (f.axis === 'semantic' || /@arch|\.env\.example/.test(text)) return 0;
    if (sev(f.severity) === 'error' || /camada|fitness|process\.env|single source|@relation/.test(text)) return 1;
    if (/god file|300 linhas|duplica|sem uso/.test(text)) return 2;
    return 3;
  }

  function buildRefactorManifest(repoData, extraFindings) {
    const allRaw = [...((repoData && repoData.findings) || []), ...(extraFindings || [])];
    const enriched = allRaw.map((f, i) => {
      const wave = classifyWave(f);
      const file = norm(f.file);
      const isSchema = /\.(prisma|sql)$|\/db\/schema\//i.test(file);
      const isUnused = /sem uso|órfão/i.test(`${f.category || ''} ${f.message || ''}`);
      const zone = isSchema || isUnused ? 'RED' : wave === 0 ? 'GREEN' : 'YELLOW';
      return {
        id: `F-${String(i + 1).padStart(3, '0')}`,
        axis: f.axis || 'structural',
        severity: sev(f.severity),
        category: f.category || f.pillar || 'Arquitetura',
        target: f.target || file.split('/').pop() || 'unknown',
        file,
        line: Number(f.line) || 1,
        message: f.message || '',
        sourceTool: f.sourceTool || 'repo-refactor',
        wave,
        waveId: WAVE_META[wave].id,
        waveName: WAVE_META[wave].name,
        blastRadius: { inDegree: 0, callers: [], hasTestCoverage: false, testFiles: [] },
        autonomy: {
          zone,
          label: zone === 'RED' ? 'Vermelha (Aprovação Obrigatória)' : zone === 'YELLOW' ? 'Amarela (Propor Plano Antes)' : 'Verde (Autônoma)',
          reason: isSchema ? 'Envolve schema de banco.' : isUnused ? 'Exclusão de código possivelmente usado dinamicamente.' : 'Classificação padrão standalone.'
        }
      };
    });

    const batchMap = new Map();
    for (const f of enriched) {
      const key = `${f.wave}::${f.file}`;
      if (!batchMap.has(key)) {
        batchMap.set(key, {
          wave: f.wave,
          waveId: f.waveId,
          waveName: f.waveName,
          targetFile: f.file,
          blastRadius: f.blastRadius,
          hasTestCoverage: false,
          autonomy: f.autonomy,
          findings: []
        });
      }
      batchMap.get(key).findings.push(f);
    }

    const counters = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const batches = Array.from(batchMap.values())
      .sort((a, b) => a.wave - b.wave || a.targetFile.localeCompare(b.targetFile))
      .map((b) => {
        counters[b.wave]++;
        return {
          batchId: `${b.waveId}-${String(counters[b.wave]).padStart(2, '0')}`,
          ...b,
          invariants: ['Preservar assinaturas públicas e comportamento observável.'],
          verificationGate: ['typecheck', 'test', 'check_arch_rules']
        };
      });

    return {
      schemaVersion: '1.0.0',
      generatedAt: new Date().toISOString(),
      generator: 'repo-refactor (fallback)',
      repoName: (repoData && repoData.summary && repoData.summary.repoName) || 'Repository',
      repoPath: (repoData && repoData.summary && repoData.summary.repoPath) || '.',
      totals: {
        findings: enriched.length,
        batches: batches.length,
        errors: enriched.filter((f) => f.severity === 'error').length,
        warnings: enriched.filter((f) => f.severity === 'warning').length,
        infos: enriched.filter((f) => f.severity === 'info').length,
        greenBatches: batches.filter((b) => b.autonomy.zone === 'GREEN').length,
        yellowBatches: batches.filter((b) => b.autonomy.zone === 'YELLOW').length,
        redBatches: batches.filter((b) => b.autonomy.zone === 'RED').length
      },
      waves: [0, 1, 2, 3].map((w) => ({
        wave: w,
        id: WAVE_META[w].id,
        name: WAVE_META[w].name,
        risk: WAVE_META[w].risk,
        batchCount: batches.filter((b) => b.wave === w).length,
        findingCount: enriched.filter((f) => f.wave === w).length
      })),
      batches,
      findings: enriched
    };
  }

  function buildLlmPrompt(manifest, selectedIds) {
    const set = selectedIds && selectedIds.length ? new Set(selectedIds) : null;
    const list = set ? manifest.findings.filter((f) => set.has(f.id)) : manifest.findings;
    return [
      `# Prompt de Refatoração — ${manifest.repoName}`,
      ...list.map((f) => `- [${f.waveId}][${f.autonomy.zone}][${f.severity.toUpperCase()}] ${f.file}:${f.line} — ${f.message}`)
    ].join('\n');
  }

  return { buildRefactorManifest, buildLlmPrompt };
}

function parseCliArgs(argv) {
  const opts = { target: process.cwd(), dryRun: false, json: false, diffWalkthrough: false, wave: null, promptBatchId: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--diff-walkthrough') opts.diffWalkthrough = true;
    else if (a === '--wave' && argv[i + 1] !== undefined) opts.wave = Number(argv[++i]);
    else if (a === '--prompt' && argv[i + 1] !== undefined) opts.promptBatchId = String(argv[++i]).toUpperCase();
    else if (!a.startsWith('--')) opts.target = a;
  }
  return opts;
}

function collectSources(absRepo) {
  const archDataPath = path.join(absRepo, '.arch-visualizer', 'arch-data.json');
  let repoData = {
    summary: { repoName: path.basename(absRepo), repoPath: absRepo },
    nodes: [],
    edges: [],
    findings: []
  };
  const activeSources = [];

  if (fs.existsSync(archDataPath)) {
    try {
      repoData = JSON.parse(fs.readFileSync(archDataPath, 'utf8'));
      activeSources.push('repo-visualizer (arch-data.json)');
    } catch (e) {}
  }

  const archFindings = [];
  const auditor = tryLoadArchAuditor();
  if (auditor && typeof auditor.auditRepository === 'function') {
    const res = auditor.auditRepository(absRepo);
    activeSources.push('repo-architect (check_arch_rules.cjs)');
    for (const v of (res.violations || [])) {
      archFindings.push({
        axis: v.axis || 'structural',
        severity: String(v.severity || 'info').toLowerCase(),
        category: v.pillar || 'repo-architect',
        target: path.basename(v.file || ''),
        file: v.file,
        line: v.line || 1,
        message: v.message,
        sourceTool: 'repo-architect'
      });
    }
  }

  const secManifestPath = path.join(absRepo, '.arch-security', 'security-manifest.json');
  if (fs.existsSync(secManifestPath)) {
    try {
      const sec = JSON.parse(fs.readFileSync(secManifestPath, 'utf8'));
      const secList = Array.isArray(sec.findings) ? sec.findings : [];
      activeSources.push('repo-security (security-manifest.json)');
      for (const sf of secList) {
        archFindings.push({
          axis: 'structural',
          severity: sf.severity === 'P0' || sf.severity === 'P1' ? 'error' : 'warning',
          category: `Security (${sf.category || sf.owaspRef || 'OWASP'})`,
          target: path.basename(sf.file || ''),
          file: sf.file,
          line: sf.line || 1,
          message: `[${sf.severity}] ${sf.message}${sf.remediation ? ` -> ${sf.remediation}` : ''}`,
          sourceTool: 'repo-security'
        });
      }
    } catch (e) {}
  }

  return { repoData, archFindings, activeSources };
}

function printSummary(manifest, activeSources, waveFilter) {
  console.log(`\n🔧 [repo-refactor v1.0.0] Manifesto de Refatoração Cirúrgica`);
  console.log(`📂 Repositório: ${manifest.repoPath}`);
  console.log(`📡 Fontes consolidadas: ${activeSources.join(' + ') || 'Nenhuma fonte encontrada'}`);
  console.log(`📊 Total: ${manifest.totals.findings} apontamento(s) em ${manifest.totals.batches} micro-lote(s)`);
  console.log(`   Severidade: ❌ ${manifest.totals.errors} erro(s) | ⚠️ ${manifest.totals.warnings} aviso(s) | ℹ️ ${manifest.totals.infos} info(s)`);
  console.log(`   Autonomia:  🟢 ${manifest.totals.greenBatches} Verde | 🟡 ${manifest.totals.yellowBatches} Amarela | 🔴 ${manifest.totals.redBatches} Vermelha\n`);

  const wavesToShow = waveFilter !== null && !Number.isNaN(waveFilter)
    ? manifest.waves.filter((w) => w.wave === waveFilter)
    : manifest.waves;

  for (const w of wavesToShow) {
    console.log(`━━ ${w.name} [Risco: ${w.risk}] — ${w.batchCount} lote(s) / ${w.findingCount} apontamento(s) ━━`);
    const batches = manifest.batches.filter((b) => b.wave === w.wave);
    if (batches.length === 0) {
      console.log('   ✅ Nenhum lote pendente nesta onda.\n');
      continue;
    }
    for (const b of batches) {
      const zIcon = b.autonomy.zone === 'RED' ? '🔴' : b.autonomy.zone === 'YELLOW' ? '🟡' : '🟢';
      const cov = b.hasTestCoverage ? '🧪 Com teste' : '⚠️ Sem teste';
      console.log(`   ${zIcon} [${b.batchId}] ${b.targetFile} (${b.findings.length} item(ns) · Blast: ${b.blastRadius.inDegree} · ${cov})`);
      for (const f of b.findings.slice(0, 3)) {
        console.log(`      - [${f.severity.toUpperCase()}] L${f.line} ${f.category}: ${f.message}`);
      }
      if (b.findings.length > 3) {
        console.log(`      ... (+${b.findings.length - 3} apontamento(s) neste arquivo)`);
      }
    }
    console.log('');
  }
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const absRepo = path.resolve(opts.target);
  if (!fs.existsSync(absRepo)) {
    console.error(`[repo-refactor] Diretório não encontrado: ${absRepo}`);
    process.exit(1);
  }

  const builder = tryLoadPromptBuilder() || createFallbackBuilder();
  const { repoData, archFindings, activeSources } = collectSources(absRepo);

  if (opts.diffWalkthrough) {
    const wt = buildDiffWalkthrough(absRepo, repoData);
    if (opts.json) {
      console.log(JSON.stringify(wt, null, 2));
      return;
    }
    console.log(`\n🔎 [repo-refactor v1.2.0] Pre-Commit Diff Walkthrough (0 LLM Tokens)`);
    console.log(`📂 Repositório: ${absRepo}`);
    console.log(`📊 Arquivos alterados: ${wt.changedCount} | Score de Risco: ${wt.riskScore}/5 | Max Blast Radius: ${wt.maxBlastRadius}`);
    if (wt.touchedTiers.length > 0) console.log(`📐 Camadas tocadas: ${wt.touchedTiers.join(', ')}`);
    if (wt.sensitiveFiles.length > 0) console.log(`🛡️  Arquivos sensíveis: ${wt.sensitiveFiles.join(', ')}`);
    console.log('');
    if (wt.files.length === 0) {
      console.log('   ✅ Working tree limpo (nenhum arquivo alterado no git).');
    } else {
      for (const f of wt.files) {
        console.log(`   - ${f.file} (Blast: ${f.blastRadius}${f.sensitive ? ' · SENSITIVE' : ''})`);
      }
    }
    return;
  }

  const manifest = builder.buildRefactorManifest(repoData, archFindings);
  manifest.generator = 'repo-refactor v1.2.0';
  manifest.sources = activeSources;

  if (!opts.dryRun) {
    const outDir = path.join(absRepo, '.arch-visualizer');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'refactor-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  }

  if (opts.promptBatchId) {
    const batch = manifest.batches.find((b) => b.batchId.toUpperCase() === opts.promptBatchId);
    if (!batch) {
      console.error(`[repo-refactor] Lote '${opts.promptBatchId}' não encontrado.`);
      process.exit(1);
    }
    const ids = batch.findings.map((f) => f.id);
    console.log(builder.buildLlmPrompt(manifest, ids));
    return;
  }

  if (opts.json) {
    console.log(JSON.stringify(manifest, null, 2));
    return;
  }

  printSummary(manifest, activeSources, opts.wave);
  if (opts.dryRun) {
    console.log('ℹ️  Modo --dry-run ativo: nenhum arquivo foi escrito ou modificado.');
  } else {
    console.log(`💾 Manifesto salvo em: ${path.join(absRepo, '.arch-visualizer', 'refactor-manifest.json')}`);
  }
}

if (require.main === module) {
  main();
}
