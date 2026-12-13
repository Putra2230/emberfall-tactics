// Emberfall Tactics — Banner of the Ashen Vale
// An original turn-based tactics game: 5 heroes, 3 campaign maps, terrain, abilities,
// combat forecast, enemy AI, initiative order. Canvas 2D, no assets, no network.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720, COLS = 12, ROWS = 8, TILE = 64, BX = 24, BY = 92;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = +(params.get('seed') || 7);
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const key=(x,y)=>x+','+y;

// ---------- data ----------
const TERRAIN = {
  '.':{name:'Meadow', cost:1, def:0, hit:0,  col:'#7fa653', col2:'#74994a'},
  'F':{name:'Forest  +cover', cost:2, def:2, hit:-25, col:'#4d7a3d', col2:'#456f37'},
  'H':{name:'Hill  +1 range', cost:2, def:1, hit:-10, col:'#a08b57', col2:'#96814f'},
  '~':{name:'River  impassable', cost:99, def:0, hit:0, col:'#3d7ea6', col2:'#357294'},
  '#':{name:'Ruins  impassable', cost:99, def:0, hit:0, col:'#6e6259', col2:'#62574f'},
  '=':{name:'Stone road', cost:1, def:0, hit:5, col:'#b3a284', col2:'#a69576'},
  '+':{name:'Shrine  heals 6/turn', cost:1, def:1, hit:-10, col:'#c9b458', col2:'#bda84e'},
};
const CLASSES = {
  knight:{label:'Knight', icon:'⚔', hp:34, atk:11, def:5, mov:4, rng:[1,1], spd:6, hit:92, col:'#3e6fd9', dark:'#274a96', ability:'Shield Slam', abDesc:'150% damage, stuns 1 turn', cd:3},
  archer:{label:'Archer', icon:'➶', hp:24, atk:10, def:2, mov:5, rng:[2,3], spd:9, hit:95, col:'#2e9e6b', dark:'#1c6b46', ability:'Volley', abDesc:'Hit all foes in range 2–3', cd:3},
  mage:{label:'Pyromancer', icon:'✦', hp:22, atk:13, def:1, mov:4, rng:[1,2], spd:7, hit:90, col:'#d9573e', dark:'#96331f', ability:'Ember Nova', abDesc:'3×3 blast, 120% damage', cd:3},
  cleric:{label:'Cleric', icon:'✚', hp:26, atk:7, def:3, mov:4, rng:[1,2], spd:8, hit:88, col:'#e3b93c', dark:'#9c7c1d', ability:'Mend', abDesc:'Heal an ally for 16 HP', cd:2, heal:16},
  rider:{label:'Lancer', icon:'♞', hp:29, atk:12, def:3, mov:7, rng:[1,1], spd:11, hit:90, col:'#8a5fd6', dark:'#5d3d99', ability:'Charge', abDesc:'+60% dmg after moving 3+', cd:2},
  brute:{label:'Ash Brute', icon:'♜', hp:38, atk:12, def:4, mov:4, rng:[1,1], spd:4, hit:85, col:'#a63d40', dark:'#6e272a', ability:'Crush', abDesc:'Heavy blow', cd:3},
  skirm:{label:'Skirmisher', icon:'†', hp:24, atk:10, def:2, mov:6, rng:[1,1], spd:10, hit:92, col:'#c26a2d', dark:'#84461a', ability:'Flurry', abDesc:'Two strikes', cd:3},
  hexer:{label:'Hexer', icon:'☾', hp:22, atk:12, def:1, mov:4, rng:[1,3], spd:7, hit:88, col:'#7a3e8f', dark:'#4f2760', ability:'Wither', abDesc:'Drains HP', cd:3},
  boss:{label:'Warlord Vex', icon:'♛', hp:58, atk:15, def:6, mov:5, rng:[1,2], spd:8, hit:92, col:'#8f1f2f', dark:'#57121d', ability:'Doom Arc', abDesc:'Hits all adjacent heroes', cd:3},
};
const MAPS = [
 { name:'I · The Burned Ford', objective:'Rout the Ashen raiders — defeat all 6 enemies',
   rows:['..F....~~.F.','.=..F..~~...','.=..##.~~.F.','.===...==...','..F..H..##..','....HH...F..','.F....+.....','....F....F..'],
   heroes:[['knight',1,3,'Bram'],['archer',0,2,'Sella'],['mage',0,4,'Ivo'],['cleric',1,5,'Mira'],['rider',0,6,'Tarn']],
   foes:[['brute',9,2,'Ghor'],['skirm',10,4,'Skirr'],['skirm',9,5,'Vessa'],['hexer',11,3,'Morvain'],['brute',10,6,'Ulag'],['archer',11,1,'Pell']] },
 { name:'II · Ruins of the Vale', objective:'Hold the shrine road — defeat all 7 enemies',
   rows:['F..##....F..','...##..H....','.F....HH..#.','===..+...===','..#.....#...','..#..F....F.','.F...FF..H..','....~~......'],
   heroes:[['knight',1,3,'Bram'],['archer',0,2,'Sella'],['mage',0,4,'Ivo'],['cleric',1,5,'Mira'],['rider',0,6,'Tarn']],
   foes:[['brute',9,3,'Ghor'],['skirm',10,2,'Skirr'],['hexer',11,4,'Morvain'],['skirm',9,5,'Vessa'],['brute',10,6,'Ulag'],['archer',11,1,'Pell'],['hexer',10,0,'Sable']] },
 { name:'III · The Ashen Throne', objective:'Slay Warlord Vex and break the Ashen host',
   rows:['#..F....F..#','....##......','.H......H...','...F.++.F...','....====....','.F......F...','....##......','#..F....F..#'],
   heroes:[['knight',1,3,'Bram'],['archer',0,2,'Sella'],['mage',0,4,'Ivo'],['cleric',1,5,'Mira'],['rider',0,6,'Tarn']],
   foes:[['boss',10,3,'VEX'],['brute',9,2,'Ghor'],['brute',9,5,'Ulag'],['hexer',11,1,'Morvain'],['hexer',11,6,'Sable'],['skirm',8,4,'Vessa'],['skirm',8,3,'Skirr'],['archer',11,4,'Pell']] },
];

