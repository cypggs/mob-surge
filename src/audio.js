// WebAudio 全合成音效：无外部音频文件
export class GameAudio {
  constructor() { this.ctx = null; this.muted = false; this.combo = 0; this.lastPop = 0; this.bgmTimer = null; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 0.3, freq = 800, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  pop() { // 发射小兵：连击音高爬升
    const now = performance.now();
    this.combo = now - this.lastPop < 400 ? Math.min(this.combo + 1, 24) : 0;
    this.lastPop = now;
    this.tone(420 + this.combo * 28, 0.09, 'triangle', 0.07, 700 + this.combo * 40);
  }
  gate(mult) {
    const base = mult >= 100 ? 520 : mult > 1 ? 440 : 380;
    [0, 4, 7, 12].forEach((s, i) => this.tone(base * Math.pow(2, s / 12), 0.16, 'triangle', 0.12, null, i * 0.045));
    if (mult >= 3) this.noise(0.25, 0.08, 4000);
  }
  clash() { this.noise(0.06, 0.05, 1800); }
  thud() { this.tone(90, 0.18, 'sine', 0.35, 40); this.noise(0.15, 0.15, 400); }
  explosion() { this.noise(0.7, 0.5, 900); this.tone(120, 0.6, 'sawtooth', 0.18, 30); }
  roar() {
    this.tone(85, 1.1, 'sawtooth', 0.28, 55);
    this.tone(128, 1.1, 'square', 0.12, 70, 0.05);
    this.noise(1.0, 0.18, 600);
  }
  hurt() { this.tone(220, 0.12, 'square', 0.08, 140); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.16, null, i * 0.11)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.16, null, i * 0.16)); }
  startBgm() {
    if (this.bgmTimer || !this.ensure()) return;
    const bass = [110, 110, 131, 98, 110, 110, 165, 147];
    let step = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted) return;
      const i = step++ % 16;
      if (i % 2 === 0) this.tone(bass[(i / 2) | 0], 0.22, 'triangle', 0.055);
      if (i % 4 === 2) this.noise(0.04, 0.02, 6000);
    }, 190);
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
