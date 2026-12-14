// ============================================================
// Help center + guided tour
// ============================================================

const HELP_TOPICS = [
  { id: 'start', t: 'Quick start', ico: 'sparkle', html: `
    <h3>What Phosphor does</h3>
    <p>It's an effects studio that runs in your browser. Start with a photo, a video or a generated scene, stack effects on it, make it move or follow the cursor, and export it ready to use.</p>
    <ul class="what-grid">
      <li><b>Image treatments</b><span>Dither, halftone, ASCII, glitch, CRT and print looks for photos and video.</span></li>
      <li><b>Web visuals</b><span>Hero backgrounds, glass, glow, 3D ribbons, cards and cursor effects for real sites.</span></li>
      <li><b>Motion</b><span>Every setting can animate in a seamless loop or follow the cursor and scroll.</span></li>
      <li><b>Export anywhere</b><span>PNG, vector SVG, GIF, MP4/WebM, text, or a live embed for your website.</span></li>
    </ul>
    <h3 class="h-next">Get started in three steps</h3>
    <ol class="steps">
      <li><b>Pick a starting point.</b> Open <b>Templates</b> on the left and click one. Templates are complete, tuned scenes.</li>
      <li><b>Bring your own image</b> (optional). Drop a picture or video anywhere on the window, paste with <kbd>⌘V</kbd>, or use your webcam from <b>Source</b>. Templates with the small picture icon switch to it automatically.</li>
      <li><b>Tweak, then export.</b> Click any effect in the <b>Effect stack</b> (right) to change its settings, then press <b>Export</b>.</li>
    </ol>
    <p class="note">Not sure? Press <kbd>R</kbd> to randomize everything, and <kbd>⌘Z</kbd> to step back. Nothing you do is permanent.</p>` },
  { id: 'how', t: 'How it works', ico: 'layers', html: `
    <h3>Everything flows bottom to top</h3>
    <div class="pipe"><span class="pipe-b src">Source<small>image, video, webcam or generator</small></span><i>→</i><span class="pipe-b adj">Adjust<small>brightness, contrast, color</small></span><i>→</i><span class="pipe-b fx">Effects<small>applied in order, bottom → top</small></span><i>→</i><span class="pipe-b out">Your art<small>preview &amp; export</small></span></div>
    <p>The <b>Effect stack</b> on the right shows this pipeline from the top down: your newest effect sits at the top and is applied last. <b>Source</b> and <b>Adjust</b> (in blue) are always there, at the bottom.</p>
    <p>Because each effect works on the result of the one below it, order matters. For example, <i>Posterize → Halftone</i> gives bold comic dots, while <i>Halftone → Posterize</i> gives something quite different.</p>` },
  { id: 'library', t: 'Templates and looks', ico: 'star', html: `
    <h3>Three ways to start</h3>
    <dl class="defs">
      <dt>Templates</dt><dd>A whole scene: source + adjustments + effects + canvas, tuned to look great. Applying one replaces everything except your uploaded image.</dd>
      <dt>Looks</dt><dd>An effect recipe. Applying one <b>replaces your effect stack</b> but keeps your image or generator. Save your own with <b>Save current</b>.</dd>
      <dt>Effects</dt><dd>Single building blocks such as Halftone, ASCII or CRT. In <b>Simple</b> mode clicking one swaps the selected effect. In <b>Pro</b> mode it is added on top of the stack.</dd>
      <dt>Generator Layer</dt><dd>An effect that puts any generator (gradient, plasma, halftone waves, clouds…) <i>on top of</i> your image. Mix it with Opacity and Blend, for example a gradient in Overlay or plasma in Soft light.</dd>
      <dt>Source</dt><dd>What goes in: your media, or one of the generators that need no image (3D objects, gradients, noise, type…).</dd>
    </dl>
    <p class="note">The thumbnails are live: they show each option applied to <i>your</i> current image.</p>` },
  { id: 'stack', gap: true, t: 'The effect stack', ico: 'layers', html: `
    <h3>Working with effects</h3>
    <ul class="bul">
      <li><b>Click</b> a row to edit its settings below.</li>
      <li><b>Drag</b> the ⋮⋮ handle to reorder.</li>
      <li><b>Eye</b> hides an effect without deleting it. <b>×</b> removes it (<kbd>⌘Z</kbd> brings it back).</li>
      <li><b>Double-click</b> a name to rename it. <b>Right-click</b> for duplicate, lock, reset and move.</li>
      <li><b>Lock</b> protects an effect from Randomize and Mutate.</li>
    </ul>
    <h4>Pro-mode layer controls</h4>
    <ul class="bul">
      <li><b>Opacity</b> and <b>Blend</b> mix an effect with what is below it. Hover the blend list to preview each mode live.</li>
      <li><b>Brightness mask</b> applies an effect only to the shadows, mids or highlights.</li>
      <li><b>Reveal windows</b> applies an effect only inside circles you paint onto the canvas: click or drag like a brush, and start a stroke on a window to erase.</li>
      <li><b>Seed</b> re-rolls the random pattern of an effect without changing its settings.</li>
    </ul>` },
  { id: 'controls', t: 'Settings and sliders', ico: 'sliders', html: `
    <h3>How the controls work</h3>
    <ul class="bul">
      <li><b>Drag</b> a slider, or <b>drag the number</b> to scrub. <b>Click the number</b> to type an exact value.</li>
      <li>Hold <kbd>⇧</kbd> for fine control. Sliders gently snap to their default (the small tick mark).</li>
      <li><b>Double-click a label</b> to reset that one setting. The ↺ button resets the whole effect.</li>
      <li><b>More settings</b> holds advanced options. It opens by itself if you have changed one.</li>
      <li>Hover any dropdown option to <b>preview it live</b> before choosing.</li>
      <li><b>Simple and Pro</b> (above the effect stack): Simple keeps a single effect (picking another swaps it) with the essential settings. Pro lets you stack several different effects, one of each kind, and unlocks blend modes, masks and animation.</li>
    </ul>` },
  { id: 'anim', t: 'Animation', ico: 'lfo', html: `
    <h3>Make it move</h3>
    <p>Some sources and effects move on their own (3D objects, noise, digital rain, VHS…). The timeline badge says <b>Seamless loop</b> when something is moving and <b>Still</b> when nothing is.</p>
    <ul class="bul">
      <li>In <b>Pro</b> mode, click <b>∿</b> beside any slider to animate it with an LFO (wave, cycles, depth, phase).</li>
      <li>Every animation is built to loop perfectly inside the <b>Loop</b> length, so exported GIFs and videos repeat without a jump.</li>
      <li><kbd>Space</kbd> plays or pauses. Drag the timeline to scrub. With playback paused, <kbd>←</kbd> <kbd>→</kbd> step frames.</li>
    </ul>` },
  { id: 'random', t: 'Randomize', ico: 'dice', html: `
    <h3>When you want a surprise</h3>
    <dl class="defs">
      <dt>Randomize <kbd>R</kbd></dt><dd>Everything: a new generator (your own image is always kept), new effects and new colors.</dd>
      <dt>▾ menu</dt><dd>Effects only · Colors only · Settings only · Selected layer · Generator only · Random template · Random look.</dd>
      <dt>Mutate <kbd>M</kbd></dt><dd>Nudges every setting a little. Great for exploring variations of something you like.</dd>
    </dl>
    <p class="note">Lock an effect (right-click it) to keep it while you randomize the rest.</p>` },
  { id: 'export', gap: true, t: 'Exporting', ico: 'download', html: `
    <h3>Which format?</h3>
    <dl class="defs">
      <dt>PNG</dt><dd>Best for stills, and lossless for crisp dither pixels. Scale it up 2–4× for print.</dd>
      <dt>SVG</dt><dd>True vectors. Pixel art becomes merged rectangles, and ASCII becomes real, editable text.</dd>
      <dt>GIF</dt><dd>Seamless loops. Dithered looks keep their exact palette.</dd>
      <dt>MP4</dt><dd>High-quality video, rendered frame by frame (WebM is the fallback).</dd>
      <dt>Text / HTML</dt><dd>The actual characters from an ASCII or Braille effect.</dd>
      <dt>Web embed</dt><dd>A live version for your website. It animates, reacts to the cursor, clicks and scroll, and pauses when off-screen. Export one <b>.js</b> file and paste the embed code, or a standalone <b>.html</b> page for an iframe.</dd>
      <dt>Project</dt><dd>Saves your settings to reopen later. <b>Share link</b> (top bar) copies a link to this exact look.</dd>
    </dl>
    <p class="note"><b>Re-render</b> scaling redraws at high resolution. <b>Crisp pixels</b> enlarges the exact pixels, which is ideal for pixel art.</p>` },
  { id: 'web', t: 'Interactive web effects', ico: 'cursor', html: `
    <h3>Make it react</h3>
    <p>Any setting can follow the cursor, clicks or page scroll. In <b>Pro</b> mode, click the <b>∿</b> button beside a slider and choose <b>React to…</b>. Remove it again with the <b>×</b> on its panel, or right-click the panel. Try it right on the canvas: the editor responds exactly like the web version will.</p>
    <ul class="bul">
      <li><b>Mouse left/right, up/down</b> moves a setting with the cursor (great for centers, angles and offsets).</li>
      <li><b>Hover</b> eases in while the cursor is over the artwork. <b>Cursor speed</b> reacts to fast movement. <b>Click pulse</b> fires on every click or tap.</li>
      <li><b>Scroll progress</b> follows the page scroll in a web embed. Use <i>Preview scroll</i> to try it here.</li>
      <li><b>Reveal windows</b> with <i>follow cursor</i> turns an effect into a lens that tracks the pointer.</li>
    </ul>
    <h4>Live effects and sources</h4>
    <ul class="bul">
      <li><b>Fluid</b> (Effects → Interactive) is a real fluid simulation: drag the cursor to stir it, click for a splash. <i>Liquid</i> warps the picture, <i>Ink</i> paints glowing smoke, <i>Thermal</i> leaves a heat-camera trail. <b>Self-stir</b> keeps it moving with no cursor, for GIF and video exports.</li>
      <li><b>3D Object → 3D text</b> turns any words into an extruded 3D object in any font. <b>Follow cursor</b> makes any 3D object turn toward the pointer.</li>
      <li><b>Glow Clouds</b> (Source) is a drifting nebula; the cursor carries a light through it.</li>
      <li><b>Particles</b> rebuilds the picture from up to 250,000 particles that scatter from the cursor and spring home. <b>Water Ripples</b> turns it into a pool. <b>Pinch / Bulge</b> is a lens that follows the pointer.</li>
      <li><b>Dot Swarm</b> and <b>Particle Logo</b>: set <b>Assemble</b> to <i>Every loop</i> and the picture forms out of a swarm of dots at the start of each loop.</li>
      <li><b>Blob Track</b> (Effects → Display) draws computer-vision boxes, labels and lines on bright, dark, sharp or moving areas.</li>
      <li><b>3D Model</b> (Source): drop a <b>.glb</b>, <b>.obj</b> or <b>.stl</b> file anywhere. 3D Object and 3D Model share studio materials: metal, chrome, liquid metal, glass, jade, iridescent and clay.</li>
    </ul>
    <p>Start from the <b>Interactive</b> templates, then export with <b>Web embed</b>. The embed code works anywhere you can paste HTML: Webflow and Framer embed blocks, WordPress, Squarespace or your own site.</p>
    <p class="note">Embeds render at the visitor's screen sharpness, cap their frame rate, pause off-screen and respect reduced-motion settings. Error Diffusion and Pixel Sort run on the CPU, so prefer GPU effects for smooth embeds.</p>` },
  { id: 'canvas', t: 'Canvas and view', ico: 'focus', html: `
    <h3>Getting around</h3>
    <ul class="bul">
      <li><b>Scroll</b> or drag to pan (on interactive scenes and reveal windows, dragging the picture paints or stirs instead; hold <kbd>Space</kbd> to pan). The picture always stays partly in view. <kbd>⌘</kbd> + scroll or pinch to zoom. <kbd>0</kbd> fits the view and <kbd>1</kbd> shows actual pixels.</li>
      <li><kbd>C</kbd> shows a before/after split. Drag the round handle to compare.</li>
      <li><kbd>F</kbd> is focus mode, which hides the panels.</li>
      <li><b>Right-click the canvas</b> for quick actions: pick a color, copy the image, add windows and more.</li>
      <li>Some effects (Ripple, Twirl, Text Overlay…) show a <b>handle</b> on the canvas. Drag it to move their center.</li>
      <li>Change the canvas size from the size in the top-left corner of the canvas or the Source settings.</li>
    </ul>` },
  { id: 'tips', t: 'Tips', ico: 'wand', html: `
    <h3>What makes it look good</h3>
    <ul class="bul">
      <li><b>Contrast first.</b> Most dithers and halftones look far better with a little extra contrast (Adjust → Contrast +0.2).</li>
      <li><b>Pixel size matters.</b> 1–2 px reads as texture; 3–6 px reads as retro pixel art.</li>
      <li><b>Fewer colors, more style.</b> Two to four-color palettes feel intentional. Try the palette library or <i>extract from image</i>.</li>
      <li><b>Finish lightly.</b> A touch of Bloom, Grain or Vignette on top makes almost anything feel finished.</li>
      <li><b>Dark images</b> often need Exposure or Gamma raised before ASCII and Digital Rain effects come alive.</li>
    </ul>` },
  { id: 'recipes', gap: true, t: 'Recipes', ico: 'wand', html: '' },
  { id: 'keys', t: 'Keyboard shortcuts', ico: 'help', html: '' },
  { id: 'about', t: 'About', ico: 'sparkle', html: `
    <div class="about">
      <div class="about-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.5l10.8 6.25v12.5L16 28.5 5.2 22.25V9.75z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 9.5l5.6 3.25v6.5L16 22.5l-5.6-3.25v-6.5z" fill="currentColor" opacity=".9"/></svg></div>
      <h3>Phosphor <small>FX Lab</small></h3>
      <p class="about-by">Designed and built by <a href="https://stefantilke.com" target="_blank" rel="noopener">Stefan Tilke</a></p>
      <p>It's an effects studio for designers. You can turn photos and video into dithered, printed, glitched and glowing art, or build backgrounds for the web that follow the cursor, and save them as images, vectors, GIFs, video or a live embed.</p>
      <ul class="about-facts">
        <li><b>${Object.keys(EFFECTS).length}</b><span>effects</span></li>
        <li><b>${TEMPLATES.length}</b><span>templates</span></li>
        <li><b>${TEMPLATES.filter((t) => t.g === 'Web & UI').length}</b><span>made for web</span></li>
        <li><b>${Object.keys(GENS).length}</b><span>generators</span></li>
      </ul>
      <p class="note">Everything runs on your own computer, so your images never leave it. The whole app is one file, written from scratch.</p>
    </div>` },
];
const KEYS = [['Play / pause', 'Space'], ['Undo / redo', '⌘Z / ⇧⌘Z'], ['Randomize everything', 'R'], ['Randomize layer', '⇧R'], ['Mutate', 'M'], ['Search everything', '⌘K'], ['Browse effects', 'A'],
  ['Export', '⌘E'], ['Quick PNG', '⌘S'], ['Copy image', '⇧⌘C'], ['Before / after', 'C'], ['Focus mode', 'F'], ['Fit / 100%', '0 / 1'], ['Zoom', '+ / − or ⌘ scroll'],
  ['Pan', 'Drag · scroll'], ['Hide layer', 'H'], ['Duplicate layer', '⌘D'], ['Delete layer', '⌫'], ['Select layer', '[ / ]'], ['Move layer', '⌥↑ / ⌥↓'], ['Step frame (paused)', '← / →'], ['Paste image', '⌘V'], ['Help', '?']];

