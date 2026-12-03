// ---------- Game state ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W,H;
function resize(){ W=canvas.width=window.innerWidth; H=canvas.height=window.innerHeight; }
resize(); window.addEventListener('resize',resize);

const state = {
  running:false, gameOver:false, win:false,
  distance:0, speed:0, maxSpeed:540, baseSpeed:70, decay:24,
  health:100, maxHealth:100, curbTimer:0,
  combo:0, score:0,
  carX:0, carVX:0,
  obstacles:[], particles:[], floatTexts:[],
  pursuerGap:260,
  songStart:0, currentBar:0, currentChord:'C7',
  tempo:132, backingType:'full',
  progIndex:0, progRotation:true, distanceSegment:0, pendingProg:null, currentKey:'C',
  rotationKeys:PROGRESSIONS.map((_,i)=>i), // keys selected for round-robin
  barStart:0, barDuration:240/132, totalBars:0, round:1,
  lastBeatInBar:-1, lastEighthInBar:-1,
  lastChordBar:-1,
  recentNotes:[], // midi values
  recentDegrees:[], // scale degrees
  noteCooldowns:{}, // pitch class -> last credited time
  lastPc:null, streak:0, // consecutive same-note tracking for cooldown
  lickCooldown:0,
  practiceDegrees:[], practiceLickFlash:0, practiceLickIndex:-1,
  flash:0, flashColor:'#fff',
  chordFlash:0, chordFlashChord:'',
  shake:0,
  keysDown:{},
  steerBias:0,
  micMode:false,
  detectedMidi:null, detectedFrames:0, lastRegisteredMidi:null, lastRegisteredTime:0, silenceTime:0,
};
