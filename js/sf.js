// Stockfish (lite, single-threaded WASM) in a Web Worker, loaded the first time it is needed.
// One job at a time; later requests wait their turn. Resolves null if the engine can't run here.
let worker = null, ready = null, queue = Promise.resolve();

function boot() {
  if (ready) return ready;
  ready = new Promise(resolve => {
    if (typeof Worker === 'undefined') return resolve(false);
    try {
      const inline = globalThis.__GN?.stockfish; // single-file build: engine and its wasm travel inside the page
      let url = 'vendor/stockfish/stockfish-19-lite-single.js';
      if (inline) { // a page opened from a file can't hand the worker a URL, so the worker answers its own wasm fetch
        const prelude = `const b=atob("${inline.wasm}"),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);self.fetch=async()=>new Response(u,{headers:{'Content-Type':'application/wasm'}});\n`;
        url = URL.createObjectURL(new Blob([prelude, inline.js], { type: 'text/javascript' }));
      }
      worker = new Worker(url);
    } catch { return resolve(false); }
    const t = setTimeout(() => resolve(false), 15000);
    worker.onmessage = e => { if (String(e.data).startsWith('uciok')) { clearTimeout(t); resolve(true); } };
    worker.onerror = () => { clearTimeout(t); resolve(false); };
    worker.postMessage('uci');
  });
  return ready;
}

function run(cmds, until) {
  const job = queue.then(async () => {
    if (!(await boot())) return null;
    return new Promise(resolve => {
      const lines = [];
      const t = setTimeout(() => { worker.postMessage('stop'); }, 8000);
      worker.onmessage = e => {
        const line = String(e.data);
        lines.push(line);
        if (until(line)) { clearTimeout(t); resolve(lines); }
      };
      cmds.forEach(c => worker.postMessage(c));
    });
  });
  queue = job.catch(() => null);
  return job;
}

// skill 0..20, movetime in ms
export async function bestMove(fen, { skill = 20, movetime = 800, depth } = {}) {
  const lines = await run([`setoption name Skill Level value ${skill}`, 'ucinewgame', `position fen ${fen}`, depth ? `go depth ${depth}` : `go movetime ${movetime}`], l => l.startsWith('bestmove'));
  if (!lines) return null;
  const m = lines.at(-1).split(' ')[1];
  return m && m !== '(none)' ? m : null;
}
// Score in centipawns from White's point of view (mate = ±10000)
export async function evaluate(fen, depth = 11) {
  const lines = await run(['setoption name Skill Level value 20', `position fen ${fen}`, `go depth ${depth}`], l => l.startsWith('bestmove'));
  if (!lines) return null;
  const info = lines.filter(l => l.includes(' score ')).at(-1);
  if (!info) return null;
  const [, kind, v] = info.match(/score (cp|mate) (-?\d+)/) || [];
  let cp = kind === 'mate' ? (+v > 0 ? 10000 : -10000) : +v;
  if (fen.split(' ')[1] === 'b') cp = -cp; // engine reports for the side to move
  return cp;
}
export const available = () => typeof Worker !== 'undefined';
