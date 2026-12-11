// ===== Rendu : coupe d'égout, LiDAR, courbes, nuage 3D, caméra =====
(function(){
const {S, G, TYPES, topAt, levelAt, fmt, clock, rng} = SIM;
const C = {ink:"#1c2628", water:"rgba(43,123,176,.55)", waterTop:"#1f6698", sand:"#c9a467", lidar:"#d9295b", us:"#1f9e8a", soil:"#b99b72", concrete:"#a29d93", pipe:"#e4dfd4"};

function canvasFor(id, wrapId){
  const cv = document.getElementById(id), wrap = document.getElementById(wrapId), o = {cv, ctx:cv.getContext("2d"), w:0, h:0, dpr:1};
  const fit = () => { const r = wrap.getBoundingClientRect(); if(!r.width) return; o.dpr = devicePixelRatio||1; o.w = r.width; o.h = r.height; cv.width = r.width*o.dpr; cv.height = r.height*o.dpr; };
  new ResizeObserver(fit).observe(wrap); fit(); return o;
}
const sw = canvasFor("sewer","sewerWrap"), ch = canvasFor("chart","chartWrap"), pc = canvasFor("pc","pcWrap"), cm = canvasFor("cam","camWrap");

// ---- géométrie écran ----
let s=1, ox=0, oy=0;
function layout(){ s = Math.min(sw.w/14.4, sw.h/4.25); ox = (sw.w-14.4*s)/2 + .2*s; oy = (sw.h+4.25*s)/2 - .45*s; }
const P = (x,y) => [ox + x*s, oy - y*s];
function rect(ctx,x1,y1,x2,y2,fill){ const [a,b]=P(x1,y2), [c,d]=P(x2,y1); ctx.fillStyle=fill; ctx.fillRect(a,b,c-a,d-b); }
function text(ctx,t,x,y,opt={}){ const [a,b]=P(x,y); ctx.font = opt.font || "600 11px Bahnschrift, Segoe UI, sans-serif"; ctx.fillStyle = opt.c || C.ink; ctx.textAlign = opt.al || "center"; ctx.fillText(t,a,b); }

// particules d'écoulement
const parts = Array.from({length:150}, () => ({x:Math.random()*14, f:Math.random()*.9+.05}));
let lidarPts = [], sweep = -175, sweepDir = 1, rainDrops = [];

function castRay(ox_, oy_, ang){
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for(let r=.05; r<10; r+=.025){
    const x = ox_+dx*r, y = oy_+dy*r;
    if(x < 0 || x > 14) return null;
    if(y >= G.H && (x < 6 || x > 7)) return {x,y,k:"wall"};
    if(y <= topAt(x) && topAt(x) > .01) return {x,y,k:"deb"};
    if(y <= Math.min(levelAt(x), G.H)) return Math.random() < .35 ? {x,y,k:"wat"} : {x,y,k:"none"};
    if(y <= 0) return {x,y,k:"wall"};
  }
  return null;
}

function drawSewer(rdt){
  const ctx = sw.ctx; if(!sw.w) return;
  ctx.setTransform(sw.dpr,0,0,sw.dpr,0,0); layout();
  ctx.clearRect(0,0,sw.w,sw.h);
  // fond plein cadre : ciel en haut, terre en bas
  { const [,ys] = P(0,G.SURF); ctx.fillStyle="#f7f2e8"; ctx.fillRect(0,0,sw.w,ys); ctx.fillStyle=C.soil; ctx.fillRect(0,ys,sw.w,sw.h-ys); }
  // ciel / sol
  rect(ctx,-.3,G.SURF,14.3,3.9,"#f7f2e8");
  rect(ctx,-.3,-.5,14.3,G.SURF,C.soil);
  ctx.fillStyle="rgba(80,55,30,.25)";
  const R = rng(42); for(let i=0;i<260;i++){ const [a,b]=P(R()*14.6-.3, R()*3.6-.5); ctx.fillRect(a,b,2,2); }
  rect(ctx,-.3,G.SURF,14.3,G.SURF+.08,"#3c3d3f");
  text(ctx,"VOIRIE",.6,G.SURF+.16,{al:"left",font:"600 10px Bahnschrift"});
  // canalisation
  rect(ctx,-.3,-.15,14.3,0,C.concrete); rect(ctx,-.3,G.H,14.3,G.H+.15,C.concrete);
  rect(ctx,-.3,0,14.3,G.H,C.pipe);
  // cheminée du regard
  rect(ctx,5.85,G.H,6,G.SURF,C.concrete); rect(ctx,7,G.H,7.15,G.SURF,C.concrete);
  rect(ctx,6,G.H,7,G.SURF,C.pipe);
  rect(ctx,5.95,G.SURF,7.05,G.SURF+.08,"#222"); // tampon
  const [ax,ay]=P(6.5,G.SURF+.08); ctx.fillStyle="#555"; ctx.beginPath(); ctx.arc(ax,ay,.07*s,Math.PI,0); ctx.fill();
  text(ctx,"Regard R‑14",6.5,G.SURF+.32,{font:"700 11px Bahnschrift"});
  // panneau solaire
  ctx.strokeStyle=C.ink; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(...P(8,G.SURF+.08)); ctx.lineTo(...P(8,G.SURF+.55)); ctx.stroke();
  ctx.fillStyle="#26476b"; ctx.beginPath(); ctx.moveTo(...P(7.6,G.SURF+.5)); ctx.lineTo(...P(8.4,G.SURF+.65)); ctx.lineTo(...P(8.4,G.SURF+.72)); ctx.lineTo(...P(7.6,G.SURF+.57)); ctx.fill();
  text(ctx,"solaire 30 W",8.95,G.SURF+.62,{font:"10px Segoe UI"});
  // pluie
  if(S.rain > 0){
    const n = S.rain*2; while(rainDrops.length < n) rainDrops.push({x:Math.random()*14.4-.2, y:3.9}); rainDrops.length = Math.min(rainDrops.length, n);
    ctx.strokeStyle="rgba(43,123,176,.6)"; ctx.lineWidth=1;
    for(const d of rainDrops){ d.y -= rdt*4; if(d.y < G.SURF+.08){ d.y = 3.9; d.x = Math.random()*14.4-.2; } const [a,b]=P(d.x,d.y); ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(a-2,b+.12*s); ctx.stroke(); }
  }
  // dépôts (sous l'eau translucide)
  drawDebris(ctx);
  // eau
  const tt = performance.now()/1000;
  ctx.beginPath(); ctx.moveTo(...P(-.3,0));
  for(let x=-.3; x<=14.3; x+=.05){ const l = Math.min(levelAt(Math.max(0,Math.min(14,x))), G.H); ctx.lineTo(...P(x, l + (l<G.H? Math.sin(x*5+tt*3)*.008 : 0))); }
  ctx.lineTo(...P(14.3,0)); ctx.closePath(); ctx.fillStyle=C.water; ctx.fill();
  ctx.strokeStyle=C.waterTop; ctx.lineWidth=1.5; ctx.stroke();
  const ls = levelAt(6.5);
  if(ls > G.H){ rect(ctx,6,G.H,7,Math.min(ls,G.SURF),C.water); }
  if(ls >= G.SURF-.01){ ctx.fillStyle="rgba(43,123,176,.6)"; ctx.beginPath(); ctx.ellipse(...P(6.5,G.SURF+.1), 3*s, .06*s, 0, 0, Math.PI*2); ctx.fill(); text(ctx,"DÉBORDEMENT SUR LA VOIRIE",6.5,G.SURF+.5,{c:"#c2261b",font:"700 12px Bahnschrift"}); }
  // particules
  const v1 = S.Qout/Math.max(S.h1,.05), v2 = S.Qout/Math.max(S.h2,.05);
  ctx.strokeStyle="rgba(255,255,255,.75)"; ctx.lineWidth=1.2;
  for(const p of parts){
    const up = S.xo===null || p.x < S.xo; const v = Math.min(2.2, up ? v1 : v2)*.9 + .05;
    p.x += v*rdt;
    if(S.xo!==null && up && p.x >= S.xo-.15 && Math.random() > Math.pow(1-S.b,2)*.9){ p.x = Math.random()*(S.xo-.4); }
    if(p.x > 14){ p.x = 0; p.f = Math.random()*.9+.05; }
    const l = Math.min(levelAt(p.x), G.H), y = p.f*l;
    if(y < topAt(p.x)) continue;
    const [a,b]=P(p.x,y); ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(a-Math.min(14,v*10),b); ctx.stroke();
  }
  // ultrasons
  for(const [k,x,lab] of [["usA",G.US_A,"US amont"],["usB",G.US_B,"US aval"]]){
    const on = S.sensors[k], l = Math.min(levelAt(x),G.H);
    rect(ctx,x-.14,G.H-.09,x+.14,G.H,on?C.us:"#aaa");
    text(ctx,lab,x,G.H+.24,{font:"700 10.5px Bahnschrift",c:on?C.us:"#888"});
    if(!on){ text(ctx,"✕ coupé",x,G.H-.3,{c:"#c2261b"}); continue; }
    if(l >= G.H-.1){ text(ctx,"capteur noyé",x,G.H-.3,{c:"#c2261b"}); continue; }
    ctx.fillStyle="rgba(31,158,138,.13)"; ctx.beginPath(); ctx.moveTo(...P(x,G.H-.09)); ctx.lineTo(...P(x-.16,l)); ctx.lineTo(...P(x+.16,l)); ctx.fill();
    const ph = (tt*1.4 + x)%1, yy = G.H-.09 - ph*(G.H-.09-l);
    ctx.strokeStyle=`rgba(31,158,138,${1-ph})`; ctx.lineWidth=1.5; ctx.beginPath(); const [cx,cy]=P(x,yy); ctx.arc(cx,cy,(.03+ph*.13)*s,.2,Math.PI-.2); ctx.stroke();
    text(ctx,`d=${fmt(G.H-l,2)} m`,x+.2,(G.H+l)/2,{al:"left",font:"11px Cascadia Mono, Consolas",c:"#11695c"});
    text(ctx,`h=${fmt(l,2)} m`,x+.2,(G.H+l)/2-.15,{al:"left",font:"700 11px Cascadia Mono, Consolas",c:"#11695c"});
  }
  // câbles
  ctx.setLineDash([4,3]); ctx.strokeStyle="#4b5556"; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(...P(G.US_A+.14,G.H-.03)); ctx.lineTo(...P(6.05,G.H-.03)); ctx.lineTo(...P(6.12,1.7)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...P(G.US_B-.14,G.H-.03)); ctx.lineTo(...P(6.95,G.H-.03)); ctx.lineTo(...P(6.88,1.7)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...P(6.5,1.95)); ctx.lineTo(...P(6.5,G.SURF)); ctx.stroke(); ctx.setLineDash([]);
  // boîtier
  rect(ctx,6.12,1.62,6.88,1.95,"#fbf8f2"); { const [a,b]=P(6.12,1.95),[c,d]=P(6.88,1.62); ctx.strokeStyle=C.ink; ctx.lineWidth=1.5; ctx.strokeRect(a,b,c-a,d-b); }
  text(ctx,"VIGIE",6.5,1.82,{font:"700 9px Bahnschrift"});
  ctx.fillStyle = S.sensors.lidar ? C.lidar : "#aaa"; ctx.beginPath(); ctx.arc(...P(6.36,1.62),.05*s,0,Math.PI); ctx.fill();
  ctx.fillStyle = S.sensors.cam ? "#333" : "#aaa"; { const [a,b]=P(6.66,1.62); ctx.fillRect(a,b,.09*s,.05*s); }
  const led = S.state>=2 ? (Math.floor(tt*3)%2 ? "#c2261b" : "#fff") : "#2f7d4f"; ctx.fillStyle=led; ctx.beginPath(); ctx.arc(...P(6.8,1.88),3,0,7); ctx.fill();
  // LiDAR
  const O = [6.36,1.58];
  if(S.sensors.lidar && S.awake){
    for(let i=0;i<8;i++){
      sweep += sweepDir*2.2; if(sweep > -5 || sweep < -175){ sweepDir*=-1; }
      const h = castRay(O[0],O[1],sweep*Math.PI/180);
      if(h && h.k!=="none") lidarPts.push({...h, age:0});
      if(i===7 && h){ ctx.strokeStyle="rgba(217,41,91,.45)"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(...P(...O)); ctx.lineTo(...P(h.x,h.y)); ctx.stroke(); }
    }
  }
  const mis = S.sensors.imu ? 0 : 9*Math.PI/180;
  lidarPts = lidarPts.filter(p => (p.age += rdt) < 2.2);
  for(const p of lidarPts){
    let x=p.x, y=p.y; if(mis){ const dx=x-O[0], dy=y-O[1]; x = O[0]+dx*Math.cos(mis)-dy*Math.sin(mis); y = O[1]+dx*Math.sin(mis)+dy*Math.cos(mis); }
    ctx.fillStyle = p.k==="deb" ? `rgba(217,41,91,${1-p.age/2.2})` : p.k==="wat" ? `rgba(30,90,160,${.7-p.age/3.2})` : `rgba(60,60,60,${.6-p.age/3.7})`;
    const [a,b]=P(x,y); ctx.fillRect(a-1.5,b-1.5,3,3);
  }
  if(mis && S.awake && S.sensors.lidar) text(ctx,"nuage non recalé : IMU coupée",O[0],.35,{c:C.lidar,font:"700 11px Bahnschrift"});
  // flash caméra
  if(S.camShot && S.camShot.flash > 0){
    const tx = S.xo ?? S.place; ctx.fillStyle=`rgba(255,220,235,${S.camShot.flash*.55})`;
    ctx.beginPath(); ctx.moveTo(...P(6.7,1.6)); ctx.lineTo(...P(tx-1.6,0)); ctx.lineTo(...P(Math.min(14,tx+1.8),0)); ctx.lineTo(...P(Math.min(14,tx+1.8),1.2)); ctx.fill();
  }
  // marqueur de placement
  ctx.setLineDash([3,4]); ctx.strokeStyle="#e2560f"; ctx.lineWidth=1.3;
  ctx.beginPath(); ctx.moveTo(...P(S.place,0)); ctx.lineTo(...P(S.place,G.H)); ctx.stroke(); ctx.setLineDash([]);
  text(ctx,"▼ injection",S.place,G.H+.42,{c:"#e2560f",font:"600 10px Bahnschrift"});
  // écart amont/aval
  if(S.xo!==null && S.h1-S.h2 > .05){
    const x = S.xo+.55; ctx.strokeStyle=C.ink; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(...P(x,Math.min(S.h1,G.H))); ctx.lineTo(...P(x,S.h2)); ctx.stroke();
    text(ctx,`Δh ${fmt(S.h1-S.h2,2)} m`,x+.08,(Math.min(S.h1,G.H)+S.h2)/2,{al:"left",font:"700 11px Cascadia Mono, Consolas"});
  }
  text(ctx,"écoulement →",1.2,.08,{font:"600 10px Bahnschrift",c:"#fff"});
  // échelle
  ctx.strokeStyle=C.ink; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(...P(.1,3.62)); ctx.lineTo(...P(1.1,3.62)); ctx.stroke();
  text(ctx,"1 m",.6,3.68,{font:"10px Segoe UI"});
  // HUD
  document.getElementById("hud").textContent =
`h amont  ${fmt(levelAt(G.US_A),2)} m
h aval   ${fmt(levelAt(G.US_B),2)} m
débit    ${fmt(S.Qout,2)} m³/s
section  ${Math.round(S.b*100)} % obstruée
pluie    ${S.rain} mm/h`;
}

function drawDebris(ctx){
  if(!S.items.length) return;
  const hasSand = S.items.some(i=>i.type==="sable");
  ctx.beginPath(); ctx.moveTo(...P(0,0));
  for(let x=0;x<=14;x+=.03) ctx.lineTo(...P(x,topAt(x)));
  ctx.lineTo(...P(14,0)); ctx.closePath();
  ctx.fillStyle = hasSand ? C.sand : "#5d574c"; ctx.fill();
  if(hasSand){ ctx.fillStyle="rgba(120,90,40,.45)"; const R=rng(7); for(let i=0;i<300;i++){ const x=R()*14, t=topAt(x); if(t<.02) continue; const [a,b]=P(x,R()*t); ctx.fillRect(a,b,1.6,1.6);} }
  for(const it of S.items){
    if(it.type==="sable") continue;
    const R = rng(it.seed), n = Math.round((it.type==="volumineux"?3:14)*it.h/it.hT);
    for(let i=0;i<n;i++){
      const x = it.x + (R()-.5)*1.5*it.w, t = topAt(x); if(t<.03) continue;
      const y = t*(.3 + R()*.62), [a,b] = P(x,y), rot = R()*Math.PI;
      ctx.save(); ctx.translate(a,b); ctx.rotate(rot);
      if(it.type==="plastique"){ const c = ["#d8ecf5","#3d8fd1","#86c8ea","#eef2f3","#e8573a"][Math.floor(R()*5)]; ctx.fillStyle=c; ctx.strokeStyle="rgba(0,0,0,.35)"; ctx.lineWidth=.8; ctx.beginPath(); ctx.roundRect(-.09*s,-.035*s,.18*s,.07*s,.03*s); ctx.fill(); ctx.stroke(); ctx.fillStyle="#1c5ea8"; ctx.fillRect(.09*s,-.018*s,.03*s,.036*s); }
      else if(it.type==="sac"){ ctx.fillStyle = R()<.7 ? "#1d1d1f" : "#7d2d6b"; ctx.beginPath(); ctx.ellipse(0,0,.13*s,.075*s,0,0,7); ctx.fill(); ctx.strokeStyle="rgba(255,255,255,.25)"; ctx.beginPath(); ctx.arc(-.03*s,-.02*s,.05*s,3.5,5); ctx.stroke(); }
      else { if(i%2===0){ ctx.strokeStyle="#1f1f1f"; ctx.lineWidth=.08*s; ctx.beginPath(); ctx.arc(0,0,.17*s,0,7); ctx.stroke(); } else { ctx.fillStyle="#7a5530"; ctx.fillRect(-.45*s,-.04*s,.9*s,.08*s); } }
      ctx.restore();
    }
  }
}

// ---- courbes de niveau ----
function drawChart(){
  const ctx = ch.ctx; if(!ch.w) return; ctx.setTransform(ch.dpr,0,0,ch.dpr,0,0);
  const w=ch.w, h=ch.h, L=34, Rm=8, T=10, B=22; ctx.clearRect(0,0,w,h);
  const X = i => L + (w-L-Rm)*i/359, Y = v => h-B - (h-B-T)*v/1.8;
  ctx.font="10px Cascadia Mono, Consolas"; ctx.fillStyle="#55605f"; ctx.strokeStyle="#e5ded0"; ctx.lineWidth=1; ctx.textAlign="right";
  for(const v of [0,.5,1,1.5]){ ctx.beginPath(); ctx.moveTo(L,Y(v)); ctx.lineTo(w-Rm,Y(v)); ctx.stroke(); ctx.fillText(fmt(v,1),L-4,Y(v)+3); }
  ctx.strokeStyle="#c2261b"; ctx.setLineDash([4,3]); ctx.beginPath(); ctx.moveTo(L,Y(1.5)); ctx.lineTo(w-Rm,Y(1.5)); ctx.stroke(); ctx.setLineDash([]);
  ctx.textAlign="left"; ctx.fillStyle="#c2261b"; ctx.fillText("mise en charge",L+4,Y(1.5)-3);
  const H = S.hist, off = 360-H.length;
  ctx.fillStyle="rgba(43,123,176,.15)"; H.forEach((p,i)=>{ if(p.rain){ const bh=p.rain/80*(h-B-T)*.35; ctx.fillRect(X(i+off),h-B-bh,Math.max(1,(w-L)/360),bh);} });
  for(const [k,col] of [["hB","#2b7bb0"],["hA","#1f9e8a"]]){
    ctx.strokeStyle=col; ctx.lineWidth=2; ctx.beginPath(); let st=false;
    H.forEach((p,i)=>{ if(p[k]===null){ st=false; return; } const xy=[X(i+off),Y(Math.min(1.8,p[k]))]; st ? ctx.lineTo(...xy) : ctx.moveTo(...xy); st=true; }); ctx.stroke();
  }
  ctx.fillStyle="#1f9e8a"; ctx.fillText("● amont",L+4,h-6); ctx.fillStyle="#2b7bb0"; ctx.fillText("● aval",L+64,h-6); ctx.fillStyle="#7a95a8"; ctx.fillText("▮ pluie",L+114,h-6);
  ctx.fillStyle="#55605f"; ctx.textAlign="right"; ctx.fillText("−60 min → maintenant",w-Rm,h-6);
}

// ---- nuage de points 3D ----
let cloud = [], cloudT = 0;
function buildCloud(){
  cloud = []; const R = Math.random;
  for(let x=3; x<12.5; x+=.07){
    const l = Math.min(levelAt(x),G.H), t = topAt(x);
    for(let k=0;k<3;k++){ const y = l + R()*(G.H-l); cloud.push({x, y, z: R()<.5?-.75:.75, k:"wall"}); }
    cloud.push({x, y:G.H, z:(R()-.5)*1.5, k:"wall"});
    if(R()<.35) cloud.push({x, y:l, z:(R()-.5)*1.4, k:"wat"});
    if(t > l + .01){ for(let k=0;k<10;k++){ const zz=(R()-.5)*1.3*Math.min(1,t/.4+.3); cloud.push({x, y:l + R()*(t-l), z:zz, k:"deb"}); } }
  }
}
function drawPC(dt){
  const ctx = pc.ctx; if(!pc.w) return; ctx.setTransform(pc.dpr,0,0,pc.dpr,0,0);
  const w=pc.w, h=pc.h; ctx.clearRect(0,0,w,h);
  const live = S.sensors.lidar && S.awake;
  if(!S.awake && S.state === 0) cloud = [];
  if(live && (cloudT -= dt) <= 0){ buildCloud(); cloudT = .4; }
  if(!S.sensors.lidar){ msg(ctx,w,h,"LiDAR désactivé","pas de géométrie 3D : volume et distance inconnus"); document.getElementById("lidarSub").textContent="coupé"; return; }
  if(!cloud.length){ msg(ctx,w,h,"LiDAR en veille","réveil automatique en pré‑alerte (6,5 W)"); document.getElementById("lidarSub").textContent="veille"; return; }
  const yaw = performance.now()/1000*.35, sc = Math.min(w/10.5, h/4.2), cx=w/2, cy=h*.66, tilt = S.sensors.imu?0:.16;
  const pr = (x,y,z) => { const X=x-7.5, a = X*Math.cos(yaw)-z*Math.sin(yaw), d = X*Math.sin(yaw)+z*Math.cos(yaw); const yy = y + X*tilt; return [cx + a*sc, cy - yy*sc*.95 + d*sc*.32]; };
  for(const p of cloud){ ctx.fillStyle = p.k==="deb" ? "#d9295b" : p.k==="wat" ? "rgba(43,123,176,.6)" : "rgba(70,80,80,.35)"; const [a,b]=pr(p.x,p.y,p.z); ctx.fillRect(a,b,p.k==="deb"?2.4:1.6,p.k==="deb"?2.4:1.6); }
  const d = cloud.filter(p=>p.k==="deb");
  if(d.length > 8){
    const mn = {x:1e9,y:1e9,z:1e9}, mx = {x:-1e9,y:-1e9,z:-1e9};
    d.forEach(p=>{ for(const k of "xyz"){ mn[k]=Math.min(mn[k],p[k]); mx[k]=Math.max(mx[k],p[k]); } });
    const cs = []; for(const X of [mn.x,mx.x]) for(const Y of [mn.y,mx.y]) for(const Z of [mn.z,mx.z]) cs.push(pr(X,Y,Z));
    ctx.strokeStyle="#e2560f"; ctx.lineWidth=1.3;
    [[0,1],[0,2],[1,3],[2,3],[4,5],[4,6],[5,7],[6,7],[0,4],[1,5],[2,6],[3,7]].forEach(([i,j])=>{ ctx.beginPath(); ctx.moveTo(...cs[i]); ctx.lineTo(...cs[j]); ctx.stroke(); });
    const L=mx.x-mn.x, H=mx.y-mn.y, W=mx.z-mn.z, dist = (mn.x+mx.x)/2 - G.BOX_X;
    ctx.fillStyle="#e2560f"; ctx.font="700 11px Bahnschrift"; ctx.textAlign="left";
    ctx.fillText(`cluster #1 · ${fmt(L,2)}×${fmt(W,2)}×${fmt(H,2)} m · à ${fmt(dist,2)} m du regard`,8,16);
    document.getElementById("lidarSub").textContent = `${cloud.length} pts · vol. émergé ≈ ${fmt(L*W*H*.55,2)} m³`;
  } else { document.getElementById("lidarSub").textContent = `${cloud.length} pts · aucun objet émergé`; }
  if(tilt){ ctx.fillStyle="#c2261b"; ctx.font="700 11px Bahnschrift"; ctx.textAlign="left"; ctx.fillText("IMU coupée : nuage incliné, position faussée",8,h-10); }
  if(!live){ ctx.fillStyle="rgba(251,248,242,.6)"; ctx.fillRect(0,0,w,h); msg(ctx,w,h,"Dernier scan","LiDAR repassé en veille"); }
}
function msg(ctx,w,h,a,b,dark){ ctx.textAlign="center"; ctx.fillStyle=dark?"#ddd":"#1c2628"; ctx.font="700 14px Bahnschrift"; ctx.fillText(a,w/2,h/2-4); ctx.font="12px Segoe UI"; ctx.fillStyle=dark?"#999":"#55605f"; ctx.fillText(b,w/2,h/2+14); }

// ---- caméra ----
let snap = null, snapFor = null;
function drawCam(){
  const ctx = cm.ctx; if(!cm.w) return; ctx.setTransform(cm.dpr,0,0,cm.dpr,0,0);
  const w=cm.w, h=cm.h; ctx.fillStyle="#111"; ctx.fillRect(0,0,w,h);
  const sub = document.getElementById("camSub");
  if(!S.sensors.cam){ msg(ctx,w,h,"Caméra désactivée","nature déduite de la forme LiDAR seule",true); sub.textContent="coupée"; return; }
  if(!S.camShot){ msg(ctx,w,h,"Caméra en veille","réveil sur pré‑alerte · LED IR 850 nm",true); sub.textContent="en veille"; snap=null; return; }
  const tx = S.xo ?? S.place, x1 = Math.max(0,tx-1.7), x2 = Math.min(14,x1+3.4);
  if(snapFor !== S.camShot){
    snapFor = S.camShot; layout();
    const [a,b] = P(x1,1.6), [c,d] = P(x2,-.05);
    snap = document.createElement("canvas"); snap.width = (c-a)*sw.dpr; snap.height = (d-b)*sw.dpr;
    snap.getContext("2d").drawImage(sw.cv, a*sw.dpr, b*sw.dpr, snap.width, snap.height, 0, 0, snap.width, snap.height);
    snap.box = {x1,x2, items: S.items.filter(i=>i.x>x1-.3 && i.x<x2+.3).map(i=>({...i, top:topAt(i.x), lv:levelAt(i.x)}))};
  }
  const ar = snap.width/snap.height, dw = Math.min(w, h*ar), dh = dw/ar, dx=(w-dw)/2, dy=(h-dh)/2;
  ctx.filter="grayscale(1) contrast(1.35) brightness(1.15)"; ctx.drawImage(snap,dx,dy,dw,dh); ctx.filter="none";
  ctx.fillStyle="rgba(60,255,140,.07)"; ctx.fillRect(dx,dy,dw,dh);
  const sx = dw/(snap.box.x2-snap.box.x1), sy = dh/1.65, toX = x => dx+(x-snap.box.x1)*sx, toY = y => dy+(1.6-y)*sy;
  const seen = {};
  for(const it of snap.box.items){
    if(seen[it.type]) continue; seen[it.type]=1;
    const grp = snap.box.items.filter(i=>i.type===it.type), lo = Math.min(...grp.map(i=>i.x-i.w*.8)), hi = Math.max(...grp.map(i=>i.x+i.w*.8)), top = Math.max(...grp.map(i=>i.top));
    const sub_ = Math.max(0, Math.min(1, (it.lv - top*.5)/G.H)), conf = Math.max(.55, .94 - sub_*.5);
    const col = {plastique:"#33d1ff", sac:"#ffcc33", sable:"#ff9a3c", volumineux:"#ff4d6d"}[it.type];
    ctx.strokeStyle=col; ctx.lineWidth=2; ctx.strokeRect(toX(lo), toY(top+.05), (hi-lo)*sx, (top+.05)*sy);
    const lab = `${it.type} ${conf.toFixed(2)}`; ctx.font="700 11px Cascadia Mono, Consolas"; const tw = ctx.measureText(lab).width+8;
    ctx.fillStyle=col; ctx.fillRect(toX(lo), toY(top+.05)-15, tw, 15); ctx.fillStyle="#111"; ctx.textAlign="left"; ctx.fillText(lab, toX(lo)+4, toY(top+.05)-4);
  }
  ctx.fillStyle="#e8e8e8"; ctx.font="10px Cascadia Mono, Consolas"; ctx.textAlign="left";
  ctx.fillText(`CAM‑R14 · IR 850 nm · ${clock(S.camShot.t)}`, 6, h-8);
  if(!snap.box.items.length){ ctx.fillStyle="#bbb"; ctx.fillText("aucun objet détecté dans le champ", 6, 14); }
  if(S.camShot.flash > 0){ ctx.fillStyle=`rgba(255,255,255,${S.camShot.flash*.8})`; ctx.fillRect(0,0,w,h); }
  sub.textContent = snap.box.items.length ? `${Object.keys(seen).length} classe(s) · YOLOv8n INT8` : "rien détecté";
}

// ---- clic de placement ----
document.getElementById("sewerWrap").addEventListener("click", e => {
  const r = e.currentTarget.getBoundingClientRect(); layout();
  const x = (e.clientX - r.left - ox)/s, y = (oy - (e.clientY - r.top))/s;
  if(y < -.1 || y > G.H+.1) return;
  S.place = Math.max(.8, Math.min(13.2, x)); document.getElementById("placeV").textContent = fmt(S.place,1)+" m";
});

// ---- boucle ----
SIM.initUI(); SIM.scenario("hiv");
let last = performance.now();
function loop(now){
  const dt = Math.min(.05, (now-last)/1000); last = now;
  SIM.step(dt);
  if(document.getElementById("sim").classList.contains("on")){ drawSewer(dt); drawChart(); drawPC(dt); drawCam(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
