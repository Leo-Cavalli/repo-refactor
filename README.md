# Repo Refactor (`repo-refactor`)

> **Safe, Surgical Refactoring Protocol for Medium-to-Large Codebases** — powered by Risk Waves (`W0`–`W3`), Blast Radius analysis, Characterization Tests (*Michael Feathers*), Strangler Fig (*Martin Fowler*), and explicit **Green / Yellow / Red Autonomy Boundaries**.

---

## Why `repo-refactor`?

Asking an AI agent to *"fix all 80 warnings in this repo"* causes cascading import failures, broken edge cases in working legacy code, and massive unreviewable diffs.

`repo-refactor` separates **deterministic planning (0 LLM tokens)** from **atomic micro-batch execution**:

1. **Immutable Baseline:** requires clean `git status`, isolated `refactor/<scope>` branch, and green `typecheck` + `test` before touching line 1.
2. **Risk Waves (`W0` → `W3`):**
   - `W0` — Hygiene & `@arch` metadata / `.env.example` (zero runtime impact)
   - `W1` — Containment, Layer Violations (C3) & `.arch-fitness.json` Fitness Rules
   - `W2` — Structural Decomposition (God Files >300 lines, duplication, UI reuse)
   - `W3` — Deep OOP Design (encapsulation, high coupling `outDegree > 8`, Ousterhout Deletion Test)
3. **Characterization Tests First:** if a target file has no automated test coverage, the AI **must** lock current observable behavior with a characterization test before editing internal structure.
4. **Autonomy Matrix:**
   - **GREEN (Autonomous):** mechanical refactors preserving 100% of public exports with green tests.
   - **YELLOW (Propose Plan First):** high blast radius (`inDegree >= 8`), missing tests, or Wave 3 OOP changes.
   - **RED (Hard Stop — Human Approval Required):** DB schemas/migrations, public API contract changes, dead-code deletion (dynamic/webhook false positives), or suspected "bugs disguised as behavior".

---

## Quick Start

```bash
# Dry-run summary (0 LLM tokens, no files modified)
node ./scripts/build_refactor_manifest.cjs /path/to/repo --dry-run

# Filter by wave
node ./scripts/build_refactor_manifest.cjs /path/to/repo --dry-run --wave 2

# Generate a ready-to-paste LLM prompt for a specific micro-batch
node ./scripts/build_refactor_manifest.cjs /path/to/repo --dry-run --prompt W2-01
```

---

## Works Standalone or with the Full 4-Skill Ecosystem
- **`repo-architect`** — Preventive Clean Architecture, Deep Modules & `.arch-fitness.json`
- **`repo-builder`** — Lightweight write-time `@arch:*` annotations
- **`repo-visualizer`** — Interactive C4/DER/UML/arc42 Dashboard + standalone LLM Prompt Builder
- **`repo-refactor`** — On-demand surgical refactoring (`disable-model-invocation: true`)
