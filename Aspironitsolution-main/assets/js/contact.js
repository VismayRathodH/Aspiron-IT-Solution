(function(){
  const form=document.getElementById('contact-form');
  const status=document.getElementById('form-status');
  if(!form) return;

  function setError(id,msg){
    const el=document.querySelector(`.error[data-for="${id}"]`);
    if(el) el.textContent=msg||'';
  }

  form.addEventListener('submit',async (e)=>{
    e.preventDefault();
    setError('name',''); setError('email',''); setError('message','');

    const data=Object.fromEntries(new FormData(form).entries());
    let ok=true;
    if(!data.name){ setError('name','Please enter your name'); ok=false; }
    if(!data.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)){
      setError('email','Please enter a valid email'); ok=false; }
    if(!data.message){ setError('message','Please enter a message'); ok=false; }

    if(!ok) return;
    status.textContent='Sending…';
    try{
  // Prefer backend API; fall back to same-page POST if API not reachable
  const resp = await fetch('api/contact', {
        method: 'POST',
        headers: { 'Content-Type':'application/json' },
        body: JSON.stringify(data)
      }).catch(()=>null);
      // If API unavailable or failed, try PHP fallback commonly supported by shared hosts
      if(!resp || !resp.ok){
        try{
          const phpResp = await fetch('contact.php', {
            method: 'POST',
            headers: { 'Content-Type':'application/x-www-form-urlencoded' },
            body: new URLSearchParams(data).toString()
          });
          if (phpResp && phpResp.ok){
            status.textContent='Thanks! We will get back to you shortly.';
            form.reset();
            return;
          }
        }catch{ /* ignore and continue to mailto */ }
        // As a last resort, open a pre-filled email
        try{
          const emailEl = document.getElementById('contact-email');
          const to = (emailEl && emailEl.textContent) ? emailEl.textContent.trim() : '';
          const toAddr = to || 'hello@aspironit.com';
          const subject = encodeURIComponent(`New inquiry from ${data.name||''}`.trim());
          const body = encodeURIComponent(`Name: ${data.name||''}\nEmail: ${data.email||''}\n\nMessage:\n${data.message||''}`);
          const mailto = `mailto:${toAddr}?subject=${subject}&body=${body}`;
          window.location.href = mailto;
          status.textContent = 'Opening your email app… If nothing opens, email us directly.';
          form.reset();
          return;
        }catch{ /* ignore and show error below */ }
        throw new Error('submit_failed');
      }
      // API success path
      if(resp.ok){
        status.textContent='Thanks! We will get back to you shortly.';
        form.reset();
      }else{
        status.textContent='Submission failed. Please try again or email us directly.';
      }
    }catch(err){
      console.error(err);
      status.textContent='Submission failed. Please try again or email us directly.';
    }
  });
})();
