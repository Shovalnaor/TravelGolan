'use strict';
/* ============================================================
   גולן בדצמבר — לוגיקת האפליקציה
   ============================================================ */
const BASE={lat:33.17944,lng:35.77139,name:'קיבוץ אל-רום'};
const CAT={
  food:{t:'אוכל',c:'#B23A2A',ic:'i-star'},
  cafe:{t:'קפה',c:'#A4662B',ic:'i-clock'},
  winery:{t:'יקב',c:'#6B3F7A'},
  indoor:{t:'מקורה',c:'#2E6B4F',ic:'i-roof'},
  nature:{t:'טבע',c:'#2F6E4A'},
  snow:{t:'שלג',c:'#2F6E8F'}
};
const ROOF={full:{t:'מקורה ומחומם',cls:'roof'},partial:{t:'מקורה חלקית',cls:''},none:{t:'בחוץ',cls:'out'}};
const BABYL={great:'מצוין עם בת שנה',ok:'אפשרי בזהירות',evening:'זוגי / ערב'};

let S={
  view:'today', mode:'dry', day:'wed', track:'A', mapOn:false,
  f:{cat:'all',drive:99,roof:'all',baby:'all',open:'all',sort:'drive',q:''},
  plan:null, packed:{}, sheet:null
};
try{ S.plan=JSON.parse(localStorage.getItem('golan_v2_plan')||'null'); }catch(e){}
if(!S.plan) S.plan=JSON.parse(JSON.stringify(DEFAULT_PLAN));
try{ S.packed=JSON.parse(localStorage.getItem('golan_v2_pack')||'{}')||{}; }catch(e){}
try{ S.mode=localStorage.getItem('golan_v2_mode')||'dry'; }catch(e){}

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const byId=id=>P.find(p=>p.id===id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon=(n,cls)=>`<svg class="ic ${cls||''}" viewBox="0 0 24 24" aria-hidden="true"><use href="#${n}"/></svg>`;
const wz=p=>`https://waze.com/ul?q=${encodeURIComponent(p.name+' '+p.loc)}`;
const gm=p=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name+' '+p.loc)}`;
const PICK={top:{t:'מומלץ במיוחד',c:'var(--accent)'},pick:{t:'מומלץ',c:'var(--accent)'},
  hot:{t:'חורפי',c:'var(--cold)'},warn:{t:'שימו לב',c:'var(--danger)'},note:{t:'',c:'var(--muted)'}};
const pickBadge=p=>p.pickKind&&PICK[p.pickKind].t
  ? ` <span class="pk" style="--pk:${PICK[p.pickKind].c}">${PICK[p.pickKind].t}</span>` : '';
const mesh=c=>`background:radial-gradient(120% 150% at 85% -20%, ${c}3A 0%, ${c}14 45%, transparent 75%),radial-gradient(90% 120% at 10% 0%, ${c}1A 0%, transparent 60%)`;
function ratingVal(p){ if(!p.rating) return -1;
  const m=p.rating.match(/(\d\.\d)/); if(!m) return -1;
  const c=p.rating.match(/(\d+)\s*(?:חוות דעת|ביקורות)/), n=c?+c[1]:3;
  return (parseFloat(m[1])*n + 4.2*15)/(n+15);
}
function km(a,b){const R=6371,r=Math.PI/180;
  const x=.5-Math.cos((b.lat-a.lat)*r)/2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*(1-Math.cos((b.lng-a.lng)*r))/2;
  return 2*R*Math.asin(Math.sqrt(x));}
function toast(m){const c=$('#toasts'),e=document.createElement('div');e.className='toast';e.textContent=m;
  c.appendChild(e);setTimeout(()=>{e.style.opacity=0;e.style.transition='opacity .25s';setTimeout(()=>e.remove(),250)},2200);}
function haptic(){ try{navigator.vibrate&&navigator.vibrate(8)}catch(e){} }

/* ===================== מתג יבש / גשום ===================== */
function applyMode(){
  const wet=S.mode==='wet';
  $('#ms-thumb').classList.toggle('wet',wet);
  $$('.ms-opt').forEach(o=>o.classList.toggle('on',o.dataset.m===S.mode));
  $('#hdr-badge').textContent = wet?'מצב גשום · מציג מקורה':'מצב יבש · הכל פתוח';
  $('#hdr-badge').style.background = wet?'var(--cold)':'var(--accent)';
  $('#hdr-badge').style.color = wet?'#fff':'#2A1206';
  S.f.roof = wet?'full':'all';
  S.track  = wet?'B':'A';
  $$('.seg-b').forEach(b=>b.classList.toggle('on',b.dataset.track===S.track));
  try{localStorage.setItem('golan_v2_mode',S.mode)}catch(e){}
}
function toggleMode(){ haptic(); S.mode=S.mode==='dry'?'wet':'dry'; applyMode(); renderAll(); toast(S.mode==='wet'?'מצב גשום — מציג רק מקומות מקורים':'מצב יבש — כל המקומות'); }

/* ===================== היום ===================== */
function renderToday(){
  $('#days').innerHTML=DAYS.map(d=>`
    <button class="day ${d.tone} ${d.k===S.day?'on':''}" onclick="setDay('${d.k}')">
      <div class="day-top"><span class="day-n">${d.label}</span><span class="day-d">${d.date}</span></div>
      <div class="day-ic">${icon(d.tone==='wet'?'i-rain':'i-sun')}</div>
      <div class="day-tag">${esc(d.sub)}</div>
    </button>`).join('');
  const d=DAYS.find(x=>x.k===S.day);
  $('#strategy').innerHTML=`
    <h3>${d.label} ${d.date}</h3>
    <p class="hl">${esc(d.headline)}</p>
    <div class="st"><b>האסטרטגיה:</b> ${esc(d.strategy)}</div>
    <button class="more" onclick="openSheet('rules')">6 כללי ההחלטה לחורף בגולן ${icon('i-chev','ic-sm')}</button>`;
  $('#bookings').innerHTML=BOOKINGS.map(b=>`
    <div class="card brow"><div class="bi">${icon('i-phone')}</div>
      <div><h4>${esc(b.t)}</h4><p>${esc(b.d)}</p>
      ${b.p?`<a href="tel:${b.p.replace(/-/g,'')}">${icon('i-phone','ic-sm')}${b.p}</a>`:''}</div></div>`).join('');
  $('#hub-tiles').innerHTML=
    ALERTS.map(a=>`<button class="tile" onclick="openSheet('alert:${a.id}')">
      <span class="ti ${a.tone==='danger'?'ti-danger':'ti-info'}">${icon(a.tone==='danger'?'i-alert':'i-info')}</span>
      <span><h4>${esc(a.title.split('—')[0].trim())}</h4><p>${a.tone==='danger'?'למה לא בטיול הזה':'מה פתוח ומה לא'}</p></span>
      <span class="ch">${icon('i-chev','ic-sm')}</span></button>`).join('')
    + `<button class="tile" onclick="openSheet('live')"><span class="ti ti-ink">${icon('i-refresh')}</span>
       <span><h4>בדיקות לייב</h4><p>הסדר בבוקר היציאה</p></span><span class="ch">${icon('i-chev','ic-sm')}</span></button>`
    + `<button class="tile" onclick="openSheet('accuracy')"><span class="ti ti-ink">${icon('i-info')}</span>
       <span><h4>דיוק הנתונים</h4><p>קואורדינטות, זמנים, מקורות</p></span><span class="ch">${icon('i-chev','ic-sm')}</span></button>`;
}
function setDay(k){ haptic(); S.day=k; renderToday(); }

/* ===================== סינון ===================== */
function filtered(){
  const f=S.f, q=f.q.trim().toLowerCase();
  let list=P.filter(p=>f.cat==='all'||p.cat===f.cat)
    .filter(p=>p.drive<=f.drive)
    .filter(p=>f.roof==='all'||p.indoor===f.roof)
    .filter(p=>f.baby==='all'|| (f.baby==='stroller'? p.stroller : p.baby===f.baby))
    .filter(p=>f.open==='all'|| (f.open==='fri'?p.fri: f.open==='eve'?p.eve : p.insta))
    .filter(p=>!q||[p.name,p.loc,p.why,p.tag,p.winter].join(' ').toLowerCase().includes(q));
  list.sort((a,b)=> f.sort==='rating' ? (ratingVal(b)-ratingVal(a))||(a.drive-b.drive) : a.drive-b.drive);
  return list;
}
function activeFilterCount(){
  const f=S.f,d=['cat','roof','baby','open'];
  let n=d.filter(k=>f[k]!=='all').length;
  if(f.drive<99)n++; if(f.sort!=='drive')n++;
  return n;
}
function renderExplore(){
  if(!$('#stories').children.length){
    $('#stories').innerHTML=STORIES.map(s=>`
      <button class="story ${s.kind}" onclick="openSheet('story:${s.id}')">
        <span class="sh">${icon(s.kind==='trap'?'i-alert':s.kind==='win'?'i-star':'i-info')}</span>
        <b>${esc(s.t)}</b><span>${esc(s.sub)}</span></button>`).join('');
  }
  const list=filtered();
  $('#res-count').textContent=`${list.length} מקומות`;
  const fc=activeFilterCount(); $('#filter-count').textContent=fc?fc:'';
  $('#list').innerHTML=list.map((p,i)=>card(p,i)).join('');
  if(S.mapOn) drawMarkers();
}
function card(p,i){
  const c=CAT[p.cat]||{t:'',c:'#16382C'};
  const r=p.rating&&p.rating.match(/(\d\.\d)/);
  return `<button class="pc" style="animation-delay:${Math.min(i,12)*28}ms" onclick="openSheet('place:${p.id}')">
    <div class="pc-mesh" style="${mesh(c.c)}"></div>
    <div class="pc-body">
      <span class="pc-cat"><i style="width:7px;height:7px;border-radius:99px;background:${c.c};display:inline-block"></i>${c.t} · ${p.loc}</span>
      <h3>${esc(p.name)}${pickBadge(p)}</h3>
      <p class="tag">${esc(p.tag)}</p>
      <div class="pc-meta">
        <span class="mt">${icon('i-car','ic-sm')}${p.drive} דק׳</span>
        <span class="mt ${ROOF[p.indoor].cls}">${icon(p.indoor==='none'?'i-rain':'i-roof','ic-sm')}${ROOF[p.indoor].t}</span>
        ${p.baby==='great'?`<span class="mt baby">${icon('i-baby','ic-sm')}מצוין איתה</span>`:''}
        ${p.baby==='evening'?`<span class="mt warn">זוגי / ערב</span>`:''}
        ${r?`<span class="mt star">${icon('i-star','ic-sm')}${r[1]}</span>`:''}
        ${p.kosher===true?'<span class="mt">כשר</span>':''}
      </div>
    </div></button>`;
}
function resetFilters(){ S.f={cat:'all',drive:99,roof:S.mode==='wet'?'full':'all',baby:'all',open:'all',sort:'drive',q:''};
  $('#q').value=''; renderExplore(); toast('הסינון אופס'); }

/* ===================== מפה ===================== */
let map=null,cluster=null,me=null,meRing=null,tilesOk=false,mapInit=false;
function toggleMapView(){
  haptic(); S.mapOn=!S.mapOn;
  $('#list').classList.toggle('hidden',S.mapOn);
  $('#map-wrap').classList.toggle('hidden',!S.mapOn);
  $('#pill-t').textContent=S.mapOn?'רשימה':'מפה';
  $('#pill').querySelector('use').setAttribute('href',S.mapOn?'#i-list':'#i-map');
  if(S.mapOn){ initMap(); setTimeout(()=>{ if(map){map.invalidateSize(); drawMarkers();} },120); }
}
function initMap(){
  if(mapInit||typeof L==='undefined') return;
  map=L.map('map',{scrollWheelZoom:false,zoomControl:false}).setView([33.15,35.72],10);
  L.control.zoom({position:'topleft'}).addTo(map);
  const t=L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    {maxZoom:18,subdomains:'abcd',attribution:'&copy; OpenStreetMap, &copy; CARTO'});
  t.on('tileload',()=>tilesOk=true);
  t.on('tileerror',()=>{ if(!tilesOk) tileFail(); });
  t.addTo(map);
  setTimeout(()=>{ if(!tilesOk) tileFail(); },6000);
  cluster = (typeof L.markerClusterGroup==='function')
    ? L.markerClusterGroup({maxClusterRadius:38,showCoverageOnHover:false,
        iconCreateFunction:c=>L.divIcon({className:'',html:`<div class="mcl" style="width:34px;height:34px">${c.getChildCount()}</div>`,iconSize:[34,34]})})
    : L.layerGroup();
  map.addLayer(cluster);
  L.marker([BASE.lat,BASE.lng],{zIndexOffset:900,icon:L.divIcon({className:'',iconSize:[36,36],iconAnchor:[18,18],
    html:`<svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" fill="#16382C" stroke="#fff" stroke-width="3"/><g transform="translate(18,18) scale(.72) translate(-12,-12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 11 8-7 8 7"/><path d="M5 11v9h14v-9"/></g></svg>`})})
   .addTo(map).bindPopup('<b style="font-weight:800">קיבוץ אל-רום</b><br><span style="font-size:12px;color:#6E7B74">בסיס הלינה · 1,070 מ׳</span>');
  mapInit=true;
  const btn=L.control({position:'topright'});
  btn.onAdd=()=>{const d=L.DomUtil.create('div');
    d.innerHTML=`<button id="geo-b" style="background:#16382C;color:#fff;border:0;border-radius:999px;min-height:40px;padding:0 14px;font:800 12px Heebo;box-shadow:0 4px 14px rgba(0,0,0,.2)">המיקום שלי</button>`;
    L.DomEvent.disableClickPropagation(d); d.onclick=locate; return d;};
  btn.addTo(map);
}
function tileFail(){
  const el=$('#map'); if(el.querySelector('.tf'))return;
  const n=document.createElement('div'); n.className='tf';
  n.style.cssText='position:absolute;z-index:500;inset:auto 10px 10px;background:#FBEEE4;border:1px solid #F1D9C7;color:#7A3A12;font:700 12px Heebo;padding:9px 12px;border-radius:12px;text-align:center';
  n.textContent='רקע המפה לא נטען — הפינים, המרחקים והניווט עדיין עובדים.';
  el.appendChild(n);
}
function pin(p){
  const c=(CAT[p.cat]||{}).c||'#16382C';
  return L.divIcon({className:'',iconSize:[24,24],iconAnchor:[12,12],popupAnchor:[0,-11],
    html:`<svg width="24" height="24"><circle cx="12" cy="12" r="9" fill="${c}" fill-opacity=".93" stroke="#fff" stroke-width="2.5" ${p.geo==='A'?'stroke-dasharray="2.5 2"':''}/></svg>`});
}
function drawMarkers(){
  if(!mapInit) return;
  cluster.clearLayers();
  const list=filtered();
  list.forEach(p=>{
    const m=L.marker([p.lat,p.lng],{icon:pin(p)});
    m.on('click',()=>openSheet('place:'+p.id));
    cluster.addLayer(m);
  });
  const pts=[[BASE.lat,BASE.lng],...list.map(p=>[p.lat,p.lng])];
  if(me) pts.push([me.lat,me.lng]);
  if(pts.length>1) map.fitBounds(L.latLngBounds(pts).pad(.14));
}
function locate(){
  if(!navigator.geolocation){ toast('הדפדפן לא תומך באיתור מיקום'); return; }
  toast('מאתר מיקום…');
  navigator.geolocation.getCurrentPosition(pos=>{
    const {latitude:lat,longitude:lng,accuracy:acc}=pos.coords;
    me={lat,lng};
    if(meRing) map.removeLayer(meRing);
    meRing=L.layerGroup([
      L.circle([lat,lng],{radius:Math.max(acc,30),color:'#2F6E8F',weight:1,fillColor:'#2F6E8F',fillOpacity:.12}),
      L.marker([lat,lng],{icon:L.divIcon({className:'',iconSize:[20,20],iconAnchor:[10,10],
        html:'<svg width="20" height="20"><circle cx="10" cy="10" r="6.5" fill="#2F6E8F" stroke="#fff" stroke-width="3"/></svg>'})})
    ]).addTo(map);
    map.setView([lat,lng],13);
    const near=filtered().map(p=>({p,d:km(me,p)})).sort((a,b)=>a.d-b.d).slice(0,3);
    toast(`אתם ${km(me,BASE).toFixed(1)} ק״מ מאל-רום · הכי קרוב: ${near[0].p.name}`);
  },err=>{
    toast({1:'דחיתם את בקשת המיקום — אפשר לאשר בהגדרות ספארי',
           2:'לא הצלחתי לקבוע מיקום — קליטה חלשה',
           3:'הבקשה לקחה יותר מדי זמן'}[err.code]||'איתור נכשל');
  },{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}

/* ===================== לו״ז ===================== */
function setTrack(t){ haptic(); S.track=t; $$('.seg-b').forEach(b=>b.classList.toggle('on',b.dataset.track===t)); renderTrip(); }
function savePlan(){ try{localStorage.setItem('golan_v2_plan',JSON.stringify(S.plan))}catch(e){} renderTrip(); updateDot(); }
function updateDot(){ const n=['wed','thu','fri'].reduce((s,d)=>s+(S.plan[d]||[]).length,0); $('#trip-dot').textContent=n; }
function renderTrip(){
  $('#timeline').innerHTML=DAYS.map(d=>{
    const items=(S.plan[d.k]||[]).filter(it=>!it.track||it.track==='both'||it.track===S.track);
    return `<div class="tl-day"><div class="tl-h"><b>${d.label} ${d.date}</b><span>${esc(d.sub)}</span></div>
      ${items.length?`<div class="tl">${items.map((it,i)=>tlItem(d.k,it,i)).join('')}</div>`
                    :`<div class="tl-empty">אין עצירות בתוכנית ${S.track} ליום הזה</div>`}</div>`;
  }).join('');
  updateDot();
}
function tlItem(day,it,i){
  const p=it.id?byId(it.id):null, title=p?p.name:it.title;
  const idx=(S.plan[day]||[]).indexOf(it);
  const time=(it.note||'').match(/^\s*(\d{1,2}:\d{2})/);
  return `<div class="tl-item ${it.track==='B'?'b':''}" style="animation-delay:${i*45}ms">
    <div class="tl-card">
      ${time?`<div class="tl-time">${time[1]}</div>`:''}
      <h4>${esc(title)}</h4>
      ${p?`<div class="sub">${esc(p.loc)} · ${p.drive} דק׳ · ${ROOF[p.indoor].t}</div>`:'<div class="sub">עצירה אישית</div>'}
      ${it.note?`<p class="n">${esc(it.note.replace(/^\s*\d{1,2}:\d{2}\s*·?\s*/,''))}</p>`:''}
      <div class="tl-acts">
        ${p?`<a href="${wz(p)}" target="_blank" rel="noopener">${icon('i-nav','ic-sm')}Waze</a>
             <a href="${gm(p)}" target="_blank" rel="noopener">${icon('i-clock','ic-sm')}שעות</a>
             ${p.phone?`<a href="tel:${p.phone.replace(/-/g,'')}">${icon('i-phone','ic-sm')}חיוג</a>`:''}`:''}
        <button onclick="event.stopPropagation();mv('${day}',${idx},-1)">${icon('i-up','ic-sm')}</button>
        <button onclick="event.stopPropagation();mv('${day}',${idx},1)">${icon('i-down','ic-sm')}</button>
        <button onclick="event.stopPropagation();rm('${day}',${idx})">${icon('i-trash','ic-sm')}</button>
      </div></div></div>`;
}
function rm(d,i){ haptic(); S.plan[d].splice(i,1); savePlan(); toast('הוסר מהלו״ז'); }
function mv(d,i,dir){ const a=S.plan[d],j=i+dir; if(j<0||j>=a.length)return; haptic(); [a[i],a[j]]=[a[j],a[i]]; savePlan(); }
function restorePlan(){ S.plan=JSON.parse(JSON.stringify(DEFAULT_PLAN)); savePlan(); toast('המסלול המומלץ שוחזר'); }
function shareWA(){
  let t='גולן בדצמבר · אל-רום 9–11.12\nזוג + בת שנה\n\n';
  DAYS.forEach(d=>{ t+=`*${d.label} ${d.date}* — ${d.sub}\n`;
    const items=(S.plan[d.k]||[]).filter(it=>!it.track||it.track==='both'||it.track===S.track);
    if(!items.length) t+='• מנוחה בקיבוץ\n';
    items.forEach(it=>{ const p=it.id?byId(it.id):null;
      t+= p?`• *${p.name}* (${p.loc}, ${p.drive} דק׳)${it.note?' — '+it.note:''}\n`
           :`• *${it.title}*${it.note?' — '+it.note:''}\n`; });
    t+='\n'; });
  t+=`תוכנית ${S.track} · לאמת שעות בטלפון בבוקר.`;
  copy(t);
  const u='https://wa.me/?text='+encodeURIComponent(t);
  const w=window.open(u,'_blank'); if(!w) location.href=u;
}
function copy(t){
  const legacy=()=>{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:-1000px';
    document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}document.body.removeChild(a);};
  try{ navigator.clipboard&&navigator.clipboard.writeText ? navigator.clipboard.writeText(t).catch(legacy) : legacy(); }
  catch(e){ legacy(); }
}

/* ===================== ציוד ===================== */
function renderPack(){
  let done=0,all=0;
  $('#pack').innerHTML=PACK.map(g=>{
    const rows=g.items.map(it=>{ all++; const on=!!S.packed[it.id]; if(on)done++;
      return `<label class="pi ${on?'on':''}"><input type="checkbox" ${on?'checked':''} onchange="togglePack('${it.id}')"><span>${esc(it.t)}</span></label>`;
    }).join('');
    return `<div class="pg"><h4>${esc(g.g)}</h4>${rows}</div>`;
  }).join('');
  $('#pack-done').textContent=done; $('#pack-all').textContent=all;
  $('#ring-fg').style.strokeDashoffset = 214-(214*done/all);
  const v=P.filter(p=>p.geo==='V').length, a=P.filter(p=>p.geo==='A').length;
  $('#geo-note').innerHTML=`<strong>על הדיוק:</strong> ${P.length} מקומות, כולם עם קואורדינטות — ${v} מאומתות (ויקיפדיה / ויקינתונים / OpenStreetMap) ו-${a} אומדן ברמת האזור, שמסומן בפין מקווקו. הפינים הם ברמת היישוב ולא בכניסה לעסק; לניווט השתמשו ב-Waze שבכל כרטיס. זמני הנסיעה הם אומדן ממרחק אווירי עם מקדם דרך — גבוה יותר לכבישים המפותלים 99/989.`;
}
function togglePack(id){ haptic(); S.packed[id]=!S.packed[id];
  try{localStorage.setItem('golan_v2_pack',JSON.stringify(S.packed))}catch(e){} renderPack(); }

/* ===================== Bottom sheet ===================== */
function openSheet(key){
  haptic(); S.sheet=key;
  const [kind,arg]=key.split(':');
  let title='',body='';
  if(kind==='place'){ const p=byId(arg); title=p.name; body=placeSheet(p); }
  else if(kind==='alert'){ const a=ALERTS.find(x=>x.id===arg); title=a.title;
    body=`<div class="sh-box ${a.tone==='danger'?'sh-danger':'sh-info'}">${a.body}</div>
      <ul class="sh-list">${a.bullets.map(b=>`<li>${b}</li>`).join('')}</ul>
      ${a.link?`<a class="sh-link" href="${a.link.u}" target="_blank" rel="noopener">${a.link.t} ${icon('i-chev','ic-sm')}</a>`:''}`; }
  else if(kind==='story'){ const s=STORIES.find(x=>x.id===arg); title=s.t;
    body = s.body==='RATINGS_TABLE' ? ratingsTable() : `<div class="sh-box ${s.kind==='trap'?'sh-danger':s.kind==='win'?'sh-ok':'sh-info'}">${s.body}</div>`; }
  else if(kind==='rules'){ title='6 כללי החלטה';
    body=RULES.map((r,i)=>`<div class="rule"><span class="rn">${i+1}</span><div><b>${esc(r.t)}</b><p>${esc(r.d)}</p></div></div>`).join(''); }
  else if(kind==='live'){ title='בדיקות לייב';
    body=LIVE.map((l,i)=>`<div class="rule"><span class="rn">${i+1}</span><div><b>${esc(l.t)}</b><p>${esc(l.d)}</p>
      ${l.links.map(x=>`<a class="sh-link" href="${x.u}" target="_blank" rel="noopener">${x.t}</a>`).join('')}</div></div>`).join(''); }
  else if(kind==='accuracy'){ title='דיוק הנתונים';
    const v=P.filter(p=>p.geo==='V').length,a=P.filter(p=>p.geo==='A').length;
    body=`<p><strong>${P.length} מקומות.</strong> כל אחד נושא שורת מקור בתחתית הכרטיס — תיירות גולן, טריפאדוויזר, ZAP Rest, GoNorth, או כתבה.</p>
      <h4>קואורדינטות</h4><p>${v} מאומתות (ויקיפדיה, ויקינתונים, OpenStreetMap), ${a} אומדן ברמת האזור ומסומנות בפין מקווקו. הפינים הם ברמת היישוב ולא בכניסה המדויקת לעסק — <strong>לניווט השתמשו ב-Waze</strong>.</p>
      <h4>זמני נסיעה</h4><p>מחושבים מהקואורדינטות, לא מוערכים:</p>
      <div class="sh-box sh-info" style="font-family:ui-monospace,monospace;font-size:11.5px;direction:ltr;text-align:left">
      plateau (98/91/87): km × 1.35 / 55 kph<br>mountain (99/989): km × 1.60 / 45 kph</div>
      <h4>דירוגים</h4><p>הדירוג הגולמי מטעה: 5.0 על חוות דעת אחת הוא רעש. המיון משתמש בכיווץ בייסיאני עם prior 4.2 ומשקל 15, כך שמדגם קטן נמשך לממוצע.</p>
      <h4>מה לא נבדק</h4><p>שעות פתיחה משתנות בחורף לפי מזג אוויר. כל מה שכתוב כאן נכון לתכנון — <strong>בבוקר עצמו תאמתו ב-Maps או בטלפון</strong>.</p>`; }
  else if(kind==='filters'){ title='סינון'; body=filterSheet(); }
  else if(kind==='custom'){ title='עצירה אישית'; body=customSheet(); }
  $('#sheet-title').textContent=title;
  $('#sheet-body').innerHTML=body;
  $('#sheet-body').scrollTop=0;
  $('#sheet').classList.add('on'); $('#scrim').classList.add('on');
  document.body.style.overflow='hidden';
}
function closeSheet(){ $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on');
  document.body.style.overflow=''; S.sheet=null; }
function placeSheet(p){
  const c=CAT[p.cat]||{t:''};
  return `<div class="d-hero">
      <span class="mt">${icon('i-car','ic-sm')}${p.drive} דק׳ · ${p.km} ק״מ</span>
      <span class="mt ${ROOF[p.indoor].cls}">${ROOF[p.indoor].t}</span>
      <span class="mt baby">${BABYL[p.baby]}</span>
      ${p.stroller?'<span class="mt">עובד עם עגלה</span>':'<span class="mt warn">מנשא בלבד</span>'}
      ${p.kosher===true?'<span class="mt">כשר</span>':p.kosher===false?'<span class="mt">לא כשר</span>':''}
      ${p.rating?`<span class="mt star">${icon('i-star','ic-sm')}${esc(p.rating)}</span>`:''}
    </div>
    <p style="font-weight:700;color:var(--accent);font-size:13px;margin-bottom:10px">${esc(p.tag)}${pickBadge(p)}</p>
    <div class="d-sec"><p>${p.why}</p></div>
    <div class="sh-box ${p.indoor==='full'?'sh-ok':'sh-info'}"><strong>בדצמבר:</strong> ${p.winter}</div>
    <div class="sh-box" style="background:var(--surface-2)"><strong>עם בת שנה:</strong> ${p.baby_t}</div>
    <div class="d-sec"><div class="lbl">${icon('i-clock','ic-sm')}שעות</div><p>${esc(p.hours)}</p></div>
    ${p.phone?`<div class="d-sec"><div class="lbl">${icon('i-phone','ic-sm')}טלפון</div>
      <a class="sh-link" href="tel:${p.phone.replace(/-/g,'')}">${p.phone}</a></div>`:''}
    <p class="d-src">מקור: ${esc(p.src)}${p.geo==='A'?' · מיקום משוער ברמת האזור':''}</p>
    <div class="d-acts">
      <a class="btn btn-ghost" href="${wz(p)}" target="_blank" rel="noopener">${icon('i-nav')}Waze</a>
      <a class="btn btn-ghost" href="${gm(p)}" target="_blank" rel="noopener">${icon('i-clock')}Maps</a>
      <button class="btn btn-dark" style="grid-column:1/-1" onclick="addToPlan('${p.id}')">${icon('i-plus')}הוספה ללו״ז</button>
    </div>`;
}
function ratingsTable(){
  const rows=P.filter(p=>p.rating).map(p=>{
    const s=(p.rating.match(/(\d\.\d)/)||[])[1]||'—';
    const n=+((p.rating.match(/(\d+)\s*(?:חוות דעת|ביקורות)/)||[])[1]||0);
    return{p,s,n,v:ratingVal(p)};
  }).sort((a,b)=>b.v-a.v);
  return `<p style="font-size:12.5px">ממוין בציון משוקלל, לא גולמי: <strong>מדגם קטן נמשך לממוצע</strong>, כך ש-5.0 על חוות דעת אחת לא עוקף 4.5 על 601.</p>
   <table class="rt"><thead><tr><th>מקום</th><th>ציון</th><th>מדגם</th><th>מרחק</th></tr></thead><tbody>
   ${rows.map(r=>`<tr><td class="nm">${esc(r.p.name)}<br><span style="font-weight:400;color:var(--muted);font-size:10.5px">${esc(r.p.loc)}</span></td>
     <td class="sc" style="color:${r.s>=4.6?'var(--ok)':'var(--ink-2)'}">${r.s}</td>
     <td>${r.n||'—'}<br><span class="smp ${r.n>=100?'a':r.n>=20?'b':'c'}">${r.n>=100?'חזק':r.n>=20?'בינוני':'קטן'}</span></td>
     <td>${r.p.drive}′</td></tr>`).join('')}</tbody></table>`;
}
function filterSheet(){
  const g=(label,key,opts)=>`<div class="f-group"><label>${label}</label><div class="f-opts">
    ${opts.map(o=>`<button class="f-opt ${String(S.f[key])===String(o.v)?'on':''}" onclick="setF('${key}','${o.v}')">${o.t}</button>`).join('')}
  </div></div>`;
  return g('קטגוריה','cat',[{v:'all',t:'הכל'},{v:'food',t:'אוכל'},{v:'cafe',t:'קפה'},{v:'winery',t:'יקבים'},{v:'indoor',t:'מקורה'},{v:'nature',t:'טבע'},{v:'snow',t:'שלג'}])
   + g('מרחק מאל-רום','drive',[{v:99,t:'הכל'},{v:10,t:'עד 10 דק׳'},{v:16,t:'עד 16 דק׳'},{v:25,t:'עד 25 דק׳'},{v:40,t:'עד 40 דק׳'}])
   + g('מיגון מהגשם','roof',[{v:'all',t:'הכל'},{v:'full',t:'מקורה ומחומם'},{v:'partial',t:'חלקית'},{v:'none',t:'בחוץ'}])
   + g('בת שנה','baby',[{v:'all',t:'הכל'},{v:'great',t:'מצוין איתה'},{v:'stroller',t:'עובד עם עגלה'},{v:'evening',t:'זוגי / ערב'}])
   + g('זמינות','open',[{v:'all',t:'הכל'},{v:'fri',t:'פתוח בשישי'},{v:'eve',t:'פתוח בערב'},{v:'insta',t:'כוכבי Reels'}])
   + g('מיון','sort',[{v:'drive',t:'לפי מרחק'},{v:'rating',t:'לפי דירוג'}])
   + `<button class="btn btn-dark" onclick="closeSheet()">הצג <span id="f-preview">${filtered().length}</span> מקומות</button>`;
}
function setF(k,v){ haptic(); S.f[k]= (k==='drive')? +v : v; renderExplore();
  $('#sheet-body').innerHTML=filterSheet(); }
function customSheet(){
  return `<div class="f-group"><label>יום</label><div class="f-opts" id="c-day">
      ${DAYS.map((d,i)=>`<button class="f-opt ${i===0?'on':''}" onclick="pick(this,'c-day')" data-v="${d.k}">${d.label}</button>`).join('')}</div></div>
    <div class="f-group"><label>מסלול</label><div class="f-opts" id="c-trk">
      <button class="f-opt on" onclick="pick(this,'c-trk')" data-v="both">בכל מקרה</button>
      <button class="f-opt" onclick="pick(this,'c-trk')" data-v="A">A · יבש</button>
      <button class="f-opt" onclick="pick(this,'c-trk')" data-v="B">B · גשום</button></div></div>
    <div class="f-group"><label>מה</label>
      <input id="c-title" placeholder="למשל: שנ״צ בחדר" style="width:100%;min-height:46px;border:1px solid var(--line);border-radius:14px;padding:0 14px;background:var(--surface-2)"></div>
    <div class="f-group"><label>שעה והערה</label>
      <input id="c-note" placeholder="14:00 · מנוחה" style="width:100%;min-height:46px;border:1px solid var(--line);border-radius:14px;padding:0 14px;background:var(--surface-2)"></div>
    <button class="btn btn-dark" onclick="addCustom()">הוספה ללו״ז</button>`;
}
function pick(el,group){ $$('#'+group+' .f-opt').forEach(b=>b.classList.remove('on')); el.classList.add('on'); }
function addCustom(){
  const t=$('#c-title').value.trim(); if(!t){ toast('צריך שם לעצירה'); return; }
  const day=$('#c-day .on').dataset.v, trk=$('#c-trk .on').dataset.v;
  S.plan[day].push({title:t,track:trk,note:$('#c-note').value.trim()});
  savePlan(); closeSheet(); go('trip'); toast('נוסף ללו״ז');
}
let pendingPlace=null;
function addToPlan(id){
  pendingPlace=id;
  $('#sheet-title').textContent='הוספה ללו״ז';
  $('#sheet-body').innerHTML=`
    <p style="font-weight:800;color:var(--ink);margin-bottom:12px">${esc(byId(id).name)}</p>
    <div class="f-group"><label>יום</label><div class="f-opts" id="a-day">
      ${DAYS.map((d,i)=>`<button class="f-opt ${i===0?'on':''}" onclick="pick(this,'a-day')" data-v="${d.k}">${d.label} ${d.date}</button>`).join('')}</div></div>
    <div class="f-group"><label>מסלול</label><div class="f-opts" id="a-trk">
      <button class="f-opt on" onclick="pick(this,'a-trk')" data-v="both">בכל מקרה</button>
      <button class="f-opt" onclick="pick(this,'a-trk')" data-v="A">A · יבש</button>
      <button class="f-opt" onclick="pick(this,'a-trk')" data-v="B">B · גשום</button></div></div>
    <div class="f-group"><label>שעה והערה</label>
      <input id="a-note" placeholder="10:30 · לפני השנ״צ" style="width:100%;min-height:46px;border:1px solid var(--line);border-radius:14px;padding:0 14px;background:var(--surface-2)"></div>
    <button class="btn btn-dark" onclick="confirmAdd()">הוספה</button>`;
  $('#sheet-body').scrollTop=0;
}
function confirmAdd(){
  S.plan[$('#a-day .on').dataset.v].push({id:pendingPlace,track:$('#a-trk .on').dataset.v,note:$('#a-note').value.trim()});
  savePlan(); closeSheet(); go('trip'); toast('נוסף ללו״ז');
}

/* ===== גרירת המגירה ===== */
(function dragSheet(){
  const sh=()=>$('#sheet'); let y0=0,cur=0,on=false;
  const start=e=>{on=true;y0=(e.touches?e.touches[0].clientY:e.clientY);sh().classList.add('drag')};
  const move=e=>{ if(!on)return; const y=(e.touches?e.touches[0].clientY:e.clientY);
    cur=Math.max(0,y-y0); sh().style.transform=`translateY(${cur}px)`; };
  const end=()=>{ if(!on)return; on=false; const s=sh(); s.classList.remove('drag'); s.style.transform='';
    if(cur>110) closeSheet(); cur=0; };
  document.addEventListener('DOMContentLoaded',()=>{
    const g=$('#grabber'); if(!g)return;
    g.addEventListener('touchstart',start,{passive:true}); g.addEventListener('touchmove',move,{passive:true});
    g.addEventListener('touchend',end); g.addEventListener('mousedown',start);
    window.addEventListener('mousemove',move); window.addEventListener('mouseup',end);
  });
})();

/* ===================== ניווט ===================== */
function go(v){
  if(S.view===v && v!=='explore') return;
  const paint=()=>{
    S.view=v;
    ['today','explore','trip','pack'].forEach(x=>$('#v-'+x).classList.toggle('hidden',x!==v));
    $$('.tab').forEach(t=>t.classList.toggle('on',t.dataset.v===v));
    $('#pill').classList.toggle('hidden',v!=='explore');
    if(v==='explore'){ renderExplore(); if(S.mapOn&&map) setTimeout(()=>{map.invalidateSize();drawMarkers()},100); }
    if(v==='trip') renderTrip();
    if(v==='pack') renderPack();
    if(v==='today') renderToday();
    window.scrollTo({top:0,behavior:'smooth'});
  };
  haptic();
  if(document.startViewTransition) document.startViewTransition(paint); else paint();
}
function renderAll(){ renderToday(); renderExplore(); renderTrip(); renderPack(); }

/* ===================== אתחול ===================== */
document.addEventListener('DOMContentLoaded',()=>{
  applyMode(); renderAll(); go('today');
  $('#q').addEventListener('input',e=>{ S.f.q=e.target.value; renderExplore(); });
  let last=0;
  window.addEventListener('scroll',()=>{ const y=window.scrollY;
    if(y>40&&last<=40) $('#hdr').classList.add('shrunk');
    if(y<=40&&last>40) $('#hdr').classList.remove('shrunk');
    last=y; },{passive:true});
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&S.sheet) closeSheet(); });
  if('serviceWorker' in navigator){
    window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  }
});
