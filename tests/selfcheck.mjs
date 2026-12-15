// 纯 assert 自检：FK/IK 几何、动作库引用完整性、节拍与判定。
// 跑法：node tests/selfcheck.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const ctx = vm.createContext({ window: {}, performance, console, setInterval: () => 0, clearInterval: () => {} });
for (const f of ['data.js', 'rig.js', 'bodymap.js', 'motion.js', 'rhythm.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'assets', f), 'utf8'), ctx, { filename: f });
}
const load = expr => vm.runInContext(expr, ctx);
const { EXERCISES, SCENES, MUSCLES } = load('({ EXERCISES, SCENES, MUSCLES })');
const Rig = load('Rig'), Rhythm = load('Rhythm'), BodyMap = load('BodyMap'), Motion = load('Motion');
const REGIONS = Object.keys(BodyMap.REGIONS);

const framesOf = ex => Rig.buildFrames(ex);

const poseAt = (ex, u) => {
  const v = Rig.sample(ex.frames, u);
  return { v, ...Rig.chain([v[0], v[1]], v[2], v[3], [v[4], v[5]], [v[8], v[9], v[10]]) };
};

// 1. 引用完整性
const sceneIds = new Set(SCENES.map(s => s.id));
for (const ex of EXERCISES) {
  assert.ok(ex.scene.length > 0, `${ex.id} 没有场景`);
  for (const s of ex.scene) assert.ok(sceneIds.has(s), `${ex.id} 场景 ${s} 不存在`);
  for (const m of [...ex.muscles.p, ...ex.muscles.s]) assert.ok(MUSCLES[m], `${ex.id} 肌群 ${m} 不存在`);
  for (const m of [...ex.muscles.p, ...ex.muscles.s]) assert.ok(REGIONS.includes(m), `${ex.id} 的 ${m} 在肌群图上没有对应区域，高亮会是空的`);
  assert.ok(ex.keys[0].at === 0 && ex.keys.at(-1).at === 1, `${ex.id} 关键帧必须首尾闭合到 0/1`);
}
for (const s of SCENES) {
  assert.ok(EXERCISES.some(e => e.scene.includes(s.id)), `场景 ${s.id} 没有动作`);
}

// 2. 全周期几何：关节不出画面，且总是有支撑（脚落地或身体躺在床/垫上）
for (const ex of EXERCISES) {
  ex.frames = framesOf(ex);
  for (let i = 0; i <= 32; i++) {
    const p = poseAt(ex, i / 32);
    const v = p.v;
    const far = Rig.chain([v[0] + 8, v[1]], v[2], v[3], [v[6], v[7]], [v[11], v[12], v[13]]);
    for (const k of ['hip', 'sh', 'head', 'knee', 'ankle', 'toe', 'elbow', 'wrist']) {
      const [x, y] = p[k];
      assert.ok(x > -8 && x < 308, `${ex.id} ${k}.x=${x.toFixed(1)} 出界`);
      assert.ok(y > -8 && y < 288, `${ex.id} ${k}.y=${y.toFixed(1)} 出界`);
    }
    assert.ok(Math.min(p.ankle[1], far.ankle[1]) < 282 || p.hip[1] > 240,
      `${ex.id} 悬空了：脚踝 ${p.ankle[1].toFixed(1)} / 髋 ${p.hip[1].toFixed(1)}`);
  }
  // 有位移的动作必须真的动起来，别是静态图（近侧和远侧都要看）
  const sides = u => {
    const v = Rig.sample(ex.frames, u);
    return [Rig.chain([v[0], v[1]], v[2], v[3], [v[4], v[5]], [v[8], v[9], v[10]]),
            Rig.chain([v[0] + 8, v[1]], v[2], v[3], [v[6], v[7]], [v[11], v[12], v[13]])];
  };
  const a = sides(0), b = sides(1 / 4), c = sides(2 / 4);
  const span = Math.max(...[0, 1].flatMap(i => ['hip', 'sh', 'knee', 'ankle', 'toe', 'elbow', 'wrist']
    .map(k => Math.max(
      Math.hypot(a[i][k][0] - b[i][k][0], a[i][k][1] - b[i][k][1]),
      Math.hypot(a[i][k][0] - c[i][k][0], a[i][k][1] - c[i][k][1])))));
  assert.ok(span > 8, `${ex.id} 动作幅度只有 ${span.toFixed(1)}px，等于没动`);
}

// 3. IK：给了踝目标点就必须踩在那一点上
const squat = EXERCISES.find(e => e.id === 'squat');
const p0 = poseAt(squat, 0);
assert.ok(Math.hypot(p0.ankle[0] - 150, p0.ankle[1] - 270) < 0.5, '深蹲起始脚位未对齐目标点');
const dip = EXERCISES.find(e => e.id === 'dip');
assert.ok(Math.hypot(poseAt(dip, 0).wrist[0] - 138, poseAt(dip, 0).wrist[1] - 232) < 1.5, '臂屈伸手没放在沙发面上');

// 4. 节拍：音符数与位置
for (const ex of EXERCISES) {
  Rhythm.prep(ex);
  assert.equal(Rhythm.notes.length, ex.reps * ex.accents.length, `${ex.id} 音符数不对`);
  const spb = 60 / ex.bpm;
  for (const n of Rhythm.notes) {
    const beats = n.t / spb;
    assert.ok(Math.abs(beats - Math.round(beats)) < 1e-9, `${ex.id} 音符不在拍点上`);
    assert.ok(ex.accents.includes(Math.round(beats) % ex.bpr), `${ex.id} 音符落在非重拍`);
  }
}

// 5. 判定与计分
Rhythm.prep(EXERCISES[0]);
Rhythm.notes.forEach(n => Rhythm.judge(n, 'perfect'));
let s = Rhythm.stats();
assert.equal(s.acc, 100); assert.equal(s.rank, 'S'); assert.ok(s.maxCombo > 0 && s.score > 0);

Rhythm.prep(EXERCISES[0]);
Rhythm.notes.forEach(n => Rhythm.judge(n, 'miss'));
s = Rhythm.stats();
assert.equal(s.acc, 0); assert.equal(s.rank, 'D');

// 同一个音符不能被判定两次
Rhythm.prep(EXERCISES[0]);
Rhythm.judge(Rhythm.notes[0], 'perfect');
const before = Rhythm.counts.perfect;
Rhythm.notes.forEach(n => { if (!n.hit) Rhythm.judge(n, 'good'); });
assert.equal(Rhythm.counts.perfect, before);

// 6. 真打点：卡在拍点上敲 = PERFECT；敲在空档 = 不判定
const clockAt = sec => {
  Rhythm.running = true; Rhythm.paused = false; Rhythm.acc = 0; Rhythm.lead = 0;
  Rhythm.t0 = performance.now() / 1000 - sec;
};
Rhythm.prep(EXERCISES[0]); clockAt(0); Rhythm.tap();
assert.equal(Rhythm.counts.perfect, 1, '准点敲没判 PERFECT');
Rhythm.prep(EXERCISES[0]); clockAt(0.43); Rhythm.tap();   // 0.86s 的两拍之间，离两边都 >0.4s
assert.equal(Rhythm.counts.perfect + Rhythm.counts.great + Rhythm.counts.good + Rhythm.counts.miss, 0, '空档敲不该判定');

// 7. 手机体感：静止不该有强度，一记晃动要过阈值；触发要防抖
const st = {};
assert.ok(Motion.filter(st, 9.8) < 0.05, '静止时强度应接近 0');
assert.ok(Motion.filter(st, 18.8) > 0.5, '一记晃动应给出高强度');
assert.ok(Math.abs(Motion.tilt({ x: 0, y: 0, z: 9.8 })) < 1, '竖直拿走时倾角应约 0°');
assert.equal(Motion.tilt({ x: 9.8, y: 0, z: 0 }), 90, '平放时倾角应约 90°');
Motion.reset();
assert.equal(Motion.push(0.9, 0), true, '第一次晃动应算一次击打');
assert.equal(Motion.push(0.9, 0.1), false, '没回落时不该连续触发');
Motion.push(0.05, 0.12);
assert.equal(Motion.push(0.9, 0.15), false, '距上次只有 150ms，抖动不该再触发');
Motion.push(0.05, 0.3);
assert.equal(Motion.push(0.9, 0.4), true, '回落且够间隔后应再次触发');
assert.equal(Motion.push(0.9, 1.0), true, '点按模式没有低值帧，0.5 秒后也该能再次触发');

// 8. 没有 AudioContext / fetch 时（node 里就是这样）曲子必须安静地退回合成音，不抛错
Rhythm.prep(EXERCISES[0]);
assert.equal(Rhythm.music, null, '拿不到曲子时应直接走合成音');

console.log(`ok · ${EXERCISES.length} 个动作 / ${SCENES.length} 个场景 · 几何、节拍、判定、体感全部通过`);