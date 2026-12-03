// ---------- Obstacles ----------
function spawnObstacle(){
  const laneHalf = (Math.min(W*0.6,400))/2 - 30;
  const x = (Math.random()*2-1)*laneHalf*0.8;
  const type = Math.random()<0.6?'car':'barrier';
  state.obstacles.push({x, y:-60, type, w: type==='car'?34:40, h: type==='car'?52:28, speed:0, passed:false});
}
let obstacleTimer=0, obstacleInterval=1.6;

function update(dt){
  if(!state.running && !state.gameOver) return;
  // ---- song timing driven by the audio clock so tempo changes stay in sync ----
  const nowT = audioCtx.currentTime;
  let guard = 0;
  while(nowT - state.barStart >= state.barDuration && guard++ < 8){
    state.barStart += state.barDuration;
    state.totalBars++;
    state.round = Math.floor(state.totalBars / 12) + 1;
    // speed up slightly every 4 complete 12-bar rounds (48 bars)
    if(state.totalBars % 48 === 0) state.tempo += 4;
    state.barDuration = 240 / state.tempo;
    const barInForm = state.totalBars % 12;
    // key changes always land on the downbeat of a new 12-bar chorus,
    // never in the middle of the form
    if(barInForm === 0 && state.pendingProg != null){
      state.progIndex = state.pendingProg;
      state.pendingProg = null;
      showMsg('KEY OF '+PROGRESSIONS[state.progIndex].name, '#7cf');
    }
    state.currentBar = barInForm;
    const prevChord = state.currentChord;
    let nextChord = currentProg()[state.currentBar] || 'C7';
    // On the last bar before a scheduled key change, play the V7 of the NEW
    // key as a pivot chord, so the new chorus resolves into its tonic naturally.
    if(barInForm === 11 && state.pendingProg != null){
      nextChord = PROGRESSIONS[state.pendingProg].chords[8] || nextChord;
    }
    state.currentChord = nextChord;
    // sustained chord pad for the new bar, sized to the bar length
    if(state.backingType !== 'off'){
      playChord(chordToneMidis(state.currentChord), Math.max(0.6, state.barDuration*0.92));
    }
    state.lastChordBar = state.currentBar;
    buildPiano();
    state.lastBeatInBar = -1;
    state.lastEighthInBar = -1;
    // big flash over the road whenever the chord (and therefore scale) changes
    if(state.currentChord !== prevChord){
      state.chordFlash = 1.0;
      state.chordFlashChord = state.currentChord;
    }
  }
  // per-beat and per-eighth backing band
  const elapsedBar = nowT - state.barStart;
  if(elapsedBar >= 0){
    const beatInBar = Math.floor(elapsedBar / (state.barDuration/4));
    if(beatInBar !== state.lastBeatInBar && beatInBar < 4){
      state.lastBeatInBar = beatInBar;
      onBeat(beatInBar);
    }
    const eighthInBar = Math.floor(elapsedBar / (state.barDuration/8));
    if(eighthInBar !== state.lastEighthInBar && eighthInBar < 8){
      state.lastEighthInBar = eighthInBar;
      onEighth(eighthInBar);
    }
  }
  // chord-change flash fade
  if(state.chordFlash > 0) state.chordFlash = Math.max(0, state.chordFlash - dt*0.85);
  // once busted we keep the blues running so the player can practise licks,
  // but the car and all progress are frozen
  if(state.gameOver){
    if(state.practiceLickFlash > 0) state.practiceLickFlash = Math.max(0, state.practiceLickFlash - dt);
    updateHUD();
    return;
  }
  // speed decay
  state.speed = Math.max(0, state.speed - state.decay*dt);
  // steering: the register balance eases back toward center when you stop playing
  state.steerBias *= Math.exp(-dt/1.6);
  state.carX += state.steerBias * 130 * dt;
  const roadHalf = (Math.min(W*0.6,400))/2 - 24;
  state.carX = Math.max(-roadHalf, Math.min(roadHalf, state.carX));
  // curb damage: riding the edge of the road hurts
  const onCurb = Math.abs(state.carX) > roadHalf - 9;
  if(onCurb){
    state.health = Math.max(0, state.health - 14*dt);
    state.speed = Math.max(0, state.speed - 22*dt);
    state.curbTimer -= dt;
    if(state.curbTimer <= 0){
      state.curbTimer = 0.1;
      const cx = W/2 + state.carX;
      spawnFloat(cx + (state.carX>0?18:-18), H*0.72 + (Math.random()*20-10), '✦', '#f90');
    }
    if(state.health <= 0){ endGame(false); return; }
  }
  // distance
  state.distance += state.speed * dt;
  // schedule the next key every 12,000 distance. It only takes effect at the
  // top of the next 12-bar chorus, so the form is never interrupted mid-way.
  const seg = Math.floor(state.distance / PROG_ROTATE_DISTANCE);
  if(seg !== state.distanceSegment){
    state.distanceSegment = seg;
    if(state.progRotation){
      const keys = (state.rotationKeys && state.rotationKeys.length)
        ? state.rotationKeys
        : PROGRESSIONS.map((_,i)=>i);
      if(keys.length > 1 && state.pendingProg == null){
        const pos = keys.indexOf(state.progIndex);
        const next = keys[(pos >= 0 ? pos+1 : 0) % keys.length];
        if(next !== state.progIndex){
          state.pendingProg = next;
          showMsg('KEY CHANGE → '+PROGRESSIONS[next].name, '#7cf');
          spawnFloat(W/2, H*0.46, 'next chorus → '+PROGRESSIONS[next].name, '#7cf');
        }
      }
    }
  }
  // obstacles (density ramps up slowly with rounds)
  obstacleTimer += dt;
  if(obstacleTimer > obstacleInterval){
    obstacleTimer=0;
    spawnObstacle();
    obstacleInterval = Math.max(0.85, 1.9 - state.round*0.05) + Math.random()*0.6;
  }
  const obsSpeed = state.speed*0.55 + 30;
  for(const o of state.obstacles){ o.y += obsSpeed*dt; }
  // collision
  const carScreenX = W/2 + state.carX;
  const carScreenY = H*0.72;
  const carW=34, carH=56;
  for(const o of state.obstacles){
    if(o.passed) continue;
    const ox = W/2 + o.x;
    const oy = o.y;
    if(Math.abs(ox-carScreenX) < (carW+o.w)/2 - 6 && Math.abs(oy-carScreenY) < (carH+o.h)/2 - 6){
      // collision: damage + lose speed
      o.passed=true;
      state.speed = Math.max(0, state.speed*0.55);
      state.combo=0;
      state.health = Math.max(0, state.health - 22);
      state.flash=0.2; state.flashColor='#f80';
      state.shake=9;
      playWrong();
      spawnFloat(W/2 + state.carX, H*0.72 - 40, '-22 HP', '#f44');
      if(state.health <= 0){ endGame(false); return; }
    }
    if(o.y > H+60) o.passed=true;
  }
  state.obstacles = state.obstacles.filter(o=>o.y < H+80 && !o.passed);
  // pursuer
  const pursuerSpeed = state.baseSpeed*0.62;
  state.pursuerGap += (state.speed - pursuerSpeed)*dt;
  state.pursuerGap = Math.max(0, Math.min(600, state.pursuerGap));
  if(state.pursuerGap <= 0){
    endGame(false);
  }
  // particles
  for(const p of state.particles){ p.y+=p.vy*dt; p.life-=dt; p.vy*=0.98; }
  state.particles = state.particles.filter(p=>p.life>0);
  for(const t of state.floatTexts){ t.y+=t.vy*dt; t.life-=dt; }
  state.floatTexts = state.floatTexts.filter(t=>t.life>0);
  // flash decay
  if(state.flash>0) state.flash=Math.max(0,state.flash-dt);
  if(state.shake>0) state.shake=Math.max(0,state.shake-dt*20);
  updateHUD();
}

function endGame(win){
  state.gameOver=true; state.running=false;
  showMsg(win?'YOU ESCAPED!':'BUSTED!', '#f66');
  // keep the mic loop alive so the player can practise licks
  const rb = document.getElementById('restartBtn');
  if(rb) rb.style.display='block';
}

let micTickTimer=null;
function startMicLoop(){ micTickTimer=setTimeout(micTick,30); }

// ---------- Game loop ----------
let lastTime=0;
function loop(ts){
  if(!lastTime) lastTime=ts;
  const dt = Math.min(0.05, (ts-lastTime)/1000);
  lastTime=ts;
  if(state.running || state.gameOver) update(dt);
  draw();
  requestAnimationFrame(loop);
}
