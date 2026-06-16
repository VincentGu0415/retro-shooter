const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800, H = 600;
canvas.width = W; canvas.height = H;

const STATE = { MENU: 0, PLAYING: 1, DEAD: 2, LEVEL_UP: 3, WIN: 4 };

const G = {
  state: STATE.MENU, score: 0, level: 1, wave: 1,
  waveTimer: 0, waveDelay: 180, maxLevels: 5, wavesPerLevel: 3,
  frameCount: 0, mouse: { x: W/2, y: H/2 }, keys: {},
  particles: [], bullets: [], enemyBullets: [], enemies: [],
  nextWaveReady: false,
};

const player = {
  x: W/2, y: H/2, radius: 14, speed: 3, angle: 0,
  hp: 100, maxHp: 100, shootCooldown: 0, shootRate: 8, invincible: 0,
};

const TYPES = {
  basic:   { color:'#ff4444', radius:14, hp:2, speed:1.2, score:10, shoot:false },
  fast:    { color:'#ff8800', radius:10, hp:1, speed:2.4, score:15, shoot:false },
  tank:    { color:'#cc44ff', radius:20, hp:6, speed:0.7, score:30, shoot:false },
  shooter: { color:'#44ff88', radius:13, hp:3, speed:0.9, score:25, shoot:true, shootRate:100 },
};

function waveConfig(level, wave) {
  const d = (level - 1) * 3 + wave;
  const base = { basic: 4 + d, fast: Math.max(0,d-1), tank: Math.max(0,Math.floor((d-2)/2)), shooter: Math.max(0,Math.floor((d-3)/2)) };
  return base;
}

function edgeSpawn(r) {
  const side = Math.floor(Math.random()*4);
  if (side===0) return { x: Math.random()*W, y: -r };
  if (side===1) return { x: W+r, y: Math.random()*H };
  if (side===2) return { x: Math.random()*W, y: H+r };
  return { x: -r, y: Math.random()*H };
}

function spawnWave() {
  const cfg = waveConfig(G.level, G.wave);
  let delay = 0;
  Object.entries(cfg).forEach(([type, count]) => {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (G.state !== STATE.PLAYING) return;
        const t = TYPES[type];
        const pos = edgeSpawn(t.radius);
        G.enemies.push({
          ...JSON.parse(JSON.stringify(t)), type,
          x: pos.x, y: pos.y, maxHp: t.hp, angle: 0,
          shootTimer: Math.random() * (t.shootRate || 100),
          flash: 0, wobble: Math.random() * Math.PI * 2,
        });
      }, delay);
      delay += 120 + Math.random() * 80;
    }
  });
  G.nextWaveReady = false;
  G.waveTimer = 0;
}

function particle(x, y, color, count=8, spread=4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random()*Math.PI*2, s = 1+Math.random()*spread;
    G.particles.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s,
      life: 1, decay: 0.03+Math.random()*0.04, color, size: 2+Math.random()*3 });
  }
}

function shoot() {
  if (player.shootCooldown > 0) return;
  const a = player.angle;
  const bx = player.x + Math.cos(a)*(player.radius+10);
  const by = player.y + Math.sin(a)*(player.radius+10);
  G.bullets.push({ x:bx, y:by, vx:Math.cos(a)*11, vy:Math.sin(a)*11 });
  player.shootCooldown = player.shootRate;
  particle(bx, by, '#ffff88', 4, 3);
}

function enemyShoot(e) {
  const dx = player.x-e.x, dy = player.y-e.y;
  const d = Math.hypot(dx, dy);
  G.enemyBullets.push({ x:e.x, y:e.y, vx:(dx/d)*5.5, vy:(dy/d)*5.5 });
}

function resetGame() {
  Object.assign(G, { score:0, level:1, wave:1, enemies:[], bullets:[], enemyBullets:[],
    particles:[], nextWaveReady:false, waveTimer:0, frameCount:0 });
  Object.assign(player, { x:W/2, y:H/2, hp:100, shootCooldown:0, invincible:0 });
  spawnWave();
  updateUI();
}

function updateUI() {
  document.getElementById('hp').textContent    = Math.max(0, Math.ceil(player.hp));
  document.getElementById('score').textContent = G.score;
  document.getElementById('level').textContent = G.level;
  document.getElementById('wave').textContent  = G.wave;
}

// ─── Drawing helpers ────────────────────────────────────────────────────────

function glow(color, blur=12) { ctx.shadowColor=color; ctx.shadowBlur=blur; }
function noGlow() { ctx.shadowBlur=0; }

