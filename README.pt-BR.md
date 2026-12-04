# 🔧 Repo Refactor — Refatoração Cirúrgica Segura para Projetos Médios e Grandes (`repo-refactor` v1.2.1)

> [🇺🇸 Read in English](./README.md) | 🇧🇷 **Português (BR)**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Version: 1.2.1](https://img.shields.io/badge/Version-1.2.1-cyan.svg)](./package.json)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-emerald.svg)](#)
[![Sob Demanda](https://img.shields.io/badge/Trigger-Sob_Demanda-amber.svg)](./SKILL.md)
[![Ecossistema 5 Skills](https://img.shields.io/badge/Ecosystem-architect_%2B_builder_%2B_visualizer_%2B_refactor_%2B_security-purple.svg)](https://github.com/Leo-Cavalli/repo-visualizer)

**Refatore código legado ou gerado por IA que "estava feio, mas funcionava" sem quebrar o produto para o usuário final.**  
O `repo-refactor` é uma **Skill Open Source sem dependências externas** para Agentes de IA (estritamente sob demanda — carregada **apenas** quando solicitada explicitamente no chat). Ele converte apontamentos de auditoria (`repo-visualizer`, `repo-architect`, `repo-security` ou dívida técnica manual) em **micro-lotes atômicos ordenados por risco**, baseados em **Testes de Caracterização** (*Michael Feathers*), **Strangler Fig** (*Martin Fowler*), **Raio de Explosão (*Blast Radius*)** e **Fronteiras de Autonomia (Verde / Amarela / Vermelha)**.

---

## 💡 Por que usar o `repo-refactor`?

Colar 80 avisos no chat de um LLM e pedir *"corrija tudo"* gera imports quebrados em cascata, regressões silenciosas e diffs impossíveis de revisar.

O `repo-refactor` separa **planejamento determinístico (0 tokens de LLM)** da **execução em micro-lotes protegidos**:

1. **Pré-Voo (*Baseline Imutável*):** exige `git status` limpo, branch isolada (`refactor/<escopo>`) e `typecheck` + `test` verdes antes da primeira linha.
2. **4 Ondas de Risco (`W0` → `W3`):**
   - **`W0` — Higiene & Semântica:** drift/cobertura `@arch`, `.env.example` (zero impacto em runtime).
   - **`W1` — Contenção, Camadas & Segurança (`v1.1.0`):** erros de `.arch-fitness.json`, achados `P0`/`P1` de `.arch-security/security-manifest.json` (`repo-security`), `process.env` espalhado e Tela (Tier 1) acessando banco direto.
   - **`W2` — Decomposição Estrutural:** *God Files* (>300 linhas), lógica duplicada, reuso UI.
   - **`W3` — Design Profundo (OOP):** encapsulamento (`public` → `private`), alto acoplamento (`outDegree > 8`), Teste de Deleção de Ousterhout.
3. **Testes de Caracterização Primeiro:** se o arquivo alvo não possui cobertura de teste, a IA é **proibida** de refatorar direto — primeiro congela o comportamento atual em um teste automatizado.
4. **Portão de 4 Chaves por Micro-Lote:** `typecheck` + `test` + `check_arch_rules` + `git diff --stat` após cada lote, com rollback automático se falhar.
5. **Matriz de Autonomia:**
   - **🟢 Verde (Autônoma):** refatorações mecânicas preservando 100% dos exports com testes verdes.
   - **🟡 Amarela (Propor Plano Antes):** alto raio de explosão (`inDegree >= 8`), falta de testes ou Onda 3.
   - **🔴 Vermelha (Bloqueio Obrigatório):** schemas/migrations, contratos públicos de API, deleção de código "sem uso" (evita falsos positivos em componentes dinâmicos) ou **"bugs disfarçados de comportamento"**.

---

## 🚀 Como Instalar

```bash
# Via npx skills (Recomendado)
npx skills add Leo-Cavalli/repo-refactor

# Ou via git clone
git clone https://github.com/Leo-Cavalli/repo-refactor.git ~/.agents/skills/repo-refactor
```

---

## 💻 Uso via CLI (0 Tokens de LLM)

```bash
# Simulação (--dry-run) em todas as ondas sem alterar arquivos
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /caminho/do/repo --dry-run

# Filtrar por uma única Onda (0, 1, 2 ou 3)
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /caminho/do/repo --dry-run --wave 2

# Gerar prompt pronto de um micro-lote específico
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /caminho/do/repo --dry-run --prompt W3-02

# Walkthrough Pré-Commit + Score de Risco (1-5) com 0 tokens de LLM (opt-in — v1.2.0)
node ~/.agents/skills/repo-refactor/scripts/build_refactor_manifest.cjs /caminho/do/repo --diff-walkthrough
```

---

## 🤝 Ecossistema de 5 Skills

Funciona standalone ou integra automaticamente com:
1. **[`repo-architect`](https://github.com/Leo-Cavalli/repo-architect)** — Prevenção, Deep Modules, `.arch-fitness.json`, `i18n` & `Security by Design`
2. **[`repo-builder`](https://github.com/Leo-Cavalli/repo-builder)** — Anotações Write-Time `@arch:*`
3. **[`repo-visualizer`](https://github.com/Leo-Cavalli/repo-visualizer)** — Dashboard Bilíngue C4/DER/UML/arc42 + Gerador Standalone de Prompt LLM
4. **`repo-refactor`** — Refatoração cirúrgica segura sob demanda
5. **[`repo-security`](https://github.com/Leo-Cavalli/repo-security)** — Auditor OWASP/LLM/Supply-Chain sob demanda (envia `security-manifest.json` opcionalmente para a Onda 1)

---

## 📄 Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](./LICENSE).
