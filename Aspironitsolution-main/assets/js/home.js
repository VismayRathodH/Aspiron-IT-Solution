(async function(){
  // Render a few featured projects on the home page
  const container=document.getElementById('featured-projects');
  if(!container) return;
  try{
    const res=await fetch('assets/data/projects.json');
    const raw=await res.json();
    const all = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
    const featured=all.filter(p=>p.featured).slice(0,3);
    for(const p of featured){
      const el=document.createElement('article');
      el.className='card';
      el.innerHTML=`
        <span class="badge">${p.category}</span>
        <h3>${p.title}</h3>
        <p class="muted">${p.summary}</p>
        <div class="center"><a class="btn" href="projects.html#${p.slug}">Details</a></div>
      `;
      container.appendChild(el);
    }
  }catch(err){
    console.error('Failed to load featured projects', err);
  }
})();
