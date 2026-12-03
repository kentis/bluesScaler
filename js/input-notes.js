// ---------- Input: keyboard ----------
const KEY_TO_MIDI = {
  'KeyZ':60,'KeyS':61,'KeyX':62,'KeyD':63,'KeyC':64,'KeyV':65,'KeyG':66,'KeyB':67,'KeyH':68,'KeyN':69,'KeyJ':70,'KeyM':71,
  'KeyQ':72,'Digit2':73,'KeyW':74,'Digit3':75,'KeyE':76,'KeyR':77,'Digit5':78,'KeyT':79,'Digit6':80,'KeyY':81,'Digit7':82,'KeyU':83,
};
window.addEventListener('keydown', e=>{
  if(!state.running && !state.gameOver) return;
  if(state.gameOver && e.code==='Enter'){ location.reload(); return; }
  if(KEY_TO_MIDI[e.code]!==undefined){
    e.preventDefault();
    if(!state.keysDown[e.code]){
      state.keysDown[e.code]=true;
      handleNote(KEY_TO_MIDI[e.code], 'kb');
    }
    return;
  }
  state.keysDown[e.code]=true;
});
window.addEventListener('keyup', e=>{
  state.keysDown[e.code]=false;
});

// ---------- Note handling ----------
function handleNote(midi, source){
  if(state.gameOver){ practiceNote(midi); return; } // practice mode, no progress recorded
  if(!state.running) return;
  const deg = noteToDegree(midi, state.currentChord);
  const valid = deg !== -1;
  const now = performance.now()/1000;
  const pc = midi % 12;

  // register-based steering only responds to notes in the current scale
  if(valid){
    const rel = Math.max(-1, Math.min(1, (midi - 71.5) / 11.5));
    state.steerBias = state.steerBias * 0.55 + rel * 0.45;
    state.steerBias = Math.max(-1, Math.min(1, state.steerBias));
  }

  // track consecutive repetition of the same pitch class
  if(pc === state.lastPc) state.streak++;
  else { state.lastPc = pc; state.streak = 1; }

  // cooldown only kicks in AFTER the same note is played 4 times in a row.
  // (first 4 consecutive hits always count; a different note resets the streak)
  const lastUsed = state.noteCooldowns[pc];
  const cooling = valid && state.streak > 4 && lastUsed !== undefined && (now - lastUsed) < NOTE_COOLDOWN;

  // play sound (wrong notes get a duller tone)
  playNote(midi, 0.22, valid?'triangle':'square', valid?0.18:0.12);
  // visual feedback
  spawnNoteParticle(midi, valid ? (cooling?'cool':'good') : 'bad');

  // lick tracking (valid notes build the chain)
  state.recentNotes.push(midi);
  if(state.recentNotes.length>12) state.recentNotes.shift();
  if(valid){
    state.recentDegrees.push(deg);
    if(state.recentDegrees.length>12) state.recentDegrees.shift();
  } else {
    state.recentDegrees=[];
  }

  if(!valid){
    state.speed = Math.max(0, state.speed - 12);
    state.combo=0;
    state.flash=0.15; state.flashColor='#f44';
    playWrong();
    state.shake=6;
  } else if(cooling){
    // note is over-used: no speed (and no combo) until it cools down
    state.flash=0.08; state.flashColor='#888';
    state.score += 1;
    checkLicks(now);
  } else {
    state.noteCooldowns[pc] = now;
    state.speed = Math.min(state.maxSpeed, state.speed + 30 + state.combo*0.9);
    state.combo++;
    state.score += 10*state.combo;
    state.flash = 0.15; state.flashColor='#4f4';
    checkLicks(now);
  }
  updateHUD();
}

function checkLicks(now){
  if(now === undefined) now = performance.now()/1000;
  if(now - state.lickCooldown < LICK_COOLDOWN) return;
  const rd = state.recentDegrees;
  for(const lick of LICKS){
    if(rd.length >= lick.length){
      const tail = rd.slice(rd.length-lick.length);
      if(tail.every((v,i)=>v===lick[i])){
        // trigger
        state.lickCooldown = now;
        state.speed = Math.min(state.maxSpeed, state.speed + 70);
        state.score += 250;
        state.combo += 5;
        state.health = Math.min(state.maxHealth, state.health + 18);
        state.flash=0.4; state.flashColor='#ff0';
        spawnFloat(W/2 + state.carX, H*0.72 - 50, 'LICK! +18 HP', '#6f6');
        showMsg('LICK! +250', '#6f6');
        playLick();
        state.recentDegrees = [];
        state.recentNotes = [];
        return;
      }
    }
  }
}

// ---------- Practice mode (after busted) ----------
function practiceNote(midi){
  const deg = noteToDegree(midi, state.currentChord);
  const valid = deg !== -1;
  playNote(midi, 0.25, valid?'triangle':'square', valid?0.18:0.10);
  spawnNoteParticle(midi, valid?'good':'bad');
  if(!valid){ state.practiceDegrees = []; return; }
  if(!state.practiceDegrees) state.practiceDegrees = [];
  state.practiceDegrees.push(deg);
  if(state.practiceDegrees.length > 12) state.practiceDegrees.shift();
  const now = performance.now()/1000;
  for(let li=0; li<LICKS.length; li++){
    const lick = LICKS[li];
    if(state.practiceDegrees.length >= lick.length){
      const tail = state.practiceDegrees.slice(-lick.length);
      if(tail.every((v,i)=>v===lick[i])){
        state.practiceDegrees = [];
        state.practiceLickFlash = 0.9;
        state.practiceLickIndex = li;
        spawnFloat(W/2, H*0.58, '✓ LICK!', '#6f6');
        if(now - state.lickCooldown > LICK_COOLDOWN){ state.lickCooldown = now; playLick(); }
        break;
      }
    }
  }
}

// ---------- Particles ----------
function spawnNoteParticle(midi, mode){
  mode = mode || (noteToDegree(midi,state.currentChord)!==-1 ? 'good':'bad');
  const kr = keyRect(midi);
  const x = kr ? kr.x+kr.w/2 : W/2;
  const y = H - 60;
  const col = mode==='good' ? '#4f4' : mode==='cool' ? '#999' : '#f44';
  const flats = currentKeyObj().flats;
  const text = mode==='cool' ? midiToName(midi, flats)+' ▁' : midiToName(midi, flats);
  state.particles.push({x,y,vy:-120, life:0.8, color: col, text});
}
function spawnFloat(x, y, text, color){
  state.particles.push({x, y, vy:-70, life:0.9, color: color||'#fff', text});
}
function midiToName(m, flats){
  const names = flats ? PC_TO_FLAT : PC_TO_NAME;
  return names[((m%12)+12)%12] + (Math.floor(m/12)-1);
}
