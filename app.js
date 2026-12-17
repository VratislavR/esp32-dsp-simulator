import { genPhase, voltage } from './signal.js';

const $ = id => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const LAB = 'https://raw.githubusercontent.com/VratislavR/I-MOCSS-cvicenia/main/';

// ---------- príklady ----------
const IO = [['gen.OUT', 'esp.36'], ['gen.GND', 'esp.GND'], ['gen.OUT', 'osc.CH1'], ['esp.25', 'osc.CH2'], ['osc.GND', 'esp.GND']];
const OUT = [['esp.25', 'osc.CH2'], ['osc.GND', 'esp.GND']];
// loopUs 33 v CV2 zodpovedá nameranej fs = 7644 Hz pri FIR filtri s 51 koeficientmi
const EXAMPLES = {
  cv1: { name: 'CV1: vzorkovanie a FIR filter', lab: 'cv1', wires: IO, f: 100, tb: 5000, trig: 0 },
  cv2: { name: 'CV2: FIR filter', lab: 'cv2', wires: IO, f: 100, tb: 5000, trig: 0, loopUs: 33 },
  cv3: { name: 'CV3: IIR filter', lab: 'cv3', wires: IO, f: 350, tb: 2000, trig: 0 },
  cv4: { name: 'CV4: funkčný generátor 1', lab: 'cv4', wires: OUT, tb: 5000, trig: 1 },
  cv5: { name: 'CV5: funkčný generátor 2', lab: 'cv5', wires: OUT, tb: 20000, trig: 1 },
  io: {
    name: 'Iný projekt: LED, tlačidlo, potenciometer', tb: 500, trig: 1,
    parts: [{ id: 'led1', type: 'led', x: 620, y: 30 }, { id: 'button1', type: 'button', x: 620, y: 125 }, { id: 'pot1', type: 'pot', x: 620, y: 220 }],
    wires: [['esp.4', 'led1.A'], ['led1.K', 'esp.GND2'], ['esp.5', 'button1.1'], ['button1.2', 'esp.GND2'],
      ['pot1.3V3', 'esp.3V3'], ['pot1.OUT', 'esp.34'], ['pot1.GND', 'esp.GND2'], ['esp.4', 'osc.CH2'], ['osc.GND', 'esp.GND']],
    code: `// Jas LED sa nastavuje potenciometrom, stlačené tlačidlo ju zhasne.
// Na CH2 osciloskopu je PWM signál pre LED.

#define LED_PIN 4
#define BUTTON_PIN 5
#define POT_PIN 34

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  int jas = analogRead(POT_PIN) >> 4;      // 12 bitov -> 8 bitov
  if (digitalRead(BUTTON_PIN) == LOW) jas = 0;
  analogWrite(LED_PIN, jas);
  Serial.println(jas);
  delay(200);
}
`,
  },
};

// ---------- zapojenie ----------
const LEFT = ['EN', '36', '39', '34', '35', '32', '33', '25', '26', '27', '14', '12', '13', 'GND', 'VIN'];
const RIGHT = ['23', '22', '1', '3', '21', '19', '18', '5', '17', '16', '4', '2', '15', 'GND2', '3V3'];
const GPIO = [...LEFT, ...RIGHT].filter(n => /^\d+$/.test(n));
const ESP_LABEL = { 36: '36 (VP)', 39: '39 (VN)', 25: '25 (DAC1)', 26: '26 (DAC2)', 1: '1 (TX)', 3: '3 (RX)', GND2: 'GND' };
const INPUT_ONLY = ['34', '35', '36', '39'];
const DEFS = {
  esp: { title: 'ESP32', w: 190, h: 350, pins: [...LEFT.map((n, i) => [n, 0, 35 + i * 21]), ...RIGHT.map((n, i) => [n, 190, 35 + i * 21])] },
  gen: { title: 'Generátor', w: 130, h: 80, pins: [['OUT', 130, 32], ['GND', 130, 60]] },
  osc: { title: 'Osciloskop', w: 130, h: 108, pins: [['CH1', 130, 32], ['CH2', 130, 60], ['GND', 130, 88]] },
  led: { title: 'LED', w: 110, h: 75, pins: [['A', 0, 30], ['K', 0, 58]] },
  button: { title: 'Tlačidlo', w: 110, h: 75, pins: [['1', 0, 30], ['2', 0, 58]] },
  pot: { title: 'Potenciometer', w: 120, h: 100, pins: [['3V3', 0, 30], ['OUT', 0, 56], ['GND', 0, 82]] },
};
const WIRE_COLORS = ['#ffd23f', '#4fd8eb', '#ff8f6b', '#9be07a', '#d29bff', '#ff9fc6'];
const HINT = 'Vodič pripojíte kliknutím na dva vývody. Kliknutím na vodič ho odstránite.';
const baseParts = () => [
  { id: 'gen', type: 'gen', x: 40, y: 40 }, { id: 'osc', type: 'osc', x: 40, y: 200 }, { id: 'esp', type: 'esp', x: 300, y: 25 },
];

