import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import session from 'express-session';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import bodyParser from 'body-parser';
import fs from 'fs-extra';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers
app.use(helmet({
  contentSecurityPolicy: false // keep simple for static assets; can be tightened later
}));

// Logging
app.use(morgan('combined'));
app.use(compression());

// Rate limit
const apiLimiter = rateLimit({ windowMs: 15*60*1000, limit: 100, standardHeaders: true, legacyHeaders: false });
app.use('/api/', apiLimiter);
const loginLimiter = rateLimit({ windowMs: 15*60*1000, limit: 20 });
const writeLimiter = rateLimit({ windowMs: 5*60*1000, limit: 50 });

// Sessions (fileless, memory for simplicity; use Redis in prod)
app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const root = __dirname;
const publicDir = root; // serve current folder
const dataDir = process.env.DATA_DIR || path.join(publicDir, 'assets', 'data');
await fs.ensureDir(dataDir);

// Helpers to load/save JSON data
const settingsPath = path.join(dataDir, 'settings.json');
const projectsPath = path.join(dataDir, 'projects.json');

async function readJsonSafe(p, fallback) {
  try { return await fs.readJson(p); } catch { return fallback; }
}
async function writeJsonSafe(p, data) {
  await fs.writeJson(p, data, { spaces: 2 });
}

// Seed data directory with defaults if files are missing
const defaultSettings = await readJsonSafe(path.join(publicDir,'assets','data','settings.json'), {});
const defaultProjects = await readJsonSafe(path.join(publicDir,'assets','data','projects.json'), []);
if(!(await fs.pathExists(settingsPath))) await writeJsonSafe(settingsPath, defaultSettings);
if(!(await fs.pathExists(projectsPath))) await writeJsonSafe(projectsPath, defaultProjects);

// Auth (very basic) — set ADMIN_USER and ADMIN_PASS
function requireAuth(req, res, next){
  if(req.session && req.session.user){ return next(); }
  return res.status(401).json({ error: 'unauthorized' });
}

app.post('/api/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  if(username === (process.env.ADMIN_USER||'admin') && password === (process.env.ADMIN_PASS||'SuperSecretmypassword')){
    req.session.user = { username };
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: 'invalid_credentials' });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(()=> res.json({ ok: true }));
});

// Data APIs
app.get('/api/settings', async (req, res) => {
  const data = await readJsonSafe(settingsPath, {});
  res.json(data);
});

app.post('/api/settings', requireAuth, writeLimiter, async (req, res) => {
  const d = req.body || {};
  const data = {
    companyName: String(d.companyName||'').slice(0,120),
    tagline: String(d.tagline||'').slice(0,200),
    phone1: String(d.phone1||'').slice(0,32),
    phone2: String(d.phone2||'').slice(0,32),
    email: String(d.email||'').slice(0,120),
    domain: String(d.domain||'').slice(0,120)
  };
  await writeJsonSafe(settingsPath, data);
  res.json({ ok: true, data });
});

// Projects helpers and CRUD
function sanitizeProject(it){
  const obj = {
    slug: String(it?.slug||'').trim().toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/--+/g,'-').slice(0,80),
    title: String(it?.title||'').trim().slice(0,160),
    summary: String(it?.summary||'').trim().slice(0,500),
    category: String(it?.category||'').trim().slice(0,120),
    featured: Boolean(it?.featured),
    stack: Array.isArray(it?.stack) ? it.stack.slice(0,20).map(s=>String(s).trim().slice(0,60)).filter(Boolean) : [],
    link: it?.link ? String(it.link).trim().slice(0,300) : undefined
  };
  return obj;
}

async function loadProjects(){
  return await readJsonSafe(projectsPath, []);
}

async function saveProjects(arr){
  await writeJsonSafe(projectsPath, arr);
}

app.get('/api/projects', async (req, res) => {
  const data = await loadProjects();
  res.json(data);
});

app.get('/api/projects/:slug', async (req,res)=>{
  const data = await loadProjects();
  const item = data.find(p=>p.slug === req.params.slug);
  if(!item) return res.status(404).json({ error: 'not_found' });
  res.json(item);
});

// Bulk replace (legacy)
app.post('/api/projects', requireAuth, writeLimiter, async (req, res) => {
  const arr = Array.isArray(req.body) ? req.body : [];
  const safe = arr.map(sanitizeProject).filter(p=>p.slug);
  // Ensure unique slugs
  const seen = new Set();
  const dedup = safe.filter(p=>!seen.has(p.slug) && seen.add(p.slug));
  await saveProjects(dedup);
  res.json({ ok: true, items: dedup });
});

// Create
app.post('/api/projects/create', requireAuth, writeLimiter, async (req,res)=>{
  const proj = sanitizeProject(req.body||{});
  if(!proj.slug || !proj.title) return res.status(400).json({ error: 'invalid_input' });
  const data = await loadProjects();
  if(data.some(p=>p.slug===proj.slug)) return res.status(409).json({ error: 'conflict', message: 'slug_exists' });
  data.push(proj);
  await saveProjects(data);
  res.status(201).json({ ok: true, item: proj });
});

