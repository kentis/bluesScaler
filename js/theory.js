// ---------- Music theory (key-agnostic) ----------
const NOTE_TO_PC = {
  C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11
};
const PC_TO_NAME = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const PC_TO_FLAT = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];

// a dominant blues chord's root pitch class, e.g. 'Bb7' -> 10
function chordRootPc(chord){
  const m = chord.match(/^([A-G][#b]?)/);
  return m ? (NOTE_TO_PC[m[1]] ?? 0) : 0;
}
// minor blues scale pitch classes for any dominant chord: 1 b3 4 b5 5 b7
function bluesPcs(chord){
  const r = chordRootPc(chord);
  return [0,3,5,6,7,10].map(x => (r + x) % 12);
}
function chordRootMidi(chord){ return 60 + chordRootPc(chord); } // root in octave 4
function chordToneMidis(chord){
  const r = chordRootMidi(chord);
  return [0,4,7,10].map(x => r + x);
}
function noteToDegree(midi, chord){
  return bluesPcs(chord).indexOf(((midi%12)+12)%12); // -1 if not in the scale
}

// Keys are ordered around the circle of fourths, so moving through the list is
// a smooth, musical key change: C -> F -> Bb -> Eb -> Ab -> Db -> F# -> B -> E -> A -> D -> G -> C
const BLUES_KEYS = [
  { name:'C',  flats:true  },
  { name:'F',  flats:true  },
  { name:'Bb', flats:true  },
  { name:'Eb', flats:true  },
  { name:'Ab', flats:true  },
  { name:'Db', flats:true  },
  { name:'F#', flats:false },
  { name:'B',  flats:false },
  { name:'E',  flats:false },
  { name:'A',  flats:false },
  { name:'D',  flats:false },
  { name:'G',  flats:false },
];
function pcName(pc, flats){
  pc = ((pc%12)+12)%12;
  return (flats ? PC_TO_FLAT : PC_TO_NAME)[pc];
}
function makeBluesProgression(key){
  const root = NOTE_TO_PC[key.name];
  const I  = pcName(root,   key.flats)+'7';
  const IV = pcName(root+5, key.flats)+'7';
  const V  = pcName(root+7, key.flats)+'7';
  return { name:key.name, flats:key.flats, chords:[I,I,I,I,IV,IV,I,I,V,IV,I,V] };
}
// configurable 12-bar blues progressions (round-robin rotated every 12,000 distance)
const PROGRESSIONS = BLUES_KEYS.map(makeBluesProgression);
const PROG_ROTATE_DISTANCE = 12000; // schedule the next key after this much distance
function currentProg(){ return (PROGRESSIONS[state.progIndex] || PROGRESSIONS[0]).chords; }
function currentKeyObj(){ return PROGRESSIONS[state.progIndex] || PROGRESSIONS[0]; }
function currentKeyRootPc(){ return chordRootPc(currentKeyObj().name); }

// licks as scale-degree sequences — short, easy motifs (repeats allowed)
// 0=root, 1=b3, 2=4, 3=b5, 4=5, 5=b7
const LICKS = [
  [0,2,2,0],[0,1,0],[0,2,0],[3,2,0],[0,0,2],[2,2,0],[0,2],[0,0],
];
// per-pitch-class cooldown so spamming one note stops adding speed
const NOTE_COOLDOWN = 0.85; // seconds
const LICK_COOLDOWN = 1.0;  // seconds (shorter so licks can be repeated)
