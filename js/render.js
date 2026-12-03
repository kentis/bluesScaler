// ---------- Rendering ----------
function draw(){
  ctx.save();
  if(state.shake>0){ ctx.translate((Math.random()-0.5)*state.shake, (Math.random()-0.5)*state.shake); }
  // background
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0a0a18'); grad.addColorStop(1,'#1a1a2e');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

  // road
  const roadW = Math.min(W*0.6,400);
  const roadLeft = (W-roadW)/2;
  const roadRight = roadLeft+roadW;
  ctx.fillStyle='#2a2a2a';
  ctx.fillRect(roadLeft,0,roadW,H);
  // roadside
  ctx.fillStyle='#1a3a1a';
  ctx.fillRect(0,0,roadLeft,H);
  ctx.fillRect(roadRight,0,W-roadRight,H);
  // lane markings (scrolling)
  ctx.strokeStyle='#ffcc00'; ctx.lineWidth=3; ctx.setLineDash([30,30]);
  const scroll = (state.distance*0.5) % 60;
  ctx.lineDashOffset = -scroll;
  ctx.beginPath();
  ctx.moveTo(W/2, -60+scroll); ctx.lineTo(W/2, H+60);
  ctx.stroke();
  // edge lines
  ctx.setLineDash([]);
  ctx.strokeStyle='#fff'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(roadLeft,0); ctx.lineTo(roadLeft,H); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(roadRight,0); ctx.lineTo(roadRight,H); ctx.stroke();

  // buildings/parallax (simple)
  ctx.fillStyle='#333';
  for(let i=0;i<8;i++){
    const by = ((i*120 + state.distance*0.3) % (H+100)) - 50;
    ctx.fillRect(roadLeft-60, by, 50, 80);
    ctx.fillRect(roadRight+10, by+40, 50, 80);
  }

  // obstacles
  for(const o of state.obstacles){
    const ox = W/2 + o.x;
    if(o.type==='car'){
      // red car
      ctx.fillStyle='#c22';
      ctx.fillRect(ox-o.w/2, o.y-o.h/2, o.w, o.h);
      ctx.fillStyle='#ff8888';
      ctx.fillRect(ox-o.w/2+4, o.y-o.h/2+6, o.w-8, 10);
      ctx.fillStyle='#222';
      ctx.fillRect(ox-o.w/2+2, o.y+o.h/2-8, 8,8);
      ctx.fillRect(ox+o.w/2-10, o.y+o.h/2-8, 8,8);
    } else {
      ctx.fillStyle='#888';
      ctx.fillRect(ox-o.w/2, o.y-o.h/2, o.w, o.h);
      ctx.fillStyle='#ff0';
      ctx.fillRect(ox-o.w/2+4, o.y-o.h/2+4, o.w-8, 4);
    }
  }

  // pursuer
  const pursuerY = (H*0.72) + Math.max(0,state.pursuerGap)*0.6;
  if(pursuerY < H+40){
    // red police car pursuing (flashing lights)
    const px = W/2 + state.carX*0.3;
    ctx.fillStyle='#900';
    ctx.fillRect(px-17, pursuerY-26, 34, 52);
    ctx.fillStyle = (Math.floor(performance.now()/200)%2)?'#f00':'#00f';
    ctx.fillRect(px-14, pursuerY-30, 12, 6);
    ctx.fillStyle = (Math.floor(performance.now()/200)%2)?'#00f':'#f00';
    ctx.fillRect(px+2, pursuerY-30, 12, 6);
  }

  // player car (tilts into turns based on register steering)
  const carX = W/2 + state.carX;
  const carY = H*0.72;
  // shadow
  ctx.fillStyle='rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(carX, carY+30, 22, 8, 0, 0, Math.PI*2); ctx.fill();
  ctx.save();
  ctx.translate(carX, carY);
  ctx.rotate(state.steerBias*0.16);
  // body (police blue/white)
  ctx.fillStyle='#1a3a8a';
  ctx.fillRect(-17, -28, 34, 56);
  ctx.fillStyle='#e8e8e8';
  ctx.fillRect(-13, -20, 26, 22);
  // windshield
  ctx.fillStyle='#88ccff';
  ctx.fillRect(-11, -18, 22, 12);
  // light bar
  ctx.fillStyle = (Math.floor(performance.now()/150)%2)?'#f00':'#00f';
  ctx.fillRect(-14, -30, 12, 6);
  ctx.fillStyle = (Math.floor(performance.now()/150)%2)?'#00f':'#f00';
  ctx.fillRect(2, -30, 12, 6);
  // wheels
  ctx.fillStyle='#111';
  ctx.fillRect(-20, -20, 6, 14);
  ctx.fillRect(14, -20, 6, 14);
  ctx.fillRect(-20, 8, 6, 14);
  ctx.fillRect(14, 8, 6, 14);
  ctx.restore();

  // chord-change flash banner over the road
  if(state.chordFlash > 0){
    const a = state.chordFlash;
    const chord = state.chordFlashChord;
    // colour by chord function in the current key: I blue, IV amber, V violet
    const diff = ((chordRootPc(chord) - currentKeyRootPc()) % 12 + 12) % 12;
    const col = diff === 0 ? '#4af' : diff === 5 ? '#fa4' : diff === 7 ? '#c8f' : '#9cf';
    const bandY = H*0.34;
    ctx.save();
    // road-wide tinted band
    ctx.globalAlpha = a*0.45;
    ctx.fillStyle = col;
    ctx.fillRect(roadLeft, bandY-55, roadW, 110);
    // big chord name, grows slightly as it fades
    ctx.globalAlpha = Math.min(1, a*1.4);
    const grow = 0.75 + (1-a)*0.55;
    ctx.translate(W/2, bandY);
    ctx.scale(grow, grow);
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 84px monospace';
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 34;
    ctx.fillText(chord, 0, -6);
    ctx.shadowBlur = 0;
    ctx.font='bold 18px monospace';
    ctx.fillStyle='rgba(255,255,255,0.9)';
    ctx.fillText('CHORD CHANGE  ·  NEW SCALE', 0, 44);
    ctx.restore();
  }

  // flash overlay
  if(state.flash>0){
    ctx.globalAlpha = state.flash*1.5;
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1;
  }

  // particles
  for(const p of state.particles){
    ctx.globalAlpha = Math.max(0,p.life);
    ctx.fillStyle = p.color;
    ctx.font='bold 16px monospace';
    ctx.textAlign='center';
    ctx.fillText(p.text, p.x, p.y);
    ctx.globalAlpha=1;
  }

  // float texts
  for(const t of state.floatTexts){
    ctx.globalAlpha = Math.max(0,t.life);
    ctx.fillStyle = t.color;
    ctx.font='bold 28px monospace';
    ctx.textAlign='center';
    ctx.fillText(t.text, W/2, t.y);
    ctx.globalAlpha=1;
  }

  // HUD health + speed bars
  const barW = 200;
  const hp = Math.max(0, state.health) / state.maxHealth;
  ctx.fillStyle='rgba(0,0,0,0.6)';
  ctx.fillRect(10, H-46, barW, 16);
  ctx.fillStyle = hp>0.5 ? '#3d3' : hp>0.25 ? '#dd3' : '#d33';
  ctx.fillRect(10, H-46, barW*hp, 16);
  ctx.fillStyle='#fff';
  ctx.font='bold 11px monospace';
  ctx.textAlign='left';
  ctx.fillText('HEALTH '+Math.round(state.health), 15, H-34);
  ctx.fillStyle='rgba(0,0,0,0.5)';
  ctx.fillRect(10, H-24, barW, 12);
  ctx.fillStyle='#4af';
  ctx.fillRect(10, H-24, barW*(state.speed/state.maxSpeed), 12);

  ctx.restore();

  // piano (not shaken)
  drawPiano();
  drawLickPanel();
  drawPracticeBanner();
}