// Update (by slug) — slug is immutable here
app.put('/api/projects/:slug', requireAuth, writeLimiter, async (req,res)=>{
  const slug = String(req.params.slug);
  const updates = sanitizeProject({ ...req.body, slug });
  const data = await loadProjects();
  const idx = data.findIndex(p=>p.slug===slug);
  if(idx === -1) return res.status(404).json({ error: 'not_found' });
  data[idx] = { ...data[idx], ...updates, slug }; // keep slug
  await saveProjects(data);
  res.json({ ok: true, item: data[idx] });
});

// Delete
app.delete('/api/projects/:slug', requireAuth, writeLimiter, async (req,res)=>{
  const slug = String(req.params.slug);
  const data = await loadProjects();
  const next = data.filter(p=>p.slug!==slug);
  if(next.length === data.length) return res.status(404).json({ error: 'not_found' });
  await saveProjects(next);
  res.json({ ok: true });
});

// Contact endpoint: stores messages and optionally emails via SMTP
app.post('/api/contact', writeLimiter, async (req,res)=>{
  const { name, email, message } = req.body || {};
  const n = String(name||'').trim();
  const e = String(email||'').trim();
  const m = String(message||'').trim();
  if(!n || !e || !m || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){
    return res.status(400).json({ error: 'invalid_input' });
  }
  const stamp = new Date().toISOString();
  const storeDir = dataDir;
  const storeFile = path.join(storeDir, `contacts-${stamp.slice(0,7)}.json`);
  let coll = await readJsonSafe(storeFile, []);
  coll.push({ name:n, email:e, message:m, at: stamp, ip: req.ip });
  await writeJsonSafe(storeFile, coll);

  if(process.env.SMTP_HOST && process.env.CONTACT_TO){
    try{
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT||587),
        secure: !!process.env.SMTP_SECURE,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
      });
      await transporter.sendMail({
        from: process.env.CONTACT_FROM || process.env.SMTP_USER,
        to: process.env.CONTACT_TO,
        subject: `New inquiry from ${n}`,
        text: `Name: ${n}\nEmail: ${e}\nMessage: ${m}\nTime: ${stamp}`
      });
    }catch(err){ /* log but do not fail */ console.error('email_error', err.message); }
  }
  res.json({ ok: true });
});

