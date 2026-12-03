// ---------- Start ----------
async function startGame(useMic){
  initAudio();
  document.getElementById('overlay').style.display='none';
  const rbEl = document.getElementById('restartBtn');
  if(rbEl) rbEl.style.display='none';

  // read start-screen settings
  const tempoEl = document.getElementById('tempoRange');
  const backingEl = document.getElementById('backingSel');
  const progEl = document.getElementById('progSel');
  state.tempo = Math.max(60, Math.min(200, parseInt(tempoEl.value,10) || 132));
  state.backingType = backingEl.value || 'full';
  const progVal = progEl ? progEl.value : 'rotate';
  state.progRotation = (progVal === 'rotate');
  // read which keys are enabled for round-robin
  const chosenKeys = [];
  for(let i=0;i<PROGRESSIONS.length;i++){
    const cb = document.getElementById('rotKey'+i);
    if(cb && cb.checked) chosenKeys.push(i);
  }
  state.rotationKeys = chosenKeys.length ? chosenKeys : PROGRESSIONS.map((_,i)=>i);
  if(state.progRotation){
    state.progIndex = state.rotationKeys[0];
  } else {
    state.progIndex = Math.max(0, Math.min(PROGRESSIONS.length-1, parseInt(progVal,10) || 0));
  }
  state.pendingProg = null;
  state.distanceSegment = 0;

  state.running=true; state.gameOver=false; state.win=false;
  state.distance=0; state.speed=0; state.combo=0; state.score=0;
  state.health=100; state.curbTimer=0;
  state.carX=0; state.steerBias=0; state.obstacles=[]; state.particles=[]; state.floatTexts=[];
  state.pursuerGap=260; state.currentBar=0; state.currentChord=currentProg()[0];
  state.recentNotes=[]; state.recentDegrees=[]; state.flash=0; state.chordFlash=0; state.shake=0;
  state.noteCooldowns={}; state.lastPc=null; state.streak=0; state.lickCooldown=0;
  state.practiceDegrees=[]; state.practiceLickFlash=0; state.practiceLickIndex=-1;
  state.totalBars=0; state.round=1;
  state.barDuration = 240/state.tempo;
  state.barStart = audioCtx.currentTime + 0.35;
  state.lastBeatInBar = -1; state.lastEighthInBar = -1;
  state.chordFlash = 1.0;
  state.chordFlashChord = state.currentChord;
  buildPiano();
  if(useMic){
    const ok = await startMic();
    state.micMode=ok;
    if(ok){ micTickTimer = setTimeout(()=>{ micTick(); }, 200); }
  } else {
    state.micMode=false;
    document.getElementById('detected').textContent='Keyboard mode';
  }
  // play the opening chord pad just before the first bar
  if(state.backingType !== 'off'){
    setTimeout(()=>{ playChord(chordToneMidis(state.currentChord), Math.max(0.6, state.barDuration*0.92)); }, 200);
  }
  updateHUD();
  lastTime=0; // the render loop is already running from startup
}

// live tempo readout on the start screen
const tempoRangeEl = document.getElementById('tempoRange');
const tempoValEl = document.getElementById('tempoVal');
tempoRangeEl.addEventListener('input', ()=>{ tempoValEl.textContent = tempoRangeEl.value; });

// dim the key picker when a fixed key is selected
const progSelEl = document.getElementById('progSel');
const keyChoicesEl = document.getElementById('keyChoices');
function syncKeyChoices(){
  if(!progSelEl || !keyChoicesEl) return;
  const on = progSelEl.value === 'rotate';
  keyChoicesEl.style.opacity = on ? '1' : '0.35';
  keyChoicesEl.style.pointerEvents = on ? 'auto' : 'none';
  keyChoicesEl.title = on ? '' : 'Only used in round-robin mode';
}
if(progSelEl) progSelEl.addEventListener('change', syncKeyChoices);
syncKeyChoices();

document.getElementById('btnMic').addEventListener('click', ()=>startGame(true));
document.getElementById('btnKb').addEventListener('click', ()=>startGame(false));
document.getElementById('restartBtn').addEventListener('click', ()=>location.reload());

// initial
buildPiano();
requestAnimationFrame(loop);
