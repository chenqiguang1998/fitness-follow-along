(() => {
  const $ = s => document.querySelector(s);
  const state = { screen: 'home', scene: 'home', ex: null, raf: 0, noteEls: [], paused: false };

  // 关键帧合成 + 时长预算，插值和 IK 都由 rig.js 负责
  EXERCISES.forEach(ex => {
    ex.frames = Rig.buildFrames(ex);
    ex.dur = ex.reps * ex.bpr * 60 / ex.bpm;
  });

  // ---------- 首页 ----------
  function renderScenes() {
    $('#scenes').innerHTML = SCENES.map(s =>
      `<button class="scene${s.id === state.scene ? ' on' : ''}" data-s="${s.id}"><i>${s.icon}</i><b>${s.name}</b></button>`
    ).join('');
  }

  function renderList() {
    const sc = SCENES.find(s => s.id === state.scene);
    $('#sceneTitle').textContent = sc.name;
    $('#sceneHint').textContent = sc.hint;
    $('#exList').innerHTML = EXERCISES.filter(e => e.scene.includes(state.scene)).map(ex => `
      <button class="ex" data-ex="${ex.id}">
        <div class="ex-top"><span class="ex-name">${ex.name}</span><span class="ex-badge">${Math.round(ex.dur)}s</span></div>
        <div class="ex-tags">${ex.muscles.p.map(m => `<span class="tag p">${MUSCLES[m]}</span>`).join('')}
          ${ex.muscles.s.map(m => `<span class="tag">${MUSCLES[m]}</span>`).join('')}</div>
        <div class="ex-meta"><span>${ex.reps} 组 × ${ex.bpr} 拍</span><span>${ex.bpm} BPM</span></div>
      </button>`).join('');
  }

  function show(id) {
    state.screen = id === 's-home' ? 'home' : id === 's-train' ? 'train' : 'result';
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    window.scrollTo(0, 0);
  }

  // ---------- 训练 ----------
  function start(ex) {
    state.ex = ex;
    Rhythm.prep(ex);
    Rhythm.onJudge = onJudge;
    Rhythm.onFinish = finish;
    state.paused = false;
    $('#btnPause').textContent = '⏸';
    $('#exName').textContent = ex.name;
    $('#exMeta').textContent = `${ex.bpm} BPM · ${ex.reps} 组 · ${Math.round(ex.dur)} 秒`;
    Rig.setup($('#rigSvg'));
    Rig.setProp(ex.prop);
    BodyMap.setup($('#mapSvg'));
    BodyMap.highlight($('#mapSvg'), ex.muscles.p, ex.muscles.s);
    $('#legend').innerHTML =
      ex.muscles.p.map(m => `<span class="lg"><s></s>${MUSCLES[m]}</span>`).join('') +
      ex.muscles.s.map(m => `<span class="lg sub"><s></s>${MUSCLES[m]}</span>`).join('');
    $('#cues').innerHTML = ex.cues.map(c => `<li>${c}</li>`).join('');
    $('#judge').className = 'judge';

    const track = $('#laneTrack');
    track.innerHTML = '';
    state.noteEls = Rhythm.notes.map(() => {
      const d = document.createElement('div');
      d.className = 'note';
      track.appendChild(d);
      return d;
    });

    show('s-train');
    Rhythm.start();
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(step);
  }

  function step() {
    if (state.screen !== 'train') return;
    Rhythm.tick();
    draw();
    state.raf = requestAnimationFrame(step);
  }

  function draw() {
    const ex = state.ex, t = Rhythm.now(), spb = Rhythm.spb;
    const beat = t / spb;
    const rep = Math.floor(beat / ex.bpr);
    const u = Math.min(1, Math.max(0, beat - rep * ex.bpr) / ex.bpr);
    const v = Rig.sample(ex.frames, u, ex.alt && Math.abs(rep % 2) === 1);
    const nearest = Math.round(beat) * spb;
    const pulse = t < 0 ? 0 : Math.max(0, 1 - Math.abs(t - nearest) / 0.16);
    Rig.render(v, { pulse });

    const h = $('#laneTrack').clientHeight || 1;
    const hitY = h * 0.74, LEAD = 2.4;
    for (let i = 0; i < Rhythm.notes.length; i++) {
      const n = Rhythm.notes[i], elN = state.noteEls[i];
      if (!elN) continue;
      const p = (n.t - t) / LEAD;
      if (n.hit || p > 1.12 || p < -0.4) { elN.style.display = 'none'; continue; }
      elN.style.display = 'grid';
      elN.style.opacity = p > 1 ? '0' : '1';
      elN.style.transform = `translateY(${(hitY * (1 - p) - 13).toFixed(1)}px)`;
    }

    const s = Rhythm.stats();
    $('#hudScore').textContent = Rhythm.score;
    $('#hudCombo').textContent = Rhythm.combo;
    $('#hudAcc').textContent = Math.round(s.acc) + '%';
    $('#hudTime').textContent = Math.max(0, Math.ceil(ex.reps * ex.bpr * spb - t)) + 's';
    $('#repLabel').textContent = `${Math.min(ex.reps, Math.max(1, rep + 1))} / ${ex.reps}`;
    $('#phaseLabel').textContent = t < 0 ? '准备' : ex.phase[u < 0.5 ? 0 : 1];

    const cd = $('#countdown');
    if (t < -0.15) { cd.textContent = Math.ceil(-t); cd.classList.add('show'); }
    else if (t < 0.45) { cd.textContent = 'GO'; cd.classList.add('show'); }
    else if (cd.classList.contains('show')) cd.classList.remove('show');
  }

  function onJudge(kind) {
    const j = $('#judge');
    j.textContent = { perfect: 'PERFECT', great: 'GREAT', good: 'GOOD', miss: 'MISS' }[kind];
    j.className = 'judge ' + kind;
    void j.offsetWidth;
    j.classList.add('pop');
  }

  function finish() {
    const s = Rhythm.stats(), ex = state.ex;
    $('#rank').textContent = s.rank;
    $('#rankSub').textContent = s.rank === 'S' ? '完美跟练' : s.rank === 'D' ? '再跟一遍会好很多' : '完成';
    $('#statRow').innerHTML = [
      ['分数', s.score], ['准确', Math.round(s.acc) + '%'],
      ['最高连击', s.maxCombo], ['Perfect', s.perfect]
    ].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
    BodyMap.setup($('#resultMap'));
    BodyMap.highlight($('#resultMap'), ex.muscles.p, ex.muscles.s);
    $('#resultTags').innerHTML =
      ex.muscles.p.map(m => `<span class="tag p">${MUSCLES[m]}</span>`).join('') +
      ex.muscles.s.map(m => `<span class="tag">${MUSCLES[m]}</span>`).join('');
    show('s-result');
  }

  function quit() {
    Rhythm.stop();
    cancelAnimationFrame(state.raf);
    show('s-home');
  }

  function togglePause() {
    if (state.screen !== 'train') return;
    state.paused = !state.paused;
    if (state.paused) { Rhythm.pause(); $('#btnPause').textContent = '▶'; }
    else { Rhythm.resume(); $('#btnPause').textContent = '⏸'; }
  }

  // ---------- 交互 ----------
  $('#scenes').addEventListener('click', e => {
    const b = e.target.closest('[data-s]');
    if (!b) return;
    state.scene = b.dataset.s;
    renderScenes(); renderList();
  });
  $('#exList').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]');
    if (!b) return;
    start(EXERCISES.find(x => x.id === b.dataset.ex));
  });
  $('#btnQuit').addEventListener('click', quit);
  $('#btnPause').addEventListener('click', togglePause);
  $('#btnAgain').addEventListener('click', () => start(state.ex));
  $('#btnBack').addEventListener('click', quit);
  ['#tapzone', '#lane'].forEach(sel => {
    $(sel).addEventListener('pointerdown', e => { e.preventDefault(); Rhythm.tap(); });
  });
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); Rhythm.tap(); }
    if (e.code === 'Escape') quit();
    if (e.code === 'KeyP') togglePause();
  });

  renderScenes();
  renderList();
})();
