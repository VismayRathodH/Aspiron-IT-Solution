(function(){
  const yearEl=document.getElementById('year');
  if(yearEl){yearEl.textContent=new Date().getFullYear().toString();}

  // Mobile nav toggle
  const toggle=document.querySelector('.nav-toggle');
  const header=document.querySelector('.site-header');
  if(toggle && header){
    toggle.addEventListener('click',()=>{
      const open=header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Reveal-on-scroll
  const observer = ('IntersectionObserver' in window) ? new IntersectionObserver((entries)=>{
    for(const e of entries){ if(e.isIntersecting){ e.target.classList.add('show'); observer.unobserve(e.target); } }
  }, { rootMargin:'0px 0px -10% 0px', threshold:0.1 }) : null;
  document.querySelectorAll('.features article,.cards .card,.service-grid > article,.team > article,.contact-grid section,.hero .hero-content').forEach(el=>{
    el.classList.add('reveal','fade-up'); if(observer) observer.observe(el);
  });

  // Subtle hero parallax
  const heroImg=document.querySelector('.hero-art .hero-img');
  if(heroImg){
    let rafId=null;
    const onMove=(x,y)=>{
      if(rafId) cancelAnimationFrame(rafId);
      rafId=requestAnimationFrame(()=>{
        const px=(x/window.innerWidth - 0.5)*2; // -1 to 1
        const py=(y/window.innerHeight - 0.5)*2;
        heroImg.style.transform = `rotateX(${py*-4}deg) rotateY(${px*4}deg) translateZ(0)`;
      });
    };
    window.addEventListener('mousemove',(e)=>onMove(e.clientX,e.clientY),{passive:true});
    window.addEventListener('deviceorientation',(e)=>{
      const x=(e.gamma||0)/45; const y=(e.beta||0)/90; onMove((x+0.5)*window.innerWidth,(y+0.5)*window.innerHeight);
    },{passive:true});
  }
})();
