// 手机↔电脑：PeerJS 公网 P2P，4 位房间码配对。CDN 是唯一外部依赖，加载失败直接报错，不静默降级。
const Link = (() => {
  const PREFIX = 'fitplay-', CDN = 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';
  const L = { peer: null, conn: null, code: '', onData: null, onState: null, onStream: null };
  const state = s => L.onState && L.onState(s);

  function load() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = CDN;
      s.onload = ok;
      s.onerror = () => no(new Error('PeerJS 加载失败（需要联网）'));
      document.head.appendChild(s);
    });
  }

  function open(id) {
    return new Promise((ok, no) => {
      const p = new Peer(id);
      p.on('open', () => ok(p));
      p.on('error', no);
    });
  }

  function bind(c) {
    c.on('open', () => state('已连接'));
    c.on('data', d => L.onData && L.onData(d));
    c.on('close', () => { L.conn = null; state('手机断开了'); });
    c.on('error', () => { L.conn = null; state('连接出错'); });
  }

  // 电脑/平板侧：要一个没被占用的 4 位码，等手机连进来
  L.host = async () => {
    await load();
    for (let i = 0; i < 8; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      try { L.peer = await open(PREFIX + code); } catch { continue; }
      L.code = code;
      L.peer.on('connection', c => { L.conn = c; bind(c); });
      L.peer.on('call', c => { c.answer(); c.on('stream', s => L.onStream && L.onStream(s)); });
      L.peer.on('error', e => state(e.type === 'peer-unavailable' ? '手机没上线' : '网络出错'));
      return code;
    }
    throw new Error('没拿到房间号，稍后再点一次');
  };

  // 手机侧：只连不接，配对码来自电脑屏幕
  L.join = async code => {
    await load();
    L.peer = await open();
    L.code = code;
    L.conn = L.peer.connect(PREFIX + code);
    bind(L.conn);
  };

  // 手机侧：把摄像头流推给电脑（电脑只收不发）
  L.call = stream => {
    if (!L.peer || !L.code) throw new Error('先连上电脑再开摄像头');
    return L.peer.call(PREFIX + L.code, stream);
  };

  L.send = o => { if (L.conn) L.conn.send(o); };
  return L;
})();
