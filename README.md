# GitHub & GitHub Actions Lab

Repositório de laboratório prático para dominar **GitHub** e **GitHub Actions** (CI/CD), rodando localmente via **Google Antigravity** e com deploy contínuo via SSH em uma **VPS Linux**.

---

## Mapa da Trilha de Estudos

| Lab | Workflow | O que você pratica |
| :--- | :--- | :--- |
| **Lab 01** | `.github/workflows/01-hello-triggers.yml` | `workflow_dispatch`, `inputs` tipados, contextos (`github.*`, `runner.*`), `GITHUB_OUTPUT`, `GITHUB_ENV`, `GITHUB_STEP_SUMMARY` e falhas controladas |
| **Lab 02** | `.github/workflows/02-ci.yml` | CI automático em `push`/`pull_request`, `paths-ignore`, `concurrency`, `strategy.matrix` (Node 20 e 22) e `upload-artifact` |
| **Lab 03** | `.github/workflows/03-pipeline-avancado.yml` + `_reusable-check.yml` | Reusable Workflows (`workflow_call`), dependências entre jobs (`needs`), outputs entre jobs e condicionais (`if: always()`) |
| **Lab 04** | `.github/workflows/04-deploy-vps.yml` | Deploy Contínuo (CD) via SSH + `rsync` na VPS, GitHub Environments (`production`), Secrets vs Variables e smoke test pós-deploy |

---

## Rodando a Aplicação Localmente

```bash
# Validar sintaxe
npm run check

# Rodar testes automatizados (node:test nativo)
npm test

# Subir servidor local em http://localhost:3000
npm start
```

Endpoints disponíveis:
- `GET /` — informações básicas da API
- `GET /health` — healthcheck usado no smoke test da VPS
- `GET /info` — versão, Node, ambiente (`APP_ENV`), commit (`APP_COMMIT`) e data de deploy (`DEPLOYED_AT`)

---

## Comandos Essenciais do GitHub CLI (`gh`) no Terminal

Como você já tem o `gh` autenticado, dá para operar quase tudo direto pelo terminal do Antigravity sem sair do fluxo:

```bash
# Listar workflows do repositório
gh workflow list

# Disparar o Lab 01 manualmente com inputs
gh workflow run 01-hello-triggers.yml -f ambiente=staging -f mensagem="Teste via CLI"

# Disparar o Lab 01 simulando falha proposital
gh workflow run 01-hello-triggers.yml -f ambiente=dev -f simular_erro=true

# Disparar o Lab 03 (Reusable Workflow + Pipeline)
gh workflow run 03-pipeline-avancado.yml -f node_version=22

# Disparar o Lab 04 em modo Dry Run (antes de configurar a VPS)
gh workflow run 04-deploy-vps.yml -f dry_run=true

# Listar execuções recentes
gh run list --limit 10

# Acompanhar uma execução ao vivo no terminal
gh run watch

# Ver apenas logs de falha de uma execução específica
gh run view <RUN_ID> --log-failed
```

---

## Exercícios Práticos Sugeridos

1. **Testar Pull Request + CI bloqueando erro**:
   - Crie uma branch: `git checkout -b feat/teste-ci`
   - Quebre propositalmente um teste em `test/app.test.js`, faça commit e push.
   - Abra uma PR com `gh pr create --fill` e observe o **Lab 02** falhando nos dois runners da matrix (Node 20 e 22).
   - Em `Settings > Branches > Add branch ruleset` (na web do GitHub), exija que o status check do CI passe antes do merge na `main`.
2. **Testar `concurrency`**:
   - Faça dois commits seguidos rápidos na mesma branch de PR e veja o GitHub cancelar automaticamente a execução anterior.
3. **Inspecionar Artifacts**:
   - Na aba **Actions**, abra uma execução do **Lab 02** ou **Lab 03** e baixe o artifact gerado (`test-report-node-*` ou `release-v*`).
4. **Ativar CD real na VPS**:
   - Siga o guia em [docs/vps-setup.md](docs/vps-setup.md) para configurar a chave SSH, o serviço na VPS e os Secrets no GitHub.
   - Configure uma regra de **Required reviewers** no Environment `production` (`Settings > Environments > production`) para experimentar aprovação manual antes do deploy.
