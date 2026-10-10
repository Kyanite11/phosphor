const P = window.__phosphor, A = P.App, E = A.engine; const out = {};
for (const mode of ['palette', 'mono', 'cmyk', 'rgb', 'color']) {
  const d = JSON.parse(JSON.stringify(A.doc)); d.source.kind = 'media';
  d.layers = [P.makeLayer('halftone', { mode, ink: '#ff0000', paper: '#ffffff', pal: ['#00ff00', '#0000ff'], cell: 6, soft: 0 })];
  E.ns = 'export'; const px = E.renderPixels(d, { w: 240, h: 150, scale: 0.2, phase: 0, time: 0 }); E.ns = 'main';
  const c = { red: 0, green: 0, blue: 0, cyanish: 0, other: 0 };
  for (let i = 0; i < px.length; i += 4) { const [r, g, b] = [px[i], px[i + 1], px[i + 2]]; if (r > 200 && g < 60 && b < 60) c.red++; else if (g > 200 && r < 60 && b < 60) c.green++; else if (b > 200 && r < 60 && g < 60) c.blue++; else if (r < 80 && g > 120 && b > 180) c.cyanish++; else c.other++; }
  out[mode] = c;
}
// particle logo still export shows formed logo (few scattered pixels outside text) 
return out;
