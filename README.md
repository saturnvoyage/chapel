# Hilda's Personal Chapel

*Quam dilecta tabernacula tua, Domine virtutum!* — “How lovely is your dwelling place, O Lord of hosts!” (Psalm 84:1).

A modular, zero-bundler WebGL2 / Three.js scene of symmetrical natural beeswax altar candles inside a small stone Catholic chapel (`8.0 m × 20.0 m × 5.4 m` ribbed Gothic vault), built for direct deployment on GitHub Pages.

Live Site: https://saturnvoyage.github.io/chapel/

**Credits & License**

Created and maintained by **Hilda Xiao** with the help of Google Gemini. Released under the MIT License.

Last Updated: 13 Dec 2026

**Highlights**

- **Modular Zero-Bundler Chapel Scene:** Native ES Modules with importmap and no build pipeline; Three.js `0.170.0` loaded from jsDelivr CDN; PMREM IBL from an equirectangular chapel panorama with procedural fallback; AgX tone mapping, UnrealBloomPass + OutputPass.
- **Gothic Chapel & Beeswax Candle System:** Ribbed Gothic vault, altar, reredos, hammered gold-leaf icon, draped statue, windows and light shafts; BeeswaxCandle system with recessed melt pool, curved wick, 3-channel SSS, burn-down and smoke.
- **Liturgical Atmosphere, Weather & Bilingual UI:** 24-hour lighting cycle; clear / dark / rain weather with sun and moonbeams; Web Audio candle crackle, synced wind/rain, Mode I Dorian Gregorian chant; procedural stone ashlar, gold-leaf maps, icon, Fra Angelico Annunciation and oak-door textures; Chinese / English icon menus, 360° camera stations, quality presets and sliders.

**Run Locally**

Because the project uses native ES Modules, serve it over HTTP rather than opening via `file://`:

```bash
cd chapel-beeswax-candle
python3 -m http.server 8000
