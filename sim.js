// ===== Modèle physique + logique de décision =====
const G = { L:14, H:1.5, SURF:3.1, BOX_X:6.5, US_A:2.5, US_B:11.5, K:1.2, AREA:40,
  LAT0:14.69277, LON0:-17.45213, AZ:68 };

const TYPES = {
  plastique:{label:"Déchets plastiques", hT:.34, w:.55, block:.55},
  sac:{label:"Sacs / textiles", hT:.42, w:.45, block:.78},
  sable:{label:"Ensablement (sable/limon)", hT:.30, w:1.35, block:.95},
  volumineux:{label:"Objet volumineux (pneu, bois)", hT:.62, w:.5, block:.85}
};

const S = {
  t:0, rain:0, spd:30, place:7.9, items:[], h1:.25, h2:.25, Qout:.15, b:0, xo:null,
  sensors:{usA:true,usB:true,lidar:true,cam:true,gnss:true,imu:true,com:true},
  state:0, preT:0, hist:[], log:[], alert:null, awake:false, camShot:null, camPending:0,
  script:[], lastSample:-99, reason:"", listeners:[]
};
let seedN = 1;
function rng(seed){ let s = seed; return () => (s = (s*16807) % 2147483647) / 2147483647; }

// ---- profil des dépôts ----
function shape(u){ return Math.abs(u) >= 1 ? 0 : Math.pow(1-u*u, .7); }
function topAt(x){ let y=0; for(const it of S.items) y += it.h*shape((x-it.x)/it.w); return Math.min(y, G.H); }
function blockAt(x){ let y=0; for(const it of S.items) y += it.h*shape((x-it.x)/it.w)*TYPES[it.type].block; return Math.min(.97, y/G.H); }
function levelAt(x){
  if(S.xo===null) return S.h1;
  const d = x - S.xo;
  if(d < -.25) return S.h1; if(d > .25) return S.h2;
  return S.h1 + (S.h2-S.h1)*(d+.25)/.5;
}

function addItem(type, x){
  x = x ?? S.place;
  S.items.push({type, x:x+(Math.random()-.5)*.25, w:TYPES[type].w*(.85+Math.random()*.3), hT:TYPES[type].hT*(.85+Math.random()*.3), h:0, seed:seedN++*7919});
  log(`Apport simulé : ${TYPES[type].label.toLowerCase()} à ${fmt(x)} m`, "");
}
function clean(){
  if(!S.items.length){ log("Curage : aucun dépôt à retirer"); return; }
  S.items = []; log("Équipe de curage intervenue : obstruction retirée", "o");
}

// ---- utilitaires ----
const fmt = (v,d=1) => v.toFixed(d).replace(".",",");
function clock(t){ const m = Math.floor(t/60), h = Math.floor(m/60)%24, dd = Math.floor(m/1440);
  return `J+${dd} ${String(h).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`; }
function log(msg, cls=""){ S.log.unshift({t:S.t,msg,cls}); S.log.length = Math.min(S.log.length, 80); renderLog(); }
function emit(){ S.listeners.forEach(f=>f()); }

// ---- lectures capteurs ----
function readUS(key, x){ if(!S.sensors[key]) return null; return levelAt(x) + (Math.random()-.5)*.006; }

// ---- pas de simulation (dt en s simulées) ----
function physics(dt){
  for(const it of S.items) it.h += (it.hT-it.h)*Math.min(1, dt/240);
  // obstruction principale
  let best=0, bx=null;
  for(let x=.5; x<G.L-.5; x+=.05){ const b = blockAt(x); if(b>best){best=b; bx=x;} }
  S.b = best; S.xo = best > .02 ? bx : null;
  const Qin = .15 + S.rain/80*1.2;
  const Qout = G.K*(1-S.b)*Math.pow(Math.max(S.h1,.01),1.5);
  S.h1 = Math.max(.03, Math.min(G.SURF, S.h1 + (Qin-Qout)/G.AREA*dt));
  S.Qout = Math.min(Qout, Qin*3);
  const h2t = Math.pow(S.Qout/G.K, 2/3);
  S.h2 += (h2t - S.h2)*Math.min(1, dt/60);
  if(S.xo===null) S.h2 = S.h1;
}

