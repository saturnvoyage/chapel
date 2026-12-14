# Hilda's Personal Chapel

*Quam dilecta tabernacula tua, Domine virtutum!* — “How lovely is your dwelling place, O Lord of hosts!” (Psalm 84:1).

A modular, zero-bundler WebGL2 / Three.js interactive Catholic chapel (`5.8 m × 13.2 m × 4.75 m` ribbed Gothic vault) with natural beeswax altar candles, liturgical lighting, monastic Gregorian chant, and an illuminated 150-Psalm medieval breviary, built for direct deployment on GitHub Pages.

Live Site: https://saturnvoyage.github.io/chapel/

## Credits & License

Created and maintained by **Hilda Xiao** with the help of Google Gemini. Released under the MIT License.

- **Sculpture:** Gothic Madonna & Child (`assets/statue.glb`), simplified from the Liebieghaus Frankfurt 3D scan via Scan the World (MyMiniFactory).
- **Textures:** CC0 PBR stone, limestone, oak, flagstone, and antique brass maps from Poly Haven (`assets/textures/`), with procedural fallbacks.
- **Scripture & Typography:** Public-domain 150 Psalms (`assets/psalms.json`) combining Vulgata Clementina (Latin), Chinese Union Version (和合本), and King James Version (English), typeset in `Cinzel` and `EB Garamond` via Google Fonts.

Last Updated: 14 Dec 2026

## Highlights

- **Modular Zero-Bundler Architecture:** Native ES Modules with `importmap` and no build pipeline; Three.js `0.170.0` via jsDelivr CDN; HDR-expanded PMREM IBL from an equirectangular chapel panorama (`assets/chapel_env.webp`); `HalfFloatType` MSAA post-processing with `GTAOPass`, `AgXToneMapping`, `UnrealBloomPass`, `OutputPass`, and filmic vignette/grain finish.
- **Gothic Chapel, Architecture & Furnishings:** Quadripartite ribbed Gothic vault; deeply splayed lancet windows with sculpted keystones, joined stone tracery, wrought-iron saddle bars, and a custom hand-blown antique crown-glass shader; beveled 4-pillar limestone altar with beeswax drip patina; carved dark-walnut triptych reredos, hammered gold-leaf icon, Liebieghaus Gothic Madonna & Child sculpture, and antique brass altar vase with creamy white roses (with an automatic `assets/roses.glb` drop-in override slot); arched oak doors with beveled limestone thresholds, astragal meeting stiles, and forged wrought-iron C-scroll strap hinges; and double-plank medieval abbey oak benches with chamfered ends, knee braces, pegged tenons, and low backrest rails.
- **Beeswax Candle & Extinguish Physics:** Symmetrical altar candles with turned antique brass candlesticks, recessed translucent melt pools, curved wicks, 3D-noise beeswax subsurface scattering & bloom, turbulent flames, and independent left/right ignition, height, burn-down, and reset controls. Extinguishing triggers an instant flame snap-out, a bright orange-red carbon ember decaying over ~4.2 s, a 48-wisp laminar-to-curling bluish-white smoke ribbon, slow ~18 s glossy melt-pool cooling, and a soft synthesized snuff puff.
- **Interactive Devotional Features:**
  - **Direct 3D Click Interaction & Illuminated Breviary:** Click either altar candle to ignite or extinguish it; click the open prayer book on the prie-dieu to toggle the non-blocking, bottom-left **150-Psalm Illuminated Medieval Breviary** (Vulgata Clementina + 和合本 / KJV, rubricated verse numbers, gilded drop-cap, chapter picker, and liturgical-hour psalm recommendations) while keeping the altar fully visible and interactive.
  - **Immersion Mode:** Press `H` to hide/restore all UI overlays (`Esc` closes the prayer book or restores UI).
  - **Real-Time Sync & Liturgy of the Hours:** Sync chapel lighting to your local clock with traditional Latin canonical hours (*Matutinum, Laudes, Tertia, Sexta, Nona, Vesperae, Completorium*).
  - **Contemplation Timer:** 5 / 10 / 15 / 30-minute prayer timer with synthesized bronze Sanctus bell at start and completion.
- **Atmospheric Soundscape & Bilingual UI:** Web Audio candle crackle, candle snuff breath puff, chapel draft, outdoor rain, bronze Sanctus bell, and a 5-voice formant-synthesized Mode I Dorian Gregorian monastic choir; Chinese / English UI, 6 camera stations (`1–6`), and laptop-friendly quality presets.

## Run Locally

Because the project uses native ES Modules, serve it over HTTP rather than opening via `file://`:

```bash
cd chapel-beeswax-candle-v2.2
python3 -m http.server 8005
```

Then open `http://localhost:8005` in your browser.