let parts = baseParts(), wires = [], selected = null, example = 'cv1';
const part = id => parts.find(p => p.id === id);
const label = t => {
  const [id, pin] = t.split('.');
  return id === 'esp' ? `ESP32 ${GPIO.includes(pin) ? 'GPIO' : ''}${pin.replace('GND2', 'GND')}` : `${DEFS[part(id).type].title} ${pin}`;
};

function solve() {            // spojené vývody tvoria uzol
  const up = {};
  const find = a => { while (up[a] && up[a] !== a) a = up[a]; return a; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) up[a] = b; };
  join('esp.GND', 'esp.GND2');
  wires.forEach(([a, b]) => join(a, b));
  for (const p of parts) if (p.type === 'button' && p.down) join(`${p.id}.1`, `${p.id}.2`);
  const gnd = find('esp.GND'), v33 = find('esp.3V3');
  const same = (a, b) => find(a) === find(b);
  const pinsIn = net => GPIO.filter(n => find(`esp.${n}`) === net);
  const rail = net => net === gnd ? 0 : net === v33 ? 3.3 : null;
  function source(term, self) {
    const net = find(term);
    if (rail(net) !== null) return { k: 'const', v: rail(net) };
    if (net === find('gen.OUT')) return { k: 'gen' };
    for (const p of parts) if (p.type === 'pot' && find(`${p.id}.OUT`) === net) {
      const a = rail(find(`${p.id}.GND`)), b = rail(find(`${p.id}.3V3`));
      if (a !== null && b !== null) return { k: 'const', v: a + (b - a) * p.value };
    }
    const out = pinsIn(net).find(n => n !== self && !INPUT_ONLY.includes(n));
    return out ? { k: 'pin', p: +out } : null;
  }
  return { same, gnd, v33, source, pinsIn, find };
}

function problems(net, g) {
  const out = [];
  if (net.gnd === net.v33) out.push('Skrat: 3V3 je spojené s GND.');
  const genPins = net.pinsIn(net.find('gen.OUT'));
  if (genPins.length) {
    if (!net.same('gen.GND', 'esp.GND')) out.push('Zem generátora nie je spojená s GND na ESP32.');
    const lo = g.off - g.vpp / 2, hi = g.off + g.vpp / 2;
    if (lo < -1e-9 || hi > 3.3 + 1e-9)
      out.push(`Signál generátora ${lo.toFixed(2)} až ${hi.toFixed(2)} V je mimo rozsahu 0 až 3,3 V na GPIO${genPins[0]}. Skutočné ESP32 by sa mohlo zničiť.`);
  }
  if (['gen.GND', 'esp.GND', 'esp.3V3'].some(t => net.same('gen.OUT', t))) out.push('Výstup generátora je skratovaný na napájanie alebo zem.');
  const probes = wires.flat().some(t => t === 'osc.CH1' || t === 'osc.CH2');
  if (probes && !net.same('osc.GND', 'esp.GND') && !net.same('osc.GND', 'gen.GND')) out.push('Zem osciloskopu nie je pripojená.');
  return out;
}