function sample(){
  const hA = readUS("usA", G.US_A), hB = readUS("usB", G.US_B);
  S.hist.push({t:S.t, hA, hB, rain:S.rain});
  if(S.hist.length > 360) S.hist.shift();
  decide(hA, hB);
}

function past(key, secs){ for(let i=S.hist.length-1;i>=0;i--){ if(S.t - S.hist[i].t >= secs) return S.hist[i][key]; } return S.hist[0]?.[key]; }

function setState(s, why, cls){
  if(s === S.state) return;
  S.state = s; if(why) log(why, cls); emit();
}

function decide(hA, hB){
  const sn = S.sensors, haveA = hA!==null, haveB = hB!==null;
  const rate = haveA ? (hA - (past("hA",300) ?? hA))*12 : 0; // m/h
  const dh = haveA && haveB ? hA - hB : null;
  const raining = S.rain >= 5;
  let obstruct = false, downstream = false, generalRise = false;
  if(haveA && haveB){ obstruct = dh > .12; downstream = !raining && dh < .06 && hA > .37; generalRise = raining && hA > .55 && dh < .12; }
  else if(haveA){ obstruct = !raining && hA > .37; generalRise = raining && hA > .55; }
  // sans ultrason amont : balayage LiDAR périodique (toutes les 30 min)
  const lidarPeriodic = !haveA && sn.lidar && S.b > .35 && Math.floor(S.t/1800) !== Math.floor((S.t-10)/1800);
  S.reason = "";

  if(S.state === 4){
    const cleared = S.b < .05 && (!haveA || hA < .45);
    const rainOnly = S.alert?.kind === "rain" && (!haveA || hA < .9);
    if(cleared || rainOnly){ S.alert=null; S.awake=false; S.camShot=null; setState(0,"Fin d'alerte : écoulement rétabli","o"); }
    return;
  }
  if(S.state === 2 || S.state === 3) return; // confirmation en cours : on attend LiDAR + caméra
  if(haveA && hA > 1.2 && !obstruct && !downstream){ raiseAlert("rain"); return; }
  if(obstruct || downstream || lidarPeriodic){
    S.preT += 10;
    if(S.state < 2 && (S.preT >= 60 || lidarPeriodic)){
      S.awake = true;
      setState(2, downstream ? "Pré‑alerte : niveaux amont ET aval élevés sans pluie → bouchon probable en aval du site"
        : lidarPeriodic ? "Balayage LiDAR périodique : objet émergé détecté (ultrason amont absent)"
        : `Pré‑alerte : Δh amont/aval = ${dh!==null?fmt(dh,2)+" m":"inconnu"}, montée ${fmt(rate,2)} m/h · réveil LiDAR + caméra`, "w");
      S.downstream = downstream;
      S.camPending = sn.cam ? 2.5 : 1.2; // secondes réelles de traitement
    }
    return;
  }
  S.preT = 0;
  if(generalRise || (haveA && hA > .55)){ if(S.state!==1) setState(1, raining ? "Vigilance : montée générale amont+aval, cohérente avec la pluie — pas d'alerte" : "Vigilance : niveau élevé", "w"); }
  else if(S.state !== 0){ S.awake=false; setState(0, "Retour à la normale", "o"); }
}

// appelée en temps réel (s réelles)
function tickReal(rdt){
  if(S.camPending > 0){
    S.camPending -= rdt;
    if(S.camPending <= 0 && S.state === 2){
      if(!S.downstream && S.b < .05){
        S.awake = false; S.preT = 0;
        setState(0, "Confirmation négative : LiDAR et caméra ne voient aucun objet · fausse alarme écartée", "o");
      } else {
        if(S.sensors.cam){ S.camShot = {t:S.t, flash:1}; log("Caméra IR : capture + inférence IA (YOLOv8n, 380 ms)", ""); }
        setState(3, "Confirmation : fusion LiDAR + image + niveaux", "w");
        const run = S.run;
        setTimeout(()=> { if(S.run === run && S.state === 3) raiseAlert(S.downstream ? "down" : "obst"); }, 1200);
      }
    }
  }
  if(S.camShot) S.camShot.flash = Math.max(0, S.camShot.flash - rdt*1.6);
}

