/* MathsByHasan lesson settings (2 Dec 2026). One shared file for every lesson page.
   Colour overlay, read the slide aloud (British voice), less motion. Choices are kept on this device only. */
(function(){
  var KEY='mbh-lesson-settings', S={ov:'none',lm:false,bw:false};
  try{ var j=JSON.parse(localStorage.getItem(KEY)||'{}'); if(j&&typeof j==='object'){ S.ov=j.ov||'none'; S.lm=!!j.lm; S.bw=!!j.bw; } }catch(e){}
  /* movement is ON unless the student presses Less motion (2 Dec 2026: the Windows 'reduce animations' setting is often on in college and switched every move off) */
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }
  /* 2 Dec 2026: every overlay colour has 3 strengths: light, medium, dark */
  var SH={cream:['#FFF8DC','#FFEBA8','#FFD970'],yellow:['#FFFBC8','#FFF176','#FFE01A'],blue:['#DCEEFF','#90CAF9','#4FA3F0'],green:['#DDF3DE','#9CD89F','#5DBE63'],pink:['#FDE3EC','#F7A8C4','#EE6A98']};
  var NAME={cream:'Cream',yellow:'Yellow',blue:'Blue',green:'Green',pink:'Pink'}, LV=['Light','Medium','Dark'];
  var COL={none:''}; for(var c in SH) for(var i=0;i<3;i++) COL[c+'-'+i]=SH[c][i];
  if(S.ov!=='none'&&!COL[S.ov]) S.ov=(COL[S.ov+'-1']?S.ov+'-1':'none');
  var css=document.createElement('style');
  css.textContent=
   '#mbhOv{position:fixed;inset:0;pointer-events:none;mix-blend-mode:multiply;z-index:50}'+
   'body.mbh-lm .el{transition:none!important}'+
   'body.mbh-bw #stage{filter:grayscale(1) contrast(1.15)}'+
   '#mbhBtn{position:fixed;left:50%;transform:translateX(-50%);bottom:6px;z-index:60;font:600 15px Carlito,Calibri,sans-serif;background:#1F4E9A;color:#fff;border:0;border-radius:18px;padding:6px 14px;cursor:pointer;opacity:.85}'+
   '#mbhBtn:focus-visible,#mbhPan button:focus-visible{outline:3px solid #FFB300;outline-offset:2px}'+
   '#mbhPan{position:fixed;left:50%;transform:translateX(-50%);bottom:48px;z-index:61;background:#fff;border:2px solid #1F4E9A;border-radius:12px;padding:12px 14px;font:16px Carlito,Calibri,sans-serif;color:#1a1a1a;box-shadow:0 4px 18px rgba(0,0,0,.25);display:none;max-width:92vw;max-height:80vh;overflow:auto}'+
   '#mbhPan h2{font-size:17px;margin:0 0 8px;color:#1F4E9A}'+
   '#mbhPan .row{margin:6px 0 10px}#mbhPan .lab{font-weight:700;margin-bottom:4px}'+
   '#mbhPan button{font:inherit;border:2px solid #90A4AE;background:#fff;border-radius:8px;padding:5px 10px;margin:2px;cursor:pointer;min-height:36px}'+
   '#mbhPan button[aria-pressed=true]{border-color:#1F4E9A;background:#E3F2FD;font-weight:700}'+
   '#mbhPan .sh{display:flex;align-items:center;flex-wrap:wrap}#mbhPan .cn{display:inline-block;width:64px;font-weight:700}'+
   '#mbhPan .sw{display:inline-block;width:14px;height:14px;border:1px solid #888;border-radius:3px;vertical-align:-2px;margin-right:5px}';
  document.head.appendChild(css);
  var ov=document.createElement('div'); ov.id='mbhOv'; document.body.appendChild(ov);
  var btn=document.createElement('button'); btn.id='mbhBtn'; btn.type='button'; btn.textContent='⚙ Settings'; btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','mbhPan');
  var pan=document.createElement('div'); pan.id='mbhPan'; pan.setAttribute('role','dialog'); pan.setAttribute('aria-label','Lesson settings');
  var h='<h2>Lesson settings</h2><div class="row"><div class="lab">Colour overlay</div>';
  h+='<div><button type="button" data-ov="none"><span class="sw" style="background:#fff"></span>None</button></div>';
  for(var c in SH){ h+='<div class="sh"><span class="cn">'+NAME[c]+'</span>'; for(var i=0;i<3;i++) h+='<button type="button" data-ov="'+c+'-'+i+'" aria-label="'+LV[i]+' '+NAME[c].toLowerCase()+'"><span class="sw" style="background:'+SH[c][i]+'"></span>'+LV[i]+'</button>'; h+='</div>'; }
  h+='</div><div class="row"><div class="lab">Read aloud</div><button type="button" id="mbhRead">🔊 Read this slide</button><button type="button" id="mbhStop">⏹ Stop</button></div>';
  h+='<div class="row"><div class="lab">Black and white</div><button type="button" id="mbhBw">Black and white</button></div>';
  h+='<div class="row"><div class="lab">Movement</div><button type="button" id="mbhLm">Less motion</button></div>';
  h+='<div style="text-align:right"><button type="button" id="mbhClose">Close</button></div>';
  pan.innerHTML=h; document.body.appendChild(btn); document.body.appendChild(pan);
  ['click','mousedown'].forEach(function(t){ pan.addEventListener(t,function(e){ e.stopPropagation(); }); btn.addEventListener(t,function(e){ e.stopPropagation(); }); });
  /* keys: Enter and Space on a settings button press that button only; arrow keys still move the lesson on */
  [pan,btn].forEach(function(n){ n.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '||e.key==='Escape') e.stopPropagation(); }); });
  function paint(){
    ov.style.background=COL[S.ov]||''; ov.style.display=S.ov==='none'?'none':'block';
    [].forEach.call(pan.querySelectorAll('[data-ov]'),function(b){ b.setAttribute('aria-pressed',b.getAttribute('data-ov')===S.ov?'true':'false'); });
    document.body.classList.toggle('mbh-lm',S.lm); window.__fast=S.lm;
    document.body.classList.toggle('mbh-bw',S.bw); var bw=document.getElementById('mbhBw'); bw.setAttribute('aria-pressed',S.bw?'true':'false'); bw.textContent=S.bw?'Black and white: ON':'Black and white: OFF';
    var lm=document.getElementById('mbhLm'); lm.setAttribute('aria-pressed',S.lm?'true':'false'); lm.textContent=S.lm?'Less motion: ON':'Less motion: OFF';
  }
  function open(o){ pan.style.display=o?'block':'none'; btn.setAttribute('aria-expanded',o?'true':'false'); if(o){ var f=pan.querySelector('button'); if(f) f.focus(); } }
  btn.addEventListener('click',function(){ open(pan.style.display!=='block'); });
  document.getElementById('mbhClose').addEventListener('click',function(){ open(false); btn.focus(); });
  pan.addEventListener('keydown',function(e){ if(e.key==='Escape'){ open(false); btn.focus(); } });
  [].forEach.call(pan.querySelectorAll('[data-ov]'),function(b){ b.addEventListener('click',function(){ S.ov=b.getAttribute('data-ov'); save(); paint(); }); });
  document.getElementById('mbhBw').addEventListener('click',function(){ S.bw=!S.bw; save(); paint(); });
  document.getElementById('mbhLm').addEventListener('click',function(){ S.lm=!S.lm; save(); paint(); });
  function say(t){ return t.replace(/−/g,' minus ').replace(/×/g,' times ').replace(/÷/g,' divided by ').replace(/=/g,' equals ').replace(/°/g,' degrees ').replace(/→/g,' goes to ').replace(/²/g,' squared ').replace(/³/g,' cubed ').replace(/[✓✔]/g,' correct ').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,' ').replace(/\s+/g,' ').trim(); }
  function visibleText(){
    var sl=document.querySelector('.slide.on'); if(!sl) return '';
    var items=[];
    [].forEach.call(sl.querySelectorAll('.el'),function(d){
      if(d.classList.contains('hid')) return; var cs=getComputedStyle(d); if(cs.visibility==='hidden'||cs.opacity==='0'||cs.display==='none') return;
      var t=(d.innerText||'').trim(); if(!t) return; var r=d.getBoundingClientRect(); if(r.width===0) return;
      if(/^(🏠\s*)?Menu$/.test(t)) return; items.push({t:t,y:Math.round(r.top/8),x:r.left});
    });
    items.sort(function(a,b){ return a.y-b.y||a.x-b.x; });
    return items.map(function(i){ return say(i.t); }).join('. ');
  }
  document.getElementById('mbhRead').addEventListener('click',function(){
    if(!('speechSynthesis' in window)){ alert('Read aloud does not work in this browser.'); return; }
    speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(visibleText()); u.lang='en-GB'; u.rate=0.9;
    var v=speechSynthesis.getVoices().filter(function(v){ return /en-GB/i.test(v.lang); })[0]; if(v) u.voice=v; speechSynthesis.speak(u);
  });
  document.getElementById('mbhStop').addEventListener('click',function(){ if('speechSynthesis' in window) speechSynthesis.cancel(); });
  addEventListener('hashchange',function(){ if('speechSynthesis' in window) speechSynthesis.cancel(); });
  paint();
})();
