// 自绘人偶：侧视两段肢体 + 正向运动学，脚/手用两骨 IK 反解，所以脚不会在地上滑。
const Rig = (() => {
  const TORSO = 62, NECK = 12, HEADR = 13, UPPER = 34, FORE = 32, THIGH = 46, SHIN = 44;
  const GROUND = 270;
  const rad = d => d * Math.PI / 180;
  const dir = (a, L) => [Math.sin(rad(a)) * L, Math.cos(rad(a)) * L];
  const add = (p, d) => [p[0] + d[0], p[1] + d[1]];

  // 两骨 IK：返回 [近端角, 远端角]，角度约定 0=向下、90=向前(+x)、180=向上
  function ik2(H, A, L1, L2, bend) {
    let dx = A[0] - H[0], dy = A[1] - H[1];
    let d = Math.hypot(dx, dy) || 1e-6;
    const hi = L1 + L2 - 0.01, lo = Math.abs(L1 - L2) + 0.01;
    const c = Math.min(hi, Math.max(lo, d));
    dx *= c / d; dy *= c / d; d = c;
    const base = Math.atan2(dy, dx);
    const ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
    const off = Math.acos(Math.max(-1, Math.min(1, ca)));
    // y 轴朝下时 knee.x = H.x + L1*cos(theta)，取 cos 更大/更小的一侧
    const pick = (bend >= 0)
      ? (Math.cos(base + off) >= Math.cos(base - off) ? base + off : base - off)
      : (Math.cos(base + off) <= Math.cos(base - off) ? base + off : base - off);
    const K = [H[0] + L1 * Math.cos(pick), H[1] + L1 * Math.sin(pick)];
    const t2 = Math.atan2(A[1] - K[1], A[0] - K[0]);
    return [90 - pick * 180 / Math.PI, 90 - t2 * 180 / Math.PI];
  }

  // pose 允许混用"关节角"和"IK 目标点"。先在关键帧之间插值原始 pose，再跑 IK，
  // 这样髋部移动时脚依然钉在原地，不会跟着滑。
  function resolve(p) {
    const hip = p.hip.slice(), sh = add(hip, dir(p.torso, TORSO));
    const arm = s => !s ? [0, 0] : (s.hand ? ik2(sh, s.hand, UPPER, FORE, s.bend == null ? -1 : s.bend) : s.a.slice());
    const leg = s => !s ? [0, 0, 88] : (s.ankle
      ? ik2(hip, s.ankle, THIGH, SHIN, 1).concat([s.foot == null ? 88 : s.foot])
      : s.a.slice());
    const a = arm(p.arm), b = arm(p.armB), l = leg(p.leg), m = leg(p.legB);
    return [hip[0], hip[1], p.torso, p.head || 0, a[0], a[1], b[0], b[1], l[0], l[1], l[2], m[0], m[1], m[2]];
  }

  // 把 data.js 的 base + 关键帧合成为可直接插值的规范化 pose
  function buildFrames(ex) {
    const merge = (base, over) => {
      const o = { ...base };
      for (const k in over) {
        o[k] = ['arm', 'leg', 'armB', 'legB'].includes(k) ? { ...(base[k] || {}), ...over[k] } : over[k];
      }
      return o;
    };
    return ex.keys.map(k => {
      const p = merge(ex.base, k.pose);
      return {
        at: k.at,
        pose: {
          hip: p.hip, torso: p.torso, head: p.head || 0,
          arm: p.arm, armB: p.armB || p.arm, leg: p.leg, legB: p.legB || p.leg
        }
      };
    });
  }

  const ln = (a, b, k) => a + (b - a) * k;
  const lv = (a, b, k) => [ln(a[0], b[0], k), ln(a[1], b[1], k)];

  function lerpLimb(a, b, k) {
    if (a.a && b.a) return { a: [ln(a.a[0], b.a[0], k), ln(a.a[1], b.a[1], k), ln(a.a[2] || 0, b.a[2] || 0, k)] };
    if (a.ankle && b.ankle) return { ankle: lv(a.ankle, b.ankle, k), foot: ln(a.foot == null ? 88 : a.foot, b.foot == null ? 88 : b.foot, k) };
    if (a.hand && b.hand) return { hand: lv(a.hand, b.hand, k), bend: b.bend };
    return k < 0.5 ? a : b;
  }

  // u ∈ [0,1] 一次动作周期内的进度；缓入缓出，避免机器人式匀速
  function sample(frames, u, swap) {
    u = Math.min(1, Math.max(0, u));
    let i = 0;
    while (i < frames.length - 1 && frames[i + 1].at <= u) i++;
    const mid = k => {
      const A = frames[i].pose, B = (frames[i + 1] || frames[i]).pose;
      return {
        hip: lv(A.hip, B.hip, k), torso: ln(A.torso, B.torso, k), head: ln(A.head, B.head, k),
        arm: lerpLimb(A.arm, B.arm, k), armB: lerpLimb(A.armB, B.armB, k),
        leg: lerpLimb(A.leg, B.leg, k), legB: lerpLimb(A.legB, B.legB, k)
      };
    };
    const A = frames[i], B = frames[i + 1];
    let p;
    if (!B || A.at >= u) p = mid(0);
    else p = mid(0.5 - 0.5 * Math.cos(Math.PI * (u - A.at) / (B.at - A.at)));
    if (swap) {
      const t = p.arm; p.arm = p.armB; p.armB = t;
      const g = p.leg; p.leg = p.legB; p.legB = g;
    }
    return resolve(p);
  }

  const PROPS = {
    none: '',
    mat: '<rect x="52" y="268" width="196" height="7" rx="3.5"/>',
    chair: '<rect x="104" y="146" width="10" height="92" rx="4"/><rect x="112" y="226" width="86" height="10" rx="4"/>' +
           '<rect x="118" y="236" width="7" height="34" rx="3"/><rect x="186" y="236" width="7" height="34" rx="3"/>',
    bed: '<rect x="8" y="254" width="284" height="16" rx="5"/><rect x="8" y="196" width="13" height="60" rx="5"/>' +
         '<rect x="26" y="243" width="46" height="12" rx="6"/>',
    sofa: '<rect x="42" y="176" width="19" height="72" rx="7"/><rect x="42" y="212" width="24" height="18" rx="7"/>' +
          '<rect x="52" y="230" width="112" height="15" rx="5"/><rect x="60" y="245" width="7" height="25" rx="3"/>' +
          '<rect x="152" y="245" width="7" height="25" rx="3"/>',
    bar: '<rect x="266" y="34" width="6" height="236" rx="3"/><rect x="240" y="88" width="58" height="7" rx="3.5"/>',
    wall: '<rect x="250" y="12" width="44" height="258" rx="3"/><rect x="12" y="266" width="238" height="6" rx="3"/>'
  };

  let el = {};

  function setup(svg) {
    svg.innerHTML =
      `<defs><radialGradient id="rigGlow" cx="50%" cy="45%" r="60%">
         <stop offset="0%" stop-color="#7cf7c4" stop-opacity=".16"/>
         <stop offset="100%" stop-color="#7cf7c4" stop-opacity="0"/>
       </radialGradient></defs>
       <ellipse cx="150" cy="150" rx="140" ry="130" fill="url(#rigGlow)"/>
       <g id="prop" class="prop"></g>
       <line x1="16" y1="274" x2="284" y2="274" class="ground"/>
       <ellipse id="shadow" cx="150" cy="274" rx="46" ry="6" class="shadow"/>
       <g id="figure">
         <g class="far">
           <line id="fLegUp"/><line id="fLegLo"/><line id="fFoot"/>
           <line id="fArmUp"/><line id="fArmLo"/>
         </g>
         <line id="torso" class="torso"/>
         <circle id="head" r="${HEADR}"/>
         <g class="near">
           <line id="nLegUp"/><line id="nLegLo"/><line id="nFoot"/>
           <line id="nArmUp"/><line id="nArmLo"/>
         </g>
       </g>`;
    el = {
      root: svg, prop: svg.querySelector('#prop'), fig: svg.querySelector('#figure'),
      shadow: svg.querySelector('#shadow'),
      torso: svg.querySelector('#torso'), head: svg.querySelector('#head'),
      nLegUp: svg.querySelector('#nLegUp'), nLegLo: svg.querySelector('#nLegLo'), nFoot: svg.querySelector('#nFoot'),
      nArmUp: svg.querySelector('#nArmUp'), nArmLo: svg.querySelector('#nArmLo'),
      fLegUp: svg.querySelector('#fLegUp'), fLegLo: svg.querySelector('#fLegLo'), fFoot: svg.querySelector('#fFoot'),
      fArmUp: svg.querySelector('#fArmUp'), fArmLo: svg.querySelector('#fArmLo')
    };
  }

  function setProp(kind) {
    el.prop.innerHTML = PROPS[kind] || '';
  }

  const line = (node, a, b) => {
    node.setAttribute('x1', a[0].toFixed(1)); node.setAttribute('y1', a[1].toFixed(1));
    node.setAttribute('x2', b[0].toFixed(1)); node.setAttribute('y2', b[1].toFixed(1));
  };

  // 单侧骨架的正向运动学，render 和自检脚本共用同一份算法
  function chain(hip, torso, head, arm, leg) {
    const sh = add(hip, dir(torso, TORSO));
    const knee = add(hip, dir(leg[0], THIGH));
    const ankle = add(knee, dir(leg[1], SHIN));
    const elbow = add(sh, dir(arm[0], UPPER));
    return {
      hip, sh, knee, ankle,
      head: add(sh, dir(torso + head, NECK + HEADR)),
      toe: add(ankle, dir(leg[2], 16)),
      elbow, wrist: add(elbow, dir(arm[1], FORE))
    };
  }

  function render(v, opt = {}) {
    const shift = opt.farOffset == null ? 8 : opt.farOffset;
    const N = chain([v[0], v[1]], v[2], v[3], [v[4], v[5]], [v[8], v[9], v[10]]);
    const F = chain([v[0] + shift, v[1]], v[2], v[3], [v[6], v[7]], [v[11], v[12], v[13]]);

    line(el.torso, N.hip, N.sh);
    el.head.setAttribute('cx', N.head[0].toFixed(1));
    el.head.setAttribute('cy', N.head[1].toFixed(1));
    line(el.nLegUp, N.hip, N.knee); line(el.nLegLo, N.knee, N.ankle); line(el.nFoot, N.ankle, N.toe);
    line(el.fLegUp, F.hip, F.knee); line(el.fLegLo, F.knee, F.ankle); line(el.fFoot, F.ankle, F.toe);
    line(el.nArmUp, N.sh, N.elbow); line(el.nArmLo, N.elbow, N.wrist);
    line(el.fArmUp, F.sh, F.elbow); line(el.fArmLo, F.elbow, F.wrist);

    const low = Math.max(N.ankle[1], F.ankle[1]);
    el.shadow.setAttribute('cy', Math.min(GROUND + 3, low + 4).toFixed(1));
    el.shadow.setAttribute('rx', (52 - (GROUND - low) * 0.18).toFixed(1));
    if (opt.pulse != null) {
      const s = 1 + opt.pulse * 0.025;
      el.fig.setAttribute('transform', `translate(150 270) scale(${s.toFixed(3)}) translate(-150 -270)`);
    }
  }

  return { setup, render, sample, resolve, chain, buildFrames, ik2, setProp, TORSO, GROUND, dir, add };
})();