// ---- construction de l'alerte ----
function natureEstimate(){
  const sn = S.sensors;
  const near = S.items.filter(it => S.xo!==null && Math.abs(it.x - S.xo) < it.w + .6).sort((a,b)=>b.h-a.h);
  const types = [...new Set(near.map(i=>i.type))];
  const submerged = S.xo!==null ? Math.max(0, Math.min(1, (levelAt(S.xo) - topAt(S.xo)*.5)/G.H)) : 0;
  if(sn.cam && types.length){
    const conf = Math.max(.55, .93 - submerged*.5 - (types.length-1)*.04);
    return {txt: types.map(t=>TYPES[t].label).join(" + "), conf, src:"caméra IA" + (sn.lidar?" + forme LiDAR":"")};
  }
  if(sn.lidar && types.length){
    const t = near[0], tall = t.h/t.w;
    const guess = tall > .9 ? "objet volumineux" : t.w > 1 ? "dépôt étalé (sable ?)" : "amas de déchets";
    return {txt:`Probable : ${guess} (forme LiDAR seule)`, conf:.42, src:"géométrie LiDAR"};
  }
  return {txt:"Nature inconnue", conf:0, src:"aucun capteur de perception"};
}

function positionEstimate(){
  const sn = S.sensors; const x = S.xo ?? G.BOX_X;
  const d = x - G.BOX_X;
  let rel, src;
  if(sn.lidar && sn.imu){ rel = .05; src = "LiDAR recalé IMU"; }
  else if(sn.lidar){ rel = Math.abs(d)*.45 + .3; src = "LiDAR sans attitude"; }
  else if(sn.cam){ rel = 1.5; src = "image seule"; }
  else { rel = 4.5; src = "entre les deux ultrasons"; }
  const abs = sn.gnss ? 2.5 : 5;
  const err = Math.sqrt(rel*rel + abs*abs);
  const az = (G.AZ + (sn.imu ? 0 : 0)) * Math.PI/180;
  const lat = G.LAT0 + d*Math.cos(az)/111320, lon = G.LON0 + d*Math.sin(az)/(111320*Math.cos(G.LAT0*Math.PI/180));
  return {d, rel, err, lat, lon, src, gsrc: sn.gnss ? "GNSS (±2,5 m)" : "registre des ouvrages (±5 m)"};
}

function raiseAlert(kind){
  const hA = readUS("usA", G.US_A), sn = S.sensors;
  let a = {kind, t:S.t};
  if(kind === "rain"){
    a.title = "Risque de débordement · pluie intense"; a.nature = {txt:"Saturation hydraulique, aucune obstruction vue", conf:sn.lidar?.8:.5, src:"niveaux + LiDAR"};
    a.sev = "Élevée";
  } else if(kind === "down"){
    a.title = "Obstruction probable en aval du site"; a.nature = {txt:"Hors du champ des capteurs — inspecter le regard suivant (R‑15)", conf:.6, src:"profil des niveaux"};
    a.sev = "Élevée";
  } else {
    a.title = "Obstruction détectée"; a.nature = natureEstimate();
    a.sev = S.b > .7 || (hA??0) > 1 ? "Critique" : S.b > .4 ? "Élevée" : "Modérée";
  }
  a.pos = kind === "obst" ? positionEstimate() : {d:kind==="down"?5.5:0, rel:kind==="down"?20:0, err:kind==="down"?20:2.5, lat:G.LAT0, lon:G.LON0, src:kind==="down"?"profil des niveaux":"regard", gsrc:sn.gnss?"GNSS":"registre"};
  const rate = hA!==null ? (hA - (past("hA",600) ?? hA))*6 : 0;
  a.hA = hA; a.b = S.b;
  a.eta = hA!==null && rate > .01 ? Math.max(0,(G.H - hA)/rate*60) : null;
  a.sent = sn.com;
  S.alert = a;
  setState(4, a.sent ? `ALERTE transmise (LoRaWAN${sn.cam?" + image en 4G":""}) : ${a.title}` : `ALERTE calculée mais NON transmise (radio coupée) : ${a.title}`, "c");
  renderAlert(); emit();
}

