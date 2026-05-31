/* ====== Bonnes adresses du Maroc — logique ====== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---- icônes ---- */
const ICON = {
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h3l1.5 5-2 1.5a12 12 0 0 0 6 6l1.5-2 5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  web:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="12 3 14.6 8.6 20.8 9.3 16.2 13.5 17.5 19.6 12 16.4 6.5 19.6 7.8 13.5 3.2 9.3 9.4 8.6"/></svg>',
};

/* ---- prix : bracket -> niveau 1..4 ---- */
function priceLevel(d){
  const b=(d.b||'').toLowerCase();
  if(/très chic/.test(b)) return 4;
  if(/chic/.test(b)) return 3;            // "chic" et "prix moyens à chic"
  if(/moyen/.test(b)) return 2;
  if(/marché|camping|auberge/.test(b)) return 1;
  // pas de bracket : déduire du prix mini si dispo
  if(d.pmin!=null){ if(d.pmin>=900)return 4; if(d.pmin>=450)return 3; if(d.pmin>=180)return 2; return 1; }
  return 0;
}
function priceGlyph(d){
  const lv=priceLevel(d);
  if(!lv) return '';
  return '<span class="price">'+'€'.repeat(lv)+'<span class="off">'+'€'.repeat(4-lv)+'</span></span>';
}
function priceText(d){
  if(d.pmin==null) return '';
  const v=d.pmin===d.pmax?d.pmin:d.pmin+'–'+d.pmax;
  return v+' MAD';
}

/* ---- état ---- */
const cats=[...new Set(DATA.map(d=>d.c))];
const catOrder=["Hébergement","Restauration","Café & douceurs","Bar & sorties","À voir","Achats","Bien-être","Pratique"];
cats.sort((a,b)=>catOrder.indexOf(a)-catOrder.indexOf(b));
const state={ q:'', ville:'', cats:new Set(cats), prices:new Set(), cdc:false };

/* ---- carte ---- */
const map=L.map('map',{zoomControl:true,attributionControl:true}).setView([31.3,-7.2],5.6);
L.control.zoom({position:'topright'});
map.zoomControl.setPosition('topright');
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{
  maxZoom:19, subdomains:'abcd',
  attribution:'&copy; OpenStreetMap, &copy; CARTO · Guide du Routard'
}).addTo(map);

let markers=[];                 // {marker, idx}
const markerByIdx={};

function radius(d){ return d.cdc?7 : d.gp==='etablissement'?5.5 : d.gp==='rue'?5 : 4.5; }
function fillOp(d){ return d.gp==='ville'?0.42:0.92; }

function popupHTML(d){
  const col=COLORS[d.c];
  let body='<div class="pop"><div class="pn">'+(d.cdc?'<span class="star" style="color:var(--ocre)">'+ICON.star+'</span>':'')+esc(d.n)+'</div>';
  body+='<div class="pmeta"><span class="pt" style="background:'+col+'">'+d.c+'</span>';
  if(d.b) body+='<span class="pb">'+esc(d.b)+'</span>';
  if(priceText(d)) body+='<span class="pb" style="color:var(--mint);border-color:var(--mint)">'+priceText(d)+'</span>';
  body+='</div>';
  body+='<div class="prow">'+ICON.pin+'<span>'+(d.a?esc(d.a)+', ':'')+d.v+'</span></div>';
  if(d.tel) body+='<div class="prow">'+ICON.phone+'<span>'+d.tel.join(' · ')+'</span></div>';
  if(d.w) body+='<div class="prow">'+ICON.web+'<a href="http://'+d.w+'" target="_blank" rel="noopener">'+d.w+'</a></div>';
  if(d.gp==='ville') body+='<div class="approx">'+ICON.pin+'Position approximative (centre-ville)</div>';
  body+='</div>';
  return body;
}

function buildMarkers(){
  markers.forEach(m=>map.removeLayer(m.marker));
  markers=[];
  DATA.forEach((d,i)=>{
    const m=L.circleMarker([d.lat,d.lon],{
      radius:radius(d),
      color:d.cdc?'#C8851F':'#fff',
      weight:d.cdc?2.2:1.2,
      fillColor:COLORS[d.c],
      fillOpacity:fillOp(d),
      dashArray:d.gp==='ville'?'2 2':null,
    });
    m.bindPopup(()=>popupHTML(d));
    m.bindTooltip(d.n,{className:'mk-lab',direction:'top',offset:[0,-4]});
    m.on('click',()=>focusCard(i));
    m._idx=i;
    markerByIdx[i]=m;
    markers.push({marker:m,idx:i});
  });
}

