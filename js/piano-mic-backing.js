// ---------- Piano layout ----------
function isBlack(midi){ return [1,3,6,8,10].includes(midi%12); }
let pianoKeys=[]; // {midi, x, w, black}
function buildPiano(){
  pianoKeys=[];
  const minM=60, maxM=83;
  const whites=[]; for(let m=minM;m<=maxM;m++) if(!isBlack(m)) whites.push(m);
  const pianoW = Math.min(W*0.9, 900);
  const whiteW = pianoW/whites.length;
  const startX = (W-pianoW)/2;
  const blackW = whiteW*0.6;
  // whites
  whites.forEach((m,i)=>{
    pianoKeys.push({midi:m, x:startX+i*whiteW, w:whiteW, h:90, black:false});
  });
  // blacks
  for(let m=minM;m<=maxM;m++){
    if(isBlack(m)){
      // find lower white index
      let lowerWhite = m-1; while(isBlack(lowerWhite)) lowerWhite--;
      const idx = whites.indexOf(lowerWhite);
      const x = startX + (idx+1)*whiteW - blackW/2;
      pianoKeys.push({midi:m, x, w:blackW, h:56, black:true});
    }
  }
}
function keyRect(midi){
  return pianoKeys.find(k=>k.midi===midi) || null;
}

// ---------- Pitch detection (mic) ----------
let micStream=null, analyser=null, micData=null;
async function startMic(){
  try {
    micStream = await navigator.mediaDevices.getUserMedia({audio:true});
    initAudio();
    const src = audioCtx.createMediaStreamSource(micStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.1;
    src.connect(analyser);
    micData = new Float32Array(analyser.fftSize);
    state.micMode = true;
    return true;
  } catch(e){
    alert('Microphone access denied or unavailable: '+e.message);
    state.micMode=false;
    return false;
  }
}
function freqToMidi(f){ return 12*Math.log2(f/440)+69; }
function autoCorrelate(buf, sr){
  let rms=0; for(let i=0;i<buf.length;i++) rms+=buf[i]*buf[i]; rms=Math.sqrt(rms/buf.length);
  if(rms<0.012) return -1;
  let r1=0,r2=buf.length-1; const th=0.2;
  for(let i=0;i<buf.length/2;i++){ if(Math.abs(buf[i])<th){ r1=i; break;} }
  for(let i=1;i<buf.length/2;i++){ if(Math.abs(buf[buf.length-i])<th){ r2=buf.length-i; break;} }
  const b2=buf.slice(r1,r2); const size=b2.length;
  const c=new Array(size).fill(0);
  for(let i=0;i<size;i++) for(let j=0;j<size-i;j++) c[i]+=b2[j]*b2[j+i];
  let d=0; while(d<size-1 && c[d]>c[d+1]) d++;
  let maxv=-1,maxp=-1;
  for(let i=d;i<size;i++){ if(c[i]>maxv){ maxv=c[i]; maxp=i;} }
  if(maxp<=0) return -1;
  let T0=maxp;
  if(T0>0 && T0<size-1){
    const x1=c[T0-1],x2=c[T0],x3=c[T0+1];
    const a=(x1+x3-2*x2)/2; const b=(x3-x1)/2;
    if(a!==0) T0=T0-b/(2*a);
  }
  if(T0<=0) return -1;
  const freq=sr/T0;
  if(freq<60 || freq>1400) return -1;
  return freq;
}
function micTick(){
  if(!analyser) return;
  if(!state.running && !state.gameOver) return;
  if(state.gameOver && !state.micMode) return;
  analyser.getFloatTimeDomainData(micData);
  const freq = autoCorrelate(micData, audioCtx.sampleRate);
  const now = performance.now()/1000;
  let midi = null;
  if(freq>0){
    midi = Math.round(freqToMidi(freq));
    // clamp to our range
    if(midi<48 || midi>84) midi=null;
  }
  // update detectedMidi with smoothing
  if(midi===state.detectedMidi){ state.detectedFrames++; }
  else { state.detectedMidi=midi; state.detectedFrames=1; }
  // silence handling
  if(midi===null){ state.silenceTime += 0.03; if(state.silenceTime>0.12) state.lastRegisteredMidi=null; }
  else state.silenceTime=0;

  const detEl=document.getElementById('detected');
  if(midi!==null){
    detEl.textContent = 'Detected: '+midiToName(midi, currentKeyObj().flats)+(noteToDegree(midi,state.currentChord)!==-1?'  ✓':'  ✗');
    detEl.style.color = noteToDegree(midi,state.currentChord)!==-1?'#7f7':'#f77';
  } else {
    detEl.textContent = 'Listening…';
    detEl.style.color='#aaa';
  }

  // onset registration
  if(midi!==null && state.detectedFrames>=4 && midi!==state.lastRegisteredMidi && (now-state.lastRegisteredTime)>0.09){
    state.lastRegisteredMidi=midi;
    state.lastRegisteredTime=now;
    handleNote(midi,'mic');
  }
  micTickTimer = setTimeout(micTick, 30);
}

// ---------- Backing band patterns ----------
function onBeat(beat){
  if(!audioCtx) return;
  const chord = state.currentChord;
  const root = chordRootMidi(chord);
  const type = state.backingType;
  if(type==='off'){ return; }
  if(type==='chords'){
    if(beat===0) playBass(root-12, 0.5, 0.10);
    if(beat===1 || beat===3) stabChord(chord, 0.18, 0.05);
  } else if(type==='boogie'){
    if(beat===1 || beat===3) stabChord(chord, 0.15, 0.05);
  } else { // full band
    if(beat===0 || beat===2) playBass(root-12 + (beat===2?7:0), 0.34, 0.13);
    if(beat===1 || beat===3){ playSnare(0.05); stabChord(chord, 0.14, 0.05); }
  }
  // snare pickup on the last bar before a scheduled key change
  if(state.pendingProg != null && state.currentBar === 11 && beat === 3){
    setTimeout(()=>playSnare(0.045), 0);
    setTimeout(()=>playSnare(0.050), 90);
    setTimeout(()=>playSnare(0.055), 180);
  }
}
function onEighth(e){
  if(!audioCtx) return;
  const chord = state.currentChord;
  const root = chordRootMidi(chord);
  const type = state.backingType;
  if(type==='boogie'){
    const pat = [0,4,7,9,10,9,7,4];
    playBass(root-12 + pat[e%8], 0.16, 0.11);
    playHat(0.02);
  } else if(type==='full'){
    playHat(0.024);
  } else if(type==='chords'){
    if(e%2===1) playHat(0.014);
  }
}