function drawPracticeBanner(){
  if(!state.gameOver) return;
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,0.5)';
  ctx.fillRect(0, H*0.14, W, 34);
  ctx.fillStyle='#fc6';
  ctx.font='bold 16px monospace';
  ctx.textAlign='center';
  ctx.fillText('PRACTICE MODE — play licks freely · no progress recorded · press Enter to restart', W/2, H*0.14+22);
  ctx.restore();
}

// panel on the right of the road listing the bonus licks (in the current scale)
function drawLickPanel(){
  const roadW = Math.min(W*0.6,400);
  const roadRight = (W-roadW)/2 + roadW;
  const x0 = roadRight + 16;
  const availW = W - x0 - 12;
  if(availW < 108) return;
  const panelW = Math.min(availW, 220);
  const lineH = 25;
  const rows = LICKS.length;
  const top = Math.max(70, H*0.52 - (rows*lineH)/2);
  const cooling = (performance.now()/1000 - state.lickCooldown) < LICK_COOLDOWN;
  const pcs = bluesPcs(state.currentChord);
  const keyFlats = currentKeyObj().flats;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x0, top-34, panelW, rows*lineH + 50);
  ctx.strokeStyle = 'rgba(255,255,0,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, top-34, panelW, rows*lineH + 50);

  ctx.textAlign = 'left';
  ctx.fillStyle = cooling ? '#886' : '#ff0';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('★ LICKS — bonus + heal', x0+10, top-15);

  for(let i=0;i<rows;i++){
    const lick = LICKS[i];
    const y = top + 12 + i*lineH;
    const label = lick.map(d => pcName(pcs[d], keyFlats)).join(' ');
    if(state.practiceLickFlash > 0 && i === state.practiceLickIndex){
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(80,255,120,'+(0.35*state.practiceLickFlash).toFixed(2)+')';
      ctx.fillRect(x0+4, y-14, panelW-8, lineH-4);
    }
    ctx.globalAlpha = cooling ? 0.4 : 1;
    ctx.fillStyle = '#7df';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('★', x0+9, y);
    ctx.fillStyle = '#dff';
    ctx.font = '12px monospace';
    ctx.fillText(label, x0+25, y);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '10px monospace';
  ctx.fillText('in '+state.currentChord+' blues scale', x0+10, top + rows*lineH + 6);
  if(cooling){
    ctx.fillStyle = '#fa4';
    ctx.fillText('cooling down…', x0+10, top + rows*lineH + 20);
  }
  ctx.restore();
}

