// No audio assets: brief oscillator envelopes are synthesized after a gesture.
let context;
let muted = false;
export function unlockAudio() {
  if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
  if (context.state === 'suspended') context.resume();
}
export function toggleAudio() { muted = !muted; return muted; }
export function playSound(kind) {
  if (!context || muted) return;
  const notes = { chop: [170, 75, .09], stone: [620, 210, .12], berry: [520, 790, .1], eat: [330, 540, .13], build: [150, 400, .25], hit: [105, 45, .14], hurt: [85, 55, .2], dawn: [440, 880, .8], fire: [220, 140, .09] };
  const [start, end, duration] = notes[kind] || notes.chop;
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = kind === 'hurt' || kind === 'chop' ? 'triangle' : 'sine';
  tone.frequency.setValueAtTime(start, context.currentTime);
  tone.frequency.exponentialRampToValueAtTime(end, context.currentTime + duration);
  gain.gain.setValueAtTime(.045, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + duration);
  tone.connect(gain).connect(context.destination);
  tone.start(); tone.stop(context.currentTime + duration);
}