// Admin minimal panel (HTML) for login + edit
app.get('/admin-panel', (req,res)=>{
  res.send(`<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>
  <title>Admin Panel — Aspiron IT</title>
  <style>
    :root{ --bg:#0b1020; --fg:#e6ecff; --muted:#a5b4fc; --panel:#0c1430; --border:#1b2447; --accent:#5ac8fa; }
    *{box-sizing:border-box}
    body{font-family:system-ui,Segoe UI,Roboto,Helvetica,Arial,sans-serif;margin:0;background:var(--bg);color:var(--fg)}
    header{padding:16px 20px;border-bottom:1px solid var(--border)}
    main{padding:20px;display:grid;gap:20px;grid-template-columns:1fr 1.2fr}
    .card{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px}
    label{display:block;margin:8px 0 4px;color:var(--muted)}
    input,textarea,select{background:var(--bg);color:var(--fg);border:1px solid var(--border);border-radius:8px;padding:10px;width:100%}
    textarea{min-height:100px}
    .row{display:flex;gap:10px;align-items:center}
    .actions{display:flex;gap:10px;margin-top:10px}
    button{padding:10px 14px;border-radius:8px;background:var(--accent);color:#06101f;border:none;cursor:pointer}
    button.secondary{background:#7c93ff;color:#0b1020}
    button.danger{background:#ff6b6b}
    ul#plist{list-style:none;padding:0;margin:0;max-height:60vh;overflow:auto}
    ul#plist li{display:flex;justify-content:space-between;align-items:center;padding:10px;border-bottom:1px solid var(--border)}
    .muted{color:var(--muted)}
    #auth{padding:20px}
    @media(max-width:900px){ main{grid-template-columns:1fr} }
  </style>
  </head><body>
  <header><h1>Admin Panel</h1></header>
  <section id=auth class=card>
    <div class=row>
      <div style="flex:1">
        <label>Username</label>
        <input id=u placeholder=Username value="admin">
      </div>
      <div style="flex:1">
        <label>Password</label>
        <input id=p type=password placeholder=Password value="changeme">
      </div>
    </div>
    <div class=actions>
      <button onclick="login()">Login</button>
      <span id=authStatus class=muted></span>
    </div>
  </section>
  <main id=app style="display:none">
    <section class=card>
      <div class=row style="justify-content:space-between;align-items:center">
        <h2 style="margin:6px 0">Projects</h2>
        <div class=actions>
          <button class=secondary onclick="refresh()">Refresh</button>
          <button onclick="newProject()">New</button>
        </div>
      </div>
      <ul id=plist></ul>
    </section>
    <section class=card>
      <h2 style="margin:6px 0">Editor</h2>
      <div class=row>
        <div style="flex:1">
          <label>Slug</label>
          <input id=slug placeholder="e.g., todo-app"/>
        </div>
        <div style="flex:2">
          <label>Title</label>
          <input id=title placeholder="Project title"/>
        </div>
      </div>
      <label>Summary</label>
      <textarea id=summary placeholder="Short description"></textarea>
      <div class=row>
        <div style="flex:1">
          <label>Category</label>
          <input id=category placeholder="e.g., Web, Mobile"/>
        </div>
        <div style="flex:1">
          <label>Stack (comma separated)</label>
          <input id=stack placeholder="React, Node, Azure"/>
        </div>
      </div>
      <div class=row>
        <div style="flex:1">
          <label>Link</label>
          <input id=link placeholder="https://..."/>
        </div>
        <div class=row style="flex:0 0 auto;gap:6px;margin-top:26px">
          <input id=featured type=checkbox><label for=featured>Featured</label>
        </div>
      </div>
      <div class=actions>
        <button onclick="save()">Save</button>
        <button class=danger onclick="removeProject()">Delete</button>
        <button class=secondary onclick="logout()">Logout</button>
        <span id=saveStatus class=muted></span>
      </div>
    </section>
  </main>
  <script>
    let projects = [];
    let current = null; // current slug

    function qs(id){ return document.getElementById(id); }
    function formToObj(){
      return {
        slug: qs('slug').value.trim(),
        title: qs('title').value.trim(),
        summary: qs('summary').value.trim(),
        category: qs('category').value.trim(),
        featured: qs('featured').checked,
        stack: qs('stack').value.split(',').map(s=>s.trim()).filter(Boolean),
        link: qs('link').value.trim()
      };
    }
    function objToForm(p){
      qs('slug').value = p?.slug || '';
      qs('title').value = p?.title || '';
      qs('summary').value = p?.summary || '';
      qs('category').value = p?.category || '';
      qs('featured').checked = !!p?.featured;
      qs('stack').value = (p?.stack||[]).join(', ');
      qs('link').value = p?.link || '';
    }

    function render(){
      const ul = qs('plist'); ul.innerHTML='';
      for(const p of projects){
        const li=document.createElement('li');
  const left=document.createElement('div'); left.innerHTML = '<strong>'+ (p.title||p.slug) +'</strong><div class=muted>'+(p.category||'')+' · '+(((p.stack||[]).join(', '))||'')+'</div>';
        const right=document.createElement('div');
        const eb=document.createElement('button'); eb.textContent='Edit'; eb.onclick=()=> select(p.slug);
        const db=document.createElement('button'); db.textContent='Delete'; db.className='danger'; db.onclick=()=> del(p.slug);
        right.appendChild(eb); right.appendChild(db);
        li.appendChild(left); li.appendChild(right);
        ul.appendChild(li);
      }
    }

    async function refresh(){
      const r = await fetch('/api/projects'); projects = await r.json(); render();
    }
    function newProject(){ current=null; objToForm({}); qs('saveStatus').textContent=''; }
    function select(slug){ current=slug; const p=projects.find(x=>x.slug===slug); objToForm(p||{}); qs('saveStatus').textContent=''; }

    async function login(){
      const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:qs('u').value,password:qs('p').value})});
      if(r.ok){ qs('auth').style.display='none'; qs('app').style.display='grid'; await refresh(); }
      else{ qs('authStatus').textContent='Login failed'; }
    }
    async function logout(){ await fetch('/api/logout',{method:'POST'}); location.reload(); }

    async function save(){
      const data = formToObj(); const status=qs('saveStatus');
      try{
        if(current){
          const r=await fetch('/api/projects/'+encodeURIComponent(current),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
          status.textContent = r.ok ? 'Updated' : 'Update failed';
        } else {
          const r=await fetch('/api/projects/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
          status.textContent = r.ok ? 'Created' : 'Create failed';
        }
        await refresh(); if(data.slug) select(data.slug); else newProject();
      }catch(e){ status.textContent='Error saving'; }
    }
    async function del(slug){
      if(!confirm('Delete this project?')) return;
      const r=await fetch('/api/projects/'+encodeURIComponent(slug),{method:'DELETE'});
      qs('saveStatus').textContent = r.ok ? 'Deleted' : 'Delete failed';
      await refresh(); if(current===slug){ newProject(); }
    }
    async function removeProject(){ if(current) await del(current); }
  </script>
  </body></html>`);
});

// Serve static files
app.use(express.static(publicDir, {
  extensions: ['html'],
  setHeaders: (res, filePath) => {
    if (/(?:css|js|png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }
}));

// Health check
app.get('/healthz', (req,res)=> res.json({ ok: true }));

// Fallback to index.html
app.use((req,res)=> res.sendFile(path.join(publicDir,'index.html')));

const port = process.env.PORT || 8080;
app.listen(port, ()=>{
  console.log(`Server running on http://localhost:${port}`);
});