// ---- qualité d'alerte & énergie ----
function quality(){
  const s = S.sensors;
  return [
    ["Détection", s.usA ? (s.usB ? 1 : .6) : (s.lidar ? .35 : 0), s.usA ? (s.usB ? "amont + aval : pluie/bouchon distingués" : "sans aval : pluie et bouchon confondus") : "plus de veille continue du niveau"],
    ["Nature", s.cam ? (s.lidar ? 1 : .8) : (s.lidar ? .4 : 0), s.cam ? "classe + image" : s.lidar ? "forme 3D seulement" : "inconnue"],
    ["Position", s.lidar&&s.imu&&s.gnss ? 1 : s.lidar&&s.imu ? .8 : s.lidar ? .45 : s.cam ? .3 : .15, s.lidar&&s.imu ? (s.gnss?"± quelques cm le long du collecteur":"relative OK, absolue via registre") : s.lidar ? "nuage mal recalé sans IMU" : "zone large"],
    ["Transmission", s.com ? 1 : 0, s.com ? "LoRaWAN + 4G" : "alerte bloquée dans le boîtier"]
  ];
}
function energy(){
  const s = S.sensors; let mw = 5 + 15*(s.usA?1:0) + 15*(s.usB?1:0) + 120*(s.gnss?1:0) + 30*(s.imu?1:0);
  if(S.awake){ mw += 900 + (s.lidar?6500:0) + (s.cam?2500:0) + (s.com?400:0); }
  return mw;
}

// ---- UI latérale ----
const $ = id => document.getElementById(id);
function renderToggles(){
  $("toggles").innerHTML = SENSOR_KEYS.map(k => `<button class="tg ${S.sensors[k]?"":"off"}" data-k="${k}"><i></i>${COMPONENTS[k].short}</button>`).join("");
  $("toggles").querySelectorAll(".tg").forEach(b => b.onclick = () => toggle(b.dataset.k));
  $("qbars").innerHTML = quality().map(([n,v,w]) => `<div class="qrow"><span>${n}</span><div class="bar"><span style="width:${v*100}%;background:${v>.75?"var(--ok)":v>.35?"var(--warn)":"var(--crit)"}"></span></div><em>${Math.round(v*100)}%</em><small>${w}</small></div>`).join("");
}
function toggle(k){
  S.sensors[k] = !S.sensors[k];
  log(`${COMPONENTS[k].name} ${S.sensors[k] ? "réactivé" : "désactivé"}`, S.sensors[k] ? "o" : "w");
  renderToggles(); if(S.alert && S.alert.kind==="obst"){ S.alert.nature = natureEstimate(); S.alert.pos = positionEstimate(); S.alert.sent = S.sensors.com; renderAlert(); }
  emit();
}
function renderLog(){
  const el = $("log"); if(!el) return;
  el.innerHTML = S.log.map(l => `<li class="${l.cls}"><b>${clock(l.t)}</b>${l.msg}</li>`).join("");
}
function renderAlert(){
  const a = S.alert, el = $("alertBox");
  if(!a){ el.classList.add("hidden"); return; }
  el.classList.remove("hidden");
  const p = a.pos;
  el.innerHTML = `<div style="font:600 15px var(--display);margin-bottom:6px">${a.title}</div><dl>
    <dt>Nature</dt><dd>${a.nature.txt}<br><span class="sub">confiance ${Math.round(a.nature.conf*100)} % · ${a.nature.src}</span></dd>
    <dt>Position</dt><dd>${a.kind==="obst" ? `${fmt(Math.abs(p.d),2)} m ${p.d>=0?"en aval":"en amont"} du regard R‑14` : a.kind==="down" ? "au‑delà de l'ultrason aval" : "regard R‑14"}<br><span class="sub">${p.lat.toFixed(6)}, ${p.lon.toFixed(6)} · ±${fmt(p.err,1)} m<br>${p.src} · ${p.gsrc}</span></dd>
    <dt>Gravité</dt><dd>${a.sev} · section obstruée ${Math.round(a.b*100)} %</dd>
    <dt>Niveau amont</dt><dd>${a.hA!==null ? fmt(a.hA,2)+" m / 1,50 m" : "inconnu (capteur coupé)"}</dd>
    <dt>Mise en charge</dt><dd>${a.eta!==null ? (a.eta<1?"imminente":"dans ≈ "+Math.round(a.eta)+" min") : "—"}</dd></dl>
    <div class="tx" style="${a.sent?"":"color:var(--crit)"}">${a.sent ? "✓ Reçue au centre de contrôle ONAS · équipe la plus proche notifiée" : "✗ Non transmise : radio coupée, alerte en mémoire locale"}</div>`;
}
function renderStatus(){
  const c = $("statusCard"); c.dataset.s = S.state;
  $("stateLabel").textContent = ["NORMAL","VIGILANCE","PRÉ‑ALERTE","CONFIRMATION","ALERTE"][S.state];
  c.querySelectorAll(".statebar span").forEach(sp => sp.classList.toggle("on", +sp.dataset.s === S.state));
  const kw = energy()/1000;
  $("energy").innerHTML = `Consommation instantanée : <b>${kw<1?Math.round(kw*1000)+" mW":fmt(kw,1)+" W"}</b> ${S.awake?"(mode alerte : LiDAR + caméra réveillés)":"(veille : seuls ultrasons, GNSS, IMU)"}<br>Batterie 256 Wh → autonomie ≈ ${kw>0?Math.round(256/kw/24):"∞"} j à ce régime`;
}

