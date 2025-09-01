(async function(){
  const grid=document.getElementById('projects-grid');
  if(!grid) return;
  try{
    // Prefer API (reflects edits even if DATA_DIR is external); fallback to static file if API fails
    let projects=[];
    try{
      const r1=await fetch('/api/projects',{cache:'no-store'});
      if(r1.ok){ projects = await r1.json(); }
    }catch{}
    if(!Array.isArray(projects) || projects.length===0){
      const r2=await fetch('assets/data/projects.json',{cache:'no-store'}); projects = await r2.json();
    }
    projects = Array.isArray(projects) ? projects : [];
    for(const p of projects){
      const card=document.createElement('article');
      card.className='card';
      card.id=p.slug;
      card.innerHTML=
        '<span class="badge">'+(p.category||'')+'</span>'+
        '<h3>'+ (p.title||'') +'</h3>'+
        '<p class="muted">'+ (p.summary||'') +'</p>'+
        ((p.stack&&p.stack.length)?('<p><strong>Stack:</strong> '+p.stack.join(', ')+'</p>'):'')+
        (p.link?('<div class="center"><a class="btn" href="'+p.link+'" target="_blank" rel="noopener">Open</a></div>'):'');
      grid.appendChild(card);
    }
  }catch(err){
    console.error('Failed to load projects', err);
  }
})();
