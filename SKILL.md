---
name: repo-refactor
description: Protocolo cirúrgico de refatoração segura em média e grande escala baseado em Ondas de Risco (W0-W3), Testes de Caracterização (Michael Feathers), Strangler Fig (Martin Fowler), Raio de Explosão (Blast Radius) e Fronteiras de Autonomia (Verde/Amarela/Vermelha). Consome refactor-manifest.json gerado pelo repo-visualizer e/ou auditoria Dual-Axis do repo-architect, sem depender obrigatoriamente de nenhum deles.
disable-model-invocation: true
---

# Repo Refactor — Refatoração Cirúrgica Segura em Média e Grande Escala

Esta skill transforma apontamentos de auditoria estática (`repo-visualizer`, `repo-architect` ou uma lista manual de dívida técnica) em **micro-lotes atômicos e verificáveis**, evitando que a IA quebre código que "estava feio, mas funcionava para o usuário final".

> **Por que `disable-model-invocation: true`?** Refatorações estruturais em massa só devem ocorrer quando o desenvolvedor aciona explicitamente esta skill — nunca de forma oportunista no meio de uma feature comum.

---

## 1. Pré-Voo Obrigatório (Baseline Imutável — Nunca Pular)

Antes de editar **qualquer** linha de código-fonte:
1. **Git Limpo:** Execute `git status --short`. Se houver alterações não commitadas no repositório alvo, **PARE** e peça ao desenvolvedor para commitar ou criar um stash antes de prosseguir.
2. **Branch Isolada:** Crie (ou confirme com o desenvolvedor) uma branch dedicada: `refactor/<escopo>` (ex.: `refactor/wave1-fitness-and-layers`).
3. **Placar Inicial (*Baseline Gate*):** Execute os validadores existentes do projeto (`typecheck`, `test`, `build` e `check_arch_rules.cjs` se disponível). Se já houver testes quebrando no baseline, **PARE** e reporte antes de começar.

---

## 2. Geração do Manifesto Determinístico (0 Tokens de LLM)

Execute o script local da skill para consolidar os apontamentos (cruzando `.arch-visualizer/arch-data.json` + `.arch-visualizer/refactor-manifest.json` + `repo-architect/scripts/check_arch_rules.cjs` + `.arch-security/security-manifest.json` quando presentes):

```bash
node "<diretorio-da-skill>/repo-refactor/scripts/build_refactor_manifest.cjs" "<caminho-do-repositorio>"
```

Opções úteis:
- `--wave 0|1|2|3` — filtra a saída apenas para uma onda específica;
- `--prompt <batchId>` — imprime o prompt pronto de um micro-lote específico (ex.: `--prompt W2-01`);
- `--dry-run` — apenas exibe o plano e o placar de risco sem gravar arquivo;
- `--diff-walkthrough` — (opt-in, 0 tokens) cruza `git status` com `arch-data.json` e exibe resumo pré-commit das camadas tocadas, arquivos sensíveis, Blast Radius máximo e Score de Risco (1–5).

O script classifica cada micro-lote automaticamente em:
- **Onda (`W0`–`W3`)**: ordem crescente de risco arquitetural;
- **Raio de Explosão (`blastRadius`)**: quantidade (`inDegree`) e lista exata de arquivos consumidores (`callers`) vindos do grafo de dependências;
- **Cobertura de Testes (`hasTestCoverage`)**: se existe teste automatizado cobrindo o arquivo alvo;
- **Zona de Autonomia (`GREEN` / `YELLOW` / `RED`)**.

---

## 3. Protocolo das 4 Ondas de Refatoração

Execute sempre da onda de menor risco para a de maior risco (ou apenas a onda solicitada pelo usuário):

| Onda | Foco | Estratégia Principal |
| :--- | :--- | :--- |
| **W0 — Higiene & Semântica** | Drift de `@arch:role`/`@arch:tier`, tags `@arch` faltantes, `.env.example` | Ajuste puramente mecânico; 0 mudança em runtime. |
| **W1 — Contenção & Camadas** | Violações `.arch-fitness.json`, `process.env` espalhado, Tela (Tier 1) chamando DB | Extrair para SSOT / Domain Service (Tier 3) mantendo exatamente o mesmo DTO retornado à Tela. |
| **W2 — Decomposição Estrutural** | God Files (>300 linhas), lógica duplicada, componentes UI duplicados/órfãos | Quebrar em **Deep Modules** (Ousterhout) preservando 100% das assinaturas públicas via re-export temporário (*Strangler Fig*). |
| **W3 — Design Profundo & OOP** | Encapsulamento (`public` -> `private`), alto acoplamento (`outDegree > 8`), Módulos Rasos | Aplicar Inversão de Dependência (DIP) e Teste de Deleção — sempre propondo plano antes. |

