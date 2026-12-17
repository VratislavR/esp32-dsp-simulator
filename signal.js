// Výpočet napätí, spoločný pre worker (ADC) a osciloskop.
export const VCC = 3.3;
export const PWM_HZ = 1000;

export function genPhase(g, t) {
  const p = g.ph0 + g.f * (t - g.t0) * 1e-6;
  return p - Math.floor(p);
}

export function genVoltage(g, t) {
  const p = genPhase(g, t);
  const s = g.shape === 'sine' ? Math.sin(2 * Math.PI * p)
    : g.shape === 'square' ? (p < 0.5 ? 1 : -1)
    : p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
  return g.off + g.vpp / 2 * s;
}

// Stav výstupného pinu je číslo 0..1 (podiel VCC), PWM je uložené ako 10 + strieda.
export function pinVoltage(state, t) {
  if (state < 10) return state * VCC;
  return (t * 1e-6 * PWM_HZ) % 1 < state - 10 ? VCC : 0;
}

// src: zdroj napätia uzla, { k: 'gen' } | { k: 'const', v } | { k: 'pin', p } | null (nezapojené)
export function voltage(src, t, gen, pinState) {
  if (!src) return null;
  if (src.k === 'gen') return genVoltage(gen, t);
  if (src.k === 'const') return src.v;
  const s = pinState(src.p, t);
  return s === null ? null : pinVoltage(s, t);
}
