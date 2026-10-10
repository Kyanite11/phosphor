// ============================================================
// Type library: Google Fonts loaded on demand, so the file stays small
// and only the fonts you actually use are ever downloaded.
// ============================================================
const FONT_LIB = [
  // [name, group, weights]   weights: '' = the font's only weight
  ['Chakra Petch', 'Tech & sci-fi', 'ready:400;600;700'], ['Orbitron', 'Tech & sci-fi', '400;600;700'], ['Oxanium', 'Tech & sci-fi', '400;600;700'],
  ['Rajdhani', 'Tech & sci-fi', '400;600;700'], ['Michroma', 'Tech & sci-fi', ''], ['Audiowide', 'Tech & sci-fi', ''], ['Unbounded', 'Tech & sci-fi', '400;600;700'],
  ['JetBrains Mono', 'Mono & pixel', 'ready:400;500;700'], ['Space Mono', 'Mono & pixel', '400;700'], ['IBM Plex Mono', 'Mono & pixel', '400;600;700'], ['Share Tech Mono', 'Mono & pixel', ''],
  ['VT323', 'Mono & pixel', ''], ['Silkscreen', 'Mono & pixel', '400;700'], ['Press Start 2P', 'Mono & pixel', ''], ['Pixelify Sans', 'Mono & pixel', '400;600;700'], ['Doto', 'Mono & pixel', '400;600;700'], ['Major Mono Display', 'Mono & pixel', ''],
  ['Space Grotesk', 'Bold sans', '400;600;700'], ['Inter', 'Bold sans', '400;600;700'], ['Syne', 'Bold sans', '400;600;700'], ['Bebas Neue', 'Bold sans', ''], ['Anton', 'Bold sans', ''],
  ['Archivo Black', 'Bold sans', ''], ['Big Shoulders Display', 'Bold sans', '400;600;700'], ['Rubik Mono One', 'Bold sans', ''], ['Bungee', 'Bold sans', ''], ['Monoton', 'Bold sans', ''], ['Righteous', 'Bold sans', ''],
  ['Playfair Display', 'Serif & editorial', '400;600;700'], ['Instrument Serif', 'Serif & editorial', ''], ['DM Serif Display', 'Serif & editorial', ''],
  ['Helvetica Neue', 'Installed on your computer', 'system'], ['Georgia', 'Installed on your computer', 'system'], ['Impact', 'Installed on your computer', 'system'],
  ['Courier New', 'Installed on your computer', 'system'], ['Times New Roman', 'Installed on your computer', 'system'], ['system-ui', 'Installed on your computer', 'system'],
];
const FONT_OPTS = FONT_LIB.map(([n, g]) => ({ v: n, l: n === 'system-ui' ? 'System UI' : n, g }));
const gfUrl = (name, w) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}${w ? ':wght@' + w : ''}&display=swap`;

const Fonts = {
  epoch: 0, state: {},
  embed: false, // set by the web player: the editor's own fonts are not on the host page
  // call from render code: returns true once the font can be drawn; kicks off a load otherwise
  ensure(name) {
    const f = FONT_LIB.find((x) => x[0] === name);
    if (!f || f[2] === 'system' || (f[2].startsWith('ready') && !this.embed)) return true;
    const st = this.state[name];
    if (st === 'ok') return true;
    if (st) return false;
    this.state[name] = 'loading';
    const wts = f[2].replace('ready:', '');
    document.head.append(h('link', { rel: 'stylesheet', href: gfUrl(name, wts) }));
    const ws = wts ? wts.split(';') : ['400'];
    const tryLoad = (n) => Promise.all(ws.map((w) => document.fonts.load(`${w} 32px "${name}"`))).then((r) => {
      if (r.some((x) => x.length)) { this.state[name] = 'ok'; this.epoch++; bus.emit('fonts', name); }
      else if (n > 0) setTimeout(() => tryLoad(n - 1), 250);
      else this.state[name] = 'fail';
    }).catch(() => { this.state[name] = 'fail'; });
    tryLoad(12);
    return false;
  },
  // tiny subset requests so the font menu can show each name in its own face
  previewed: false,
  preview() {
    if (this.previewed) return; this.previewed = true;
    const fams = FONT_LIB.filter((f) => !f[2].startsWith('ready') && f[2] !== 'system').map((f) => 'family=' + encodeURIComponent(f[0]).replace(/%20/g, '+'));
    const text = encodeURIComponent([...new Set(FONT_LIB.map((f) => f[0]).join(''))].join(''));
    // renamed to "<name> Preview" so these partial faces never stand in for the real font
    for (let i = 0; i < fams.length; i += 10) fetch(`https://fonts.googleapis.com/css2?${fams.slice(i, i + 10).join('&')}&text=${text}&display=swap`).then((r) => r.text())
      .then((css) => document.head.append(h('style', { text: css.replace(/font-family:\s*'([^']+)'/g, "font-family: '$1 Preview'") }))).catch(() => {});
  },
};
