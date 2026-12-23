# Guia de Configuração da VPS para o Lab 04 (CD via SSH)

Este guia prepara uma VPS Linux (Ubuntu/Debian) para receber deploys automáticos do workflow `.github/workflows/04-deploy-vps.yml`.

---

## 1. Gerar um par de chaves SSH exclusivo para o GitHub Actions

No seu computador local (ou em um diretório temporário), gere uma chave **sem passphrase** dedicada apenas para deploy:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ./deploy_key -N ""
```

Isso gera dois arquivos:
- `deploy_key` (chave **privada** → vai para o Secret `VPS_SSH_KEY` no GitHub)
- `deploy_key.pub` (chave **pública** → vai para `~/.ssh/authorized_keys` na VPS)

> **Dica de segurança:** depois de subir a `deploy_key` para o GitHub Secrets, apague o arquivo local `deploy_key`.

---

## 2. Preparar a VPS

Conecte-se na sua VPS via SSH e execute:

```bash
# 1. Garantir Node.js 20+ e rsync instalados
node -v
sudo apt-get update && sudo apt-get install -y rsync curl

# 2. Criar pasta da aplicação (ajuste o caminho se preferir)
sudo mkdir -p /var/www/github-actions-lab
sudo chown -R $USER:$USER /var/www/github-actions-lab

# 3. Autorizar a chave pública de deploy (cole o conteúdo de deploy_key.pub)
mkdir -p ~/.ssh && chmod 700 ~/.ssh
echo "COLE_AQUI_O_CONTEUDO_DE_deploy_key.pub" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

---

## 3. Configurar o serviço `systemd` na VPS

Crie o arquivo `/etc/systemd/system/github-actions-lab.service`:

```ini
[Unit]
Description=GitHub Actions Lab Node API
After=network.target

[Service]
Type=simple
User=SEU_USUARIO_VPS
WorkingDirectory=/var/www/github-actions-lab
EnvironmentFile=-/var/www/github-actions-lab/.env
ExecStart=/usr/bin/node /var/www/github-actions-lab/src/server.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Ative o serviço e libere o comando `restart` sem senha apenas para este serviço (evita dar `sudo` irrestrito ao usuário de deploy):

```bash
sudo systemctl daemon-reload
sudo systemctl enable github-actions-lab

# Permite apenas reiniciar esse serviço sem pedir senha no SSH do GitHub Actions
echo "$USER ALL=(ALL) NOPASSWD: /bin/systemctl restart github-actions-lab" | sudo tee /etc/sudoers.d/github-actions-lab
sudo chmod 440 /etc/sudoers.d/github-actions-lab
```

*(Alternativa com PM2: se preferir `pm2`, você não precisa de `systemd`/`sudo`; basta definir a Variable `VPS_RESTART_CMD` no GitHub como `pm2 reload github-actions-lab || pm2 start src/server.js --name github-actions-lab`.)*

---

## 4. Cadastrar Environment, Secrets e Variables no GitHub

1. No GitHub, acesse `Settings > Environments` e clique em **New environment** com o nome `production` (opcionalmente marque **Required reviewers** e adicione sua conta `lfandrade` para testar aprovação manual).
2. Cadastre os **Secrets** no Environment `production` usando a interface web ou diretamente pelo `gh` CLI:

```bash
gh secret set VPS_HOST --env production --body "SEU_IP_OU_DOMINIO"
gh secret set VPS_USER --env production --body "SEU_USUARIO_VPS"
gh secret set VPS_APP_DIR --env production --body "/var/www/github-actions-lab"
gh secret set VPS_PORT --env production --body "22"
gh secret set VPS_SSH_KEY --env production < ./deploy_key
```

Variables opcionais (caso queira customizar porta ou comando de restart):

```bash
gh variable set APP_PORT --env production --body "3000"
gh variable set VPS_RESTART_CMD --env production --body "sudo systemctl restart github-actions-lab"
```

---

## 5. Disparar o Deploy

```bash
# Primeiro teste em modo simulação (dry_run)
gh workflow run 04-deploy-vps.yml -f dry_run=true

# Deploy real na VPS
gh workflow run 04-deploy-vps.yml -f dry_run=false

# Acompanhar ao vivo
gh run watch
```