// ---- scénarios ----
function reset(){
  Object.assign(S, {t:0, items:[], h1:.25, h2:.25, Qout:.15, b:0, xo:null, state:0, preT:0, hist:[], alert:null, awake:false, camShot:null, camPending:0, script:[], downstream:false, lastSample:-99, run:(S.run||0)+1});
  S.log = []; renderAlert();
  log("Nœud VIGIE R‑14 démarré · GNSS fixé · IMU calibrée", "o");
}
function scenario(k){
  reset();
  const at = (t, f) => S.script.push({t, f});
  if(k==="hiv"){ S.place=7.9; setRain(25); at(300,()=>addItem("plastique",7.9)); at(1200,()=>addItem("sac",7.95)); at(2100,()=>addItem("plastique",7.85)); at(3000,()=>setRain(45)); log("Scénario : averse d'hivernage, déchets ménagers charriés vers le regard R‑14"); }
  if(k==="rain"){ setRain(70); log("Scénario : forte pluie sans obstruction — le système ne doit PAS lancer d'alerte obstruction"); }
  if(k==="sand"){ S.place=8.7; setRain(0); at(60,()=>addItem("sable",8.7)); at(900,()=>addItem("sable",8.8)); at(1800,()=>addItem("plastique",8.6)); log("Scénario : ensablement progressif après ouverture d'un regard"); }
  if(k==="down"){ S.place=12.6; setRain(0); at(60,()=>addItem("volumineux",12.6)); at(400,()=>addItem("sac",12.6)); log("Scénario : bouchon au‑delà du capteur aval — test de placement des capteurs"); }
  $("placeV").textContent = fmt(S.place,1)+" m"; emit();
}
function setRain(v){ S.rain = v; $("rain").value = v; $("rainV").textContent = v+" mm/h"; }

function step(rdt){
  let simDt = rdt*S.spd;
  while(simDt > 0){
    const d = Math.min(2, simDt); simDt -= d; S.t += d; physics(d);
    while(S.script.length && S.script[0].t <= S.t){ S.script.shift().f(); }
    if(S.t - S.lastSample >= 10){ S.lastSample = S.t; sample(); }
  }
  tickReal(rdt);
  $("clock").textContent = clock(S.t);
  if(S.state !== S._rs || S.awake !== S._ra || (S._ef = (S._ef||0)+1) % 20 === 0){ S._rs = S.state; S._ra = S.awake; renderStatus(); }
}

// ---- câblage ----
function initUI(){
  $("rain").oninput = e => { setRain(+e.target.value); };
  $("spd").oninput = e => { S.spd = +e.target.value; $("spdV").textContent = "×"+S.spd; };
  document.querySelectorAll("[data-add]").forEach(b => b.onclick = () => addItem(b.dataset.add));
  document.querySelectorAll("[data-scn]").forEach(b => b.onclick = () => scenario(b.dataset.scn));
  $("clean").onclick = clean;
  $("camBtn").onclick = () => { if(!S.sensors.cam){ log("Caméra désactivée", "w"); return; } S.camShot = {t:S.t, flash:1}; log("Capture caméra manuelle (opérateur)"); };
  document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
    document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on", x===t));
    document.querySelectorAll(".pane").forEach(p=>p.classList.toggle("on", p.id===t.dataset.tab));
    window.dispatchEvent(new Event("resize"));
  });
  renderToggles(); renderLog();
  S.listeners.push(renderToggles);
}
window.SIM = {S, G, TYPES, topAt, levelAt, blockAt, toggle, step, initUI, scenario, fmt, clock, rng, positionEstimate};