function drawPiano(){
  const pianoY = H-100;
  // background
  ctx.fillStyle='rgba(0,0,0,0.7)';
  ctx.fillRect(0,pianoY-10,W,110);
  ctx.fillStyle='rgba(255,255,255,0.45)';
  ctx.font='11px monospace';
  ctx.textAlign='left';
  ctx.fillText('◀ LOW = steer LEFT', 12, pianoY-16);
  ctx.textAlign='right';
  ctx.fillText('steer RIGHT = HIGH ▶', W-12, pianoY-16);
  const validPcs = bluesPcs(state.currentChord);
  const keyFlats = currentKeyObj().flats;
  const nowS = performance.now()/1000;
  for(const k of pianoKeys){
    const pc = k.midi%12;
    const inScale = validPcs.includes(pc);
    const pressed = state.detectedMidi===k.midi || state.keysDown && Object.keys(KEY_TO_MIDI).some(kk=>KEY_TO_MIDI[kk]===k.midi && state.keysDown[kk]);
    const last = state.noteCooldowns[pc];
    const cooling = inScale && pc===state.lastPc && state.streak>4 && last!==undefined && (nowS-last) < NOTE_COOLDOWN;
    // base
    if(k.black){
      ctx.fillStyle = pressed?'#f80': (inScale?'#2a4a7a':'#111');
    } else {
      ctx.fillStyle = pressed?'#f80': (inScale?'#cfe':'#eee');
    }
    ctx.fillRect(k.x, pianoY, k.w-1, k.h);
    ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.strokeRect(k.x,pianoY,k.w-1,k.h);
    // dim keys that are cooling down after (over)use
    if(cooling){
      const remain = 1 - (nowS-last)/NOTE_COOLDOWN;
      ctx.fillStyle='rgba(0,0,0,'+(0.4+0.4*remain).toFixed(2)+')';
      ctx.fillRect(k.x, pianoY, k.w-1, k.h);
      ctx.fillStyle='#f80';
      ctx.fillRect(k.x, pianoY, (k.w-1)*remain, 4);
    }
    // label for scale notes
    if(inScale && !k.black){
      ctx.fillStyle='#1a3a8a';
      ctx.font='10px monospace';
      ctx.textAlign='center';
      ctx.fillText(midiToName(k.midi, keyFlats), k.x+k.w/2, pianoY+k.h-6);
    }
  }
}

function showMsg(text, color='#ff0'){
  const el=document.getElementById('msg');
  el.textContent=text; el.style.color=color; el.classList.add('show');
  state.floatTexts.push({text, y:H/2, vy:-40, life:1.2, color});
  setTimeout(()=>el.classList.remove('show'), 900);
}
function updateHUD(){
  document.getElementById('speed').textContent = Math.round(state.speed);
  document.getElementById('chord').textContent = state.currentChord;
  document.getElementById('bar').textContent = state.currentBar+1;
  document.getElementById('score').textContent = state.score;
  document.getElementById('combo').textContent = state.combo;
  document.getElementById('dist').textContent = Math.round(state.distance);
  document.getElementById('round').textContent = state.round;
  document.getElementById('tempo').textContent = state.tempo;
  const keyEl = document.getElementById('key');
  const curKey = currentKeyObj().name;
  state.currentKey = curKey;
  if(state.pendingProg !== null && state.pendingProg !== undefined){
    keyEl.textContent = curKey + ' → ' + PROGRESSIONS[state.pendingProg].name;
    keyEl.style.color = '#7cf';
  } else {
    keyEl.textContent = curKey;
    keyEl.style.color = '#ff0';
  }
  const st = state.steerBias;
  const stEl = document.getElementById('steer');
  if(st > 0.12){ stEl.textContent='RIGHT →'; stEl.style.color='#7cf'; }
  else if(st < -0.12){ stEl.textContent='← LEFT'; stEl.style.color='#fc7'; }
  else { stEl.textContent='center'; stEl.style.color='#aaa'; }
  const keyFlats = currentKeyObj().flats;
  document.getElementById('scaleInfo').textContent = 'Scale: '+bluesPcs(state.currentChord).map(pc=>pcName(pc, keyFlats)).join(' ')+'   (chord '+state.currentChord+')';
}
