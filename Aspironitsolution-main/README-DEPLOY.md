# Deploy to DigitalOcean (App Platform)

## Option A: App Platform (recommended)
1. Push this project to a Git repo (GitHub, GitLab, or DO).
2. In DigitalOcean, create an App and connect your repo.
3. Select Dockerfile build. Port 8080.
4. Set environment variables:
   - NODE_ENV=production
   - PORT=8080
   - ADMIN_USER=admin (change)
   - ADMIN_PASS=changeme (change, SECRET)
   - SESSION_SECRET=long-random (SECRET)
5. Deploy. Your site will be served by Node (server.js) with the admin panel at /admin-panel.

## Option B: Droplet (VM) with Docker
1. Create a Droplet (Ubuntu 22.04). SSH in.
2. Install Docker and Docker Compose.
3. Copy project files or pull the repo.
4. Build and run:
   docker build -t aspiron-website .
   docker run -d -p 80:8080 --name aspiron \
     -e NODE_ENV=production -e PORT=8080 \
     -e ADMIN_USER=admin -e ADMIN_PASS=changeme \
     -e SESSION_SECRET=$(openssl rand -hex 32) \
     aspiron-website
5. Visit http://your-droplet-ip/.

## Domain & HTTPS
- Point your domain (aspironit.com) A record to your App/Droplet public IP.
- For App Platform, DO handles HTTPS automatically.
- For Droplet, add a reverse proxy (Caddy or Nginx + certbot) or use Dockerized Caddy.

## Editing Content (Admin)
- Go to /admin-panel, login with ADMIN_USER/ADMIN_PASS.
- Edit Site Settings and Projects; files are persisted inside the container. For long-term persistence on Droplet, mount a host volume to /app/assets/data.

Example volume run:
  docker run -d -p 80:8080 -v $PWD/assets/data:/app/assets/data aspiron-website
