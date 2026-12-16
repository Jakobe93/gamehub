// Online rooms over WebRTC (PeerJS). The host's device runs the game; others connect to it.
// Signalling uses the free public PeerJS server, game traffic goes device-to-device.
const PREFIX = 'gamenight-jk-v1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const ICE = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };

export function hostRoom({ onHello, onMessage, onLeave, onStatus, code: want }) {
  return new Promise((resolve, reject) => {
    let tries = 0;
    const attempt = () => {
      const code = (!tries && want) || newCode(); // reopen the same room code when resuming
      const peer = new window.Peer(PREFIX + code, { debug: 0, ...ICE });
      const conns = new Map(); // cid -> conn
      let opened = false;
      peer.on('open', () => {
        opened = true;
        resolve({
          code,
          send(cid, msg) { const c = conns.get(cid); if (c && c.open) c.send(msg); },
          broadcast(msg) { for (const c of conns.values()) if (c.open) c.send(msg); },
          kick(cid) { const c = conns.get(cid); conns.delete(cid); if (c) { c.send({ t: 'kicked' }); setTimeout(() => c.close(), 200); } },
          close() { peer.destroy(); }
        });
      });
      peer.on('connection', conn => {
        let cid = null;
        conn.on('data', msg => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.t === 'hello') {
            cid = String(msg.cid).slice(0, 40);
            const old = conns.get(cid); if (old && old !== conn) old.close();
            conns.set(cid, conn);
            const err = onHello(cid, String(msg.name || 'Player').slice(0, 16), msg.v);
            if (err) { conn.send({ t: 'denied', msg: err }); setTimeout(() => conn.close(), 300); conns.delete(cid); }
            return;
          }
          if (cid) onMessage(cid, msg);
        });
        conn.on('close', () => { if (cid && conns.get(cid) === conn) { conns.delete(cid); onLeave(cid); } });
      });
      peer.on('disconnected', () => { onStatus?.('reconnecting'); try { peer.reconnect(); } catch { } });
      peer.on('error', e => {
        if (e.type === 'unavailable-id' && !opened && tries++ < 5) { peer.destroy(); attempt(); return; }
        if (!opened) reject(new Error(e.type === 'network' || e.type === 'server-error' ? 'Couldn\'t reach the matchmaking server. Check your connection.' : e.message));
        else onStatus?.('error: ' + e.type);
      });
    };
    attempt();
  });
}

export function joinRoom(code, { cid, name, v, onMessage, onStatus }) {
  return new Promise((resolve, reject) => {
    const peer = new window.Peer({ debug: 0, ...ICE });
    let conn = null, joined = false, closed = false;
    const connect = () => {
      conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true, serialization: 'json' });
      conn.on('open', () => { conn.send({ t: 'hello', cid, name, v }); onStatus?.('connected'); });
      conn.on('data', msg => {
        if (msg?.t === 'denied') { reject(new Error(msg.msg)); closed = true; peer.destroy(); return; }
        if (!joined) { joined = true; resolve(api); }
        onMessage(msg);
      });
      conn.on('close', () => {
        if (closed) return;
        onStatus?.('reconnecting');
        setTimeout(() => { if (!closed && !peer.destroyed) connect(); }, 2000);
      });
    };
    const api = { send(msg) { if (conn?.open) conn.send(msg); }, close() { closed = true; peer.destroy(); } };
    peer.on('open', connect);
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') {
        if (!joined) { closed = true; peer.destroy(); reject(new Error(`No room called ${code.toUpperCase()}. Check the code with your host.`)); }
        else { onStatus?.('host offline, retrying…'); setTimeout(() => { if (!closed && !peer.destroyed) connect(); }, 3000); }
        return;
      }
      if (!joined) { closed = true; reject(new Error('Couldn\'t connect: ' + e.type)); }
    });
    setTimeout(() => { if (!joined && !closed) { closed = true; peer.destroy(); reject(new Error('Timed out joining. The host may be offline, or your network blocks direct connections.')); } }, 20000);
  });
}