const el = (name, attrs, parent, text) => {
  const e = document.createElementNS(SVG, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};
const onActivate = (e, fn) => {
  e.addEventListener('click', fn);
  e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(); } });
};
const pinPos = t => {
  const [id, pin] = t.split('.'), p = part(id), d = DEFS[p.type].pins.find(q => q[0] === pin);
  return [p.x + d[1], p.y + d[2], d[1] === 0 ? -1 : 1];
};

function clickPin(t) {
  if (selected && selected !== t) {
    if (!wires.some(w => w.includes(t) && w.includes(selected))) wires.push([selected, t]);
    selected = null;
    changed();
  } else selected = selected ? null : t;
  $('hint').textContent = selected ? `Vybrané: ${label(selected)}. Kliknite na druhý vývod.` : HINT;
  drawScene(t);
}

function drawScene(focus) {
  const s = $('scene');
  s.replaceChildren();
  for (const p of parts) {
    const d = DEFS[p.type], g = el('g', { transform: `translate(${p.x} ${p.y})` }, s);
    const body = el('rect', { width: d.w, height: d.h, rx: 8, class: p.type === 'esp' ? 'body board' : 'body' }, g);
    body.addEventListener('pointerdown', ev => drag(ev, p));
    el('text', { x: d.w / 2, y: 16, 'text-anchor': 'middle', class: 'title', 'pointer-events': 'none' }, g, d.title);
    if (p.type === 'led') el('circle', { cx: 70, cy: 45, r: 14, id: `lamp-${p.id}`, fill: '#4a1a15', stroke: '#ff6a55' }, g);
    if (p.type === 'button') el('circle', { cx: 70, cy: 45, r: 14, fill: p.down ? '#8fb7ff' : '#5b554b' }, g);
  }
  wires.forEach((w, i) => {
    const [x1, y1, d1] = pinPos(w[0]), [x2, y2, d2] = pinPos(w[1]), k = 40 + (i % 5) * 12;
    const e = el('path', {
      d: `M${x1} ${y1}C${x1 + d1 * k} ${y1} ${x2 + d2 * k} ${y2} ${x2} ${y2}`, class: 'wire', stroke: WIRE_COLORS[i % WIRE_COLORS.length],
      tabindex: 0, role: 'button', 'aria-label': `Odstrániť vodič ${label(w[0])} – ${label(w[1])}`,
    }, s);
    onActivate(e, () => { wires.splice(i, 1); changed(); drawScene(); });
  });
  for (const p of parts) for (const [n, dx, dy] of DEFS[p.type].pins) {
    const t = `${p.id}.${n}`, side = dx === 0 ? 1 : -1;
    const c = el('circle', {
      cx: p.x + dx, cy: p.y + dy, r: 7, class: `pin${selected === t ? ' sel' : ''}`,
      tabindex: 0, role: 'button', 'aria-label': label(t), 'aria-pressed': selected === t,
    }, s);
    onActivate(c, () => clickPin(t));
    el('text', { x: p.x + dx + side * 12, y: p.y + dy + 4, 'text-anchor': side > 0 ? 'start' : 'end', 'pointer-events': 'none' }, s, (p.type === 'esp' && ESP_LABEL[n]) || n);
    if (t === focus) c.focus();
  }
}

function drag(ev, p) {
  const s = $('scene'), at = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse());
  const a = at(ev), x = p.x, y = p.y, d = DEFS[p.type];
  const move = e => {
    const b = at(e);
    p.x = Math.round(Math.max(10, Math.min(890 - d.w, x + b.x - a.x)));
    p.y = Math.round(Math.max(5, Math.min(395 - d.h, y + b.y - a.y)));
    drawScene();
  };
  const end = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    save();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}

