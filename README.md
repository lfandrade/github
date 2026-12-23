# GitHub & GitHub Actions Lab

Guia prático e projeto de laboratório para estudar **GitHub** e **GitHub Actions** (CI/CD), desenvolvido no **Google Antigravity** com deploy contínuo via SSH em uma **VPS Linux**.

---

## Visão Geral do Projeto

```text
.
├── .github/workflows/
│   ├── 01-hello-triggers.yml      # Lab 01: triggers manuais, inputs, contextos e step summary
│   ├── 02-ci.yml                  # Lab 02: CI automático, matrix, concurrency e artifacts
│   ├── _reusable-check.yml        # Workflow reutilizável (workflow_call)
│   ├── 03-pipeline-avancado.yml   # Lab 03: needs, outputs entre jobs, reusable e condicionais
│   └── 04-deploy-vps.yml          # Lab 04: CD na VPS via SSH + rsync, Environments e Secrets
├── docs/
│   └── vps-setup.md               # Passo a passo de preparo da VPS Linux e Secrets
├── src/
│   ├── app.js                     # API HTTP leve (/, /health, /info)
│   └── server.js                  # Entrypoint do servidor Node.js
├── test/
│   └── app.test.js                # Testes automatizados com node:test
└── package.json                   # Scripts start, check, test e test:tap
```

---

## Etapa 0 — Criar o Repositório e Configurar no Google Antigravity

