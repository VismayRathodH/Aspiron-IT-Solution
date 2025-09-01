# Aspiron IT Solutions — Company Website

A fast, responsive static site to showcase your company and projects.

## Structure
- `index.html` — Home with hero and featured projects
- `services.html` — Services overview
- `projects.html` — Dynamic projects grid from `assets/data/projects.json`
- `about.html` — Company and founders
- `contact.html` — Contact details and demo form
- `assets/` — CSS, JS, images, and data files

## Run locally
You can open the HTML files directly, but fetch() needs a local server for the projects data.

On Windows PowerShell:

```powershell
# Option 1: Python 3
python -m http.server 8080
# Option 2: Node (if installed)
npx serve -l 8080
```

Then open http://localhost:8080 in your browser.

## Customize
- Update `assets/data/projects.json` with real projects.
- Replace `assets/img/logo.svg` and favicon with your branding.
- Edit copy in each page and in `assets/css/style.css` for theme.

## Admin
- Visit /admin-panel to access the built-in admin UI to edit:
	- Site settings (company name, tagline, phones, email, domain)
	- Projects list

## SEO & Contact
- Update titles/descriptions per page.
- Replace email/phone in `contact.html` footers and header.

## Deployment
- See DEPLOYMENT.md for Azure, DigitalOcean, and Docker instructions.

## Hosting
- Use environment variables to secure admin access (ADMIN_USER, ADMIN_PASS, SESSION_SECRET).
- For persistent edits to settings/projects, mount a volume to `/app/assets/data` or set DATA_DIR.

© Aspiron IT Solutions