function drawGrid() {
  ctx.strokeStyle = '#111122'; ctx.lineWidth = 1;
  for (let x=0;x<W;x+=40){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for (let y=0;y<H;y+=40){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
}

function drawPlayer() {
  if (player.invincible > 0 && Math.floor(G.frameCount/4)%2===0) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  // shadow
  ctx.fillStyle='rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(3,4,player.radius,player.radius*0.6,0,0,Math.PI*2); ctx.fill();

  // body
  glow('#00ffff', 18);
  ctx.fillStyle='#003344';
  ctx.beginPath(); ctx.arc(0,0,player.radius,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#00ffff';
  ctx.beginPath(); ctx.arc(0,0,player.radius-3,0,Math.PI*2); ctx.fill();

  // inner ring
  ctx.strokeStyle='#004455'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.arc(0,0,6,0,Math.PI*2); ctx.stroke();

  // gun barrel
  noGlow();
  ctx.fillStyle='#99aacc';
  ctx.fillRect(6,-3,player.radius+2,6);
  glow('#aaccff',6);
  ctx.fillStyle='#cce0ff';
  ctx.fillRect(player.radius+4,-2,7,4);

  // visor
  noGlow();
  ctx.fillStyle='rgba(0,255,255,0.65)';
  ctx.fillRect(3,-4,9,8);

  ctx.restore(); noGlow();
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // point toward player
  const dx=player.x-e.x, dy=player.y-e.y;
  const facing = Math.atan2(dy, dx);
  ctx.rotate(facing + Math.sin(G.frameCount*0.08+e.wobble)*0.12);

  // hit flash
  if (e.flash>0) {
    ctx.save(); ctx.globalAlpha=e.flash;
    ctx.fillStyle='#ffffff';
    ctx.beginPath(); ctx.arc(0,0,e.radius+4,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  glow(e.color, 14);

  if (e.type==='basic') {
    ctx.fillStyle=e.color;
    ctx.beginPath();
    ctx.moveTo(e.radius,0); ctx.lineTo(-e.radius,-e.radius*0.7);
    ctx.lineTo(-e.radius*0.4,0); ctx.lineTo(-e.radius,e.radius*0.7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#ff9999'; ctx.lineWidth=2; ctx.stroke();
    // eye
    noGlow(); ctx.fillStyle='#fff';
    ctx.beginPath(); ctx.arc(e.radius*0.3,0,4,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(e.radius*0.3,0,2,0,Math.PI*2); ctx.fill();

  } else if (e.type==='fast') {
    ctx.fillStyle=e.color;
    ctx.beginPath();
    ctx.moveTo(e.radius,0); ctx.lineTo(0,-e.radius);
    ctx.lineTo(-e.radius,0); ctx.lineTo(0,e.radius);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#ffcc66'; ctx.lineWidth=1.5; ctx.stroke();
    // speed trails
    noGlow(); ctx.strokeStyle='rgba(255,136,0,0.4)'; ctx.lineWidth=1;
    [-4,0,4].forEach(oy=>{
      ctx.beginPath(); ctx.moveTo(-e.radius-2,oy); ctx.lineTo(-e.radius-10,oy); ctx.stroke();
    });

  } else if (e.type==='tank') {
    ctx.fillStyle=e.color;
    ctx.beginPath();
    for(let i=0;i<6;i++){
      const a=(i/6)*Math.PI*2-Math.PI/6;
      i===0?ctx.moveTo(Math.cos(a)*e.radius,Math.sin(a)*e.radius)
           :ctx.lineTo(Math.cos(a)*e.radius,Math.sin(a)*e.radius);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#ee88ff'; ctx.lineWidth=3; ctx.stroke();
    // inner
    noGlow(); ctx.fillStyle='rgba(0,0,0,0.35)';
    ctx.beginPath();
    for(let i=0;i<6;i++){
      const a=(i/6)*Math.PI*2-Math.PI/6;
      i===0?ctx.moveTo(Math.cos(a)*(e.radius-7),Math.sin(a)*(e.radius-7))
           :ctx.lineTo(Math.cos(a)*(e.radius-7),Math.sin(a)*(e.radius-7));
    }
    ctx.closePath(); ctx.fill();
    // hp pips above
    for(let i=0;i<e.maxHp;i++){
      ctx.fillStyle = i<e.hp ? '#00ff44' : '#224422';
      ctx.beginPath(); ctx.arc((i-(e.maxHp-1)/2)*5,-e.radius-8,2.5,0,Math.PI*2); ctx.fill();
    }

  } else if (e.type==='shooter') {
    ctx.fillStyle=e.color;
    ctx.fillRect(-e.radius,-e.radius,e.radius*2,e.radius*2);
    ctx.strokeStyle='#aaffcc'; ctx.lineWidth=2;
    ctx.strokeRect(-e.radius,-e.radius,e.radius*2,e.radius*2);
    // gun
    noGlow(); ctx.fillStyle='#88ffaa';
    ctx.fillRect(e.radius-2,-3,12,6);
    // eye
    glow('#ff0000',10); ctx.fillStyle='#ff2222';
    ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2); ctx.fill();
    // ready-to-fire indicator
    const frac = (e.shootTimer||0) / e.shootRate;
    ctx.fillStyle = frac>0.8 ? '#ff0000' : '#224422';
    ctx.fillRect(-e.radius+2,-e.radius+2,4,(e.radius*2-4)*frac);
  }

  ctx.restore(); noGlow();
}

function drawBullets() {
  G.bullets.forEach(b=>{
    glow('#ffff00',10); ctx.fillStyle='#ffee44';
    ctx.beginPath(); ctx.arc(b.x,b.y,4,0,Math.PI*2); ctx.fill();
  });
  G.enemyBullets.forEach(b=>{
    glow('#ff4444',10); ctx.fillStyle='#ff6666';
    ctx.beginPath(); ctx.arc(b.x,b.y,4,0,Math.PI*2); ctx.fill();
  });
  noGlow();
}

function drawParticles() {
  G.particles.forEach(p=>{
    ctx.save(); ctx.globalAlpha=p.life;
    glow(p.color,6); ctx.fillStyle=p.color;
    ctx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    ctx.restore();
  });
  noGlow();
}

function drawHpBar() {
  const bw=80, bh=8;
  const x=player.x-bw/2, y=player.y-player.radius-18;
  ctx.fillStyle='#330011'; ctx.fillRect(x,y,bw,bh);
  const frac=player.hp/player.maxHp;
  ctx.fillStyle=frac>0.5?'#00ff44':frac>0.25?'#ffaa00':'#ff2222';
  ctx.fillRect(x,y,bw*frac,bh);
  ctx.strokeStyle='#006622'; ctx.lineWidth=1; ctx.strokeRect(x,y,bw,bh);
}

// ─── Update ─────────────────────────────────────────────────────────────────

function update() {
  if (G.state !== STATE.PLAYING) return;
  G.frameCount++;

  // Move player
  let dx=0, dy=0;
  if (G.keys['ArrowLeft']||G.keys['a']||G.keys['A']) dx-=1;
  if (G.keys['ArrowRight']||G.keys['d']||G.keys['D']) dx+=1;
  if (G.keys['ArrowUp']||G.keys['w']||G.keys['W'])   dy-=1;
  if (G.keys['ArrowDown']||G.keys['s']||G.keys['S']) dy+=1;
  if (dx&&dy){ dx*=0.707; dy*=0.707; }
  player.x = Math.max(player.radius, Math.min(W-player.radius, player.x+dx*player.speed));
  player.y = Math.max(player.radius, Math.min(H-player.radius, player.y+dy*player.speed));
  player.angle = Math.atan2(G.mouse.y-player.y, G.mouse.x-player.x);

  if (player.shootCooldown>0) player.shootCooldown--;
  if (G.keys['mouse']) shoot();
  if (player.invincible>0) player.invincible--;

  // Player bullets
  G.bullets = G.bullets.filter(b=>{
    b.x+=b.vx; b.y+=b.vy;
    if (b.x<0||b.x>W||b.y<0||b.y>H) return false;
    for (let i=G.enemies.length-1;i>=0;i--) {
      const e=G.enemies[i];
      if (Math.hypot(b.x-e.x,b.y-e.y)<e.radius+4) {
        e.hp--; e.flash=1;
        particle(b.x,b.y,e.color,6);
        if (e.hp<=0) {
          G.score+=e.score;
          particle(e.x,e.y,e.color,18,5);
          G.enemies.splice(i,1);
          updateUI();
        }
        return false;
      }
    }
    return true;
  });

  // Enemy bullets
  G.enemyBullets = G.enemyBullets.filter(b=>{
    b.x+=b.vx; b.y+=b.vy;
    if (b.x<0||b.x>W||b.y<0||b.y>H) return false;
    if (player.invincible<=0 && Math.hypot(b.x-player.x,b.y-player.y)<player.radius+2) {
      player.hp-=15; player.invincible=60;
      particle(player.x,player.y,'#ff4444',10);
      updateUI(); checkDeath(); return false;
    }
    return true;
  });

  // Enemies
  G.enemies.forEach(e=>{
    const dx=player.x-e.x, dy=player.y-e.y, dist=Math.hypot(dx,dy);
    if (dist > e.radius+player.radius) {
      e.x+=(dx/dist)*e.speed; e.y+=(dy/dist)*e.speed;
    } else if (player.invincible<=0) {
      player.hp-=0.35; player.invincible=18;
      updateUI(); checkDeath();
    }
    if (e.shoot) {
      e.shootTimer=(e.shootTimer||0)+1;
      if (e.shootTimer>=e.shootRate) { enemyShoot(e); e.shootTimer=0; }
    }
    if (e.flash>0) e.flash=Math.max(0,e.flash-0.12);
  });

  // Particles
  G.particles = G.particles.filter(p=>{
    p.x+=p.vx; p.y+=p.vy; p.vx*=0.91; p.vy*=0.91; p.life-=p.decay; return p.life>0;
  });

  // Wave progression
  if (G.enemies.length===0 && !G.nextWaveReady) { G.nextWaveReady=true; G.waveTimer=0; }
  if (G.nextWaveReady) {
    G.waveTimer++;
    if (G.waveTimer>=G.waveDelay) advanceWave();
  }
}

function checkDeath() {
  if (player.hp<=0) {
    player.hp=0; G.state=STATE.DEAD;
    showOverlay('GAME OVER',`Final Score: ${G.score}`,'Press ENTER to play again');
  }
}

function advanceWave() {
  G.wave++;
  if (G.wave > G.wavesPerLevel) {
    G.wave=1; G.level++;
    if (G.level > G.maxLevels) {
      G.state=STATE.WIN;
      showOverlay('YOU WIN!',`Score: ${G.score} — Incredible!','Press ENTER to play again`);
      return;
    }
    G.state=STATE.LEVEL_UP;
    showOverlay(`LEVEL ${G.level}`,'Get ready!','');
    setTimeout(()=>{ if(G.state===STATE.LEVEL_UP){ G.state=STATE.PLAYING; spawnWave(); hideOverlay(); }}, 2200);
  } else {
    spawnWave();
  }
  updateUI();
}

// ─── Render ─────────────────────────────────────────────────────────────────

function draw() {
  ctx.fillStyle='#080810'; ctx.fillRect(0,0,W,H);
  drawGrid();

  // border
  glow('#00ffff',8); ctx.strokeStyle='rgba(0,255,255,0.2)'; ctx.lineWidth=3;
  ctx.strokeRect(2,2,W-4,H-4); noGlow();

  if (G.state===STATE.PLAYING || G.state===STATE.LEVEL_UP) {
    drawParticles();
    drawBullets();
    G.enemies.forEach(drawEnemy);
    drawPlayer();
    drawHpBar();

    if (G.nextWaveReady && G.state===STATE.PLAYING) {
      const secs=Math.ceil((G.waveDelay-G.waveTimer)/60);
      ctx.fillStyle='rgba(0,255,255,0.55)';
      ctx.font='bold 18px monospace'; ctx.textAlign='center';
      ctx.fillText(`Next wave in ${secs}s`, W/2, 28);
    }
  }

  if (G.state===STATE.LEVEL_UP) {
    ctx.fillStyle='rgba(0,0,0,0.5)'; ctx.fillRect(0,0,W,H);
  }
}

// ─── Overlay ────────────────────────────────────────────────────────────────

function showOverlay(title, msg, sub) {
  const o=document.getElementById('overlay');
  o.style.display='block';
  document.getElementById('title').textContent=title;
  document.getElementById('msg').textContent=msg;
  document.getElementById('sub').textContent=sub!==undefined?sub:'WASD / Arrow Keys to move • Mouse to aim • Click to shoot';
}
function hideOverlay(){ document.getElementById('overlay').style.display='none'; }

// ─── Input ──────────────────────────────────────────────────────────────────

canvas.addEventListener('mousemove', e=>{
  const r=canvas.getBoundingClientRect();
  G.mouse.x=(e.clientX-r.left)*(W/r.width);
  G.mouse.y=(e.clientY-r.top)*(H/r.height);
});
canvas.addEventListener('mousedown', e=>{ if(e.button===0) G.keys['mouse']=true; });
canvas.addEventListener('mouseup',   e=>{ if(e.button===0) G.keys['mouse']=false; });
window.addEventListener('keydown', e=>{
  G.keys[e.key]=true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  if (e.key==='Enter') {
    if ([STATE.MENU,STATE.DEAD,STATE.WIN].includes(G.state)) {
      hideOverlay(); G.state=STATE.PLAYING; resetGame();
    }
  }
});
window.addEventListener('keyup', e=>{ G.keys[e.key]=false; });

// ─── Boot ───────────────────────────────────────────────────────────────────

function loop(){ update(); draw(); requestAnimationFrame(loop); }
showOverlay('RETRO SHOOTER','Press ENTER to Start');
loop();
