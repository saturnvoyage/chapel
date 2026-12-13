# Hilda's Personal Chapel

**Author:** Hilda Xiao  
**License:** MIT License  
**Last Updated:** 13 Dec 2026  

A modular, zero-bundler WebGL2 / Three.js scene of symmetrical natural beeswax altar candles inside a small stone Catholic chapel (`8.0 m × 20.0 m × 5.4 m` ribbed Gothic vault), built for direct deployment on **GitHub Pages**.

## Project Structure

```text
chapel-beeswax-candle/
├── index.html          # Entry HTML with ES Module importmap (no build step required)
├── LICENSE             # MIT License
├── css/
│   └── style.css       # Minimal icon dock, popovers, status bar, and developer credit
├── assets/
│   └── README.txt      # Optional public-domain texture / .glb override instructions
├── src/
│   ├── main.js         # Renderer, PMREM environment, AgX tone mapping, UnrealBloomPass + OutputPass
│   ├── envmap.js       # Procedural chapel PMREM environment map (warm candles + cool windows)
│   ├── chapel.js       # Gothic vault, altar, reredos, hammered gold-leaf icon, draped statue, windows & light shafts
│   ├── candle.js       # BeeswaxCandle system (recessed melt pool, curved wick, 3-channel SSS, burn-down, smoke)
│   ├── atmosphere.js   # 24-hour lighting cycle, weather (clear / dark / rain), sun & moonbeams
│   ├── audio.js        # Web Audio API soundscape (candle crackle, synced wind/rain, Mode I Dorian Gregorian chant)
│   ├── textures.js     # Procedural stone ashlar, hammered gold-leaf maps, icon, Fra Angelico Annunciation, oak door
│   ├── ui.js           # Bilingual icon menus, 360° look-around camera stations, quality presets & sliders
│   └── i18n.js         # Chinese / English UI dictionary
└── README.md
```

## Local Preview

Because the project uses native ES Modules (`<script type="module">`), serve it over HTTP rather than opening via `file://`:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploying to GitHub Pages

1. Push the contents of `chapel-beeswax-candle/` to your `<username>.github.io` repository (or a dedicated repository).
2. In GitHub repository **Settings → Pages**, set **Source** to `Deploy from a branch` and select `main` / `/ (root)`.
3. No Node.js build pipeline or bundler is required; Three.js `0.170.0` is loaded via ES module `importmap` from jsDelivr CDN.

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.