### 0.1. Criar o repositório no GitHub
- **Pela Web**: acesse [github.com/new](https://github.com/new), escolha o nome do repositório (ex: `github`), marque como **Public** (minutos gratuitos ilimitados no GitHub Actions para estudos) e crie vazio (sem README/gitignore).
- **Ou via CLI (`gh`)**:
  ```bash
  gh auth status
  gh repo create lfandrade/github --public --source=. --remote=origin --push
  ```

### 0.2. Abrir o workspace no Google Antigravity e conectar ao GitHub
1. Abra a pasta do projeto no Google Antigravity (ex: `c:\Users\luisf\estudos\github`).
2. Inicialize o Git local e conecte ao repositório remoto:
   ```bash
   git init -b main
   git remote add origin git@github.com:lfandrade/github.git
   git remote -v
   ```
3. Valide a aplicação localmente antes do primeiro push:
   ```bash
   npm run check   # valida sintaxe JS
   npm test        # roda os 4 testes nativos (node:test)
   npm start       # opcional: sobe a API em http://localhost:3000
   ```
4. Faça o primeiro commit e push:
   ```bash
   git add .
   git commit -m "feat: initial github actions study lab"
   git push -u origin main
   ```

---

## Etapa 1 — Lab 01: Fundamentos, Triggers e Contextos

**Arquivo:** `.github/workflows/01-hello-triggers.yml`

### Conceitos praticados
- Anatomia básica de um workflow: `name`, `on`, `permissions`, `jobs`, `runs-on`, `steps`.
- Disparo manual (`workflow_dispatch`) com `inputs` tipados (`choice`, `string`, `boolean`).
- Contextos nativos do GitHub (`github.repository`, `github.ref`, `github.sha`, `github.actor`, `runner.os`).
- Passagem de dados entre steps usando `$GITHUB_OUTPUT` e `$GITHUB_ENV`.
- Geração de relatório visual em Markdown na aba Actions usando `$GITHUB_STEP_SUMMARY`.
- Falha controlada e anotações de erro (`::error::`).

### Como executar
```bash
# 1. Execução bem-sucedida com inputs customizados
gh workflow run 01-hello-triggers.yml -f ambiente=staging -f mensagem="Estudando Actions"

# 2. Acompanhar ao vivo no terminal
gh run watch

# 3. Testar uma falha proposital e inspecionar o log de erro
gh workflow run 01-hello-triggers.yml -f ambiente=dev -f simular_erro=true
gh run list --workflow=01-hello-triggers.yml --limit 3
gh run view <RUN_ID> --log-failed
```

### O que observar no GitHub
- Abra **Actions > Lab 01** na web e confira a tabela renderizada automaticamente no **Summary** da execução.

---

## Etapa 2 — Lab 02: Integração Contínua (CI), Matrix, Concurrency e Artifacts

**Arquivo:** `.github/workflows/02-ci.yml`

### Conceitos praticados
- Triggers automáticos em `push` (`main`, `feat/**`, `fix/**`) e `pull_request` (`main`).
- `paths-ignore` para não desperdiçar runs quando apenas arquivos `.md` ou `docs/**` mudam.
- `concurrency` com `cancel-in-progress: true` para cancelar builds obsoletos na mesma branch/PR.
- `strategy.matrix` rodando os testes em paralelo no **Node 20** e **Node 22** (`fail-fast: false`).
- Exportação de relatório de testes (formato TAP) como **Artifact** (`actions/upload-artifact@v4`).

### Exercício prático (simulando fluxo real de PR)
1. Crie uma branch de feature:
   ```bash
   git checkout -b feat/teste-ci
   ```
2. Altere um assert em `test/app.test.js` para falhar de propósito (ex: mudar `200` para `500`), faça commit e push:
   ```bash
   git add test/app.test.js
   git commit -m "test: simular falha no CI"
   git push -u origin feat/teste-ci
   ```
3. Abra uma Pull Request via CLI:
   ```bash
   gh pr create --fill
   ```
4. Observe o CI falhando na PR nas duas versões da matrix.
5. Corrija o teste, faça novo commit + push e veja o CI ficar verde.
6. *(Opcional — Concurrency)*: faça dois commits seguidos rápidos na branch e veja o GitHub cancelar automaticamente a execução anterior.
7. *(Opcional — Branch Protection)*: em **Settings > Branches > Add branch ruleset** no GitHub, ative **Require status checks to pass** exigindo os jobs `Check & Test (Node 20)` e `Check & Test (Node 22)` antes do merge na `main`.

---

## Etapa 3 — Lab 03: Pipeline Avançado (Needs, Outputs e Reusable Workflows)

**Arquivos:** `.github/workflows/03-pipeline-avancado.yml` e `.github/workflows/_reusable-check.yml`

### Conceitos praticados
- **Reusable Workflows** (`on: workflow_call`): centralizar lógica de validação/build para reaproveitar em múltiplos workflows.
- Grafo de dependências entre jobs (`needs: quality-gate` e `needs: [quality-gate, package]`).
- Compartilhamento de valores entre jobs (`outputs` no job + consumo via `needs.<job>.outputs.<chave>`).
- Empacotamento de release (`dist/`) e upload como Artifact versionado.
- Condicionais de execução (`if: always()`) para publicar o resumo final mesmo em caso de erro.

### Como executar
```bash
gh workflow run 03-pipeline-avancado.yml -f node_version=22
gh run watch
```

### O que observar no GitHub
- No grafo visual da execução na aba **Actions**, veja o encadeamento `1. Quality Gate` → `2. Empacotar Release` → `3. Resumo Final do Pipeline`.
- Baixe o artifact `release-v1.0.0-<commit>` gerado pelo job 2.

---

## Etapa 4 — Lab 04: Deploy Contínuo (CD) na VPS via SSH

**Arquivo:** `.github/workflows/04-deploy-vps.yml`
**Guia detalhado da VPS:** [docs/vps-setup.md](docs/vps-setup.md)

### Conceitos praticados
- Reuso do `_reusable-check.yml` como Quality Gate obrigatório antes do deploy.
- **GitHub Environments** (`environment: production`): isolamento de secrets e suporte a aprovação manual (**Required reviewers**).
- Diferença entre **Secrets** (dados sensíveis mascarados nos logs) e **Variables** (configurações não sensíveis como porta ou comando de restart).
- Conexão SSH segura com chave dedicada `ed25519`, sincronização via `rsync`, injeção de `.env` de release (`APP_COMMIT`, `DEPLOYED_AT`), reinício do serviço (`systemd` ou `pm2`) e **smoke test** (`curl /health` e `curl /info`).

### Passo a passo
1. **Teste em modo simulação (sem VPS configurada ainda)**:
   ```bash
   gh workflow run 04-deploy-vps.yml -f dry_run=true
   gh run watch
   ```
2. **Prepare a VPS e cadastre os Secrets** seguindo [docs/vps-setup.md](docs/vps-setup.md):
   - Gere a chave SSH `ed25519` exclusiva de deploy.
   - Configure o diretório `/var/www/github-actions-lab` e o serviço `systemd` (ou `pm2`) na VPS.
   - Cadastre `VPS_HOST`, `VPS_USER`, `VPS_APP_DIR`, `VPS_PORT` e `VPS_SSH_KEY` no Environment `production`.
3. **(Opcional) Teste aprovação manual**:
   - No GitHub, vá em **Settings > Environments > production**, ative **Required reviewers** e adicione seu usuário.
4. **Dispare o deploy real**:
   ```bash
   gh workflow run 04-deploy-vps.yml -f dry_run=false
   gh run watch
   ```
5. **Ativar CD automático no push para `main`**:
   - Quando estiver confiante, descomente o bloco `push:` em `.github/workflows/04-deploy-vps.yml`.

---

## Cheatsheet Rápido do GitHub CLI (`gh`)

```bash
# Workflows
gh workflow list                                  # listar todos os workflows
gh workflow view 02-ci.yml --yaml                 # inspecionar YAML do workflow
gh workflow run <arquivo.yml> -f chave=valor      # disparar workflow manual

# Execuções (Runs)
gh run list --limit 10                            # listar últimas execuções
gh run watch                                      # acompanhar run ao vivo
gh run view <RUN_ID>                              # detalhes dos jobs
gh run view <RUN_ID> --log-failed                 # ver apenas logs que falharam
gh run rerun <RUN_ID> --failed                    # reexecutar apenas jobs que falharam

# Pull Requests e Secrets
gh pr create --fill                               # criar PR da branch atual
gh pr checks --watch                              # acompanhar checks da PR
gh secret list --env production                   # listar secrets do environment
gh variable list --env production                 # listar variables do environment
```