const html = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function drawParts() {        // ovládanie pridaných súčiastok
  $('parts').replaceChildren(...parts.filter(p => ['led', 'button', 'pot'].includes(p.type)).map(p => {
    const name = `${DEFS[p.type].title} ${p.id.replace(/\D/g, '')}`, box = html('span', { className: 'row' }, name);
    if (p.type === 'pot') box.append(html('input', {
      type: 'range', min: 0, max: 1, step: 0.001, value: p.value, ariaLabel: `${name}, poloha`,
      oninput: e => { p.value = +e.target.value; changed(); },
    }));
    if (p.type === 'button') {
      const set = v => { if (!!p.down !== v) { p.down = v; changed(); drawScene(); } };
      box.append(html('button', {
        textContent: 'Stlačiť', ariaLabel: `${name}, stlačiť`,
        onpointerdown: () => set(true), onpointerup: () => set(false), onpointerleave: () => set(false), onblur: () => set(false),
        onkeydown: e => { if (e.key === ' ' || e.key === 'Enter') set(true); }, onkeyup: () => set(false),
      }));
    }
    box.append(html('button', {
      textContent: 'Odstrániť', ariaLabel: `Odstrániť ${name}`,
      onclick: () => {
        parts = parts.filter(q => q !== p);
        wires = wires.filter(w => !w.some(t => t.startsWith(`${p.id}.`)));
        selected = null;
        changed(); drawScene(); drawParts();
      },
    }));
    return box;
  }));
}

// ---------- nastavenia ----------
const num = (id, lo, hi) => { const v = parseFloat($(id).value); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; };
let gen = { shape: 'sine', f: 100, vpp: 1, off: 0, t0: 0, ph0: 0 }, net = solve(), simT = 0, runner = null;

function changed() {
  gen = { shape: $('gShape').value, f: num('gF', 0.1, 1e5), vpp: num('gVpp', 0, 20), off: num('gOff', -10, 10), t0: simT, ph0: genPhase(gen, simT) };
  net = solve();
  $('problems').replaceChildren(...problems(net, gen).map(t => html('li', { textContent: t })));
  runner?.postMessage({ cfg: config() });
  save();
}
function config() {
  const pins = Object.fromEntries(GPIO.map(n => [n, net.source(`esp.${n}`, n)]));
  return { pins, gen, adcUs: num('tAdc', 1, 1000), dacUs: num('tDac', 0.1, 1000), loopUs: num('tLoop', 0.5, 1e4) };
}

// ---------- beh programu ----------
const compiler = new Worker('compiler.js', { type: 'module' });
let busy = false, running = false, lastFrame = 0, watchdog = 0;
const status = t => { $('status').textContent = t; };
const showError = t => { $('errors').textContent = t; $('errors').hidden = !t; };

let hist = {};                // pre každý pin vzostupné časy a stavy výstupu
const KEEP = 3e6;             // dĺžka histórie [us]
function pinState(pin, t) {
  const h = hist[pin];
  if (!h || t < h.t[0]) return null;
  let a = 0, b = h.t.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (h.t[m] <= t) a = m; else b = m - 1; }
  return h.v[a];
}
function addEvents({ t, p, v }) {
  for (let i = 0; i < t.length; i++) { const h = hist[p[i]] ??= { t: [], v: [] }; h.t.push(t[i]); h.v.push(v[i]); }
  for (const h of Object.values(hist)) {
    if (h.t.length < 100000) continue;
    const n = h.t.findIndex(x => x >= simT - KEEP) - 1;
    if (n > 50000) { h.t = h.t.slice(n); h.v = h.v.slice(n); }
  }
}

function stop(msg = 'Zastavené') {
  clearTimeout(watchdog);
  runner?.terminate();
  runner = null; running = busy = false;
  $('pause').disabled = $('stop').disabled = true;
  $('pause').textContent = 'Pozastaviť';
  status(msg);
}
function guard() {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    stop('Zastavené: program neodpovedá');
    showError('Funkcia setup() alebo loop() sa neskončila do 4 sekúnd. Skontrolujte nekonečné cykly. Cyklus, ktorý vo vnútri loop() čaká na stlačenie tlačidla, simulátor nepodporuje.');
  }, 4000);
}

$('run').onclick = () => {
  stop('Prekladám…');
  showError('');
  $('run').disabled = true;
  compiler.postMessage({ code: $('code').value });
};
compiler.onmessage = ({ data }) => {
  if (data.progress !== undefined) {
    status(`Sťahujem prekladač (len prvýkrát, asi 20 MB): ${Math.round(data.progress * 100)} %`);
    return;
  }
  $('run').disabled = false;
  if (data.wasm) { start(data.wasm); return; }
  status(data.download ? 'Prekladač sa nepodarilo načítať' : 'Chyba v programe');
  showError(data.download ? `Skontrolujte pripojenie na internet a skúste znova. (${data.error})`
    : data.error.split('\n').filter(l => /^(skec\.ino|wasm-ld)/.test(l)).join('\n') || data.error);
};
compiler.onerror = e => { $('run').disabled = false; status('Prekladač sa nepodarilo spustiť'); showError(e.message || 'Použite aktuálnu verziu prehliadača.'); };

