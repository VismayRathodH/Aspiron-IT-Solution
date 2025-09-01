# Deployment Guide — Aspiron IT Solutions

This guide covers deploying to Microsoft Azure App Service (recommended), DigitalOcean (App Platform or Droplet), and Docker on your own server.

## 1) Microsoft Azure App Service (Linux)
- Runtime: Node 20 LTS
- Startup command: `npm start`
- Health check: `/healthz` on port 8080
- Persistent data directory: `/home/data`

App Settings (Environment Variables):
- NODE_ENV=production
- PORT=8080
- DATA_DIR=/home/data
- ADMIN_USER=your-admin
- ADMIN_PASS=your-strong-password (Secret)
- SESSION_SECRET=long-random-secret (Secret)
- Optional SMTP: SMTP_HOST, SMTP_PORT=587, SMTP_USER, SMTP_PASS (Secret), CONTACT_FROM, CONTACT_TO

Deployment Options:
- GitHub Actions (already provided at `.github/workflows/azure-webapp.yml`). Add repo secrets:
  - AZURE_WEBAPP_NAME: your web app name
  - AZURE_WEBAPP_PUBLISH_PROFILE: content of the publish profile XML from Azure
- Or use Azure CLI (see `azure-webapps.md`).

Custom Domain + HTTPS:
- Bind your domain in App Service > Custom Domains and follow DNS steps.

## 2) DigitalOcean App Platform
- Use `digitalocean-app.yaml` as a template.
- Service uses Dockerfile; port 8080; route `/`.
- Add a volume mounted to `/app/assets/data` for persistence.
- Health check: path `/healthz`.
- Configure env vars listed above.

## 3) DigitalOcean Droplet (Docker + Caddy)
- Files: `Dockerfile`, `docker-compose.yml`, `Caddyfile`.
- On the Droplet:
  - Install Docker + Compose
  - Set DNS A/AAAA for your domain to the Droplet IP
  - Populate a `.env` with variables (ADMIN_USER, ADMIN_PASS, SESSION_SECRET, SMTP_*).
  - Run: `docker compose up -d --build`
- Caddy will obtain TLS automatically.

## 4) Self-hosted Docker (any VPS)
- Build and run:
  - `docker build -t aspiron-website .`
  - `docker run -d -p 80:8080 --name aspiron \
     -e NODE_ENV=production -e PORT=8080 \
     -e ADMIN_USER=admin -e ADMIN_PASS=changeme \
     -e SESSION_SECRET=$(openssl rand -hex 32) \
     -v $PWD/assets/data:/app/assets/data \
     aspiron-website`

## 5) Verifications after deploy
- Visit `/` and `/admin-panel` (log in with ADMIN_USER/ADMIN_PASS)
- Edit settings and projects; confirm changes persist
- Test contact form; if SMTP is set, ensure email delivery
- Check `/healthz` returns `{ ok: true }`

## 6) Security notes
- Change default admin password before going live
- Use long random SESSION_SECRET
- Prefer HTTPS everywhere (App Service, App Platform, or Caddy)
- Consider Redis for sessions in high-traffic production