// ---------- state ----------
let G = null;
function makeUnit(cls,x,y,name,side,id){
  const c = CLASSES[cls];
  return {id,cls,x,y,px:x,py:y,name,side,hp:c.hp,maxhp:c.hp,acted:false,moved:false,cd:0,stun:0,movedTiles:0,flash:0,dead:false};
}
function newGame(mapIdx=0){
  const m = MAPS[mapIdx]; let id=0;
  G = { map:mapIdx, round:1, phase:'title', units:[], sel:null, cursor:{x:1,y:3},
        moveTiles:new Map(), atkTiles:new Set(), mode:'idle', hover:null, log:[], fx:[], floats:[],
        banner:'', bannerT:0, shake:0, over:null, abilityArmed:false, kills:0, dmgDealt:0, started:Date.now() };
  for (const [c,x,y,n] of m.heroes) G.units.push(makeUnit(c,x,y,n,'hero',id++));
  for (const [c,x,y,n] of m.foes) G.units.push(makeUnit(c,x,y,n,'foe',id++));
  log(`⚑ ${m.name} — ${m.objective}`);
  log('Select a hero (click / Tab). Blue = move, red = attack range.');
  return G;
}
const tileAt=(x,y)=>MAPS[G.map].rows[y]?.[x] ?? '#';
const terr=(x,y)=>TERRAIN[tileAt(x,y)];
const unitAt=(x,y)=>G.units.find(u=>!u.dead&&u.x===x&&u.y===y);
const alive=s=>G.units.filter(u=>!u.dead&&u.side===s);
function log(s){ G.log.unshift(s); G.log=G.log.slice(0,7); }

// ---------- rules ----------
function moveRange(u){
  const c=CLASSES[u.cls], best=new Map([[key(u.x,u.y),0]]), q=[[u.x,u.y,0]];
  while(q.length){ const [x,y,cost]=q.shift();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx, ny=y+dy; if(nx<0||ny<0||nx>=COLS||ny>=ROWS) continue;
      const t=terr(nx,ny); if(t.cost>50) continue;
      const occ=unitAt(nx,ny); if(occ&&occ.side!==u.side) continue;
      const nc=cost+t.cost; if(nc>c.mov) continue;
      if(best.get(key(nx,ny))===undefined||nc<best.get(key(nx,ny))){ best.set(key(nx,ny),nc); q.push([nx,ny,nc]); }
    } }
  for(const k of [...best.keys()]){ const [x,y]=k.split(',').map(Number); const o=unitAt(x,y); if(o&&o!==u) best.delete(k); }
  return best;
}
function atkRange(u,fromX=u.x,fromY=u.y){
  const c=CLASSES[u.cls]; let [lo,hi]=c.rng; if(tileAt(fromX,fromY)==='H') hi+=1;
  const s=new Set();
  for(let x=0;x<COLS;x++)for(let y=0;y<ROWS;y++){ const d=Math.abs(x-fromX)+Math.abs(y-fromY); if(d>=lo&&d<=hi) s.add(key(x,y)); }
  return s;
}
function forecast(att,def,mult=1){
  const a=CLASSES[att.cls], d=CLASSES[def.cls], t=terr(def.x,def.y);
  const hit=clamp(a.hit+t.hit+(att.side==='hero'?4:0),35,100);
  const dmg=Math.max(1,Math.round((a.atk-d.def-t.def)*mult));
  return {hit,dmg,crit:att.side==='hero'?12:6};
}
function dealDamage(att,def,mult=1,label=''){
  const f=forecast(att,def,mult);
  if(rnd()*100>f.hit){ addFloat(def,'MISS','#cfd8e3'); log(`${att.name} missed ${def.name} (${f.hit}%)`); sfx('miss'); return 0; }
  let dmg=f.dmg, crit=rnd()*100<f.crit; if(crit) dmg=Math.round(dmg*1.6);
  def.hp-=dmg; def.flash=1; if(att.side==='hero') G.dmgDealt+=dmg;
  addFloat(def,(crit?'CRIT ':'')+'-'+dmg, crit?'#ffd23e':'#ff6b5e');
  burst(def, att.side==='hero'?'#ffd23e':'#ff6b5e'); sfx(crit?'crit':'hit'); G.shake=Math.max(G.shake,crit?7:3);
  log(`${att.name} ${label||'hits'} ${def.name} for ${dmg}${crit?' (critical!)':''} — ${Math.max(0,def.hp)}/${def.maxhp} HP`);
  if(def.hp<=0&&!def.dead){ def.dead=true; addFloat(def,'FALLEN','#fff'); burst(def,'#ffffff',26);
    log(`✝ ${def.name} (${CLASSES[def.cls].label}) has fallen!`); if(def.side==='foe') G.kills++; sfx('die'); }
  return dmg;
}
function addFloat(u,text,col){ G.floats.push({x:u.x,y:u.y,text,col,t:0}); }
function burst(u,col,n=14){ for(let i=0;i<n;i++) G.fx.push({x:u.x+.5,y:u.y+.5,vx:(rnd()-.5)*.14,vy:(rnd()-.7)*.14,t:0,col,r:2+rnd()*3}); }
function checkEnd(){
  if(alive('foe').length===0){ G.over='win'; G.phase='over'; sfx('win'); }
  else if(alive('hero').length===0){ G.over='lose'; G.phase='over'; sfx('lose'); }
}

