// Worker: preklad skeču na WebAssembly prekladačom Clang priamo v prehliadači.
const CLANG = 'https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/bundle.js';
let clang, header;

// Arduino IDE dopĺňa prototypy funkcií, aby sa dali volať aj pred definíciou. Tu rovnako.
export function wrapSketch(code) {
  const protos = [];
  let first = -1;
  const re = /^(?:[A-Za-z_][\w:]*(?:<[^<>\n]*>)?[\s*&]+)+([A-Za-z_]\w*)\s*\(([^(){};]*)\)\s*\{/gm;
  for (let m; (m = re.exec(code));) {
    if (/^(else|return|struct|class|enum|namespace|template|typedef)\b/.test(m[0])) continue;
    if (/^(if|for|while|switch)$/.test(m[1])) continue;
    if (first < 0) first = m.index;
    if (!m[2].includes('=')) protos.push(m[0].replace(/\s*\{$/, ';').replace(/\s+/g, ' '));
  }
  if (first < 0) first = 0;
  const line = code.slice(0, first).split('\n').length;
  return `#include "Arduino.h"\n#line 1 "skec.ino"\n${code.slice(0, first)}\n${protos.join(' ')}\n#line ${line} "skec.ino"\n${code.slice(first)}\n`;
}

if (typeof self !== 'undefined' && self.postMessage) self.onmessage = async ({ data }) => {
  let log = '';
  const dec = new TextDecoder();
  const sink = b => { if (b) log += dec.decode(b, { stream: true }); };
  try {
    clang ??= (await import(CLANG)).commands['clang++'];
    header ??= await (await fetch('Arduino.h')).text();
    const files = await clang(
      ['-std=gnu++20', '-O2', '-fno-exceptions', '-fno-caret-diagnostics', '-fno-color-diagnostics',
        '-mexec-model=reactor', 'main.cpp', '-o', 'out.wasm'],
      { 'main.cpp': wrapSketch(data.code), 'Arduino.h': header },
      { stdout: sink, stderr: sink, fetchProgress: p => postMessage({ progress: p.doneLength / p.totalLength }) });
    postMessage({ wasm: files['out.wasm'], log });
  } catch (e) {
    if (!log) clang = undefined;          // zlyhalo sťahovanie, nabudúce skúsiť znova
    postMessage({ error: log || String(e.message || e), download: !log });
  }
};
