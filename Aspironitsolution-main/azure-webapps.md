# Deploy to Microsoft Azure App Service

## Overview
This project is an Express server that serves your static site and provides an admin panel and APIs. Azure App Service can run it directly.

## Steps
1. Create an Azure App Service (Linux, Node 20 LTS).
2. Configure App Settings (Environment Variables):
   - NODE_ENV=production
   - PORT=8080
   - DATA_DIR=/home/data
   - ADMIN_USER=admin (change)
   - ADMIN_PASS=your-strong-pass (Secret)
   - SESSION_SECRET=long-random-secret (Secret)
   - Optional SMTP: SMTP_HOST, SMTP_PORT=587, SMTP_USER, SMTP_PASS (Secret), CONTACT_FROM, CONTACT_TO
3. Deployment options:
   - Connect your GitHub repo and enable CI/CD (recommended), or
   - Use `az webapp up` from this folder, or
   - Zip Deploy via the Azure Portal.
4. Startup command (General Settings):
   - `npm start`
5. Persistent data:
   - The server uses DATA_DIR (/home/data) so edits via /admin-panel survive restarts.
6. Health check:
   - App Service > Health check: Path `/healthz` (port 8080).

## App Service via Azure CLI (example)
```powershell
# Login and select subscription
az login
# Create resource group
az group create -n aspiron-rg -l eastus
# Create App Service plan
az appservice plan create -n aspiron-plan -g aspiron-rg --sku B1 --is-linux
# Create Web App
az webapp create -n aspiron-web -g aspiron-rg -p aspiron-plan -i mcr.microsoft.com/devcontainers/javascript-node:1-20-bullseye
# Configure settings
az webapp config appsettings set -g aspiron-rg -n aspiron-web --settings NODE_ENV=production PORT=8080 DATA_DIR=/home/data ADMIN_USER=admin ADMIN_PASS=changeme SESSION_SECRET=$(openssl rand -hex 32)
# Deploy from local folder
az webapp deployment source config-local-git -g aspiron-rg -n aspiron-web
```

## After deploy
- Visit your site root and `/admin-panel`.
- Log in with ADMIN_USER/ADMIN_PASS to edit settings and projects.
- Confirm `/healthz` returns ok.