function start(wasm) {
  simT = 0; hist = {}; $('serial').textContent = '';
  gen.t0 = gen.ph0 = 0;
  runner = new Worker('runner.js', { type: 'module' });
  runner.onmessage = ({ data }) => {
    clearTimeout(watchdog);
    addEvents(data);
    if (data.serial) {
      const s = $('serial');
      s.textContent = (s.textContent + data.serial.replace(/\r/g, '')).slice(-8000);
      s.scrollTop = s.scrollHeight;
    }
    if (data.error) { stop('Program zlyhal'); showError(`Chyba počas behu programu: ${data.error}`); return; }
    if (data.done !== undefined) simT = data.done;
    busy = false;
  };
  runner.onerror = e => { stop('Program zlyhal'); showError(e.message); };
  busy = running = true;
  lastFrame = 0;
  runner.postMessage({ cfg: config(), wasm });
  guard();
  $('pause').disabled = $('stop').disabled = false;
  status('Beží');
}
$('pause').onclick = () => {
  running = !running; lastFrame = 0;
  $('pause').textContent = running ? 'Pozastaviť' : 'Pokračovať';
  status(running ? 'Beží' : 'Pozastavené, priebeh na osciloskope sa dá ďalej skúmať');
};
$('stop').onclick = () => stop();
$('rx').onsubmit = e => {
  e.preventDefault();
  runner?.postMessage({ rx: $('rxText').value + '\n' });
  $('rxText').value = '';
};

// ---------- osciloskop ----------
const fmtT = us => us >= 1e6 ? `${+(us / 1e6).toPrecision(4)} s` : us >= 1000 ? `${+(us / 1000).toPrecision(4)} ms` : `${+us.toPrecision(4)} µs`;
const fmtF = f => f >= 1000 ? `${+(f / 1000).toPrecision(4)} kHz` : `${+f.toPrecision(4)} Hz`;
[10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].forEach(t => $('tb').add(new Option(fmtT(t), t)));
const channels = [0, 1].map(i => {
  const tr = $('channels').insertRow(), name = `CH${i + 1}`;
  Object.assign(tr.insertCell(), { textContent: name, className: name.toLowerCase() });
  const select = (list, value, ariaLabel) => {
    const s = html('select', { ariaLabel }, ...list.map(([t, v]) => new Option(t, v)));
    s.value = value;
    tr.insertCell().append(s);
    return s;
  };
  const vdiv = select([0.1, 0.2, 0.5, 1, 2].map(v => [`${v} V`, v]), 0.5, `${name} citlivosť`);
  const coup = select([['DC', 'dc'], ['AC', 'ac']], 'dc', `${name} väzba`);
  return { vdiv, coup, pp: tr.insertCell(), mid: tr.insertCell(), f: tr.insertCell(), color: ['#ffd23f', '#4fd8eb'][i] };
});

const N = 2000;               // bodov na obrazovku
const sample = (src, t0, dt, n) => Float64Array.from({ length: n }, (_, i) => voltage(src, t0 + i * dt, gen, pinState) ?? 0);
const range = a => { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };

// čas poslednej nábežnej hrany, okolo ktorej je už známe celé okno
function triggerTime(src, W) {
  const end = simT - W / 2, t0 = Math.max(0, end - Math.max(2.5 * W, 250000)), n = 4000, dt = (end - t0) / n;
  if (!src || dt <= 0) return end;
  const a = sample(src, t0, dt, n), [lo, hi] = range(a), mid = (lo + hi) / 2;
  if (hi - lo < 0.02) return end;
  for (let i = n - 1; i > 0; i--) if (a[i - 1] < mid && a[i] >= mid) {
    let x = t0 + (i - 1) * dt, y = x + dt;
    for (let k = 0; k < 24; k++) { const m = (x + y) / 2; if ((voltage(src, m, gen, pinState) ?? 0) < mid) x = m; else y = m; }
    return y;
  }
  return end;
}
function frequency(a, dt, lo, hi) {     // nábežné hrany s hysteréziou
  const up = lo + (hi - lo) * 0.6, dn = lo + (hi - lo) * 0.4;
  let armed = false, first = -1, last = -1, k = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] < dn) armed = true;
    else if (armed && a[i] > up) { armed = false; if (first < 0) first = i; else k++; last = i; }
  }
  return k ? k / ((last - first) * dt * 1e-6) : null;
}

