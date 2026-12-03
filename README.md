# 🔧 Repo Refactor — Safe Surgical Refactoring for Medium & Large Codebases (`repo-refactor` v1.2.0)

> 🇺🇸 **English** | [🇧🇷 Leia em Português](./README.pt-BR.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Version: 1.2.0](https://img.shields.io/badge/Version-1.2.0-cyan.svg)](./package.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-emerald.svg)](#)
[![On-Demand Invocation](https://img.shields.io/badge/Trigger-Explicit_Only-amber.svg)](./SKILL.md)
[![5-Skill Ecosystem](https://img.shields.io/badge/Ecosystem-architect_%2B_builder_%2B_visualizer_%2B_refactor_%2B_security-purple.svg)](https://github.com/Leo-Cavalli/repo-visualizer)

**Refactor messy-but-working legacy or AI-generated code without breaking production.**  
`repo-refactor` is a **zero-dependency Open Source Skill** for AI Agents (`disable-model-invocation: true` — triggered **only** when explicitly requested). It turns static audit findings (`repo-visualizer`, `repo-architect`, `repo-security`, or manual tech-debt lists) into **atomic, risk-ordered micro-batches** grounded in **Characterization Tests** (*Michael Feathers*), **Strangler Fig** (*Martin Fowler*), **Blast Radius analysis**, and explicit **Green / Yellow / Red Autonomy Boundaries**.

---

## 💡 Why `repo-refactor`?

Pasting 80 lint/audit warnings into an LLM and saying *"fix everything"* leads to cascading broken imports, silent behavior regressions, and unreviewable diffs.

`repo-refactor` splits refactoring into **deterministic planning (0 LLM tokens)** and **guarded micro-batch execution**:

1. **Immutable Baseline Gate:** requires clean `git status`, isolated `refactor/<scope>` branch, and green `typecheck` + `test` before touching line 1.
2. **4 Risk Waves (`W0` → `W3`):**
   - **`W0` — Hygiene & Semantics:** `@arch` drift/coverage, `.env.example` (zero runtime impact).
   - **`W1` — Containment, Layers & Security (`v1.1.0`):** `.arch-fitness.json` errors, `.arch-security/security-manifest.json` (`P0`/`P1` findings from `repo-security`), scattered `process.env`, Tier 1 Screen → DB violations.
   - **`W2` — Structural Decomposition:** God Files (>300 lines), duplicated logic, UI reuse.
   - **`W3` — Deep OOP Design:** encapsulation (`public` → `private`), high coupling (`outDegree > 8`), Ousterhout Deletion Test.
3. **Characterization Tests First:** if a target file has no automated test coverage, the AI is **forbidden** from refactoring directly — it must first lock current observable behavior with a characterization test.
4. **4-Key Gate per Micro-Batch:** `typecheck` + `test` + `check_arch_rules` + `git diff --stat` after every single batch, with automatic rollback on failure.
5. **Autonomy Matrix:**
   - **🟢 GREEN (Autonomous):** mechanical refactors preserving 100% of public exports with green tests.
   - **🟡 YELLOW (Propose Plan First):** high blast radius (`inDegree >= 8`), missing tests, or Wave 3 OOP redesigns.
   - **🔴 RED (Hard Stop — Human Approval Mandatory):** DB schemas/migrations, public API contracts, dead-code deletion (prevents false positives on dynamic/prop-passed components), or suspected **"bugs disguised as behavior"**.

---

## 🚀 Installation

### Option 1: Via `npx skills` (Recommended)
```bash
npx skills add Leo-Cavalli/repo-refactor
```

### Option 2: Via `git clone`
```bash
# Google Antigravity / Cursor / Windsurf / standard .agents
git clone https://github.com/Leo-Cavalli/repo-refactor.git ~/.agents/skills/repo-refactor

# Gemini CLI
git clone https://github.com/Leo-Cavalli/repo-refactor.git ~/.gemini/skills/repo-refactor
```

---

## 💻 CLI Usage (0 LLM Tokens)

```bash
# Dry-run summary across all waves (no files modified)
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /path/to/repo --dry-run

# Filter by a single Risk Wave (0, 1, 2, or 3)
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /path/to/repo --dry-run --wave 2

# Output a ready-to-paste LLM prompt for one specific micro-batch
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /path/to/repo --dry-run --prompt W3-02

# Opt-in Pre-Commit Diff Walkthrough & Risk Score (1-5) with 0 LLM tokens (v1.2.0)
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /path/to/repo --diff-walkthrough
```

---

## 🤝 The 5-Skill Ecosystem

Works standalone or automatically merges findings from its companion skills:
1. **[`repo-architect`](https://github.com/Leo-Cavalli/repo-architect)** — Preventive Clean Architecture, Deep Modules, `.arch-fitness.json`, `i18n` & `Security by Design`
2. **[`repo-builder`](https://github.com/Leo-Cavalli/repo-builder)** — Write-time `@arch:*` annotations
3. **[`repo-visualizer`](https://github.com/Leo-Cavalli/repo-visualizer)** — Bilingual C4/ERD/UML/arc42 Dashboard + standalone LLM Prompt Builder
4. **`repo-refactor`** — On-demand surgical safe refactoring
5. **[`repo-security`](https://github.com/Leo-Cavalli/repo-security)** — On-demand OWASP/LLM/Supply-Chain auditor (feeds `security-manifest.json` optionally into Wave 1)

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](./LICENSE).
