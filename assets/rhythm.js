// 节拍引擎：CC BY 曲子打底 + WebAudio 合成鼓点兜底 + 判定 + 计分
const Rhythm = (() => {
  const WIN = { perfect: 0.09, great: 0.17, good: 0.26 };
  const PTS = { perfect: 100, great: 70, good: 40, miss: 0 };
  const perf = () => performance.now() / 1000;
  // 曲子：按动作 BPM 变速对齐，取不到（file:// 或断网）就整段退回合成音
  const TRACK = { src: 'assets/music/downtown-walk.mp3', bpm: 80 };
  // Am - F - C - G 的相对半音，配任何 BPM 都能用
  const CHORDS = [0, -4, 3, -2];
  const hz = n => 55 * Math.pow(2, n / 12);

  const R = {
    ctx: null, master: null, muted: false, seed: 0, notes: [], bpm: 80, bpr: 4, spb: 0.75, totalBeats: 0, accents: [0],
    t0: 0, acc: 0, paused: false, pausedAt: 0, running: false, nextBeat: 0, lead: 3,
    music: null, src: null, musicTried: false,
    counts: { perfect: 0, great: 0, good: 0, miss: 0 }, combo: 0, maxCombo: 0, score: 0,
    onJudge: null, onFinish: null, timer: null,

    prep(ex) {
      this.bpm = ex.bpm; this.bpr = ex.bpr; this.spb = 60 / ex.bpm;
      this.accents = ex.accents;
      // 每个动作换一个调，免得每个动作听起来一模一样
      this.seed = [...ex.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5 - 2;
      this.totalBeats = ex.reps * ex.bpr;
      this.notes = [];
      for (let r = 0; r < ex.reps; r++)
        for (const a of ex.accents) this.notes.push({ t: (r * ex.bpr + a) * this.spb, hit: null });
      this.counts = { perfect: 0, great: 0, good: 0, miss: 0 };
      this.combo = this.maxCombo = this.score = 0;
      this.running = false; this.paused = false; this.nextBeat = 0;
      this.stopMusic();
      this.loadMusic();
    },

    audio() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);
      }
      if (!this.paused && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },

    setMuted(m) {
      this.muted = m;
      if (this.audio() && this.master) this.master.gain.value = m ? 0 : 0.9;
    },

    // 曲子只下一次，解码后常驻内存
    loadMusic() {
      const c = this.audio();
      if (!c || this.music || this.musicTried || !window.fetch) return;
      this.musicTried = true;
      fetch(TRACK.src)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(b => c.decodeAudioData(b))
        .then(b => { this.music = b; })
        .catch(() => {}); // 拿不到（file:// 或断网）就一直是合成音
    },

    // 和鼓点共用一个时钟：now() 为 0 时缓冲正好回到开头
    playMusic(t) {
      const c = this.ctx, s = c.createBufferSource(), rate = this.bpm / TRACK.bpm;
      s.buffer = this.music; s.loop = true; s.playbackRate.value = rate;
      s.connect(this.master);
      if (t < 0) s.start(c.currentTime - t, 0);
      else s.start(c.currentTime, (t * rate) % this.music.duration);
      this.src = s;
    },

    stopMusic() {
      if (!this.src) return;
      try { this.src.stop(); } catch { /* 已经停了 */ }
      this.src = null;
    },

    start() {
      this.audio();
      this.t0 = perf(); this.acc = 0; this.paused = false; this.running = true;
      this.nextBeat = 0;
      clearInterval(this.timer);
      this.timer = setInterval(() => this.sched(), 40);
      this.sched();
    },

    now() { return perf() - this.t0 - this.acc - this.lead; },

    pause() {
      if (!this.running || this.paused) return;
      this.paused = true; this.pausedAt = perf();
      if (this.ctx) this.ctx.suspend();
    },
    resume() {
      if (!this.paused) return;
      this.acc += perf() - this.pausedAt;
      this.paused = false;
      if (this.ctx) this.ctx.resume();
      this.nextBeat = Math.max(0, Math.ceil((this.now() + 0.4) / this.spb));
    },
    stop() { this.running = false; clearInterval(this.timer); this.stopMusic(); if (this.ctx) this.ctx.suspend(); },

    sched() {
      if (!this.running || this.paused || !this.ctx) return;
      const t = this.now();
      if (this.music && !this.src && t > -0.15) this.playMusic(t);
      while (this.nextBeat * this.spb < t + 0.4 && this.nextBeat <= this.totalBeats) {
        const b = this.nextBeat++;
        const when = this.ctx.currentTime + Math.max(0, b * this.spb - t);
        const accent = this.accents.includes(b % this.bpr);
        if (accent) this.kick(when); else this.tick(when);
        // 有曲子时只留鼓点当节拍器，垫音和贝斯让位，免得糊成一团
        if (this.src) continue;
        const chord = CHORDS[Math.floor(b / this.bpr) % CHORDS.length] + this.seed;
        if (b % this.bpr === 0) { this.pad(when, chord); this.bass(when, chord); }
        else if (accent) this.bass(when, chord);
      }
    },

    kick(when) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(120, when);
      o.frequency.exponentialRampToValueAtTime(46, when + 0.16);
      g.gain.setValueAtTime(0.32, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
      o.connect(g).connect(this.master); o.start(when); o.stop(when + 0.24);
    },
    tick(when) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(1500, when);
      g.gain.setValueAtTime(0.045, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.04);
      o.connect(g).connect(this.master); o.start(when); o.stop(when + 0.05);
    },
    // 贝斯：小节起点和重拍各一次
    bass(when, n) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = hz(n);
      f.type = 'lowpass'; f.frequency.setValueAtTime(440, when); f.Q.value = 5;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.14, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, when + this.spb * 0.9);
      o.connect(f).connect(g).connect(this.master);
      o.start(when); o.stop(when + this.spb);
    },
    // 和弦垫：每小节三个音，起音慢、留满一小节
    pad(when, n) {
      const c = this.ctx, len = this.spb * this.bpr;
      for (const d of [0, 3, 7]) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.value = hz(n + d + 24);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.026, when + 0.25);
        g.gain.exponentialRampToValueAtTime(0.001, when + len);
        o.connect(g).connect(this.master);
        o.start(when); o.stop(when + len + 0.05);
      }
    },
    ding(kind) {
      const c = this.audio(); if (!c) return;
      const f = { perfect: 1320, great: 990, good: 740 }[kind] || 500;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      const w = c.currentTime;
      g.gain.setValueAtTime(0.16, w);
      g.gain.exponentialRampToValueAtTime(0.001, w + 0.16);
      o.connect(g).connect(this.master); o.start(w); o.stop(w + 0.18);
    },

    // 玩家敲一下：取最近的未判定音符
    tap() {
      if (!this.running || this.paused) return;
      const t = this.now();
      let best = null, bd = 1e9;
      for (const n of this.notes) {
        if (n.hit) continue;
        const d = Math.abs(n.t - t);
        if (d < bd) { bd = d; best = n; }
      }
      if (!best || bd > WIN.good) return;
      const kind = bd <= WIN.perfect ? 'perfect' : bd <= WIN.great ? 'great' : 'good';
      this.judge(best, kind);
    },

    judge(n, kind) {
      n.hit = kind;
      this.counts[kind]++;
      this.score += PTS[kind];
      if (kind === 'miss') { this.combo = 0; }
      else { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.ding(kind); }
      if (this.onJudge) this.onJudge(kind, this.combo);
    },

    // 漏掉的就判 miss，别让玩家白嫖
    tick() {
      if (!this.running || this.paused) return;
      const t = this.now();
      for (const n of this.notes) if (!n.hit && t > n.t + WIN.good) this.judge(n, 'miss');
      if (t > this.totalBeats * this.spb + 0.35) { this.running = false; clearInterval(this.timer); if (this.onFinish) this.onFinish(); }
    },

    stats() {
      const total = this.notes.length || 1;
      const hitN = this.counts.perfect + this.counts.great + this.counts.good + this.counts.miss;
      const acc = (this.counts.perfect * 100 + this.counts.great * 70 + this.counts.good * 40) / total;
      const rank = acc >= 95 ? 'S' : acc >= 88 ? 'A' : acc >= 78 ? 'B' : acc >= 65 ? 'C' : 'D';
      return { acc, rank, total, hitN, ...this.counts, maxCombo: this.maxCombo, score: this.score };
    }
  };
  return R;
})();