const Help = {
  open(topic = 'start') {
    Pop.closeAll();
    const nav = h('nav.help-nav');
    const body = h('div.help-body');
    const show = (id) => {
      const t = HELP_TOPICS.find((x) => x.id === id) || HELP_TOPICS[0];
      $$('button', nav).forEach((b) => b.classList.toggle('on', b.dataset.id === t.id));
      body.innerHTML = keyText(t.html);
      if (t.id === 'recipes') {
        body.append(h('h3', { text: 'Learn by building' }), h('p', { text: 'Short recipes you follow on your own canvas. Each step explains one idea, and "Do it for me" does it for you. You can undo back to what you had before.' }),
          h('div.recipes', null, RECIPES.map((r) => h('button.recipe', { onclick: () => { m.close(); Coach.start(r.id); } }, h('b', { text: r.t }), h('span', { text: r.d }), h('small', { text: `${r.steps.length} steps` })))));
      }
      if (t.id === 'keys') body.append(h('h3', { text: 'Keyboard shortcuts' }), h('div.keys', null, KEYS.map(([a, b]) => h('div.key-row', null, h('span', { text: a }), h('kbd', { text: keyText(b) })))));
      body.scrollTop = 0;
    };
    nav.append(...HELP_TOPICS.map((t) => h('button', { 'data-id': t.id, class: t.gap ? 'gap' : '', text: t.t, onclick: () => show(t.id) })));
    nav.append(h('div.help-nav-sep'), h('button.tour-btn', { onclick: () => { m.close(); Tour.start(); } }, svgIcon('play'), 'Take the tour'));
    const m = modal({ title: 'Help', width: 960, cls: 'help-modal tall', body: h('div.help', null, nav, body) });
    show(topic);
  },
};

