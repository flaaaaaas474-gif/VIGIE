// ===== Vues : anatomie + interconnexion =====
(function(){
const {S} = SIM;
const NS = "http://www.w3.org/2000/svg";
const esc = s => String(s).replace(/</g,"&lt;");
let sel = "lidar";

// ---------- ANATOMIE ----------
function slab(x,y,w,h,d,fill,stroke="#1c2628"){
  // bloc en perspective cavalière
  return `<polygon class="hl" points="${x},${y} ${x+w},${y} ${x+w+d},${y-d*.6} ${x+d},${y-d*.6}" fill="${shade(fill,1.12)}" stroke="${stroke}" stroke-width="1.4"/>
  <polygon points="${x+w},${y} ${x+w+d},${y-d*.6} ${x+w+d},${y+h-d*.6} ${x+w},${y+h}" fill="${shade(fill,.82)}" stroke="${stroke}" stroke-width="1.4"/>
  <rect class="hl" x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
}
function shade(hex,f){ const n=parseInt(hex.slice(1),16); const c=[n>>16,(n>>8)&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*f)))); return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join(""); }
function label(x,y,tx,ty,num,title,sub,anchor="start"){
  return `<line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="#1c2628" stroke-width="1" stroke-dasharray="3 3"/>
  <circle cx="${x}" cy="${y}" r="3.5" fill="#e2560f"/>
  <text x="${tx}" y="${ty-4}" text-anchor="${anchor}" font-family="Bahnschrift,Segoe UI" font-size="15" font-weight="700" fill="#1c2628"><tspan fill="#e2560f">${num}</tspan> ${title}</text>
  <text x="${tx}" y="${ty+13}" text-anchor="${anchor}" font-family="Segoe UI" font-size="11.5" fill="#55605f">${sub}</text>`;
}
function drawAnatomy(){
  const g = (k, body) => `<g class="comp ${k===sel?"sel":""} ${S.sensors[k]===false?"off":""}" data-k="${k}">${body}</g>`;
  let svg = `
  <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#cfc5b2" stroke-width="2"/></pattern></defs>
  <rect x="0" y="0" width="900" height="640" fill="#fff"/>
  <text x="24" y="30" font-family="Cascadia Mono,Consolas" font-size="11" fill="#55605f">ÉCHELLE INDICATIVE · BOÎTIER IP68 260 × 180 × 120 mm · VUE ÉCLATÉE</text>
  <!-- surface -->
  <rect x="250" y="96" width="400" height="14" fill="#3c3d3f"/><text x="660" y="108" font-family="Segoe UI" font-size="11" fill="#55605f">voirie</text>
  <rect x="250" y="110" width="400" height="20" fill="url(#hatch)"/>
  <line x1="450" y1="130" x2="450" y2="190" stroke="#1c2628" stroke-width="2" stroke-dasharray="5 4"/>`;
  svg += g("gnss", `${slab(345,66,210,22,26,"#2c2c2e")}<circle cx="410" cy="62" r="12" fill="#f2ede3" stroke="#1c2628" stroke-width="1.4"/><text x="410" y="66" text-anchor="middle" font-size="9" font-family="Bahnschrift" font-weight="700">GNSS</text>`);
  svg += g("com", `<rect class="hl" x="470" y="48" width="34" height="16" fill="#f2ede3" stroke="#1c2628" stroke-width="1.4"/><text x="487" y="60" text-anchor="middle" font-size="8.5" font-family="Bahnschrift" font-weight="700">LoRa</text>
     ${slab(560,230,70,40,16,"#d9d2c4")}<text x="595" y="254" text-anchor="middle" font-size="10" font-family="Bahnschrift" font-weight="700">RADIO</text>`);
  svg += g("pwr", `<line x1="700" y1="96" x2="700" y2="40" stroke="#1c2628" stroke-width="3"/><polygon class="hl" points="650,40 760,24 760,40 650,56" fill="#26476b" stroke="#1c2628"/>
     ${slab(300,330,300,46,30,"#4f7a5a")}<text x="450" y="359" text-anchor="middle" fill="#fff" font-size="13" font-family="Bahnschrift" font-weight="700">BATTERIE LiFePO4 · 256 Wh</text>`);
  // couvercle boîtier
  svg += `${slab(290,196,320,18,34,"#efe8da")}<text x="300" y="209" font-size="10" font-family="Cascadia Mono,Consolas" fill="#55605f">couvercle + joint IP68</text>`;
  svg += g("cpu", `${slab(300,256,250,40,30,"#2f6e57")}<rect x="330" y="266" width="60" height="22" fill="#1c2628"/><text x="360" y="281" text-anchor="middle" fill="#9fe3c4" font-size="9" font-family="Cascadia Mono">SoC+NPU</text>
     <rect x="410" y="268" width="34" height="18" fill="#1c2628"/><text x="427" y="281" text-anchor="middle" fill="#9fe3c4" font-size="8" font-family="Cascadia Mono">MCU</text>`);
  svg += g("imu", `<rect class="hl" x="470" y="266" width="36" height="22" fill="#e2560f" stroke="#1c2628" stroke-width="1.4"/><text x="488" y="281" text-anchor="middle" fill="#fff" font-size="9.5" font-family="Bahnschrift" font-weight="700">IMU</text>`);
  // base
  svg += `${slab(290,420,320,52,34,"#efe8da")}`;
  svg += g("lidar", `<ellipse class="hl" cx="390" cy="486" rx="40" ry="16" fill="#3a3a3c" stroke="#1c2628" stroke-width="1.4"/><rect class="hl" x="352" y="472" width="76" height="14" fill="#3a3a3c" stroke="#1c2628"/><ellipse cx="390" cy="472" rx="38" ry="7" fill="#d9295b" opacity=".85"/>
     <path d="M352 492 L250 600 M428 492 L540 600" stroke="#d9295b" stroke-width="1" stroke-dasharray="2 4" fill="none"/>`);
  svg += g("cam", `<rect class="hl" x="480" y="474" width="50" height="26" rx="4" fill="#1c2628" stroke="#1c2628"/><circle cx="505" cy="487" r="9" fill="#3d6c8f" stroke="#f2ede3" stroke-width="2"/>
     ${[0,1,2,3,4,5].map(i=>`<circle cx="${505+15*Math.cos(i)}" cy="${487+15*Math.sin(i)*.6}" r="2" fill="#ff9fc0"/>`).join("")}`);
  // sondes ultrasons
  svg += `<path d="M300 446 C 200 446, 150 500, 120 540 M610 446 C 700 446, 760 500, 780 540" stroke="#4b5556" stroke-width="2" fill="none" stroke-dasharray="6 3"/>`;
  svg += g("usA", `<rect class="hl" x="92" y="540" width="56" height="34" fill="#1f9e8a" stroke="#1c2628" stroke-width="1.4"/><circle cx="120" cy="582" r="10" fill="#d4efe9" stroke="#1c2628"/><path d="M100 600 q20 10 40 0 M94 612 q26 14 52 0" stroke="#1f9e8a" fill="none" stroke-width="2"/>`);
  svg += g("usB", `<rect class="hl" x="752" y="540" width="56" height="34" fill="#1f9e8a" stroke="#1c2628" stroke-width="1.4"/><circle cx="780" cy="582" r="10" fill="#d4efe9" stroke="#1c2628"/><path d="M760 600 q20 10 40 0 M754 612 q26 14 52 0" stroke="#1f9e8a" fill="none" stroke-width="2"/>`);
  // étiquettes
  svg += label(400,60,40,70,"1","GNSS + antennes","sous le tampon : le signal ne passe pas sous terre");
  svg += label(700,34,890,78,"2","Panneau solaire","30 W, mât en surface","end");
  svg += label(488,266,690,180,"3","Centrale inertielle","attitude du LiDAR, cap, anti‑choc");
  svg += label(345,270,40,250,"4","Calculateur edge","MCU de veille + SoC/NPU pour l'IA");
  svg += label(630,250,690,300,"5","Radio LoRaWAN / 4G","alerte + image vers l'ONAS");
  svg += label(300,355,40,370,"6","Batterie LiFePO4","≈10 jours en veille sans soleil");
  svg += label(355,486,40,470,"7","LiDAR 3D","nuage de points au‑dessus de l'eau");
  svg += label(530,487,690,430,"8","Caméra IR + LED 850 nm","classe la nature de l'obstruction");
  svg += label(120,560,40,520,"9","Ultrason amont","niveau en continu, câble RS‑485");
  svg += label(780,560,690,520,"10","Ultrason aval","comparaison Δh : pluie ou bouchon ?");
  const el = document.getElementById("anaSvg"); el.innerHTML = svg;
  el.querySelectorAll(".comp").forEach(c => { c.onclick = () => { sel = c.dataset.k; drawAnatomy(); drawSpec(); }; c.onmouseenter = () => { if(sel!==c.dataset.k){ sel = c.dataset.k; drawSpec(); el.querySelectorAll(".comp").forEach(x=>x.classList.toggle("sel",x===c)); } }; });
}
function drawSpec(){
  const c = COMPONENTS[sel], isS = sel in S.sensors, on = isS ? S.sensors[sel] : true;
  document.getElementById("spec").innerHTML = `
    <div class="sub">${c.kind==="sensor"?"CAPTEUR / PÉRIPHÉRIQUE":"CŒUR DU SYSTÈME"} · ${c.mw?(c.mw>=1000?(c.mw/1000).toString().replace(".",",")+" W":c.mw+" mW")+" actif":"source"}</div>
    <h2>${c.name}</h2>
    <div>${c.tags.map(t=>`<span class="tag">${t}</span>`).join("")}</div>
    <p>${c.role}</p>
    <table>${c.specs.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>
    ${c.software?`<h4>Logiciel de perception 3D (chaîne de traitement)</h4><ol style="margin:0;padding-left:18px;font-size:12.5px">${c.software.map(s=>`<li>${s}</li>`).join("")}</ol>`:""}
    <h4>Produit</h4><p>${c.out}</p>
    <h4>A besoin de</h4><p>${c.needs}</p>
    <h4>Si ce composant tombe</h4><p>${c.lose}</p>
    ${isS?`<div class="btns" style="margin-top:10px"><button id="specTg">${on?"Couper":"Réactiver"} ce composant dans la simulation</button></div>`:""}`;
  const b = document.getElementById("specTg"); if(b) b.onclick = () => SIM.toggle(sel);
}

// ---------- INTERCONNEXION ----------
const CX = [20, 320, 620, 880, 1120];
const N = {
  usA:{x:CX[0],y:20,t:"Ultrason amont",s:1}, usB:{x:CX[0],y:90,t:"Ultrason aval",s:1}, lidar:{x:CX[0],y:160,t:"LiDAR 3D",s:1},
  cam:{x:CX[0],y:230,t:"Caméra IR",s:1}, imu:{x:CX[0],y:300,t:"Centrale inertielle",s:1}, gnss:{x:CX[0],y:370,t:"GNSS",s:1},
  niv:{x:CX[1],y:20,t:"Séries de niveaux · Δh",sub:"dh/dt, amont vs aval"}, mcu:{x:CX[1],y:90,t:"Superviseur MCU",sub:"réveille l'étage IA"},
  per:{x:CX[1],y:160,t:"Perception 3D",sub:"segmentation · clustering"}, ia:{x:CX[1],y:230,t:"IA image",sub:"YOLOv8n embarqué"},
  geo:{x:CX[1],y:300,t:"Géoréférencement",sub:"GNSS ⊕ IMU ⊕ LiDAR"}, pps:{x:CX[1],y:370,t:"Horloge PPS",sub:"base de temps commune"},
  fus:{x:CX[2],y:150,t:"Fusion multi‑capteurs",sub:"nature + position + volume",big:1},
  dec:{x:CX[3],y:180,t:"Décision · gravité",sub:"Normal → Alerte"},
  com:{x:CX[4],y:120,t:"Radio LoRa / 4G",s:1}, ctr:{x:CX[4],y:240,t:"Centre ONAS",sub:"carte · équipe de curage"}
};
const E = [["usA","niv","niveau"],["usB","niv","niveau"],["niv","mcu","anomalie"],["mcu","per","réveil"],["mcu","ia","réveil"],["lidar","per","points"],["imu","per","attitude"],
  ["cam","ia","image"],["imu","geo","cap"],["gnss","geo","lat/lon"],["gnss","pps","PPS"],["pps","niv",""],["per","geo","distance"],
  ["niv","fus","Δh"],["per","fus","cluster 3D"],["ia","fus","classe"],["geo","fus","coordonnées"],["fus","dec",""],["dec","com","alerte"],["com","ctr","LoRaWAN"]];
function alive(k){
  const s = S.sensors;
  if(k in s) return s[k];
  return {niv:s.usA||s.usB, mcu:s.usA||s.usB, per:s.lidar, ia:s.cam, geo:s.gnss||s.imu, pps:s.gnss, fus:true, dec:true, ctr:s.com}[k];
}
function drawNet(){
  const W=190, H=50, box = k => ({x:N[k].x, y:N[k].y, w:N[k].big?210:W, h:N[k].big?110:H});
  let svg = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#1c2628"/></marker>
    <marker id="arrOff" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#c9c1b1"/></marker></defs>
    <rect width="1340" height="470" fill="#fff"/>`;
  ["CAPTEURS","PRÉ‑TRAITEMENT","FUSION","DÉCISION","SORTIE"].forEach((t,i)=> svg += `<text x="${CX[i]}" y="458" font-family="Bahnschrift" font-size="11" font-weight="700" fill="#9a8f7a" letter-spacing="1">${t}</text>`);
  for(const [a,b,l] of E){
    const A=box(a), B=box(b), on = alive(a) && alive(b);
    const same = Math.abs(A.x - B.x) < 5;
    let d, lx, ly;
    if(same){
      // liaison interne à une colonne : boucle par la droite, sans traverser les blocs
      const x = A.x+A.w, y1 = A.y+A.h/2, y2 = B.y+B.h/2, bulge = 22 + Math.abs(y2-y1)*.12;
      d = `M${x} ${y1} C ${x+bulge} ${y1}, ${x+bulge} ${y2}, ${x+2} ${y2}`; lx = x+bulge*.75+4; ly = (y1+y2)/2;
    } else {
      const x1=A.x+A.w, y1=A.y+A.h/2, x2=B.x-2, y2=B.y+B.h/2, mx=(x1+x2)/2;
      d = `M${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`; lx = x1 + (x2-x1)*.3; ly = y1 + (y2-y1)*.2 - 5;
    }
    svg += `<path class="edge ${on?"":"off"}" d="${d}" marker-end="url(#${on?"arr":"arrOff"})"/>`;
    if(l) svg += `<text x="${lx}" y="${ly}" text-anchor="${same?"start":"middle"}" font-family="Cascadia Mono,Consolas" font-size="9.5" fill="${on?"#55605f":"#bbb"}" paint-order="stroke" stroke="#fff" stroke-width="3">${l}</text>`;
  }
  for(const k in N){
    const n=N[k], b=box(k), on=alive(k), deg = (k==="geo" && (!S.sensors.gnss||!S.sensors.imu)) || (k==="fus" && SENSOR_KEYS.some(x=>!S.sensors[x]));
    svg += `<g class="node ${n.s?"sensor":""} ${on?"":(n.s?"off":"dead")}" data-k="${k}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ${deg&&on?'style="stroke:#d99a12;stroke-width:2.5"':""}/>
      <text x="${b.x+10}" y="${b.y+(n.big?36:21)}" font-family="Bahnschrift" font-weight="700" font-size="${n.big?16:13}">${n.t}</text>
      <text x="${b.x+10}" y="${b.y+(n.big?58:38)}" font-family="Segoe UI" font-size="11" fill="#55605f">${n.s?(on?"● actif · cliquer pour couper":"✕ coupé · cliquer pour réactiver"):(n.sub||"")}</text>
      ${n.big?`<text x="${b.x+10}" y="${b.y+86}" font-family="Cascadia Mono,Consolas" font-size="11" fill="${deg?"#b07800":"#2f7d4f"}">${deg?"mode dégradé":"toutes les entrées présentes"}</text>`:""}</g>`;
  }
  const el = document.getElementById("netSvg"); el.innerHTML = svg;
  el.querySelectorAll(".node.sensor").forEach(g => g.onclick = () => SIM.toggle(g.dataset.k));
  const off = SENSOR_KEYS.filter(k=>!S.sensors[k]);
  document.getElementById("netNote").innerHTML = off.length ? off.map(k=>`<b>${COMPONENTS[k].name} coupé :</b> ${COMPONENTS[k].lose}`).join("<br>")
    : "<b>Chaîne complète.</b> Les ultrasons veillent à 30 mW ; une anomalie Δh réveille LiDAR et caméra ; la fusion associe la classe de l'image au cluster 3D, positionné grâce à l'IMU et au GNSS ; l'alerte part en LoRaWAN. Cliquez un capteur pour voir ce qui casse.";
}
function drawMatrix(){
  const sym = v => v===2?"●●":v===1?"●":v===.5?"○":"";
  let h = `<table><tr><th></th>${FUNCTIONS.map(f=>`<th>${f}</th>`).join("")}</tr>`;
  for(const k of SENSOR_KEYS) h += `<tr class="${S.sensors[k]?"":"off"}"><td>${COMPONENTS[k].short}</td>${MATRIX[k].map(v=>`<td>${sym(v)}</td>`).join("")}</tr>`;
  h += `<tr><td style="border-top:2px solid #1c2628">Couverture actuelle</td>${FUNCTIONS.map((f,i)=>{ const m = Math.max(0,...SENSOR_KEYS.filter(k=>S.sensors[k]).map(k=>MATRIX[k][i])); return `<td style="border-top:2px solid #1c2628;font-weight:700;color:${m===2?"#2f7d4f":m>0?"#b07800":"#c2261b"}">${m===2?"OK":m>0?"partielle":"✕"}</td>`; }).join("")}</tr></table>`;
  document.getElementById("matrix").innerHTML = h;
}
document.getElementById("synergy").innerHTML = SYNERGY.map(([a,b])=>`<div class="syn"><b>${a}</b><p>${b}</p></div>`).join("");

function all(){ drawAnatomy(); drawSpec(); drawNet(); drawMatrix(); }
let pend = false; S.listeners.push(() => { if(pend) return; pend = true; requestAnimationFrame(()=>{ pend=false; all(); }); });
all();
})();
