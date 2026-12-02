/* MathsByHasan lesson settings (2 Dec 2026). One shared file for every lesson page.
   Colour overlay, read the slide aloud (British voice), less motion. Choices are kept on this device only. */
(function(){
  var KEY='mbh-lesson-settings', S={ov:'none',lm:false,bw:false,zm:100};
  try{ var j=JSON.parse(localStorage.getItem(KEY)||'{}'); if(j&&typeof j==='object'){ S.ov=j.ov||'none'; S.lm=!!j.lm; S.bw=!!j.bw; if(j.zm) S.zm=+j.zm; if(typeof j.st==='number') S.st=j.st; } }catch(e){}
  /* movement is ON unless the student presses Less motion (2 Dec 2026: the Windows 'reduce animations' setting is often on in college and switched every move off) */
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }
  /* 2 Dec 2026: pick a colour, then drag ONE line from light to dark */
  var SH={cream:['#FFF8DC','#FFD970'],yellow:['#FFFBC8','#FFE01A'],blue:['#DCEEFF','#3D95EA'],green:['#DDF3DE','#4DB554'],pink:['#FDE3EC','#EA5A8D']};
  var NAME={cream:'Cream',yellow:'Yellow',blue:'Blue',green:'Green',pink:'Pink'};
  if(S.ov!=='none'){ S.ov=String(S.ov).split('-')[0]; if(!SH[S.ov]) S.ov='none'; }
  if(typeof S.st!=='number') S.st=40;
  function mix(a,b,t){ var x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16); var r=function(sh){ return Math.round(((x>>sh)&255)*(1-t)+((y>>sh)&255)*t); }; return 'rgb('+r(16)+','+r(8)+','+r(0)+')'; }
  function colour(){ return S.ov==='none'?'':mix(SH[S.ov][0],SH[S.ov][1],S.st/100); }
  var css=document.createElement('style');
  css.textContent=
   '#mbhOv{position:fixed;inset:0;pointer-events:none;mix-blend-mode:multiply;z-index:50}'+
   'body.mbh-lm .el{transition:none!important}'+
   'body.mbh-bw #stage{filter:grayscale(1) contrast(1.15)}'+
   '#mbhBtn{position:fixed;left:50%;transform:translateX(-50%);bottom:6px;z-index:60;font:600 15px Carlito,Calibri,sans-serif;background:#1F4E9A;color:#fff;border:0;border-radius:18px;padding:6px 14px;cursor:pointer;opacity:.85}'+
   '#mbhPause{position:fixed;left:calc(50% + 80px);bottom:6px;z-index:60;font:600 15px Carlito,Calibri,sans-serif;background:#fff;color:#1F4E9A;border:2px solid #1F4E9A;border-radius:18px;padding:4px 12px;cursor:pointer}'+
   'body.paused #mbhPause{background:#C00000;color:#fff;border-color:#C00000}'+
   '.mbh-hl{background:#FFE600!important;color:#000!important;border-radius:4px;box-shadow:0 0 0 3px #FFE600}'+
   'body.mbh-rm .slide.on .el .tx{cursor:help}'+
   '#mbhBtn:focus-visible,#mbhPause:focus-visible,#mbhPan button:focus-visible{outline:3px solid #FFB300;outline-offset:2px}'+
   '#mbhPan{position:fixed;left:50%;transform:translateX(-50%);bottom:48px;z-index:61;background:#fff;border:2px solid #1F4E9A;border-radius:12px;padding:12px 14px;font:16px Carlito,Calibri,sans-serif;color:#1a1a1a;box-shadow:0 4px 18px rgba(0,0,0,.25);display:none;max-width:92vw;max-height:80vh;overflow:auto}'+
   '#mbhPan h2{font-size:17px;margin:0 0 8px;color:#1F4E9A}'+
   '#mbhPan .row{margin:6px 0 10px}#mbhPan .lab{font-weight:700;margin-bottom:4px}'+
   '#mbhPan button{font:inherit;border:2px solid #90A4AE;background:#fff;border-radius:8px;padding:5px 10px;margin:2px;cursor:pointer;min-height:36px}'+
   '#mbhPan button[aria-pressed=true]{border-color:#1F4E9A;background:#E3F2FD;font-weight:700}'+
   '#mbhPan .sl{display:flex;align-items:center;gap:8px;margin-top:8px}#mbhPan .sl input{flex:1;height:28px;cursor:pointer}'+
   '#mbhPan .sw{display:inline-block;width:14px;height:14px;border:1px solid #888;border-radius:3px;vertical-align:-2px;margin-right:5px}';
  document.head.appendChild(css);
  var ov=document.createElement('div'); ov.id='mbhOv'; document.body.appendChild(ov);
  var btn=document.createElement('button'); btn.id='mbhBtn'; btn.type='button'; btn.textContent='⚙ Settings'; btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','mbhPan');
  var pan=document.createElement('div'); pan.id='mbhPan'; pan.setAttribute('role','dialog'); pan.setAttribute('aria-label','Lesson settings');
  var h='<h2>Lesson settings</h2><div class="row"><div class="lab">Colour overlay</div>';
  h+='<button type="button" data-ov="none"><span class="sw" style="background:#fff"></span>None</button>';
  for(var c in SH) h+='<button type="button" data-ov="'+c+'"><span class="sw" style="background:'+mix(SH[c][0],SH[c][1],0.6)+'"></span>'+NAME[c]+'</button>';
  h+='<div class="sl"><span>Light</span><input type="range" id="mbhSt" min="0" max="100" step="1" aria-label="Colour strength, light to dark"><span>Dark</span></div>';
  h+='</div><div class="row"><div class="lab">Text size</div>'+[100,125,150,200].map(function(z){return '<button type="button" data-zm="'+z+'">'+z+'%</button>';}).join('')+'</div>';
  h+='<div class="row"><div class="lab">Read aloud</div><button type="button" id="mbhRead">🔊 Read this slide</button><button type="button" id="mbhStop">⏹ Stop</button><br><button type="button" id="mbhRm">🧮 Read the maths, one part at a time: OFF</button></div>';
  h+='<div class="row"><div class="lab">Black and white</div><button type="button" id="mbhBw">Black and white</button></div>';
  h+='<div class="row"><div class="lab">Movement</div><button type="button" id="mbhLm">Less motion</button></div>';
  h+='<div style="text-align:right"><button type="button" id="mbhClose">Close</button></div>';
  pan.innerHTML=h; document.body.appendChild(btn); document.body.appendChild(pan);
  ['click','mousedown'].forEach(function(t){ pan.addEventListener(t,function(e){ e.stopPropagation(); }); btn.addEventListener(t,function(e){ e.stopPropagation(); }); });
  /* keys: Enter and Space on a settings button press that button only; arrow keys still move the lesson on */
  [pan,btn].forEach(function(n){ n.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '||e.key==='Escape') e.stopPropagation(); }); });
  function paint(){
    ov.style.background=colour(); ov.style.display=S.ov==='none'?'none':'block'; var sl=document.getElementById('mbhSt'); sl.value=S.st; sl.disabled=(S.ov==='none');
    [].forEach.call(pan.querySelectorAll('[data-ov]'),function(b){ b.setAttribute('aria-pressed',b.getAttribute('data-ov')===S.ov?'true':'false'); });
    document.body.classList.toggle('mbh-lm',S.lm); window.__fast=S.lm;
    document.body.classList.toggle('mbh-bw',S.bw); var bw=document.getElementById('mbhBw'); bw.setAttribute('aria-pressed',S.bw?'true':'false'); bw.textContent=S.bw?'Black and white: ON':'Black and white: OFF';
    [].forEach.call(pan.querySelectorAll('[data-zm]'),function(b){ b.setAttribute('aria-pressed',(+b.getAttribute('data-zm'))===S.zm?'true':'false'); });
    var lm=document.getElementById('mbhLm'); lm.setAttribute('aria-pressed',S.lm?'true':'false'); lm.textContent=S.lm?'Less motion: ON':'Less motion: OFF';
  }
  function open(o){ pan.style.display=o?'block':'none'; btn.setAttribute('aria-expanded',o?'true':'false'); if(o){ var f=pan.querySelector('button'); if(f) f.focus(); } }
  btn.addEventListener('click',function(){ open(pan.style.display!=='block'); });
  document.getElementById('mbhClose').addEventListener('click',function(){ open(false); btn.focus(); });
  pan.addEventListener('keydown',function(e){ if(e.key==='Escape'){ open(false); btn.focus(); } });
  [].forEach.call(pan.querySelectorAll('[data-ov]'),function(b){ b.addEventListener('click',function(){ S.ov=b.getAttribute('data-ov'); save(); paint(); }); });
  document.getElementById('mbhSt').addEventListener('input',function(e){ S.st=+e.target.value; save(); paint(); });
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
  addEventListener('hashchange',function(){ if('speechSynthesis' in window) speechSynthesis.cancel(); if(typeof rmBusy!=='undefined'&&rmBusy){ unwrap(rmBusy); rmBusy=null; } if(typeof paintPause==='function') paintPause(); });

  /* ---- 2 Dec 2026: PAUSE button (always on screen) ---- */
  var pb=document.createElement('button'); pb.id='mbhPause'; pb.type='button'; document.body.appendChild(pb);
  function pausedNow(){ return !!(window.__deck&&window.__deck.paused); }
  function paintPause(){ pb.textContent=pausedNow()?'▶ Resume':'⏸ Pause'; pb.setAttribute('aria-pressed',pausedNow()?'true':'false'); }
  ['click','mousedown'].forEach(function(t){ pb.addEventListener(t,function(e){ e.stopPropagation(); }); });
  pb.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' ') e.stopPropagation(); });
  pb.addEventListener('click',function(){ if(!window.__deck) return; if(pausedNow()){ window.__deck.resume(); try{speechSynthesis.resume();}catch(e){} } else { window.__deck.pause(); try{speechSynthesis.pause();}catch(e){} } paintPause(); });
  paintPause();

  /* ---- TEXT SIZE: makes the whole slide bigger; the page then scrolls so nothing is cut or covered ---- */
  var stage=document.getElementById('stage'), spacer=document.createElement('div'); spacer.style.cssText='position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none'; document.body.appendChild(spacer);
  var applying=false;
  function applyZoom(){ if(!stage||applying) return; applying=true; var W=stage.offsetWidth,H=stage.offsetHeight; var s=Math.min(innerWidth/W,innerHeight/H), z=S.zm/100;
    if(z<=1){ document.documentElement.style.overflow=''; document.body.style.overflow=''; document.body.classList.remove('mbh-zoomed'); spacer.style.width='1px'; spacer.style.height='1px'; stage.style.transform='scale('+s+')'; stage.style.left=((innerWidth-W*s)/2)+'px'; stage.style.top=((innerHeight-H*s)/2)+'px'; }
    else { var k=s*z; document.documentElement.style.overflow='auto'; document.body.style.overflow='visible'; document.body.classList.add('mbh-zoomed'); stage.style.transform='scale('+k+')'; stage.style.left=Math.max(0,(innerWidth-W*k)/2)+'px'; stage.style.top='0px'; spacer.style.width=(W*k)+'px'; spacer.style.height=(H*k+60)+'px'; }
    applying=false; }
  if(stage) new MutationObserver(function(){ if(!applying&&S.zm!==100) setTimeout(applyZoom,0); }).observe(stage,{attributes:true,attributeFilter:['style']});
  addEventListener('resize',function(){ setTimeout(applyZoom,0); });
  [].forEach.call(pan.querySelectorAll('[data-zm]'),function(b){ b.addEventListener('click',function(){ S.zm=+b.getAttribute('data-zm'); save(); paint(); applyZoom(); }); });
  /* when the slide is bigger: hold and drag (mouse or finger) to move around it; a short click still moves the lesson on */
  var drag=null, dragged=false, sc=function(){ return document.scrollingElement||document.documentElement; };
  document.addEventListener('pointerdown',function(e){ if(S.zm===100||e.button!==0||e.target.closest('#mbhPan,#mbhBtn,#mbhPause,#bar')) return; drag={x:e.clientX,y:e.clientY,l:sc().scrollLeft,t:sc().scrollTop}; dragged=false; },true);
  document.addEventListener('pointermove',function(e){ if(!drag) return; var dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(!dragged&&Math.abs(dx)+Math.abs(dy)>8){ dragged=true; document.body.style.cursor='grabbing'; } if(dragged){ sc().scrollLeft=drag.l-dx; sc().scrollTop=drag.t-dy; e.preventDefault(); } },true);
  document.addEventListener('pointerup',function(){ if(drag){ drag=null; document.body.style.cursor=''; } },true);
  document.addEventListener('dragstart',function(e){ if(S.zm!==100) e.preventDefault(); },true);   /* stop the browser dragging a picture instead of the page */
  document.addEventListener('click',function(e){ if(dragged){ dragged=false; e.stopPropagation(); e.preventDefault(); } },true);
  css.textContent+='html.mbh-zoomed,body.mbh-zoomed{touch-action:pan-x pan-y}body.mbh-zoomed img{-webkit-user-drag:none;user-select:none}';

  /* ---- READ THE MATHS ONE PART AT A TIME: tap a line; each number, sign and word is read and lit up in turn ---- */
  var RM=false, rmBusy=null;
  var WORD={'−':'minus','-':'minus','+':'plus','×':'times','÷':'divided by','=':'equals','→':'goes to','°':'degrees','²':'squared','³':'cubed','(':'open bracket',')':'close bracket','%':'percent',':':'to','π':'pie','≈':'is about'};
  function speakTerm(t){ var w=t.replace(/−/g,'-'); if(WORD[t]) return WORD[t]; if(/^-\d/.test(w)) return 'minus '+w.slice(1); return t.replace(/°/g,' degrees').replace(/²/g,' squared'); }
  function tokens(el){ var out=[], walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null,false), n, list=[];
    while((n=walk.nextNode())) list.push(n);
    list.forEach(function(node){ var parts=node.nodeValue.split(/(\s+|[−+×÷=→()%:≈]|-(?=\s)|°|²|³)/); if(parts.length<2&&!node.nodeValue.trim()) return;
      var frag=document.createDocumentFragment(); parts.forEach(function(p){ if(!p) return; if(/^\s+$/.test(p)){ frag.appendChild(document.createTextNode(p)); return; } var sp=document.createElement('span'); sp.className='mbh-t'; sp.textContent=p; frag.appendChild(sp); out.push(sp); });
      node.parentNode.replaceChild(frag,node); });
    return out; }
  function unwrap(el){ [].forEach.call(el.querySelectorAll('span.mbh-t'),function(sp){ sp.replaceWith(document.createTextNode(sp.textContent)); }); el.normalize(); }
  function readParts(el){ if(!('speechSynthesis' in window)) return; speechSynthesis.cancel(); if(rmBusy){ unwrap(rmBusy); rmBusy=null; }
    var ts=tokens(el); rmBusy=el; var v=speechSynthesis.getVoices().filter(function(v){ return /en-GB/i.test(v.lang); })[0]; var k=0;
    function nxt(){ ts.forEach(function(t){ t.classList.remove('mbh-hl'); }); if(k>=ts.length||rmBusy!==el){ if(rmBusy===el){ unwrap(el); rmBusy=null; } return; }
      var t=ts[k++]; t.classList.add('mbh-hl'); var u=new SpeechSynthesisUtterance(speakTerm(t.textContent)); u.lang='en-GB'; u.rate=0.85; if(v) u.voice=v; u.onend=function(){ setTimeout(nxt,250); }; u.onerror=u.onend; speechSynthesis.speak(u); }
    nxt(); }
  document.addEventListener('click',function(e){ if(!RM) return; var el=e.target.closest&&e.target.closest('.slide.on .el'); if(!el||e.target.closest('#mbhPan,#mbhBtn,#mbhPause')) return; var tx=el.querySelector('.tx')||el; if(!(tx.innerText||'').trim()) return; e.stopPropagation(); e.preventDefault(); readParts(tx); },true);
  document.getElementById('mbhRm').addEventListener('click',function(){ RM=!RM; document.body.classList.toggle('mbh-rm',RM); this.textContent='🧮 Read the maths, one part at a time: '+(RM?'ON (tap a line)':'OFF'); this.setAttribute('aria-pressed',RM?'true':'false'); if(!RM){ try{speechSynthesis.cancel();}catch(e){} if(rmBusy){ unwrap(rmBusy); rmBusy=null; } } });
  paint(); if(S.zm!==100) setTimeout(applyZoom,50);
})();