// ---------- actions ----------
function select(u){
  G.sel=u; G.abilityArmed=false;
  G.moveTiles = u&&!u.moved ? moveRange(u) : new Map();
  G.atkTiles = u ? atkRange(u) : new Set();
  if(u){ G.cursor={x:u.x,y:u.y}; sfx('select'); }
}
function doMove(u,x,y){
  u.prevPos={x:u.x,y:u.y};
  u.movedTiles=Math.abs(x-u.x)+Math.abs(y-u.y);
  u.x=x; u.y=y; u.moved=true; G.moveTiles=new Map(); G.atkTiles=atkRange(u);
  log(`${u.name} moves to ${'ABCDEFGHIJKL'[x]}${y+1}${tileAt(x,y)==='F'?' (forest cover)':tileAt(x,y)==='H'?' (high ground +range)':''}`);
  sfx('move');
}
function finishUnit(u){ u.acted=true; if(G.sel===u) select(null); checkEnd();
  if(G.phase==='player'&&alive('hero').every(h=>h.acted||h.stun>0)) setTimeout(()=>{ if(G.phase==='player') endPlayerTurn(); },450); }
function heroAttack(u,target){
  dealDamage(u,target); projectile(u,target);
  // counterattack if target survives and hero is in its range
  if(!target.dead && atkRange(target).has(key(u.x,u.y))){ log(`↩ ${target.name} counterattacks!`); dealDamage(target,u,0.7,'counters'); }
  finishUnit(u);
}
function useAbility(u,target){
  const c=CLASSES[u.cls]; u.cd=c.cd; G.abilityArmed=false;
  if(u.cls==='knight'){ dealDamage(u,target,1.5,'Shield Slams'); if(!target.dead){target.stun=1; addFloat(target,'STUNNED','#9fd8ff');} }
  else if(u.cls==='archer'){ for(const f of alive('foe').filter(f=>atkRange(u).has(key(f.x,f.y)))){ projectile(u,f); dealDamage(u,f,0.85,'volleys'); } log('➶ Sella looses a volley!'); }
  else if(u.cls==='mage'){ const cx=target?target.x:u.x, cy=target?target.y:u.y;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++) G.fx.push({x:cx+dx+.5,y:cy+dy+.5,vx:0,vy:-.03,t:0,col:'#ff8a3e',r:16,ring:true});
    for(const f of alive('foe').filter(f=>Math.abs(f.x-cx)<=1&&Math.abs(f.y-cy)<=1)) dealDamage(u,f,1.2,'incinerates');
    G.shake=8; sfx('boom'); }
  else if(u.cls==='cleric'){ const t=target||u; const healed=Math.min(c.heal,t.maxhp-t.hp); t.hp+=healed; addFloat(t,'+'+healed+' HP','#7dff9a'); burst(t,'#7dff9a'); log(`✚ Mira mends ${t.name} for ${healed} HP`); sfx('heal'); }
  else if(u.cls==='rider'){ dealDamage(u,target,u.movedTiles>=3?1.6:1.15,'charges'); }
  finishUnit(u);
}
function endPlayerTurn(){
  if(G.phase!=='player') return; G.phase='enemy'; select(null);
  banner('ENEMY PHASE'); log('— Enemy phase —'); sfx('turn');
  setTimeout(enemyPhase,650);
}
function banner(t){ G.banner=t; G.bannerT=1; }
function startPlayerTurn(){
  G.round++; G.phase='player';
  for(const u of G.units){ if(u.dead) continue; u.acted=false; u.moved=false; u.movedTiles=0; if(u.cd>0)u.cd--;
    if(tileAt(u.x,u.y)==='+') { const h=Math.min(6,u.maxhp-u.hp); if(h>0){u.hp+=h; addFloat(u,'+'+h+' shrine','#ffe98a');} } }
  banner('PLAYER PHASE · ROUND '+G.round); log(`— Round ${G.round}: your move —`); sfx('turn');
  const first=alive('hero').find(h=>h.stun===0); if(first) select(first);
}
// ---------- enemy AI ----------
function enemyPhase(){
  const foes=alive('foe').sort((a,b)=>CLASSES[b.cls].spd-CLASSES[a.cls].spd);
  let i=0;
  const step=()=>{
    if(G.over) return;
    if(i>=foes.length){ for(const f of foes) if(f.stun>0)f.stun--; startPlayerTurn(); return; }
    const f=foes[i++];
    if(f.dead){ step(); return; }
    if(f.stun>0){ addFloat(f,'STUNNED','#9fd8ff'); log(`${f.name} is stunned and loses its turn`); setTimeout(step,420); return; }
    aiAct(f); checkEnd(); setTimeout(step,560);
  };
  step();
}
function aiAct(f){
  const heroes=alive('hero'); if(!heroes.length) return;
  // choose destination+target maximising expected damage, preferring wounded / support heroes and cover
  const moves=moveRange(f); let best=null;
  for(const k of moves.keys()){
    const [x,y]=k.split(',').map(Number), range=atkRange(f,x,y), cover=terr(x,y).def*1.5;
    for(const h of heroes){
      if(!range.has(key(h.x,h.y))) continue;
      const fc=forecast(f,h); let score=fc.dmg*fc.hit/100 + (h.maxhp-h.hp)*0.35 + (h.cls==='cleric'?4:h.cls==='mage'?3:0) + cover;
      if(fc.dmg>=h.hp) score+=25;
      if(!best||score>best.score) best={x,y,target:h,score};
    }
  }
  if(best){ f.x=best.x; f.y=best.y; projectile(f,best.target); dealDamage(f,best.target);
    if(!best.target.dead&&atkRange(best.target).has(key(f.x,f.y))){ log(`↩ ${best.target.name} counterattacks!`); dealDamage(best.target,f,0.7,'counters'); }
    return; }
  // no attack reachable: advance toward nearest hero, prefer cover
  let dest=null;
  for(const k of moves.keys()){ const [x,y]=k.split(',').map(Number);
    const d=Math.min(...heroes.map(h=>Math.abs(h.x-x)+Math.abs(h.y-y)));
    const score=-d*10+terr(x,y).def*2;
    if(!dest||score>dest.score) dest={x,y,score}; }
  if(dest&&(dest.x!==f.x||dest.y!==f.y)){ f.x=dest.x; f.y=dest.y; log(`${f.name} advances…`); sfx('move'); }
}
function projectile(a,b){ G.fx.push({proj:true,x:a.x+.5,y:a.y+.5,tx:b.x+.5,ty:b.y+.5,t:0,col:a.side==='hero'?'#ffe98a':'#ff9a8a',r:4}); }

