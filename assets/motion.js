// 手机体感：手机侧把加速度滤成 0..1 强度，电脑侧用 push() 判"晃了一下"。
// 纯数值、不碰 DOM，所以自检脚本能直接测。
const Motion = (() => {
  const D = { v: 0, hot: false, last: -1e9 };

  // 去重力高通：lp 慢跟随重力分量，差值就是运动有多猛
  D.filter = (st, mag) => {
    st.lp = st.lp == null ? mag : st.lp + (mag - st.lp) * 0.12;
    return Math.min(1, Math.abs(mag - st.lp) / 12);
  };

  // 上升沿触发：晃到阈值才算，两次至少隔 220ms。
  // 0.5 秒没再触发就当作已回落——点按模式根本没有"低值"帧，否则之后再点就永远触发不了。
  D.push = (i, t) => {
    D.v = D.v * 0.6 + i * 0.4;
    if (i < 0.18 || t - D.last > 0.5) D.hot = false;
    if (i > 0.45 && !D.hot && t - D.last > 0.22) { D.hot = true; D.last = t; return true; }
    return false;
  };

  // 倾角：重力方向与手机 z 轴夹角，竖着拿约 0°，平放约 90°
  D.tilt = a => Math.round(Math.acos(Math.max(-1, Math.min(1, a.z / (Math.hypot(a.x, a.y, a.z) || 1)))) * 180 / Math.PI);

  D.reset = () => { D.v = 0; D.hot = false; D.last = -1e9; };
  return D;
})();