function drawScope() {
  const c = $('scope'), g = c.getContext('2d'), w = c.width, h = c.height;
  const W = +$('tb').value * 10, dt = W / N, src = [net.source('osc.CH1'), net.source('osc.CH2')];
  g.clearRect(0, 0, w, h);
  g.strokeStyle = '#2c3a35'; g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 10; i++) { g.moveTo(i * w / 10 + .5, 0); g.lineTo(i * w / 10 + .5, h); }
  for (let i = 1; i < 8; i++) { g.moveTo(0, i * h / 8 + .5); g.lineTo(w, i * h / 8 + .5); }
  g.stroke();
  const t0 = triggerTime(src[+$('trig').value], W) - W / 2;
  channels.forEach((q, i) => {
    if (!src[i] || simT <= 0) { q.pp.textContent = q.mid.textContent = q.f.textContent = '–'; return; }
    const a = sample(src[i], t0, dt, N), [lo, hi] = range(a), f = hi - lo > 0.02 ? frequency(a, dt, lo, hi) : null;
    q.pp.textContent = `${(hi - lo).toFixed(3)} V`;
    q.mid.textContent = `${((hi + lo) / 2).toFixed(3)} V`;
    q.f.textContent = f ? fmtF(f) : '–';
    // stred obrazovky je pri DC väzbe 1,65 V, pri AC stred signálu
    const zero = q.coup.value === 'ac' ? (hi + lo) / 2 : 1.65, k = h / 8 / +q.vdiv.value;
    g.strokeStyle = q.color; g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x < N; x++) g.lineTo(x * w / N, h / 2 - (a[x] - zero) * k);
    g.stroke();
  });
  const A = $('curA').value / 1000, B = $('curB').value / 1000;
  g.strokeStyle = g.fillStyle = '#f0eadf'; g.lineWidth = 1; g.font = '14px system-ui';
  g.setLineDash([6, 5]);
  for (const [p, n] of [[A, 'A'], [B, 'B']]) {
    g.beginPath(); g.moveTo(p * w, 0); g.lineTo(p * w, h); g.stroke();
    g.fillText(n, Math.min(p * w + 4, w - 14), 14);
  }
  g.setLineDash([]);
  const d = Math.abs(B - A) * W;
  $('curOut').textContent = d ? `Δt = ${fmtT(d)}, 1/Δt = ${fmtF(1e6 / d)}` : 'Δt = 0';
  for (const p of parts) if (p.type === 'led') {          // jas = podiel času, keď LED svieti
    const s = net.source(`${p.id}.A`), k = net.source(`${p.id}.K`);
    let on = 0;
    if (s && k && simT > 0) for (let i = 0; i < 50; i++) {
      const t = simT - i * 20;
      on += (voltage(s, t, gen, pinState) ?? 0) - (voltage(k, t, gen, pinState) ?? 0) > 1.8;
    }
    $(`lamp-${p.id}`)?.setAttribute('fill', `color-mix(in srgb, #ff4a30 ${on * 2}%, #4a1a15)`);
  }
}

function frame(now) {
  if (running && runner && !busy) {
    const dt = lastFrame ? Math.min(now - lastFrame, 50) : 16;
    lastFrame = now;
    busy = true;
    runner.postMessage({ until: simT + dt * 1000 });
    guard();
  }
  drawScope();
  requestAnimationFrame(frame);
}