// ---------- sound (synthesised, no assets) ----------
let AC=null, muted=false;
function sfx(kind){ if(muted||SHOT) return; try{
  AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  const t=AC.currentTime, o=AC.createOscillator(), g=AC.createGain(); o.connect(g); g.connect(AC.destination);
  const notes={select:[660,.06,'sine'],move:[330,.09,'triangle'],hit:[160,.14,'square'],crit:[880,.2,'square'],
    miss:[220,.1,'sine'],die:[110,.35,'sawtooth'],heal:[740,.25,'sine'],boom:[70,.4,'sawtooth'],
    turn:[440,.15,'triangle'],win:[784,.5,'triangle'],lose:[196,.6,'triangle']}[kind]||[440,.1,'sine'];
  o.type=notes[2]; o.frequency.setValueAtTime(notes[0],t);
  o.frequency.exponentialRampToValueAtTime(Math.max(40,notes[0]*0.6),t+notes[1]);
  g.gain.setValueAtTime(.12,t); g.gain.exponentialRampToValueAtTime(.001,t+notes[1]);
  o.start(t); o.stop(t+notes[1]+.02);
}catch(e){} }

// ---------- rendering ----------
function rr(x,y,w,h,r,fill,stroke){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();} }
function txt(s,x,y,size=15,col='#f3ead8',align='left',bold=false){ ctx.fillStyle=col; ctx.font=`${bold?'700 ':''}${size}px system-ui,Segoe UI,Arial,sans-serif`; ctx.textAlign=align; ctx.textBaseline='middle'; ctx.fillText(s,x,y); }
function draw(){
  ctx.setTransform(cv.width/W,0,0,cv.height/H,0,0);
  const shx=G.shake?(rnd()-.5)*G.shake:0, shy=G.shake?(rnd()-.5)*G.shake:0; G.shake*=.82; if(G.shake<.2)G.shake=0;
  ctx.save(); ctx.translate(shx,shy);
  const grad=ctx.createLinearGradient(0,0,0,H); grad.addColorStop(0,'#2b1d33'); grad.addColorStop(1,'#171019');
  ctx.fillStyle=grad; ctx.fillRect(-10,-10,W+20,H+20);
  drawTop(); drawBoard(); drawSidebar(); drawBottom();
  if(G.phase==='title') drawTitle();
  if(G.phase==='over') drawOver();
  if(G.bannerT>0){ ctx.globalAlpha=Math.min(1,G.bannerT*1.6);
    rr(180,318,432,64,14,'rgba(20,12,28,.88)','#e3b93c'); txt(G.banner,396,351,30,'#ffe98a','center',true); ctx.globalAlpha=1; }
  ctx.restore();
}
function drawTop(){
  rr(16,12,1248,68,14,'rgba(30,20,42,.95)','#5a4370');
  txt('🔥 EMBERFALL TACTICS',36,36,27,'#ffe98a','left',true);
  txt('Banner of the Ashen Vale',38,62,14,'#cbb8dd');
  const m=MAPS[G.map];
  txt(m.name,470,32,19,'#fff','left',true);
  txt('🎯 '+m.objective,470,58,14.5,'#ffd9a0');
  rr(1132,22,112,48,10,G.phase==='enemy'?'#7a2436':'#24507a','#e3b93c');
  txt(G.phase==='enemy'?'ENEMY':'PLAYER',1188,38,15,'#fff','center',true);
  txt('ROUND '+G.round,1188,58,14,'#ffe98a','center',true);
  txt(`Foes ${alive('foe').length} · Heroes ${alive('hero').length}/5`,1116,46,15,'#f3ead8','right',true);
}
function drawBoard(){
  // frame + coordinates
  rr(BX-8,BY-8,COLS*TILE+16,ROWS*TILE+16,12,'#241832','#5a4370');
  for(let y=0;y<ROWS;y++) txt(String(y+1),BX-14,BY+y*TILE+32,11,'#9d8ab5','center',true);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    const px=BX+x*TILE, py=BY+y*TILE, t=terr(x,y), ch=tileAt(x,y);
    ctx.fillStyle=(x+y)%2?t.col:t.col2; ctx.fillRect(px,py,TILE,TILE);
    // texture speckles (deterministic)
    ctx.fillStyle='rgba(0,0,0,.10)';
    for(let i=0;i<3;i++){ const hx=((x*37+y*17+i*23)%53)+5, hy=((x*13+y*41+i*29)%53)+5; ctx.fillRect(px+hx,py+hy,3,3); }
    if(ch==='F'){ for(const [ox,oy,s] of [[18,26,15],[42,20,18],[30,44,14]]){
        ctx.fillStyle='#5d4028'; ctx.fillRect(px+ox-2,py+oy+8,4,10);
        ctx.fillStyle='#2f5c2a'; ctx.beginPath(); ctx.moveTo(px+ox,py+oy-s); ctx.lineTo(px+ox-s*.75,py+oy+10); ctx.lineTo(px+ox+s*.75,py+oy+10); ctx.closePath(); ctx.fill();
        ctx.fillStyle='#3c7340'; ctx.beginPath(); ctx.moveTo(px+ox,py+oy-s); ctx.lineTo(px+ox-s*.45,py+oy+4); ctx.lineTo(px+ox+s*.45,py+oy+4); ctx.closePath(); ctx.fill(); } }
    if(ch==='H'){ ctx.fillStyle='rgba(90,70,40,.55)'; ctx.beginPath(); ctx.moveTo(px+8,py+50); ctx.lineTo(px+32,py+16); ctx.lineTo(px+56,py+50); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#e8e0cc'; ctx.beginPath(); ctx.moveTo(px+25,py+26); ctx.lineTo(px+32,py+16); ctx.lineTo(px+39,py+26); ctx.lineTo(px+32,py+31); ctx.closePath(); ctx.fill(); }
    if(ch==='~'){ ctx.strokeStyle='rgba(220,245,255,.65)'; ctx.lineWidth=2.5;
      for(const oy of [20,38]){ ctx.beginPath(); for(let i=0;i<=4;i++) ctx.lineTo(px+8+i*12,py+oy+Math.sin(i*1.7+x)*3); ctx.stroke(); } }
    if(ch==='#'){ ctx.fillStyle='#8a7d70'; ctx.fillRect(px+10,py+18,44,34); ctx.fillStyle='#77685c'; ctx.fillRect(px+10,py+18,44,9);
      ctx.strokeStyle='rgba(0,0,0,.35)'; ctx.strokeRect(px+10.5,py+18.5,44,34);
      ctx.beginPath(); ctx.moveTo(px+18,py+27); ctx.lineTo(px+28,py+44); ctx.lineTo(px+40,py+34); ctx.stroke(); }
    if(ch==='+'){ ctx.fillStyle='#fff3b0'; ctx.beginPath(); ctx.arc(px+32,py+32,15,0,7); ctx.fill();
      txt('✚',px+32,py+33,22,'#9c7c1d','center',true); }
    if(ch==='='){ ctx.fillStyle='rgba(90,75,55,.5)'; ctx.fillRect(px+6,py+28,52,3); ctx.fillRect(px+6,py+40,52,3); }
    ctx.strokeStyle='rgba(20,14,28,.28)'; ctx.lineWidth=1; ctx.strokeRect(px+.5,py+.5,TILE-1,TILE-1);
  }
  // movement (blue) + attack (red) overlays for selected hero
  if(G.sel&&G.phase==='player'){
    for(const k of G.moveTiles.keys()){ const [x,y]=k.split(',').map(Number);
      ctx.fillStyle='rgba(70,150,255,.42)'; ctx.fillRect(BX+x*TILE+2,BY+y*TILE+2,TILE-4,TILE-4);
      ctx.fillStyle='rgba(190,225,255,.9)'; ctx.beginPath(); ctx.arc(BX+x*TILE+32,BY+y*TILE+32,4,0,7); ctx.fill(); }
    for(const k of G.atkTiles){ const [x,y]=k.split(',').map(Number); const o=unitAt(x,y);
      ctx.fillStyle=o&&o.side==='foe'?'rgba(255,60,50,.62)':'rgba(255,70,45,.48)';
      ctx.fillRect(BX+x*TILE+2,BY+y*TILE+2,TILE-4,TILE-4);
      ctx.strokeStyle='rgba(255,120,90,.85)'; ctx.lineWidth=2; ctx.strokeRect(BX+x*TILE+3,BY+y*TILE+3,TILE-6,TILE-6);
      if(o&&o.side==='foe'){ ctx.strokeStyle='#ff5040'; ctx.lineWidth=3; ctx.strokeRect(BX+x*TILE+4,BY+y*TILE+4,TILE-8,TILE-8); } }
    if(G.abilityArmed&&G.sel.cls==='mage'&&G.hover){ const h=G.hover;
      ctx.fillStyle='rgba(255,140,40,.5)'; ctx.fillRect(BX+(h.x-1)*TILE,BY+(h.y-1)*TILE,TILE*3,TILE*3); }
  }
  // cursor + hover
  const c=G.hover||G.cursor;
  ctx.strokeStyle='#ffe98a'; ctx.lineWidth=3; ctx.strokeRect(BX+c.x*TILE+2,BY+c.y*TILE+2,TILE-4,TILE-4);
  for(const u of G.units) if(!u.dead) drawUnit(u);
  // fx
  for(const f of G.fx){ const px=BX+f.x*TILE, py=BY+f.y*TILE;
    ctx.globalAlpha=1-f.t; ctx.fillStyle=f.col; ctx.beginPath(); ctx.arc(px,py,f.r*(f.ring?1+f.t:1),0,7); ctx.fill(); ctx.globalAlpha=1; }
  for(const f of G.floats){ txt(f.text,BX+(f.x+.5)*TILE,BY+f.y*TILE-6-f.t*44,19,f.col,'center',true); }
}
function drawUnit(u){
  u.px+=(u.x-u.px)*.22; u.py+=(u.y-u.py)*.22; if(Math.abs(u.x-u.px)<.01)u.px=u.x; if(Math.abs(u.y-u.py)<.01)u.py=u.y;
  const c=CLASSES[u.cls], px=BX+(u.px+.5)*TILE, py=BY+(u.py+.5)*TILE+2;
  const dim=u.side==='hero'&&u.acted&&G.phase==='player';
  ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(px,py+20,20,7,0,0,7); ctx.fill();
  if(G.sel===u){ ctx.strokeStyle='#ffe98a'; ctx.lineWidth=3.5; ctx.beginPath(); ctx.ellipse(px,py+20,25,10,0,0,7); ctx.stroke();
    txt('▼',px,py-42,16,'#ffe98a','center',true); }
  ctx.save(); if(dim) ctx.globalAlpha=.45;
  // body: cloak + head + class icon shield
  ctx.fillStyle=c.dark; ctx.beginPath(); ctx.moveTo(px-17,py+20); ctx.quadraticCurveTo(px-19,py-12,px,py-16);
  ctx.quadraticCurveTo(px+19,py-12,px+17,py+20); ctx.closePath(); ctx.fill();
  ctx.fillStyle=(u.side==='foe'&&u.cls==='archer')?'#b85c38':c.col; ctx.beginPath(); ctx.moveTo(px-13,py+20); ctx.quadraticCurveTo(px-14,py-8,px,py-12);
  ctx.quadraticCurveTo(px+14,py-8,px+13,py+20); ctx.closePath(); ctx.fill();
  ctx.fillStyle=u.side==='hero'?'#f2c79b':'#c9a189'; ctx.beginPath(); ctx.arc(px,py-20,10.5,0,7); ctx.fill();
  ctx.fillStyle=c.dark; ctx.beginPath(); ctx.arc(px,py-23,10.5,Math.PI,0); ctx.fill(); // helm/hood
  if(u.cls==='boss'){ txt('♛',px,py-38,20,'#ffd23e','center',true); }
  // weapon hint
  ctx.strokeStyle='#e8e0cc'; ctx.lineWidth=3; ctx.beginPath();
  if(u.cls==='archer'){ ctx.arc(px+16,py+2,13,-1.2,1.2); } else { ctx.moveTo(px+14,py+14); ctx.lineTo(px+22,py-12); } ctx.stroke();
  // class badge
  ctx.fillStyle='#1d1428'; ctx.beginPath(); ctx.arc(px-15,py+12,10,0,7); ctx.fill();
  ctx.strokeStyle=c.col; ctx.lineWidth=2; ctx.stroke();
  txt(c.icon,px-15,py+13,13,'#fff','center',true);
  if(u.flash>0){ ctx.fillStyle=`rgba(255,255,255,${u.flash*.7})`; ctx.beginPath(); ctx.arc(px,py,24,0,7); ctx.fill(); u.flash-=.08; }
  ctx.restore();
  // name + HP bar
  txt(u.name,px,py-34,12.5,u.side==='hero'?'#dbeafe':'#fecaca','center',true);
  rr(px-23,py+23,46,8,4,'rgba(0,0,0,.65)');
  const frac=clamp(u.hp/u.maxhp,0,1);
  rr(px-22,py+24,44*frac,6,3,frac>.5?'#4ade80':frac>.25?'#facc15':'#ef4444');
  txt(`${Math.max(0,u.hp)}`,px,py+27,9,'#fff','center',true);
  if(u.stun>0) txt('💫',px+18,py-26,14,'#fff','center');
  if(u.cd===0&&u.side==='hero'&&!u.acted) txt('★',px+19,py+12,13,'#ffe98a','center',true);
}

