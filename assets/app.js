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
    state.screen = id.replace('s-', '');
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

    if (phoneLive && performance.now() - lastRx > 900) {
      phoneLive = false; Motion.reset();
      $('#motionBar').style.width = '0%';
      $('#motionTxt').textContent = lastRx ? '📱 手机断开' : '📱 已连上，等手机数据';
    }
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

  // ---------- 手机体感 ----------
  let lastRx = 0, phoneLive = false, sensorsOn = false, lastTx = 0;
  const filt = { lp: null };

  function meter(bar, txt, v, tilt) {
    bar.style.width = Math.round(Math.min(1, v) * 100) + '%';
    bar.parentElement.classList.toggle('hot', v > 0.45);
    txt.textContent = v > 0.02 ? `体感 ${Math.round(v * 100)}%${tilt == null ? '' : ` · 倾斜 ${tilt}°`}` : '安静';
  }

  const phoneState = (s, on) => {
    const el = $('#phoneState');
    el.textContent = s;
    el.classList.toggle('on', !!on);
  };

  // 电脑侧：手机传来的强度够猛就当成一次击打
  Link.onData = d => {
    lastRx = performance.now();
    phoneLive = true;
    if (Motion.push(d.i, lastRx / 1000)) Rhythm.tap();
    meter($('#motionBar'), $('#motionTxt'), Motion.v, d.a);
  };

  $('#btnPair').onclick = async () => {
    $('#pairBox').classList.add('on');
    if (Link.code) { $('#pairCodeTxt').textContent = Link.code; return; }
    Link.onState = s => {
      phoneLive = s === '已连接';
      $('#pairState').textContent = s;
      $('#motionTxt').textContent = phoneLive ? '📱 手机已连接' : '📱 未连接手机';
      if (!phoneLive) { $('#phoneCam').classList.remove('on'); $('#phoneCam').srcObject = null; }
    };
    $('#pairState').textContent = '正在申请房间号…';
    try {
      $('#pairCodeTxt').textContent = await Link.host();
      $('#pairState').textContent = '等手机连进来';
    } catch (e) { $('#pairState').textContent = e.message; }
  };
  $('#btnPairClose').onclick = () => $('#pairBox').classList.remove('on');

  // 电脑侧：手机摄像头的画面开个小窗看自己动作
  Link.onStream = s => {
    $('#phoneCam').srcObject = s;
    $('#phoneCam').classList.add('on');
  };

  // 手机侧：连上之后开陀螺仪，把强度和倾角发回去
  async function startSensors() {
    if (!('DeviceMotionEvent' in window)) return phoneState('这台设备没有陀螺仪，点下面的条代替', true);
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      try { if (await DeviceMotionEvent.requestPermission() !== 'granted') throw 0; }
      catch { return phoneState('没给运动权限，点下面的条代替', true); }
    }
    window.addEventListener('devicemotion', e => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const i = Motion.filter(filt, Math.hypot(a.x || 0, a.y || 0, a.z || 0));
      const tilt = Motion.tilt(a);
      meter($('#phoneBar'), $('#phoneTxt'), i, tilt);
      const now = performance.now();
      if (now - lastTx < 35) return;   // ~28Hz 够判定窗口用，也省电
      lastTx = now;
      Link.send({ i, a: tilt });
    });
    phoneState('陀螺仪已开 · 晃一下试试', true);
  }

  $('#btnPhone').onclick = () => show('s-phone');
  $('#btnPhoneBack').onclick = quit;

  $('#btnConnect').onclick = async () => {
    const code = $('#pairCode').value.replace(/\D/g, '');
    if (code.length !== 4) return phoneState('要 4 位数字');
    phoneState('连接中…');
    Link.onState = s => {
      phoneState(s, s === '已连接');
      if (s === '已连接' && !sensorsOn) { sensorsOn = true; startSensors(); }
    };
    try { await Link.join(code); } catch (e) { phoneState(e.message); }
  };

  // 摄像头：只把手机的画面推给电脑，角度识别以后再说
  let camStream = null;
  $('#btnCam').onclick = async () => {
    if (camStream) {
      camStream.getTracks().forEach(t => t.stop());
      camStream = null;
      $('#btnCam').textContent = '📷 开摄像头';
      return phoneState('摄像头已关');
    }
    if (!Link.code) return phoneState('先连上电脑再开摄像头');
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      Link.call(camStream);
      $('#btnCam').textContent = '📷 关摄像头';
      phoneState('摄像头已开 · 电脑右上角能看到', true);
    } catch (e) {
      camStream = null;
      phoneState(e.name === 'NotAllowedError' ? '摄像头被拒绝' : '打不开摄像头：' + e.name);
    }
  };

  // 没有陀螺仪（或没给权限）也能当手柄玩。pointerdown 优先，click 兜底，150ms 内不重复发。
  let lastHit = 0;
  const sendHit = () => {
    const now = performance.now();
    if (now - lastHit < 150) return;
    lastHit = now;
    Link.send({ i: 1, a: 0 });
    phoneState('已发送一次击打', true);
  };
  $('#phoneTap').addEventListener('pointerdown', sendHit);
  $('#phoneTap').addEventListener('click', sendHit);

  $('#btnMute').onclick = () => {
    Rhythm.setMuted(!Rhythm.muted);
    $('#btnMute').textContent = Rhythm.muted ? '🔇' : '🔊';
  };

  renderScenes();
  renderList();
})();
