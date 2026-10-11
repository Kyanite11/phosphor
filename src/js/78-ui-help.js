// ============================================================
// Help center + guided tour
// ============================================================

const HELP_TOPICS = [
  { id: 'start', t: 'Quick start', ico: 'sparkle', html: `
    <h3>What Phosphor does</h3>
    <p class="lead">Phosphor is a real-time effects studio that runs in your browser. Start from a photo, a video or a generated scene, stack GPU effects, make it move or react to the cursor, and export it ready to use.</p>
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
  { id: 'library', t: 'Templates, Looks & Effects', ico: 'star', html: `
    <h3>Three ways to start</h3>
    <dl class="defs">
      <dt>Templates</dt><dd>A whole scene: source + adjustments + effects + canvas, tuned to look great. Applying one replaces everything except your uploaded image.</dd>
      <dt>Looks</dt><dd>An effect recipe. Applying one <b>replaces your effect stack</b> but keeps your image or generator. Save your own with <b>Save current</b>.</dd>
      <dt>Effects</dt><dd>Single building blocks such as Halftone, ASCII or CRT. In <b>Simple</b> mode clicking one swaps the selected effect. In <b>Pro</b> mode it is added on top of the stack.</dd>
      <dt>Generator Layer</dt><dd>An effect that puts any generator (gradient, plasma, halftone waves, clouds…) <i>on top of</i> your image. Mix it with Opacity and Blend, for example a gradient in Overlay or plasma in Soft light.</dd>
      <dt>Source</dt><dd>What goes in: your media, or one of the generators that need no image (3D objects, gradients, noise, type…).</dd>
    </dl>
    <p class="note">The thumbnails are live: they show each option applied to <i>your</i> current image.</p>` },
  { id: 'stack', t: 'The effect stack', ico: 'layers', html: `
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
  { id: 'controls', t: 'Settings & sliders', ico: 'sliders', html: `
    <h3>Every control, faster</h3>
    <ul class="bul">
      <li><b>Drag</b> a slider, or <b>drag the number</b> to scrub. <b>Click the number</b> to type an exact value.</li>
      <li>Hold <kbd>⇧</kbd> for fine control. Sliders gently snap to their default (the small tick mark).</li>
      <li><b>Double-click a label</b> to reset that one setting. The ↺ button resets the whole effect.</li>
      <li><b>More settings</b> holds advanced options. It opens by itself if you have changed one.</li>
      <li>Hover any dropdown option to <b>preview it live</b> before choosing.</li>
      <li><b>Simple / Pro</b> (top bar): Simple keeps a single effect (picking another swaps it) with the essential settings. Pro lets you stack several different effects, one of each kind, and unlocks blend modes, masks and animation.</li>
    </ul>` },
  { id: 'anim', t: 'Animation & the timeline', ico: 'lfo', html: `
    <h3>Make it move</h3>
    <p>Some sources and effects move on their own (3D objects, noise, digital rain, VHS…). The timeline badge says <b>SEAMLESS LOOP</b> when something is moving and <b>STATIC</b> when nothing is.</p>
    <ul class="bul">
      <li>In <b>Pro</b> mode, click <b>∿</b> beside any slider to animate it with an LFO (wave, cycles, depth, phase).</li>
      <li>Every animation is built to loop perfectly inside the <b>Loop</b> length, so exported GIFs and videos repeat without a jump.</li>
      <li><kbd>Space</kbd> plays or pauses. Drag the timeline to scrub. With playback paused, <kbd>←</kbd> <kbd>→</kbd> step frames.</li>
    </ul>` },
  { id: 'random', t: 'Randomize', ico: 'dice', html: `
    <h3>Happy accidents, on demand</h3>
    <dl class="defs">
      <dt>Randomize <kbd>R</kbd></dt><dd>Everything: a new generator (your own image is always kept), new effects and new colors.</dd>
      <dt>▾ menu</dt><dd>Effects only · Colors only · Settings only · Selected layer · Generator only · Random template · Random look.</dd>
      <dt>Mutate <kbd>M</kbd></dt><dd>Nudges every setting a little. Great for exploring variations of something you like.</dd>
    </dl>
    <p class="note">Lock an effect (right-click it) to keep it while you randomize the rest.</p>` },
  { id: 'export', t: 'Exporting', ico: 'download', html: `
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
  { id: 'canvas', t: 'Canvas & view', ico: 'focus', html: `
    <h3>Getting around</h3>
    <ul class="bul">
      <li><b>Scroll</b> or drag to pan (on interactive scenes and reveal windows, dragging the picture paints or stirs instead; hold <kbd>Space</kbd> to pan). The picture always stays partly in view. <kbd>⌘</kbd> + scroll or pinch to zoom. <kbd>0</kbd> fits the view and <kbd>1</kbd> shows actual pixels.</li>
      <li><kbd>C</kbd> shows a before/after split. Drag the diamond to compare.</li>
      <li><kbd>F</kbd> is focus mode, which hides the panels.</li>
      <li><b>Right-click the canvas</b> for quick actions: pick a color, copy the image, add windows and more.</li>
      <li>Some effects (Ripple, Twirl, Text Overlay…) show a <b>handle</b> on the canvas. Drag it to move their center.</li>
      <li>Change the canvas size from the size chip (top-left of the canvas) or the Source settings.</li>
    </ul>` },
  { id: 'tips', t: 'Tips for great results', ico: 'wand', html: `
    <h3>What makes it look good</h3>
    <ul class="bul">
      <li><b>Contrast first.</b> Most dithers and halftones look far better with a little extra contrast (Adjust → Contrast +0.2).</li>
      <li><b>Pixel size matters.</b> 1–2 px reads as texture; 3–6 px reads as retro pixel art.</li>
      <li><b>Fewer colors, more style.</b> Two to four-color palettes feel intentional. Try the palette library or <i>extract from image</i>.</li>
      <li><b>Finish lightly.</b> A touch of Bloom, Grain or Vignette on top makes almost anything feel finished.</li>
      <li><b>Dark images</b> often need Exposure or Gamma raised before ASCII and Digital Rain effects come alive.</li>
    </ul>` },
  { id: 'recipes', t: 'Recipes (hands-on)', ico: 'wand', html: '' },
  { id: 'keys', t: 'Keyboard shortcuts', ico: 'help', html: '' },
  { id: 'about', t: 'About', ico: 'sparkle', html: `
    <div class="about">
      <div class="about-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3.5l10.8 6.25v12.5L16 28.5 5.2 22.25V9.75z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 9.5l5.6 3.25v6.5L16 22.5l-5.6-3.25v-6.5z" fill="currentColor" opacity=".9"/></svg></div>
      <h3>Phosphor <small>FX Lab</small></h3>
      <p class="about-by">Designed and built by <a href="https://stefantilke.com" target="_blank" rel="noopener">Stefan Tilke</a></p>
      <p>A real-time visual effects studio for designers. Turn photos and video into dithered, printed, glitched and glowing art, or build interactive backgrounds, glass, light and 3D visuals for the web, then ship them as images, vector SVG, GIF, video or a live embed that drops straight into a website.</p>
      <ul class="about-facts">
        <li><b>${Object.keys(EFFECTS).length}</b><span>effects</span></li>
        <li><b>${TEMPLATES.length}</b><span>templates</span></li>
        <li><b>${TEMPLATES.filter((t) => t.g === 'Web & UI').length}</b><span>made for web</span></li>
        <li><b>${Object.keys(GENS).length}</b><span>generators</span></li>
      </ul>
      <p class="note">Production-ready: embeds size themselves to any container, react to cursor and scroll, respect reduced motion and pause off-screen. Everything runs locally on your GPU, so your images never leave your computer. One self-contained file, written from scratch.</p>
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
      body.innerHTML = t.html;
      if (t.id === 'recipes') {
        body.append(h('h3', { text: 'Learn by building' }), h('p', { text: 'Short, guided recipes. Each step explains one idea, and "Do it for me" builds it on your canvas, so you always end up with something good. Your current work is kept in undo history.' }),
          h('div.recipes', null, RECIPES.map((r) => h('button.recipe', { onclick: () => { m.close(); Coach.start(r.id); } }, h('b', { text: r.t }), h('span', { text: r.d }), h('small', { text: `${r.steps.length} steps` })))));
      }
      if (t.id === 'keys') body.append(h('h3', { text: 'Keyboard shortcuts' }), h('div.keys', null, KEYS.map(([a, b]) => h('div.key-row', null, h('span', { text: a }), h('kbd', { text: b })))));
      body.scrollTop = 0;
    };
    nav.append(...HELP_TOPICS.map((t) => h('button', { 'data-id': t.id, onclick: () => show(t.id) }, svgIcon(t.ico), t.t)));
    nav.append(h('div.help-nav-sep'), h('button.tour-btn', { onclick: () => { m.close(); Tour.start(); } }, svgIcon('play'), 'Take the tour'), h('button.tour-btn', { onclick: () => show('recipes') }, svgIcon('wand'), 'Try a recipe'));
    const m = modal({ title: 'Help', sub: 'How Phosphor works', width: 940, body: h('div.help', null, nav, body) });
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
const Coach = {
  el: null,
  start(id) {
    const r = RECIPES.find((x) => x.id === id); if (!r) return;
    this.close(); this.r = r; this.i = 0;
    this.el = h('div.coach', { role: 'dialog', 'aria-label': r.t }); document.body.append(this.el);
    this.draw();
  },
  draw() {
    const r = this.r, st = r.steps[this.i], last = this.i === r.steps.length - 1, done = this.done?.[this.i];
    this.el.innerHTML = '';
    this.el.append(
      h('div.coach-top', null, h('span.coach-k', { text: `Recipe · ${r.t}` }), h('span.grow'), h('button.ib.sm', { 'data-tip': 'Close', onclick: () => this.close() }, svgIcon('close'))),
      h('div.coach-dots', null, r.steps.map((_, k) => h('i', { class: k < this.i ? 'past' : k === this.i ? 'now' : '' }))),
      h('div.coach-t', { text: `${this.i + 1}. ${st.t}` }), h('div.coach-b', { html: st.b }),
      h('div.coach-f', null,
        this.i > 0 ? h('button.btn.sm.ghost', { onclick: () => { this.i--; this.draw(); } }, 'Back') : h('span'),
        h('span.grow'),
        st.run && !done ? h('button.btn.sm.acc', { onclick: async () => { await st.run(); (this.done ||= {})[this.i] = true; if (!last) { this.i++; } this.draw(); } }, svgIcon('wand'), 'Do it for me') : null,
        !last ? h('button.btn.sm', { onclick: () => { this.i++; this.draw(); } }, st.run && !done ? 'Skip' : 'Next', svgIcon('chevright')) : h('button.btn.sm.acc', { onclick: () => this.close() }, 'Finish')));
  },
  close() { this.el?.remove(); this.el = null; this.done = {}; },
};

const TOUR = [
  { sel: '.tabs', t: 'Your library', b: 'Four tabs: <b>Templates</b> are complete scenes, <b>Looks</b> has effect recipes, <b>Effects</b> has single building blocks, and <b>Source</b> is your image or a generator.', side: 'right' },
  { sel: '#tabStart .cards', t: 'Start with a template', b: 'Click any card to load a finished, tuned scene. Thumbnails are live previews.', side: 'right', before: () => UI.tab('start') },
  { sel: '#viewport', t: 'Your canvas', b: 'Drop an image anywhere. Scroll to pan, <kbd>⌘</kbd>-scroll to zoom, <kbd>C</kbd> for before/after, and right-click for quick actions.', side: 'center' },
  { sel: '#stack', t: 'The effect stack', b: 'Effects are applied bottom to top, on top of your Source and Adjust. Click to edit, drag to reorder, eye to hide, × to remove.', side: 'left' },
  { sel: '#inspector', t: 'Settings', b: 'The settings for whatever you selected. Drag or scrub sliders, double-click a label to reset it, and open <b>More settings</b> for advanced options.', side: 'left' },
  { sel: '#timeline', t: 'Timeline', b: 'When something moves, it loops seamlessly. <kbd>Space</kbd> plays or pauses; drag to scrub.', side: 'top' },
  { sel: '#btnRandom', t: 'Randomize', b: 'Feeling lucky? <kbd>R</kbd> randomizes everything. The ▾ menu randomizes just colors, effects or settings. <kbd>⌘Z</kbd> always takes you back.', side: 'bottom' },
  { sel: '#modeSeg', t: 'Simple or Pro', b: '<b>Simple</b> keeps a single effect with essential settings; picking another swaps it. <b>Pro</b> stacks several different effects and unlocks blend modes, masks and animation.', side: 'bottom' },
  { sel: '#btnExport', t: 'Export', b: 'PNG, SVG, GIF, MP4, text and more. All rendered on your machine.', side: 'bottom' },
  { sel: '#btnHelp', t: 'Help is always here', b: 'Open the guide any time from <b>?</b>, or press <kbd>?</kbd>. Have fun!', side: 'bottom' },
];
const Tour = {
  start() {
    Pop.closeAll();
    let i = 0;
    const spot = h('div.tour-spot'), card = h('div.tour-card');
    const block = h('div.tour-block');
    document.body.append(block, spot, card);
    const end = () => { spot.remove(); card.remove(); block.remove(); removeEventListener('keydown', key, true); removeEventListener('resize', place); store.set('seenTour', true); };
    const key = (e) => { e.stopPropagation(); if (e.key === 'Escape') end(); if (e.key === 'ArrowRight' || e.key === 'Enter') go(1); if (e.key === 'ArrowLeft') go(-1); };
    const place = () => {
      const s = TOUR[i];
      const el = $(s.sel); if (!el) return go(1);
      const r = el.getBoundingClientRect(), pad = 6;
      Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: Math.min(r.height, innerHeight - r.top) + pad * 2 + 'px' });
      const cw = 320, ch = card.offsetHeight || 170;
      let x, y;
      if (s.side === 'right') { x = r.right + 18; y = r.top + 10; }
      else if (s.side === 'left') { x = r.left - cw - 18; y = r.top + 10; }
      else if (s.side === 'top') { x = r.left + r.width / 2 - cw / 2; y = r.top - ch - 18; }
      else if (s.side === 'bottom') { x = r.left + r.width / 2 - cw / 2; y = r.bottom + 18; }
      else { x = r.left + r.width / 2 - cw / 2; y = r.top + r.height / 2 - ch / 2; }
      card.style.left = clamp(x, 12, innerWidth - cw - 12) + 'px'; card.style.top = clamp(y, 12, innerHeight - ch - 12) + 'px';
    };
    const go = (d) => {
      i += d;
      if (i < 0) i = 0;
      if (i >= TOUR.length) return end();
      const s = TOUR[i]; s.before && s.before();
      card.innerHTML = '';
      card.append(
        h('div.tour-step', { text: `${i + 1} / ${TOUR.length}` }),
        h('div.tour-t', { text: s.t }), h('div.tour-b', { html: s.b }),
        h('div.tour-nav', null,
          h('button.btn.ghost.sm', { text: 'Skip tour', onclick: end }),
          h('span.grow'),
          i > 0 ? h('button.btn.sm', { text: 'Back', onclick: () => go(-1) }) : null,
          h('button.btn.acc.sm', { text: i === TOUR.length - 1 ? 'Done' : 'Next', onclick: () => go(1) })));
      requestAnimationFrame(place);
    };
    addEventListener('keydown', key, true); addEventListener('resize', place);
    go(0);
  },
};