/* ---- rendu galerie ---- */
function cardHTML(d,i){
  const col=COLORS[d.c];
  return '<article class="card" data-i="'+i+'" style="--c:'+col+'">'
    +'<div class="card-spine"></div><div class="card-body">'
    +'<div class="card-head"><h3 class="card-name">'
      +(d.cdc?'<span class="star">'+ICON.star+'</span>':'')+esc(d.n)+'</h3>'
      +priceGlyph(d)+'</div>'
    +'<div class="tags"><span class="tag tag-cat">'+d.c+'</span>'
      +'<span class="tag tag-type">'+esc(d.t)+'</span>'
      +(d.b?'<span class="tag tag-bracket">'+esc(d.b)+'</span>':'')+'</div>'
    +(d.a?'<p class="addr">'+ICON.pin+'<span>'+esc(d.a)+'</span></p>':'')
    +'<div class="card-foot"><span class="city-pill">'+ICON.pin+d.v+'</span>'
      +'<div class="links">'
        +(d.tel?'<a class="iconbtn" href="tel:'+d.tel[0].replace(/[^0-9+]/g,'')+'" title="'+d.tel.join(', ')+'" onclick="event.stopPropagation()">'+ICON.phone+'</a>':'')
        +(d.w?'<a class="iconbtn" href="http://'+d.w+'" target="_blank" rel="noopener" title="'+d.w+'" onclick="event.stopPropagation()">'+ICON.web+'</a>':'')
      +'</div></div>'
    +'</div></article>';
}

function match(d){
  if(state.q && !d.n.toLowerCase().includes(state.q) && !(d.a||'').toLowerCase().includes(state.q)) return false;
  if(state.ville && d.v!==state.ville) return false;
  if(!state.cats.has(d.c)) return false;
  if(state.cdc && !d.cdc) return false;
  if(state.prices.size){ const lv=priceLevel(d); if(!state.prices.has(lv)) return false; }
  return true;
}

let visibleIdx=[];
function render(){
  const g=$('#gallery'); 
  visibleIdx=[];
  let html='';
  DATA.forEach((d,i)=>{ if(match(d)){ visibleIdx.push(i); html+=cardHTML(d,i); } });
  if(!visibleIdx.length){
    html='<div class="empty"><span class="serif">Aucune adresse ne correspond.</span>Élargissez la recherche ou réinitialisez les filtres.</div>';
  }
  g.innerHTML=html;

  // markers
  markers.forEach(({marker,idx})=>{
    if(match(DATA[idx])){ if(!map.hasLayer(marker)) marker.addTo(map); }
    else if(map.hasLayer(marker)) map.removeLayer(marker);
  });

  // count
  $('#results').innerHTML='<b>'+visibleIdx.length+'</b> adresse'+(visibleIdx.length>1?'s':'');

  // section header
  const st=$('#secTitle'), tag=$('#secTag');
  if(state.ville){ st.textContent=state.ville; tag.textContent=VILLE_META[state.ville]?.tag||''; }
  else if(state.cdc){ st.textContent='Les coups de cœur'; tag.textContent='nos adresses préférées, ville par ville'; }
  else { st.textContent='Toutes les adresses'; tag.textContent=''; }
}

/* ---- interactions carte <-> fiches ---- */
let activeIdx=null;
function focusCard(i){
  const card=$('.card[data-i="'+i+'"]');
  setActive(i,true);
  if(card){
    const col=$('.gallery-col');
    const y=card.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toolbar-h'))||120) - 16;
    window.scrollTo({top:y,behavior:'smooth'});
  }
}
function setActive(i,openPopup){
  if(activeIdx!=null){ const p=$('.card[data-i="'+activeIdx+'"]'); if(p)p.classList.remove('active'); }
  activeIdx=i;
  const card=$('.card[data-i="'+i+'"]'); if(card) card.classList.add('active');
  const m=markerByIdx[i];
  if(m){
    const d=DATA[i];
    if(openPopup){ map.flyTo([d.lat,d.lon], Math.max(map.getZoom(),14), {duration:.6}); m.openPopup(); }
  }
}

/* clic / survol fiche */
$('#gallery').addEventListener('click',e=>{
  const card=e.target.closest('.card'); if(!card) return;
  const i=+card.dataset.i;
  setActive(i,true);
  if(window.innerWidth<=920){ // bascule auto vers la carte sur mobile
    document.body.classList.add('show-map'); setView('map');
    setTimeout(()=>{ map.invalidateSize(); const d=DATA[i]; map.flyTo([d.lat,d.lon],14); markerByIdx[i].openPopup(); },300);
  }
});
$('#gallery').addEventListener('mouseover',e=>{
  const card=e.target.closest('.card'); if(!card) return;
  const m=markerByIdx[+card.dataset.i]; if(m && window.innerWidth>920) m.setStyle({weight:3,radius:radius(DATA[+card.dataset.i])+2});
});
$('#gallery').addEventListener('mouseout',e=>{
  const card=e.target.closest('.card'); if(!card) return;
  const d=DATA[+card.dataset.i]; const m=markerByIdx[+card.dataset.i];
  if(m) m.setStyle({weight:d.cdc?2.2:1.2,radius:radius(d)});
});