// ---------- Recipes: hands-on lessons that build a stack step by step ----------
// Each step explains one idea and can do the work for you, so the result is guaranteed to look good.
const recipeFresh = () => { if (App.media) App.doc.source.kind = 'media'; App.setMode('pro'); App.doc.layers = []; App.doc.adjust = paramDefaults(ADJUST_DEF); App.change({ stack: true, inspector: true, now: true }); };
const recipeAdd = (type, p) => { const L = App.addLayer(type, {}, { index: App.doc.layers.length }); Object.assign(L.p, p || {}); App.select(L.id); App.change({ inspector: true }); return L; };
const RECIPES = [
  { id: 'poster', t: 'Retro print poster', d: 'Four effects, about a minute. You will learn how stacking works.', steps: [
    { t: 'Start with a photo', b: 'Any photo works. We will use the sample (or keep yours if you dropped one in).', run: async () => { if (!App.media) await App.loadSample(); recipeFresh(); } },
    { t: 'Boost the contrast', b: 'Print effects love contrast. <b>Adjust</b> sits in the blue <b>Base</b> section and runs before every effect.', run: () => { Object.assign(App.doc.adjust, { contrast: 0.3, gamma: 1.1 }); App.select('adj'); App.change({ inspector: true }); } },
    { t: 'Flatten the colors', b: '<b>Posterize</b> cuts the photo to a few flat tones, like screen-printed ink.', run: () => recipeAdd('posterize', { levels: 5 }) },
    { t: 'Print it in dots', b: '<b>Halftone</b> turns those tones into print dots. It sits <i>above</i> Posterize in the stack, so it works on the flattened colors.', run: () => recipeAdd('halftone', { mode: 'color', cell: 10, paper: '#f3ead8' }) },
    { t: 'Add paper texture', b: 'A little <b>Film Grain</b> on top makes it feel printed. Try dragging it below Halftone afterwards to see how order changes the look.', run: () => recipeAdd('grain', { amount: 0.14, animate: false }) },
    { t: 'Done!', b: 'Press <kbd>⌘S</kbd> to save a PNG, or <b>Export</b> for SVG and more. Tweak any setting on the right; <kbd>⌘Z</kbd> undoes anything.', run: null },
  ] },
  { id: 'hud', t: 'Glowing sci-fi HUD', d: 'Dither, glow and a heads-up display. You will learn palettes and finishing effects.', steps: [
    { t: 'Start with a photo', b: 'We will build on the sample photo (or yours).', run: async () => { if (!App.media) await App.loadSample(); recipeFresh(); } },
    { t: 'Dither in amber', b: '<b>Ordered Dither</b> rebuilds the picture from a pattern of two to four colors. The palette sets the mood: hover a palette in the <b>Library</b> to preview it.', run: () => recipeAdd('ordered', { matrix: 'bayer8', pixel: 2, pal: (paletteByName('Gold Circuit') || PALETTES[0]).c.slice() }) },
    { t: 'Make it glow', b: '<b>Bloom</b> lets the bright parts bleed light, like a screen in the dark.', run: () => recipeAdd('bloom', { threshold: 0.45, radius: 22, intensity: 0.9, tint: '#ffcf6b' }) },
    { t: 'Frame it', b: '<b>HUD Overlay</b> adds brackets, ticks and a scan sweep. It animates, so press <kbd>Space</kbd> to play.', run: () => recipeAdd('hud', { color: '#f39c34', opacity: 0.7 }) },
    { t: 'Say something', b: '<b>Text Overlay</b> types a caption. Double-click the text field on the right to write your own, or right-click the canvas and choose <b>Add text here</b>.', run: () => recipeAdd('caption', { text: 'SIGNAL ACQUIRED', type: true, cursor: true }) },
    { t: 'Done!', b: 'Export as a GIF or MP4: the animation loops seamlessly.', run: null },
  ] },
  { id: 'web', t: 'Interactive web effect', d: 'Make a picture react to the cursor, then put it on a website.', steps: [
    { t: 'Start with a photo', b: 'We will use the sample photo (or yours).', run: async () => { if (!App.media) await App.loadSample(); recipeFresh(); } },
    { t: 'Choose a look', b: 'A two-color dither gives a bold graphic look.', run: () => recipeAdd('ordered', { matrix: 'bayer4', pixel: 2, pal: ['#0d1a8c', '#f2efe6'] }) },
    { t: 'Cut a lens', b: '<b>Reveal windows</b> with <i>Invert</i> cuts a hole in the effect that follows the cursor, showing the real photo underneath. Move your mouse over the canvas.', run: () => { const L = App.doc.layers.find((l) => l.type === 'ordered') || recipeAdd('ordered', { matrix: 'bayer4', pixel: 2, pal: ['#0d1a8c', '#f2efe6'] }); L.spots = { on: true, list: [], radius: 0.2, feather: 0.45, follow: true, invert: true }; App.change({ inspector: true, stack: true }); } },
    { t: 'Make it breathe', b: 'Any slider can react to the cursor. Here <b>Pixel size</b> grows when the cursor moves fast: click the <b>∿</b> button beside a slider and pick <b>React to…</b> to do this yourself.', run: () => { const L = App.doc.layers.find((l) => l.type === 'ordered') || recipeAdd('ordered', { matrix: 'bayer4', pixel: 2, pal: ['#0d1a8c', '#f2efe6'] }); (L.ix ||= {}).pixel = { on: true, src: 'speed', amount: 0.35, smooth: 0.5 }; App.change({ inspector: true, stack: true }); } },
    { t: 'Put it on a website', b: 'Open <b>Export → Web embed</b>. You get one small file and a snippet to paste into any site; it reacts there exactly like it does here.', run: () => { Export.open(); setTimeout(() => [...document.querySelectorAll('.ex-fmt')].find((b) => b.textContent.includes('Web'))?.click(), 50); } },
  ] },
];
// ---------- Welcome: the first thing a new visitor sees, and the app's "about" afterwards ----------
const Welcome = {
  el: null,
  open() {
    if (this.el) return;
    Pop.closeAll(); Tip.hide();
    const back = document.activeElement;
    const art = h('div.wel-art', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4, 5].map((k) => { const i = h('i'); i.style.setProperty('--k', k); return i; }));
    art.style.setProperty('--art', `url(${WELCOME_ART})`);
    const card = h('div.wel-card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Welcome to Phosphor', tabindex: '-1' }, art,
      h('button.ib.wel-x', { 'aria-label': 'Close', onclick: () => close() }, svgIcon('close', 18)),
      h('div.wel-body', null,
        h('div', null,
          h('h1', { text: 'Welcome to Phosphor' }),
          h('p', { text: `It's a creative tool for turning photos and video into something new. You can dither them, print them, glitch them, or rebuild them out of type. You can also make backgrounds for websites that move and follow the cursor. There are ${Object.keys(EFFECTS).length} effects and ${TEMPLATES.length} templates to play with, and your images never leave your computer.` }),
          h('p.wel-by', null, 'Made by ', h('a', { href: 'https://stefantilke.com', target: '_blank', rel: 'noopener', text: 'Stefan Tilke' }))),
        h('div.wel-act', null,
          h('button.btn.acc.lg', { text: 'Start creating', onclick: () => close() }),
          h('button.btn.lg', { text: 'Take the tour', onclick: () => { close(); Tour.start(); } }))));
    const wrap = h('div.welcome', { onpointerdown: (e) => { if (e.target === wrap) close(); } }, card);
    const key = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close(); else trapTab(card, e);
    };
    const close = () => {
      if (!this.el) return; this.el = null;
      store.set('welcomed', true);
      removeEventListener('keydown', key, true);
      leave(220, wrap); back?.focus?.({ preventScroll: true });
    };
    this.el = wrap; document.body.append(wrap); card.focus({ preventScroll: true });
    addEventListener('keydown', key, true);
  },
};