function drawSidebar(){
  const X=812; rr(X,92,444,512,14,'rgba(30,20,42,.96)','#5a4370');
  txt('⏳ TURN ORDER',X+18,114,16,'#ffe98a','left',true);
  txt('by speed',X+426,114,12,'#9d8ab5','right');
  const order=G.units.filter(u=>!u.dead).sort((a,b)=>CLASSES[b.cls].spd-CLASSES[a.cls].spd);
  order.slice(0,13).forEach((u,i)=>{
    const x=X+16+(i%7)*60, y=130+Math.floor(i/7)*52, c=CLASSES[u.cls];
    rr(x,y,54,46,9,u.side==='hero'?'#24406e':'#5e2430',G.sel===u?'#ffe98a':'rgba(255,255,255,.18)');
    txt(c.icon,x+27,y+15,17,'#fff','center',true);
    txt(u.name.slice(0,6),x+27,y+33,10.5,'#fff','center',true);
    if(u.acted&&u.side==='hero') txt('✓',x+46,y+10,12,'#4ade80','center',true);
  });
  // selected / hovered unit card
  const u=G.hover&&unitAt(G.hover.x,G.hover.y)||G.sel;
  const Y=242; rr(X+16,Y,412,150,12,'rgba(255,255,255,.06)','#5a4370');
  if(u){ const c=CLASSES[u.cls];
    ctx.fillStyle=c.col; ctx.beginPath(); ctx.arc(X+52,Y+42,26,0,7); ctx.fill();
    txt(c.icon,X+52,Y+43,28,'#fff','center',true);
    txt(`${u.name} — ${c.label}`,X+90,Y+28,20,'#fff','left',true);
    txt(u.side==='hero'?(u.acted?'✓ already acted':u.moved?'moved — now attack / ability / Wait':'ready to act'):'enemy — defeat it!',X+90,Y+52,13.5,u.side==='hero'?'#a7f3c9':'#fca5a5');
    rr(X+90,Y+64,300,13,6,'rgba(0,0,0,.6)'); rr(X+91,Y+65,298*clamp(u.hp/u.maxhp,0,1),11,5,'#4ade80');
    txt(`HP ${Math.max(0,u.hp)}/${u.maxhp}`,X+240,Y+71,11,'#fff','center',true);
    txt(`⚔ ATK ${c.atk}  🛡 DEF ${c.def}  👢 MOV ${c.mov}  ◎ RNG ${c.rng[0]}–${c.rng[1]}  🎯 ${c.hit}%  ⚡ SPD ${c.spd}`,X+24,Y+98,14,'#f3ead8');
    txt(`★ ${c.ability}${u.cd>0?` (cooldown ${u.cd})`:' (ready)'} — ${c.abDesc}`,X+24,Y+122,14,'#ffe98a');
    txt(`Terrain: ${terr(u.x,u.y).name}`,X+24,Y+142,12.5,'#cbb8dd');
  } else txt('Click a hero to see stats, moves & range.',X+24,Y+40,15,'#cbb8dd');
  // combat forecast
  const foe=G.hover&&unitAt(G.hover.x,G.hover.y);
  if(G.sel&&foe&&foe.side==='foe'&&G.phase==='player'){
    const f=forecast(G.sel,foe), inR=G.atkTiles.has(key(foe.x,foe.y));
    rr(X+16,402,412,58,12,inR?'rgba(122,36,54,.9)':'rgba(255,255,255,.06)','#ff8a7a');
    txt(inR?`⚔ FORECAST  ${G.sel.name} → ${foe.name}:  ${f.hit}% hit · ${f.dmg} dmg · ${f.crit}% crit`:`${foe.name} is out of ${G.sel.name}'s range — move closer (blue tiles)`,
        X+222,424,15,'#fff','center',true);
    txt(inR?(f.dmg>=foe.hp?'☠ This blow would defeat them!':'They may counterattack if you are in their range.'):'Red tiles = attack range from current position',X+222,446,12.5,'#ffd9a0','center');
  }
  // buttons
  const btns=[['★ Ability (A)',G.sel&&G.sel.cd===0&&!G.sel.acted],['⏸ Wait (Space)',!!G.sel],['↩ Undo move',!!(G.sel&&G.sel.moved&&!G.sel.acted)],['⏭ END TURN (E)',G.phase==='player']];
  G.buttons=[];
  btns.forEach(([label,on],i)=>{ const x=X+16+i*104, y=472;
    rr(x,y,98,44,10,i===3?'#b45309':on?'#3e6fd9':'#3a3049',G.abilityArmed&&i===0?'#ffe98a':'rgba(255,255,255,.25)');
    txt(label,x+49,y+23,12.5,on||i===3?'#fff':'#8d7fa5','center',true);
    G.buttons.push({x,y,w:98,h:44,i}); });
  txt('Battle log',X+18,536,13,'#9d8ab5','left',true);
  G.log.slice(0,4).forEach((s,i)=>txt('• '+s.slice(0,62),X+18,556+i*17,12.5,i===0?'#fff':'#cbb8dd'));
}
function drawBottom(){
  rr(16,616,1248,88,14,'rgba(30,20,42,.95)','#5a4370');
  const legend=[['#7fa653','Meadow'],['#4d7a3d','Forest cover'],['#a08b57','Hill +range'],['#3d7ea6','River ✕'],['#6e6259','Ruins ✕'],['#c9b458','Shrine heal'],['rgba(70,150,255,.8)','Move'],['rgba(255,80,60,.8)','Attack range']];
  legend.forEach(([col,label],i)=>{ const x=36+i*118; rr(x,632,20,20,5,col); txt(label,x+26,643,13,'#f3ead8'); });
  txt('🖱 Click hero → blue tile to move → red enemy to attack    ⌨ Tab next hero · Arrows+Enter cursor · A ability · Space wait · E end turn · R restart · M mute · 1/2/3 map',640,682,15,'#ffe98a','center',true);
}
function drawTitle(){
  ctx.fillStyle='rgba(14,8,22,.62)'; ctx.fillRect(0,0,W,H);
  rr(290,150,700,400,22,'rgba(30,20,42,.97)','#e3b93c');
  txt('🔥 EMBERFALL TACTICS',640,215,46,'#ffe98a','center',true);
  txt('Banner of the Ashen Vale',640,258,22,'#cbb8dd','center');
  txt('Lead 5 heroes across 3 maps. Use forest cover, hills and the shrine,',640,312,17,'#f3ead8','center');
  txt('chain abilities, mind the turn order — and break Warlord Vex.',640,340,17,'#f3ead8','center');
  txt('⚔ Knight   ➶ Archer   ✦ Pyromancer   ✚ Cleric   ♞ Lancer',640,388,18,'#a7f3c9','center',true);
  rr(490,425,300,62,14,'#b45309','#ffe98a'); txt('▶  START BATTLE',640,457,24,'#fff','center',true);
  txt('Mouse + keyboard · click / press Enter',640,518,14,'#9d8ab5','center');
}
function drawOver(){
  ctx.fillStyle='rgba(14,8,22,.6)'; ctx.fillRect(0,0,W,H);
  rr(320,170,640,360,22,'rgba(30,20,42,.97)',G.over==='win'?'#4ade80':'#ef4444');
  txt(G.over==='win'?'🏆 VICTORY!':'💀 DEFEAT',640,245,48,G.over==='win'?'#4ade80':'#fca5a5','center',true);
  txt(G.over==='win'?`${MAPS[G.map].name} is yours. The vale breathes again.`:'The banner falls… but embers can be rekindled.',640,300,17,'#f3ead8','center');
  txt(`Rounds ${G.round} · Enemies defeated ${G.kills} · Damage dealt ${G.dmgDealt} · Heroes standing ${alive('hero').length}/5`,640,345,16,'#ffe98a','center',true);
  const last=G.map>=MAPS.length-1;
  rr(450,395,380,60,14,'#b45309','#ffe98a');
  txt(G.over==='win'&&!last?'▶  NEXT MAP':G.over==='win'?'↻  PLAY AGAIN (MAP I)':'↻  RETRY MAP',640,426,22,'#fff','center',true);
  txt('click / press Enter',640,492,14,'#9d8ab5','center');
}
// ---------- input ----------
function toLogical(e){ const r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width*W, y:(e.clientY-r.top)/r.height*H}; }
function tileFrom(p){ const x=Math.floor((p.x-BX)/TILE), y=Math.floor((p.y-BY)/TILE);
  return (x>=0&&y>=0&&x<COLS&&y<ROWS)?{x,y}:null; }