---

## 4. Regras de Execução Segura (Feathers + Fowler)

### Regra A — Testes de Caracterização Primeiro (*Characterization Tests*)
Se `hasTestCoverage === false` para um lote de `W1`, `W2` ou `W3`:
1. É **PROIBIDO** refatorar a estrutura interna diretamente.
2. Escreva primeiro um **Teste de Caracterização** (Vitest/Jest/Pytest, via `tdd-guard`) que fixa o comportamento observável atual (entradas -> saídas reais, mesmo que o código interno seja confuso).
3. Rode o teste contra o código antigo e confirme que ele **PASSA**. Só então inicie a refatoração.

### Regra B — *Strangler Fig* & Micro-Lotes Atômicos
- Refatore **1 micro-lote por vez** (nunca 20 arquivos em um único diff).
- Ao dividir um módulo com `inDegree > 0`, mantenha temporariamente os `export` originais delegando para os novos módulos internos; só atualize os consumidores e remova o legado quando o grafo confirmar 0 chamadores antigos.
- **1 micro-lote verde = 1 commit atômico** (ex.: `refactor(W2-01): extrair helpers puros de parser mantendo assinatura pública`) — somente quando o usuário autorizar commits locais.

### Regra C — Portão de 4 Chaves após CADA Micro-Lote
Após finalizar cada micro-lote, valide obrigatoriamente:
1. `typecheck` (0 erros);
2. `test` (100% dos testes passando, incluindo os novos testes de caracterização);
3. `check_arch_rules.cjs` (redução real ou manutenção limpa dos apontamentos, sem introduzir regressões);
4. Revisão do `git diff --stat` (confirmar que nenhum arquivo fora do escopo do lote foi alterado).

Se o portão falhar após **2 tentativas** de correção, reverta apenas o micro-lote atual (`git checkout -- <arquivos-do-lote>`), marque o lote como **`BLOCKED`** e reporte a causa ao desenvolvedor.

---

## 5. Matriz de Autonomia (Quando Executar vs. Quando PARAR)

### Zona Verde (`GREEN`) — Execução Autônoma (após Baseline aprovado)
- Corrigir drift de `@arch:role`, `@arch:tier` ou `@arch:external`;
- Documentar variável faltante em `.env.example` ou centralizar `process.env` no módulo `env` existente;
- Extrair funções puras ou subcomponentes de um God File (>300 linhas) **preservando 100% dos exports** e com testes passando;
- Mover query direta de Tela (Tier 1) para um Domain Service (Tier 3) mantendo contrato de retorno idêntico.

### Zona Amarela (`YELLOW`) — Propor Plano Curto e Aguardar "OK"
- Qualquer módulo com **alto raio de explosão** (`inDegree >= 8`);
- Arquivos sem cobertura de teste prévia (apresentar quais Testes de Caracterização serão criados antes);
- Refatorações de Onda 3 (encapsulamento OOP, Teste de Deleção ou quebra de acoplamento);
- Unificação de 2+ componentes UI similares com variações de `props`.

### Zona Vermelha (`RED`) — Bloqueio Obrigatório (NUNCA Executar Sozinha)
**PARE imediatamente e pergunte ao desenvolvedor** sempre que encontrar:
1. **Mudança de Banco ou Contrato Público:** alterações em schemas SQL/Drizzle/Prisma, migrations, rotas HTTP/URLs ou payloads JSON consumidos externamente.
2. **"Bug Disfarçado de Comportamento" (Ambiguidade Semântica):** ao escrever um Teste de Caracterização, você percebe que o código atual parece conter um bug (ex.: arredondamento suspeito ou regra contraditória). **NUNCA corrija silenciosamente durante um refactor!** Pergunte: *"Devo preservar este comportamento atual ou corrigir a regra de negócio?"*
3. **Deleção de Código Aparentemente Morto:** componentes ou funções marcados como "sem uso" pela análise estática podem ser carregados dinamicamente, via webhooks, cron ou serem base de uma tela futura.
4. **Decisões de ADR (Trade-offs Arquiteturais):** instalar/remover bibliotecas externas ou escolher entre abstrações concorrentes de domínio.

---

## 6. Relatório Final de Entrega
Ao concluir a sessão de refatoração, apresente:
- **Placar Antes vs. Depois:** erros/avisos de Eixo 1, Eixo 2 e testes (`passando/total`);
- **Lotes Concluídos (`DONE`)**, **Lotes Bloqueados (`BLOCKED`)** e **Pendências de Decisão Humana (`RED`)**;
- **Lembrete de Sincronização:** rode `repo-visualizer` (`analyze_repo.cjs`) ao final para atualizar o grafo e os diagramas C4/DER/UML.