// Where we are, where we have been, what is left. Back and Next always sit in the same two places.
function stepNav({ n, go, done }) {
  const back = h('button.btn.ghost', { text: 'Back', onclick: () => go(-1) }), next = h('button.btn.acc', { text: 'Next', onclick: () => go(1) });
  const dots = Array.from({ length: n }, (_, k) => h('button', { 'aria-label': `Step ${k + 1} of ${n}`, onclick: () => go(0, k) }));
  return {
    el: h('div.tour-nav', null, back, h('div.dots', null, dots), next), back, next,
    set(i) {
      back.style.visibility = i ? '' : 'hidden'; next.textContent = i === n - 1 ? done : 'Next';
      dots.forEach((d, k) => { d.className = k < i ? 'past' : k === i ? 'now' : ''; k === i ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'); });
    },
  };
}
const Coach = {
  el: null,
  start(id) {
    const r = RECIPES.find((x) => x.id === id); if (!r) return;
    this.close(); this.r = r; this.i = 0; this.done = {};
    this.k = h('div.coach-k');
    this.steps = r.steps.map((s) => h('div', null, h('div.coach-t', { text: s.t }), h('div.coach-b', { html: keyText(s.b) })));
    this.run = h('button.btn.coach-do', { onclick: async () => { const i = this.i; this.run.disabled = true; try { await r.steps[i].run(); } finally { this.run.disabled = false; } this.done[i] = true; if (this.el && this.i === i) this.go(i < r.steps.length - 1 ? 1 : 0); } }, svgIcon('wand'), h('span', { text: 'Do it for me' }));
    this.nav = stepNav({ n: r.steps.length, done: 'Finish', go: (d, to) => this.go(d, to) });
    this.el = h('div.coach', { role: 'dialog', 'aria-label': r.t }, this.k, h('div.tour-text', null, this.steps), h('button.ib.sm.tour-x', { 'aria-label': 'Close', onclick: () => this.close() }, svgIcon('close')), this.run, this.nav.el);
    document.body.append(this.el);
    this.go(0);
  },
  go(d, to) {
    const n = this.r.steps.length, i = to ?? this.i + d;
    if (i >= n) return this.close();
    this.i = Math.max(0, i);
    const st = this.r.steps[this.i], todo = st.run && !this.done[this.i];
    this.k.textContent = `${this.r.t}, step ${this.i + 1} of ${n}`;
    this.steps.forEach((s, k) => s.classList.toggle('on', k === this.i));
    this.run.classList.toggle('off', !todo);
    this.nav.set(this.i);
  },
  close() { if (this.el) leave(160, this.el); this.el = null; },
};

// Each step lights up one part of the screen. `m` is what to light on a phone, where the panels are sheets.
const TOUR = [
  { sel: '.tabs', m: '#mobileNav', t: 'Your library', b: 'Everything you can pick from lives here. <b>Templates</b> are finished scenes, <b>Looks</b> are mixes of effects, <b>Effects</b> are the single building blocks, and <b>Source</b> is your own image or video.' },
  { sel: '#panelLeft', m: '#mobileNav [data-m="start"]', t: 'Start with a template', b: 'Click one and it loads straight onto the canvas. The thumbnails are live, so you can see what each one does to your own picture.', before: () => innerWidth > 900 && UI.tab('start') },
  { sel: '#viewport', t: 'Your canvas', b: 'Drop in a photo or a video anywhere. Scroll to move around, <kbd>⌘</kbd> and scroll to zoom, and hold up the original next to it with <kbd>C</kbd>.' },
  { sel: '.stack-head', to: '#stack', m: '#mobileNav [data-m="stack"]', t: 'The effect stack', b: 'These are the effects on your picture, applied from the bottom up. Click one to edit it, drag it to change the order, or hide it with the eye.' },
  { sel: '#inspector', m: '#mobileNav [data-m="stack"]', t: 'Settings', b: 'These belong to whatever you picked in the stack. Drag a slider or the number itself, and double-click a label to put it back.' },
  { sel: '#modeSeg', m: '#mobileNav [data-m="stack"]', t: 'Simple or Pro', b: '<b>Simple</b> keeps one effect and only the settings you need. <b>Pro</b> lets you stack as many as you like, with blend modes, masks and animation.' },
  { sel: '#timeline', t: 'Timeline', b: 'When something moves, it always loops without a jump. <kbd>Space</kbd> plays and pauses, and you can drag to any moment.' },
  { sel: '#randSplit', t: 'Randomize', b: 'Press <kbd>R</kbd> until you see something you like. The arrow next to it lets you change only the colors, the effects or the settings. <kbd>⌘Z</kbd> takes you back.' },
  { sel: '#btnExport', t: 'Export', b: 'Save it as an image, a vector, a GIF or a video. You can also export a live version for a website that still reacts to the cursor.' },
  { sel: '#btnHelp', t: 'Help is always here', b: 'The guide, the shortcuts and a few hands-on recipes are behind this button. You can take this tour again from there too.' },
];
const Tour = {
  on: false,
  start() {
    if (this.on) return; this.on = true;
    Pop.closeAll(); Coach.close(); Tip.hide();
    if ($('#app').classList.contains('focus')) App.toggleFocus();
    const phone = innerWidth <= 900; if (phone) UI.closeMobile();
    let i = 0;
    const spot = h('div.tour-spot'), block = h('div.tour-block'), count = h('div.coach-k', { 'aria-live': 'polite' });
    const steps = TOUR.map((s) => h('div', null, h('div.tour-t', { text: s.t }), h('div.tour-b', { html: keyText(s.b) })));
    const nav = stepNav({ n: TOUR.length, done: 'Done', go: (d, to) => go(d, to) });
    const card = h('div.tour-card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tour', tabindex: '-1' }, count, h('div.tour-text', null, steps),
      h('button.ib.sm.tour-x', { 'aria-label': 'Close the tour', onclick: () => end() }, svgIcon('close')), nav.el);
    document.body.append(block, spot, card); card.focus({ preventScroll: true });
    const end = () => { if (!this.on) return; this.on = false; leave(160, spot, card, block); removeEventListener('keydown', key, true); removeEventListener('resize', place); store.set('seenTour', true); };
    const key = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') return end();
      if (e.key === 'ArrowRight') return go(1);
      if (e.key === 'ArrowLeft') return go(-1);
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') return go(1);
      trapTab(card, e);
    };
    const place = () => {
      const s = TOUR[i], el = $(innerWidth <= 900 && s.m ? s.m : s.sel); if (!el) return;
      const a = el.getBoundingClientRect(), b = innerWidth > 900 && s.to ? $(s.to).getBoundingClientRect() : a;   // a step can span two elements
      const r = { left: Math.min(a.left, b.left), top: a.top, right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }, pad = 4, x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
      Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: Math.min(r.right + pad, innerWidth - 4) - x + 'px', height: Math.min(r.bottom + pad, innerHeight - 4) - y + 'px' });
    };
    const go = (d, to) => {
      const k = to ?? i + d;
      if (k >= TOUR.length) return end();
      i = Math.max(0, k);
      TOUR[i].before?.();
      count.textContent = `Step ${i + 1} of ${TOUR.length}`;
      steps.forEach((s, n) => { s.classList.toggle('on', n === i); s.setAttribute('aria-hidden', String(n !== i)); });
      nav.set(i); place();
      spot.classList.remove('ping'); void spot.offsetWidth; spot.classList.add('ping');   // one soft ripple says "look here"
    };
    addEventListener('keydown', key, true); addEventListener('resize', place);
    go(0); requestAnimationFrame(() => requestAnimationFrame(() => spot.classList.add('move')));
  },
};