/* ---- ville chips (hero) ---- */
function topCities(){
  return Object.entries(VILLE_META).sort((a,b)=>b[1].n-a[1].n).map(e=>e[0]);
}
function buildCityChips(){
  const box=$('#cityChips');
  box.innerHTML='';
  const all=document.createElement('button');
  all.className='citychip on'; all.dataset.v='';
  all.innerHTML='<b>Tout le Maroc</b><span>519 adresses · 20 villes</span>';
  box.appendChild(all);
  topCities().forEach(v=>{
    const m=VILLE_META[v];
    const b=document.createElement('button');
    b.className='citychip'; b.dataset.v=v;
    b.innerHTML='<b>'+v+'</b><span>'+(m.tag||(m.n+' adresses'))+'</span>';
    box.appendChild(b);
  });
  box.addEventListener('click',e=>{
    const c=e.target.closest('.citychip'); if(!c) return;
    selectVille(c.dataset.v);
  });
}

/* ---- ville select ---- */
function buildVilleSelect(){
  const sel=$('#ville');
  VILLES.forEach(v=>{ const o=document.createElement('option'); o.value=v; o.textContent=v+' ('+VILLE_META[v].n+')'; sel.appendChild(o); });
  sel.addEventListener('change',()=>selectVille(sel.value));
}
function selectVille(v){
  state.ville=v;
  $('#ville').value=v;
  $$('#cityChips .citychip').forEach(c=>c.classList.toggle('on',c.dataset.v===v));
  render();
  if(v){ const m=VILLE_META[v]; const pts=DATA.filter(d=>d.v===v).map(d=>[d.lat,d.lon]);
    if(pts.length) map.fitBounds(pts,{maxZoom:14,padding:[40,40]}); }
  else map.setView([31.3,-7.2],5.6);
}

/* ---- category chips ---- */
function buildCatChips(){
  const box=$('#catChips');
  const counts={}; DATA.forEach(d=>counts[d.c]=(counts[d.c]||0)+1);
  cats.forEach(c=>{
    const b=document.createElement('button');
    b.className='catchip on'; b.dataset.c=c; b.style.setProperty('--c',COLORS[c]);
    b.innerHTML='<span class="dot"></span>'+c+' <span class="cnt">'+counts[c]+'</span>';
    box.appendChild(b);
  });
  box.addEventListener('click',e=>{
    const b=e.target.closest('.catchip'); if(!b) return;
    const c=b.dataset.c;
    // si toutes actives -> isoler celle-ci ; sinon toggle
    if(state.cats.size===cats.length){ state.cats=new Set([c]); }
    else if(state.cats.has(c)){ state.cats.delete(c); if(!state.cats.size) state.cats=new Set(cats); }
    else state.cats.add(c);
    syncCatChips(); render();
  });
}
function syncCatChips(){ $$('#catChips .catchip').forEach(b=>b.classList.toggle('on',state.cats.has(b.dataset.c))); }

/* ---- prix ---- */
$('#priceGroup').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  const p=+b.dataset.p;
  if(state.prices.has(p)) state.prices.delete(p); else state.prices.add(p);
  b.classList.toggle('on'); render();
});

/* ---- coups de cœur ---- */
$('#cdcToggle').addEventListener('click',()=>{
  state.cdc=!state.cdc;
  $('#cdcToggle').classList.toggle('on',state.cdc);
  render();
});

/* ---- recherche ---- */
let qt;
$('#q').addEventListener('input',e=>{ clearTimeout(qt); qt=setTimeout(()=>{ state.q=e.target.value.toLowerCase().trim(); render(); },140); });

/* ---- reset ---- */
$('#reset').addEventListener('click',()=>{
  state.q=''; state.ville=''; state.cats=new Set(cats); state.prices=new Set(); state.cdc=false;
  $('#q').value=''; $('#ville').value='';
  $('#cdcToggle').classList.remove('on');
  $$('#priceGroup button').forEach(b=>b.classList.remove('on'));
  $$('#cityChips .citychip').forEach(c=>c.classList.toggle('on',c.dataset.v===''));
  syncCatChips();
  map.setView([31.3,-7.2],5.6);
  render();
});

/* ---- mobile view toggle ---- */
function setView(v){
  document.body.classList.toggle('show-map',v==='map');
  $$('#viewToggle button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  if(v==='map') setTimeout(()=>map.invalidateSize(),250);
}
$('#viewToggle').addEventListener('click',e=>{ const b=e.target.closest('button'); if(b) setView(b.dataset.v); });

/* ---- mesure hauteur toolbar pour le sticky de la carte ---- */
function measure(){
  const tb=$('#toolbar').offsetHeight;
  document.documentElement.style.setProperty('--toolbar-h', tb+'px');
}
window.addEventListener('resize',()=>{ measure(); map.invalidateSize(); });

/* ---- util ---- */
function esc(s){ return (s==null?'':String(s)).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* ---- init ---- */
buildCityChips();
buildVilleSelect();
buildCatChips();
buildMarkers();
markers.forEach(m=>m.marker.addTo(map));
render();
measure();
setTimeout(measure,200);
