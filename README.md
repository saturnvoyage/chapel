# Hilda's Personal Chapel

*Quam dilecta tabernacula tua, Domine virtutum!* 

“How lovely is your dwelling place, O Lord of hosts!” (Psalm 84:1).

A modular, zero-bundler WebGL2 / Three.js scene of symmetrical natural beeswax altar candles inside a small stone Catholic chapel (`5.8 m × 13.2 m × 4.75 m` ribbed Gothic vault), built for direct deployment on GitHub Pages.

Live Site: https://saturnvoyage.github.io/chapel/

**Credits & License**

Created and maintained by **Hilda Xiao** with the help of Google Gemini. 

Released under the MIT License.

Last Updated: 13 Dec 2026

**Highlights**

- **Modular Zero-Bundler Chapel Scene:** Native ES Modules with importmap and no build pipeline; Three.js `0.170.0` loaded from jsDelivr CDN; HDR-expanded PMREM IBL from an equirectangular chapel panorama with procedural fallback; `HalfFloatType` MSAA post-processing with `GTAOPass`, `AgXToneMapping`, `UnrealBloomPass`, `OutputPass`, and filmic vignette/grain finish.
- **Gothic Chapel & Beeswax Candle System:** Quadripartite ribbed Gothic vault with compound moldings, deeply splayed lancet windows with stone tracery, 4-pillar molded altar, carved crocketed triptych reredos, hammered gold-leaf icon with pixel-accurate metallic/roughness masking, draped statue, arched oak doors with wrought-iron hardware, and period oak furniture; BeeswaxCandle system with turned antique brass candlesticks, recessed translucent melt pool, curved wick with glowing carbon ember, 3D-noise beeswax SSS & bloom, turbulent flame, burn-down, and curling smoke.
- **Liturgical Atmosphere, Weather & Bilingual UI:** 24-hour lighting cycle; clear / dark / rain weather with sun and moonbeams; Web Audio candle crackle, synced wind/rain, Mode I Dorian Gregorian chant; hybrid CC0 PBR texture slots (`assets/textures/`) with 1024px procedural stone, flagstone, oak, and brass fallbacks; Chinese / English icon menus, 360° camera stations, quality presets and sliders.

**Run Locally**

Because the project uses native ES Modules, serve it over HTTP rather than opening via `file://`:

```bash
cd chapel-beeswax-candle
python3 -m http.server 8000
```
