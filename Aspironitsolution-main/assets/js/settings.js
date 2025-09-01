(async function(){
  try{
    const res=await fetch('assets/data/settings.json');
    const s=await res.json();
    // Company name in logo text (if present)
    const logoText=document.querySelector('.logo span');
    if(logoText) logoText.textContent=s.companyName||logoText.textContent;
    // CTA phone on home
    const cta1=document.getElementById('cta-call-1');
    if(cta1 && s.phone1){ cta1.textContent=`Call: ${s.phone1}`; cta1.href=`tel:${s.phone1.replace(/\s/g,'')}`; }
    // Footer phones
    const fp1=document.getElementById('footer-phone-1');
    const fp2=document.getElementById('footer-phone-2');
    if(fp1 && s.phone1){ fp1.textContent=s.phone1; fp1.href=`tel:${s.phone1.replace(/\s/g,'')}`; }
    if(fp2 && s.phone2){ fp2.textContent=s.phone2; fp2.href=`tel:${s.phone2.replace(/\s/g,'')}`; }
    // Contact page details
    const cp1=document.getElementById('contact-phone-1');
    const cp2=document.getElementById('contact-phone-2');
    const ce=document.getElementById('contact-email');
    if(cp1 && s.phone1){ cp1.textContent=s.phone1; cp1.href=`tel:${s.phone1.replace(/\s/g,'')}`; }
    if(cp2 && s.phone2){ cp2.textContent=s.phone2; cp2.href=`tel:${s.phone2.replace(/\s/g,'')}`; }
    if(ce && s.email){ ce.textContent=s.email; ce.href=`mailto:${s.email}`; }
    // Title enhancement
    if(s.companyName && document.title && !document.title.includes(s.companyName)){
      document.title = `${document.title} — ${s.companyName}`;
    }
  }catch(err){
    console.warn('Failed to apply settings', err);
  }
})();