// ---------- editor, príklady a ukladanie ----------
const code = $('code');
let original = '', escaped = false;
function gutter() {
  const n = code.value.split('\n').length, g = $('gutter');
  if (g.dataset.n !== String(n)) { g.dataset.n = n; g.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); }
  g.scrollTop = code.scrollTop;
}
code.addEventListener('input', () => { gutter(); save(); });
code.addEventListener('scroll', gutter);
code.addEventListener('keydown', e => {
  // execCommand ako jediný zachová funkciu Späť v textarea
  if (e.key === 'Tab' && !escaped && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
  escaped = e.key === 'Escape';
});

const FIELDS = ['gShape', 'gF', 'gVpp', 'gOff', 'tAdc', 'tDac', 'tLoop', 'tb', 'trig'];
function save() {
  const fields = Object.fromEntries(FIELDS.map(i => [i, $(i).value]));
  try { localStorage.setItem('esp32-dsp', JSON.stringify({ example, code: code.value, original, parts, wires, fields })); } catch { /* ukladanie je v prehliadači vypnuté */ }
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem('esp32-dsp'));
    if (!s || !EXAMPLES[s.example]) return false;
    ({ example, parts, wires, original } = s);
    code.value = s.code;
    for (const i of FIELDS) $(i).value = s.fields[i];
    for (const p of parts) delete p.down;
    return true;
  } catch { return false; }
}
async function load(id) {
  const x = EXAMPLES[id];
  let text = x.code;
  if (x.lab) {
    status('Načítavam skeč…');
    try {
      const r = await fetch(`${LAB}${x.lab}/${x.lab}.ino`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      text = await r.text();
    } catch (e) {
      status('Skeč sa nepodarilo načítať');
      showError(`Skontrolujte pripojenie na internet. (${e.message})`);
      $('example').value = example;
      return;
    }
  }
  stop('Pripravené');
  showError('');
  example = id; original = code.value = text;
  parts = [...baseParts(), ...structuredClone(x.parts ?? []).map(p => ({ ...p, value: 0.5 }))];
  wires = []; selected = null; hist = {}; simT = 0;
  $('serial').textContent = '';
  $('gF').value = x.f ?? 100; $('gVpp').value = 1; $('gOff').value = 0;
  $('tLoop').value = x.loopUs ?? 3; $('tb').value = x.tb; $('trig').value = x.trig;
  refresh();
}
function refresh() {
  const lab = EXAMPLES[example].lab;
  $('example').value = example;
  $('task').hidden = !lab;
  if (lab) $('task').href = `https://github.com/VratislavR/I-MOCSS-cvicenia/tree/main/${lab}`;
  gutter(); changed(); drawScene(); drawParts();
}

for (const k in EXAMPLES) $('example').add(new Option(EXAMPLES[k].name, k));
const mayReplace = () => code.value === original || confirm('Načítaním príkladu sa prepíše váš program. Pokračovať?');
$('example').onchange = e => { if (mayReplace()) load(e.target.value); else e.target.value = example; };
$('wireLab').onclick = () => {
  wires = structuredClone(EXAMPLES[example].wires).filter(w => w.every(t => part(t.split('.')[0])));
  $('gOff').value = 1.65; $('gVpp').value = 1;
  selected = null; changed(); drawScene();
};
$('clearWires').onclick = () => { wires = []; selected = null; changed(); drawScene(); };
$('addPart').onchange = e => {
  const type = e.target.value, n = parts.length - 3;
  e.target.value = '';
  let i = 1;
  while (part(type + i)) i++;
  parts.push({ id: type + i, type, x: n % 8 < 4 ? 620 : 760, y: 10 + n % 4 * 97, value: 0.5 });
  changed(); drawScene(); drawParts();
};
for (const i of ['gShape', 'gF', 'gVpp', 'gOff', 'tAdc', 'tDac', 'tLoop']) $(i).addEventListener('input', changed);
for (const i of ['tb', 'trig']) $(i).addEventListener('change', save);

// odkaz typu …/#cv2 otvorí priamo dané cvičenie
const wanted = location.hash.slice(1), restored = restore();
if (EXAMPLES[wanted] && !(restored && example === wanted) && (!restored || mayReplace())) await load(wanted);
else if (restored) refresh();
else await load('cv1');
requestAnimationFrame(frame);