cv.addEventListener('mousemove',e=>{ const p=toLogical(e); G.hover=tileFrom(p); if(G.hover)G.cursor=G.hover; });
cv.addEventListener('click',e=>{ const p=toLogical(e); clickAt(p); });
function clickAt(p){
  if(G.phase==='title'){ G.phase='player'; banner('PLAYER PHASE · ROUND 1'); select(alive('hero')[0]); sfx('turn'); return; }
  if(G.phase==='over'){ newGame(G.over==='win'?(G.map+1)%MAPS.length:G.map); G.phase='player'; select(alive('hero')[0]); return; }
  if(G.phase!=='player') return;
  for(const b of (G.buttons||[])) if(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h){ pressButton(b.i); return; }
  const t=tileFrom(p); if(!t) return; activateTile(t.x,t.y);
}
function pressButton(i){
  if(i===3){ endPlayerTurn(); return; }
  if(!G.sel) return;
  if(i===1){ log(`${G.sel.name} waits.`); finishUnit(G.sel); }
  if(i===2&&G.sel.moved&&G.sel.prevPos){ const u=G.sel; u.x=u.prevPos.x; u.y=u.prevPos.y; u.moved=false; u.movedTiles=0;
    log(`↩ ${u.name} returns to ${'ABCDEFGHIJKL'[u.x]}${u.y+1}`); select(u); }
  if(i===0) armAbility();
}
function armAbility(){
  const u=G.sel; if(!u||u.cd>0||u.acted) return;
  if(u.cls==='archer'){ useAbility(u,null); return; }
  G.abilityArmed=true; log(`★ ${CLASSES[u.cls].ability} armed — click a target in range`); sfx('select');
}
function activateTile(x,y){
  const occ=unitAt(x,y), u=G.sel;
  if(u&&G.abilityArmed){
    if(u.cls==='cleric'&&occ&&occ.side==='hero'&&dist(u,occ)<=2){ useAbility(u,occ); return; }
    if(u.cls==='mage'&&dist(u,{x,y})<=3){ useAbility(u,{x,y}); return; }
    if(occ&&occ.side==='foe'&&G.atkTiles.has(key(x,y))){ useAbility(u,occ); return; }
    G.abilityArmed=false; return;
  }
  if(occ&&occ.side==='hero'&&!occ.acted){ select(occ); return; }
  if(u&&occ&&occ.side==='foe'&&G.atkTiles.has(key(x,y))){ heroAttack(u,occ); return; }
  if(u&&!u.moved&&G.moveTiles.has(key(x,y))){ doMove(u,x,y); return; }
  if(occ) log(`${occ.name} (${CLASSES[occ.cls].label}) — HP ${Math.max(0,occ.hp)}/${occ.maxhp}`);
}
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(G.phase==='title'&&(k==='enter'||k===' ')){ clickAt({x:640,y:450}); return; }
  if(G.phase==='over'&&k==='enter'){ clickAt({x:640,y:420}); return; }
  if(k==='m'){ muted=!muted; log(muted?'🔇 sound off':'🔊 sound on'); return; }
  if(k==='r'){ const m=G.map; newGame(m); G.phase='player'; select(alive('hero')[0]); return; }
  if(['1','2','3'].includes(k)){ newGame(+k-1); G.phase='player'; select(alive('hero')[0]); return; }
  if(G.phase!=='player') return;
  if(k.startsWith('arrow')){ const d={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[k];
    G.cursor={x:clamp(G.cursor.x+d[0],0,COLS-1),y:clamp(G.cursor.y+d[1],0,ROWS-1)}; G.hover=G.cursor; e.preventDefault(); }
  else if(k==='enter') activateTile(G.cursor.x,G.cursor.y);
  else if(k==='tab'){ e.preventDefault(); const ready=alive('hero').filter(h=>!h.acted);
    if(ready.length) select(ready[(ready.indexOf(G.sel)+1)%ready.length]); }
  else if(k==='e') endPlayerTurn();
  else if(k===' ') { e.preventDefault(); if(G.sel){ log(`${G.sel.name} waits.`); finishUnit(G.sel); } }
  else if(k==='a') armAbility();
  else if(k==='escape'){ G.abilityArmed=false; select(null); }
});
// ---------- loop / resize / shots ----------
function resize(){ const d=Math.min(devicePixelRatio||1,2); cv.width=innerWidth*d; cv.height=innerHeight*d; }
addEventListener('resize',resize); resize();
let last=performance.now();
function frame(now){ const dt=Math.min(.05,(now-last)/1000); last=now;
  for(const f of G.fx){ f.t+=dt*1.6; if(f.proj){ f.x+=(f.tx-f.x)*.35; f.y+=(f.ty-f.y)*.35; } else { f.x+=f.vx; f.y+=f.vy; f.vy+=.004; } }
  G.fx=G.fx.filter(f=>f.t<1);
  for(const f of G.floats) f.t+=dt*.8; G.floats=G.floats.filter(f=>f.t<1.25);
  if(G.bannerT>0) G.bannerT-=dt*.55;
  draw(); requestAnimationFrame(frame);
}
function stageShot(){
  // deterministic staged states so screenshots show the real game mid-battle
  if(SHOT==='2'){ G.phase='player'; G.round=3;
    const s=G.units.find(u=>u.name==='Sella'); s.x=5;s.y=3;s.px=5;s.py=3;
    const b=G.units.find(u=>u.name==='Ghor'); b.x=8;b.y=3;b.px=8;b.py=3;b.hp=19;
    const v=G.units.find(u=>u.name==='Vessa'); v.x=7;v.y=5;v.px=7;v.py=5;v.hp=14;
    G.units.find(u=>u.name==='Bram').hp=26; select(s); G.hover={x:8,y:3};
    log('➶ Sella draws on Ghor — forecast in the panel →'); }
  else if(SHOT==='3'){ G.phase='player'; G.round=4;
    const m=G.units.find(u=>u.name==='Ivo'); m.x=5;m.y=3;m.px=5;m.py=3;
    for(const [n,x,y,hp] of [['Ghor',8,3,16],['Vessa',6,3,9],['Skirr',8,5,12],['Ulag',6,5,24]]){
      const u=G.units.find(u=>u.name===n); u.x=x;u.y=y;u.px=x;u.py=y;u.hp=hp; }
    select(m); G.abilityArmed=true; G.hover={x:7,y:4};
    G.floats.push({x:8,y:3,text:'-14',col:'#ff6b5e',t:.25},{x:6,y:3,text:'CRIT -21',col:'#ffd23e',t:.1});
    for(let i=0;i<22;i++) G.fx.push({x:6.6+rnd()*1.8,y:3.6+rnd()*1.8,vx:(rnd()-.5)*.1,vy:-.04,t:rnd()*.4,col:'#ff8a3e',r:5+rnd()*7});
    log('✦ Ivo casts Ember Nova — 3×3 blast!'); }
  else if(SHOT==='4'){ newGame(2); G.phase='over'; G.over='win'; G.round=6; G.kills=8; G.dmgDealt=214;
    for(const f of alive('foe')) f.dead=true; G.units.find(u=>u.name==='Bram').hp=18; }
  else if(SHOT){ G.phase='player'; G.round=2;
    const b=G.units.find(u=>u.name==='Bram'); b.x=4;b.y=3;b.px=4;b.py=3;
    const t=G.units.find(u=>u.name==='Tarn'); t.x=3;t.y=5;t.px=3;t.py=5;
    select(b); G.hover={x:6,y:3};
    log('⚔ Bram selected — blue tiles are his moves, red is sword range'); }
  window.__shotReady=true;
}
newGame(0);
if(SHOT) stageShot();
window.__game={get G(){return G},newGame,select,activateTile,endPlayerTurn,alive,moveRange,atkRange};
requestAnimationFrame(frame);
