// Worker: beh preloženého skeču. Nový pre každé spustenie, aby sa dal zastaviť aj zacyklený program.
import { voltage } from './signal.js';

let sim, cfg, rx = [], serial = '';
let T = [], P = [], V = [];               // udalosti výstupov: čas, pin, stav
const state = {}, mode = {};
const dec = new TextDecoder();

function pinVolts(pin, t) {
  const v = voltage(cfg.pins[pin], t, cfg.gen, p => state[p] ?? null);
  if (v !== null) return v;
  return mode[pin] === 0x05 ? 3.3 : 0;    // INPUT_PULLUP, inak 0 V
}

const host = {
  adc: (pin, t) => Math.min(3.3, Math.max(0, pinVolts(pin, t))),
  din: (pin, t) => pinVolts(pin, t) > 1.65 ? 1 : 0,
  out(pin, kind, value, t) {
    if (kind === 1 && pin !== 25 && pin !== 26) return;   // DAC majú len GPIO25 a GPIO26
    const s = kind === 2 ? 10 + value : value;
    if (state[pin] === s) return;
    state[pin] = s;
    T.push(t); P.push(pin); V.push(s);
  },
  mode(pin, m) { mode[pin] = m; },
  print(ptr, n) { serial += dec.decode(new Uint8Array(sim.memory.buffer, ptr, n), { stream: true }); },
  rx: peek => rx.length ? (peek ? rx[0] : rx.shift()) : -1,
};

function flush(extra) {
  const t = Float64Array.from(T), p = Uint8Array.from(P), v = Float32Array.from(V);
  T = []; P = []; V = [];
  postMessage({ t, p, v, serial, ...extra }, [t.buffer, p.buffer, v.buffer]);
  serial = '';
}

self.onmessage = async ({ data }) => {
  try {
    if (data.cfg) {
      cfg = data.cfg;
      sim?.sim_config(cfg.adcUs, cfg.dacUs, cfg.loopUs);
    }
    if (data.rx) rx.push(...new TextEncoder().encode(data.rx));
    if (data.wasm) {
      const module = await WebAssembly.compile(data.wasm);
      const wasi = new Proxy({}, { get: () => () => 0 });   // súbory ani konzola WASI nie sú potrebné
      sim = (await WebAssembly.instantiate(module, { host, wasi_snapshot_preview1: wasi })).exports;
      sim.sim_config(cfg.adcUs, cfg.dacUs, cfg.loopUs);
      sim._initialize?.();
      sim.sim_setup();
      flush({ ready: true });
    }
    if (data.until !== undefined) {
      sim.sim_run(data.until);
      flush({ done: data.until });
    }
  } catch (e) {
    flush({ error: String(e.message || e) });
  }
};
