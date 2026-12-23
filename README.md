# GitHub & GitHub Actions Lab

Guia prático e projeto de laboratório para estudar **GitHub** e **GitHub Actions** (CI/CD), desenvolvido no **Google Antigravity** com deploy contínuo via SSH em uma **VPS Linux**.

---

## Fundamentos: GitHub Actions

### O que é o GitHub Actions?
O **GitHub Actions** é a plataforma nativa de automação e **CI/CD** (Integração Contínua e Entrega/Deploy Contínuo) do GitHub. Ele permite definir pipelines em arquivos YAML dentro de `.github/workflows/` que reagem a **eventos** do repositório (`push`, `pull_request`, criação de `tag`, abertura de `issue`, agendamentos `cron` ou disparo manual) e executam **jobs** em máquinas virtuais efêmeras (**runners** hospedados pelo GitHub ou **self-hosted** na sua própria VPS).

> Documentação oficial: [Understanding GitHub Actions](https://docs.github.com/en/actions/about-github-actions/understanding-github-actions)

### O que NÃO é o GitHub Actions?
- **Não é hospedagem (hosting) de aplicações**: os runners são máquinas temporárias criadas para rodar um job e destruídas ao final — não servem para manter um servidor web ou bot rodando 24/7.
- **Não é armazenamento permanente de arquivos**: Artifacts e Caches têm prazo de retenção (padrão até 90 dias para artifacts e 7 dias sem uso para cache) e não substituem um Object Storage (S3, R2) ou banco de dados.
- **Não é um agendador de precisão absoluta**: o trigger `schedule` (cron) pode sofrer atrasos de vários minutos em horários de pico (especialmente em horas cheias como `00:00 UTC`).
- **Não substitui observabilidade/APM**: serve para validar e publicar código, não para monitorar métricas de produção em tempo real.

### Para que serve?
- **Integração Contínua (CI)**: rodar testes automatizados, lint, checagem de tipos e análise de segurança (SAST/dependências) a cada commit ou Pull Request.
- **Entrega e Deploy Contínuo (CD)**: compilar projetos, gerar imagens Docker (ex: GHCR), publicar pacotes e fazer deploy automático em VPS ou nuvem com aprovação por **Environments**.
- **Automação de fluxo do repositório**: rotular PRs/Issues, comentar resultados de build na PR, gerar Releases e changelogs a partir de tags.
- **Tarefas periódicas leves**: auditorias semanais de segurança (`npm audit`), verificação de links quebrados ou checagens de saúde agendadas.

### Para que NÃO serve?
- **Rodar processos contínuos (daemons, APIs, filas permanentes)** — existe limite máximo de execução por job (até 6 horas em runners hospedados pelo GitHub).
- **Processamento pesado de Big Data / treinamento de ML longo** em runners padrão — há limites de CPU, RAM, disco e tempo por workflow.
- **Substituir cron crítico de produção** que precisa rodar exatamente no segundo agendado.
- **Executar código não confiável com acesso a Secrets** (ex: cuidado ao usar `pull_request_target` em repositórios públicos com PRs de terceiros).

> Referências oficiais: [Usage limits, billing, and administration](https://docs.github.com/en/actions/administering-github-actions/usage-limits-billing-and-administration) · [Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)

### Exemplos Práticos de Uso

1. **Validação automática em Pull Requests (CI)**
   Sempre que alguém abre ou atualiza uma PR para a `main`, o Actions sobe um runner limpo, instala dependências, roda lint e testes em múltiplas versões da linguagem (como no **Lab 02** deste repo) e bloqueia o merge se algo quebrar.
2. **Deploy contínuo em VPS ou Cloud (CD)**
   Ao fazer merge na `main` (ou disparar manualmente com aprovação no Environment `production`), o Actions valida o código, sincroniza os arquivos na VPS via SSH/`rsync` (como no **Lab 04**), reinicia o serviço e faz um `curl /health` para confirmar que o deploy subiu saudável.
3. **Rotinas agendadas (`schedule` / cron)**
   Todo domingo às 03:00 UTC, um workflow roda `npm audit` ou verifica se links externos da documentação estão quebrados e abre automaticamente uma Issue no repositório se encontrar algum problema.
4. **Automação de Releases e Pacotes**
   Ao enviar uma tag Git como `v1.2.0` (`git push origin v1.2.0`), o Actions gera o build de produção, publica uma imagem Docker no GitHub Container Registry (`ghcr.io`) e cria a **GitHub Release** com notas de versão automaticamente.

### Referências da Documentação Oficial
- [Understanding GitHub Actions](https://docs.github.com/en/actions/about-github-actions/understanding-github-actions) — visão geral dos conceitos (Workflows, Events, Jobs, Steps, Runners).
- [Workflow syntax for GitHub Actions](https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions) — referência completa das chaves YAML (`on`, `jobs`, `needs`, `strategy`, `concurrency`, `permissions`).
- [Events that trigger workflows](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows) — todos os gatilhos disponíveis (`push`, `pull_request`, `workflow_dispatch`, `workflow_call`, `schedule`).
- [Contexts](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/accessing-contextual-information-about-workflow-runs) — variáveis `${{ github.* }}`, `${{ secrets.* }}`, `${{ vars.* }}`, `${{ needs.* }}`.
- [Deployments and environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment) — aprovação manual, proteção de branches e secrets por ambiente.

---

## Estrutura Básica de um Workflow

Todo workflow fica em `.github/workflows/<nome>.yml` (ou `.yaml`). Abaixo está a anatomia comentada dos elementos essenciais:

```yaml
# 1. Nome exibido na aba Actions do GitHub
name: "Exemplo de Workflow"

# 2. Triggers (eventos que disparam o workflow)
on:
  push:
    branches: ["main"]
  pull_request:
    branches: ["main"]
  workflow_dispatch: # permite disparo manual na UI ou via `gh workflow run`

# 3. Permissões do GITHUB_TOKEN (boa prática: menor privilégio)
permissions:
  contents: read

# 4. Variáveis de ambiente globais (visíveis em todos os jobs)
env:
  NODE_ENV: test

# 5. Controle de concorrência (opcional: cancela execuções antigas na mesma branch/PR)
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

# 6. Jobs (executam em paralelo por padrão, cada um em um runner limpo)
jobs:
  build-e-test:
    name: "Validar aplicação"
    runs-on: ubuntu-latest   # runner hospedado (ubuntu-latest, windows-latest, macos-latest ou self-hosted)
    timeout-minutes: 15      # boa prática para evitar jobs travados

    # 7. Steps (executam em sequência dentro do mesmo runner)
    steps:
      - name: "Baixar código do repositório"
        uses: actions/checkout@v4          # `uses` executa uma Action pronta (Marketplace/repositório)

      - name: "Configurar Node.js"
        uses: actions/setup-node@v4
        with:                              # `with` passa parâmetros para a Action
          node-version: "22"

      - name: "Rodar testes"
        id: testes                         # `id` permite referenciar outputs deste step depois
        if: ${{ always() }}                # `if` controla quando o step executa
        run: |                             # `run` executa comandos diretos no shell do runner
          npm run check
          npm test

  deploy:
    name: "Deploy após CI"
    needs: build-e-test                    # `needs` cria dependência: só roda se `build-e-test` passar
    if: github.ref == 'refs/heads/main'    # só roda na branch main
    runs-on: ubuntu-latest
    environment: production                # vincula ao Environment (secrets e aprovação manual)
    steps:
      - name: "Exemplo de deploy"
        run: echo "Deploy liberado para o commit ${{ github.sha }}"
```

> **Resumo mental da hierarquia:** `Workflow` → `Events (on)` → `Jobs` (paralelos por padrão, encadeados com `needs`) → `Steps` (sequenciais, usando `uses` para Actions ou `run` para shell).

---

## Triggers (Eventos que Disparam Workflows)

### Exemplos Práticos dos Triggers Mais Usados

```yaml
on:
  # 1. Push com filtros de branch, tag ou caminhos de arquivo
  push:
    branches: ["main", "release/**"]
    tags: ["v*"]               # ex: v1.0.0
    paths-ignore: ["**.md", "docs/**"]

  # 2. Pull Request filtrando tipos de atividade
  pull_request:
    branches: ["main"]
    types: [opened, synchronize, reopened, ready_for_review]

  # 3. Disparo manual (botão "Run workflow" ou `gh workflow run`)
  workflow_dispatch:
    inputs:
      ambiente:
        type: choice
        options: [dev, staging, production]
        default: dev

  # 4. Agendamento periódico (sintaxe cron em UTC)
  schedule:
    - cron: "0 3 * * 0"        # todo domingo às 03:00 UTC

  # 5. Workflow reutilizável (chamado por outro workflow via `uses:`)
  workflow_call:
    inputs:
      node-version:
        type: string
        default: "22"

  # 6. Encadeado ao término de outro workflow
  workflow_run:
    workflows: ["Lab 02 - CI (Matrix, Concurrency e Artifacts)"]
    types: [completed]

  # 7. Ao publicar uma Release no GitHub
  release:
    types: [published]

  # 8. Evento externo disparado via API REST do GitHub (webhook customizado)
  repository_dispatch:
    types: [deploy-solicitado, atualizar-dados]
```

### Catálogo Completo de Eventos Possíveis no GitHub Actions

A lista abaixo agrupa **todos os eventos suportados** em `on:` (referência oficial: [Events that trigger workflows](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows)):

| Categoria | Eventos (`on:`) | Quando dispara |
| :--- | :--- | :--- |
| **Código, Branches e Tags** | `push`, `create`, `delete`, `fork`, `gollum`, `public`, `watch`, `branch_protection_rule` | Commits enviados, criação/remoção de branch ou tag, fork, edição de wiki (`gollum`), repo tornado público, estrela (`watch`), mudança em regra de proteção |
| **Pull Requests** | `pull_request`, `pull_request_target`, `pull_request_review`, `pull_request_review_comment`, `merge_group` | Abertura/atualização/merge de PR, PR de fork rodando no contexto da base (`pull_request_target`), reviews, comentários em diff e fila de merge (`merge_group`) |
| **Issues e Discussões** | `issues`, `issue_comment`, `commit_comment`, `label`, `milestone`, `discussion`, `discussion_comment` | Abertura/edição/fechamento de issues, comentários em issues/PRs/commits, gerenciamento de labels, milestones e Discussions |
| **Releases, Pacotes e Pages** | `release`, `registry_package`, `page_build` | Publicação/edição de GitHub Release, publicação no GitHub Packages, build do GitHub Pages |
| **Manuais, Agendados e Encadeados** | `workflow_dispatch`, `schedule`, `workflow_call`, `workflow_run` | Execução manual, cron em UTC, chamada de workflow reutilizável, conclusão/solicitação de outro workflow |
| **Deployments, Checks e Status** | `deployment`, `deployment_status`, `check_run`, `check_suite`, `status` | Criação ou mudança de status de deployment, execução de checks externos e status de commit |
| **Externos / API / Projetos** | `repository_dispatch`, `project`, `project_card`, `project_column` | Evento customizado enviado via API do GitHub (`POST /repos/{owner}/{repo}/dispatches`) e eventos de Projects (clássico) |

> **Dica de segurança:** em repositórios públicos, prefira `pull_request` em vez de `pull_request_target` sempre que executar código vindo de PRs de terceiros, pois `pull_request_target` roda com permissão de escrita e acesso aos Secrets da branch base.

---

## Runners: GitHub-hosted vs Self-hosted (Sua VPS)

Um **Runner** é o servidor que executa os `jobs` de um workflow. Você pode escolher entre os runners gerenciados pelo GitHub ou registrar a sua própria máquina/VPS como runner.

### Exemplo de configuração no YAML

```yaml
jobs:
  # 1. Runner do GitHub (VM efêmera gerenciada pelo GitHub)
  ci-no-github:
    runs-on: ubuntu-latest # também existem: windows-latest, macos-latest

  # 2. Seu próprio Runner (ex: sua VPS Linux registrada com a label `vps`)
  deploy-na-minha-vps:
    runs-on: [self-hosted, linux, vps]
```

### Comparativo: Vantagens e Cuidados

| Critério | GitHub-hosted Runner (`ubuntu-latest`) | Self-hosted Runner (Sua VPS) |
| :--- | :--- | :--- |
| **Custo / Minutos** | Grátis e ilimitado em repos públicos; cota mensal (2.000 min/mês no plano Free) em repos privados | **Não consome minutos do GitHub** (você usa o hardware que já paga na VPS) |
| **Isolamento / Limpeza** | VM **100% limpa** a cada job e destruída ao final | Ambiente **persistente** (você precisa cuidar de limpeza entre execuções) |
| **Acesso à rede interna** | Precisa conectar de fora (ex: abrir SSH na VPS) | **Já está dentro da VPS**: acessa `localhost`, bancos privados, Docker local e faz deploy sem expor SSH na internet |
| **Hardware e Software** | Especificações fixas definidas pelo GitHub | **Hardware sob medida** (CPU/RAM/disco da sua VPS) e ferramentas/caches locais já pré-instalados |
| **Manutenção** | Zero (GitHub atualiza SO e ferramentas) | Sua responsabilidade (atualizar SO, runner e segurança da VPS) |
| **Segurança em repo público** | Seguro por padrão (VM isolada e descartável) | **Perigoso em repositórios públicos!** Qualquer pessoa pode abrir uma PR tentando rodar comandos na sua VPS |

> [!WARNING]
> **Regra de ouro de segurança:** a documentação oficial do GitHub recomenda usar **Self-hosted Runners apenas em repositórios privados**. Em repositórios públicos, qualquer contribuidor externo pode submeter um Pull Request com código malicioso que executaria diretamente na sua VPS.

> Referências oficiais: [Using GitHub-hosted runners](https://docs.github.com/en/actions/using-github-hosted-runners/using-github-hosted-runners/about-github-hosted-runners) · [About self-hosted runners](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/about-self-hosted-runners) · [Self-hosted runner security](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/about-self-hosted-runners#self-hosted-runner-security)

---

## Visão Geral do Projeto

```text
.
├── .github/
│   ├── CODEOWNERS                             # Revisores automáticos por caminho na PR
│   ├── dependabot.yml                         # PRs automáticas atualizando Actions e npm
│   ├── pull_request_template.md               # Template padrão de Pull Request para a equipe
│   ├── actions/
│   │   └── setup-and-test/action.yml          # Composite Action local (reuso de steps)
│   └── workflows/
│       ├── 01-hello-triggers.yml              # Lab 01: triggers manuais, inputs, contextos e summary
│       ├── 02-ci.yml                          # Lab 02: CI automático, matrix, concurrency e artifacts
│       ├── _reusable-check.yml                # Workflow reutilizável (workflow_call)
│       ├── 03-pipeline-avancado.yml           # Lab 03: needs, outputs entre jobs, reusable e condicionais
│       ├── 04-deploy-vps.yml                  # Lab 04: Verify -> Build (Artifact) -> Deploy VPS (SSH)
│       ├── 05-runners-github-vs-vps.yml       # Lab 05: GitHub-hosted vs Self-hosted Runner (VPS)
│       ├── 06-cache-composite-services.yml    # Lab 06: Cache, Composite Action e Service Container (Redis)
│       ├── 07-docker-ghcr.yml                 # Lab 07: Build Docker + Push para GHCR (ghcr.io)
│       └── 08-seguranca-boas-praticas.yml     # Lab 08: SHA Pinning, Script Injection e OIDC
├── docs/
│   └── vps-setup.md                           # Passo a passo de preparo da VPS Linux e Secrets
├── scripts/
│   └── build.js                               # Gera pacote de produção imutável em dist/
├── src/
│   ├── app.js                                 # API HTTP leve (/, /health, /info)
│   └── server.js                              # Entrypoint do servidor Node.js
├── test/
│   └── app.test.js                            # Testes automatizados com node:test
├── Dockerfile                                 # Imagem leve node:22-alpine (non-root + healthcheck)
└── package.json                               # Scripts start, build, check, test e test:tap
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

## Etapa 4 — Lab 04: Deploy Contínuo (CD) na VPS via SSH (Build → Artifact → Deploy)

**Arquivo:** `.github/workflows/04-deploy-vps.yml`
**Guia detalhado da VPS:** [docs/vps-setup.md](docs/vps-setup.md)

### Conceitos praticados
- Padrão de produção em 3 estágios: **Verify (`_reusable-check.yml`) → Build (`npm run build` + `upload-artifact`) → Deploy (`download-artifact` + `rsync` apenas do `dist/`)**.
- **Imutabilidade do artefato**: exatamente o pacote `dist/` gerado e validado no CI é o que sobe para a VPS (sem código de teste ou arquivos extras).
- **GitHub Environments** (`environment: production`): isolamento de secrets e suporte a aprovação manual (**Required reviewers**).
- Diferença entre **Secrets** (dados sensíveis mascarados nos logs) e **Variables** (configurações não sensíveis como porta ou comando de restart).
- Conexão SSH segura com chave dedicada `ed25519`, injeção de `.env` de release (`APP_COMMIT`, `DEPLOYED_AT`), reinício do serviço (`systemd` ou `pm2`) e **smoke test** (`curl /health` e `curl /info`).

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

## Etapa 5 — Lab 05: Testando GitHub-hosted vs Self-hosted Runner na VPS

**Arquivo:** `.github/workflows/05-runners-github-vs-vps.yml`

### Conceitos praticados
- Comparação prática entre `runs-on: ubuntu-latest` (runner do GitHub) e `runs-on: [self-hosted, linux, vps]` (sua VPS).
- Uso de **labels customizadas** (`vps`) para direcionar jobs a um servidor específico.
- Execução condicional (`if: ${{ inputs.executar_self_hosted }}`) para ativar o job da VPS apenas quando o runner estiver online.

### Como testar
1. **Teste imediato (apenas no GitHub-hosted Runner)**:
   ```bash
   gh workflow run 05-runners-github-vs-vps.yml -f executar_self_hosted=false
   gh run watch
   ```
2. **Para registrar sua VPS como Self-Hosted Runner** *(recomendado testar em um repositório **privado**)*:
   - No GitHub, acesse **Settings > Actions > Runners > New self-hosted runner** e selecione **Linux**.
   - Execute na VPS os comandos de download e `./config.sh` exibidos pelo GitHub, adicionando a label customizada `vps` quando solicitado.
   - Instale como serviço em background na VPS para ficar sempre online:
     ```bash
     sudo ./svc.sh install
     sudo ./svc.sh start
     sudo ./svc.sh status
     ```
   - Dispare os dois jobs juntos:
     ```bash
     gh workflow run 05-runners-github-vs-vps.yml -f executar_self_hosted=true
     gh run watch
     ```

---

## Etapa 6 — Lab 06: Cache vs Artifact, Composite Action e Service Containers

**Arquivos:** `.github/workflows/06-cache-composite-services.yml` e `.github/actions/setup-and-test/action.yml`

### Conceitos praticados
- **Cache vs Artifact**:
  - **Cache (`actions/cache@v4`)**: reaproveita dependências/arquivos *entre execuções diferentes* para acelerar builds (ex: `node_modules`, `.npm`, layers Docker).
  - **Artifact (`upload-artifact` / `download-artifact`)**: transporta a saída de um job para outro *dentro da mesma execução* (ex: `dist/` no Lab 04) ou disponibiliza relatórios para download.
- **Composite Action vs Reusable Workflow**:
  - **Composite Action** (`.github/actions/setup-and-test/action.yml`): encapsula uma sequência de **steps** reutilizáveis *dentro de um job*.
  - **Reusable Workflow** (`_reusable-check.yml` com `workflow_call`): encapsula **jobs inteiros** reutilizáveis entre workflows.
- **Service Containers (`services:`)**: sobe um container descartável (neste lab, `redis:7-alpine` em `127.0.0.1:6379`) ao lado do job para testes de integração reais (funciona igual para PostgreSQL, MySQL, RabbitMQ, etc.).

### Como executar
```bash
# Rode duas vezes para observar "Cache miss" na 1ª e "Cache hit: true" na 2ª!
gh workflow run 06-cache-composite-services.yml
gh run watch
```

---

## Etapa 7 — Lab 07: Docker Build & Push para GHCR (`ghcr.io`)

**Arquivos:** `Dockerfile`, `.dockerignore` e `.github/workflows/07-docker-ghcr.yml`

### Conceitos praticados
- Build de imagem leve (`node:22-alpine`), rodando com usuário não-root (`USER node`) e `HEALTHCHECK`.
- Autenticação automática no **GitHub Container Registry (`ghcr.io`)** usando apenas `secrets.GITHUB_TOKEN` + `permissions: { packages: write }` (sem criar conta ou token no Docker Hub).
- Cache de camadas Docker no próprio GitHub Actions (`cache-from: type=gha`, `cache-to: type=gha,mode=max`).
- Disparo manual ou automático ao criar uma tag semântica (`git tag v1.0.0 && git push origin v1.0.0`).

### Como executar
```bash
gh workflow run 07-docker-ghcr.yml -f push_image=true
gh run watch
```

---

## Etapa 8 — Lab 08: Segurança no GitHub Actions

**Arquivo:** `.github/workflows/08-seguranca-boas-praticas.yml`

### Conceitos praticados
- **Prevenção de Script Injection**: nunca interpolar inputs externos (título de PR/Issue, nome de branch) diretamente no `run:`; sempre passar via `env:` e ler com aspas (`"$VAR"`).
- **SHA Pinning**: fixar Actions de terceiros pelo hash imutável do commit (`actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4`), deixando o Dependabot abrir PRs de atualização.
- **Princípio do menor privilégio**: declarar `permissions: { contents: read }` no topo do workflow e só elevar permissões no job específico que precisa.
- **OIDC (OpenID Connect)**: autenticar em AWS, GCP ou Azure usando `id-token: write` e credenciais temporárias de curta duração — eliminando chaves estáticas nos Secrets.

### Como executar
```bash
gh workflow run 08-seguranca-boas-praticas.yml -f titulo_nao_confiavel='PR teste $(whoami) ; echo INJECTED'
gh run watch
```

---

## Governança em Equipe no GitHub

Arquivos já configurados neste repositório para padronizar o trabalho em time:
- **`.github/CODEOWNERS`**: define revisores automáticos por pasta/módulo alterado na PR.
- **`.github/pull_request_template.md`**: exibe automaticamente um checklist padrão ao abrir qualquer PR.
- **`.github/dependabot.yml`**: abre PRs semanais atualizando versões de Actions e pacotes npm.
- **Branch Rulesets / Protection** *(ativar na web em `Settings > Rules > Rulesets > New branch ruleset`)*:
  1. Target branch: `main` (Default branch).
  2. Marque **Require a pull request before merging** (+ número de aprovações + **Require review from Code Owners**).
  3. Marque **Require status checks to pass** e adicione `Check & Test (Node 20)` e `Check & Test (Node 22)`.
  4. Marque **Block force pushes** e **Restrict deletions**.

---

## Troubleshooting no Dia a Dia

- **Reexecutar apenas o que falhou** (economiza tempo em pipelines grandes):
  ```bash
  gh run rerun <RUN_ID> --failed
  ```
- **Ativar logs de debug detalhados** nos runners: crie o Secret ou Variable `ACTIONS_STEP_DEBUG` com valor `true` (ou marque **Enable debug logging** ao clicar em *Re-run jobs* na web).
- **Inspecionar somente o erro de um run**:
  ```bash
  gh run view <RUN_ID> --log-failed
  ```
- **Rodar workflows localmente (quando tiver Docker instalado)**: use o [nektos/act](https://github.com/nektos/act) (`act workflow_dispatch -W .github/workflows/01-hello-triggers.yml`).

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
