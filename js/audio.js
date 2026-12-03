// ---------- Audio context & helpers ----------
let audioCtx = null;
function initAudio(){ if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume(); }

function playNote(midi, dur=0.22, type='triangle', gain=0.18){
  if(!audioCtx) return;
  const freq = 440*Math.pow(2,(midi-69)/12);
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type; osc.frequency.value = freq;
  osc.connect(g); g.connect(audioCtx.destination);
  const t = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(gain,t+0.008);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  osc.start(t); osc.stop(t+dur+0.05);
}
function playChord(midis, dur=1.8){
  if(!audioCtx) return;
  midis.forEach((m,i)=>{
    const freq=440*Math.pow(2,(m-69)/12);
    const osc=audioCtx.createOscillator();
    const g=audioCtx.createGain();
    osc.type='sine'; osc.frequency.value=freq;
    osc.connect(g); g.connect(audioCtx.destination);
    const t=audioCtx.currentTime;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(0.06,t+0.05);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    osc.start(t); osc.stop(t+dur+0.1);
  });
}
function playWrong(){ if(!audioCtx) return; const o=audioCtx.createOscillator(); const g=audioCtx.createGain(); o.type='square'; o.frequency.value=120; o.connect(g); g.connect(audioCtx.destination); const t=audioCtx.currentTime; g.gain.setValueAtTime(0.12,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.15); o.start(t); o.stop(t+0.2); }
function playLick(){ if(!audioCtx) return; [0,4,7,12].forEach((off,i)=>{ setTimeout(()=>playNote(72+off,0.12,'sawtooth',0.15), i*90); }); }

// ---- backing band instruments ----
function midiToFreq(m){ return 440*Math.pow(2,(m-69)/12); }
let noiseBuf=null;
function getNoise(){
  if(!noiseBuf){
    noiseBuf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate*0.5), audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  return noiseBuf;
}
function playBass(midi, dur=0.3, gain=0.14){
  if(!audioCtx) return;
  const o=audioCtx.createOscillator(), g=audioCtx.createGain(), f=audioCtx.createBiquadFilter();
  o.type='triangle'; o.frequency.value=midiToFreq(midi);
  f.type='lowpass'; f.frequency.value=650;
  o.connect(f); f.connect(g); g.connect(audioCtx.destination);
  const t=audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(gain,t+0.008);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.start(t); o.stop(t+dur+0.04);
}
function playHat(gain=0.022){
  if(!audioCtx) return;
  const src=audioCtx.createBufferSource(); src.buffer=getNoise();
  const f=audioCtx.createBiquadFilter(); f.type='highpass'; f.frequency.value=7500;
  const g=audioCtx.createGain();
  src.connect(f); f.connect(g); g.connect(audioCtx.destination);
  const t=audioCtx.currentTime;
  g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+0.05);
  src.start(t); src.stop(t+0.06);
}
function playSnare(gain=0.05){
  if(!audioCtx) return;
  const src=audioCtx.createBufferSource(); src.buffer=getNoise();
  const f=audioCtx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1800; f.Q.value=0.8;
  const g=audioCtx.createGain();
  src.connect(f); f.connect(g); g.connect(audioCtx.destination);
  const t=audioCtx.currentTime;
  g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+0.16);
  src.start(t); src.stop(t+0.17);
}
function stabChord(chord, dur=0.16, gain=0.055){
  if(!audioCtx) return;
  chordToneMidis(chord).forEach(m=>{
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type='square'; o.frequency.value=midiToFreq(m);
    o.connect(g); g.connect(audioCtx.destination);
    const t=audioCtx.currentTime;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(gain,t+0.01);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.start(t); o.stop(t+dur+0.03);
  });
}
