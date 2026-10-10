# Showreel

Rendered by Phosphor itself, frame by frame, with a simulated cursor driving the interactive effects.

- `phosphor-reel-16x9.mp4` — 1920×1080, 31 s, for X, YouTube or a portfolio page
- `phosphor-reel-4x5.mp4` — 1080×1350, 31 s, for the LinkedIn / Instagram feed (fills more of a phone screen)

Re-render (serve the project folder on port 5178 first, then):

    node tools/reel.mjs showreel/phosphor-reel-16x9.mp4 1920 1080 30
    node tools/reel.mjs showreel/phosphor-reel-4x5.mp4 1080 1350 30

Scenes, labels and cursor paths live in `tools/reel.js`.
