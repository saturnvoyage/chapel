Optional Scanned CC0 PBR Texture Sets (Path B)
=============================================

The chapel loads 1024px procedural PBR fallbacks automatically, so it runs
with zero extra files. To upgrade any surface to real photogrammetry-scanned
textures, place 1K or 2K WebP maps into the matching subfolder below:

  assets/textures/
  ├── stone_wall/        (walls & vault webs)
  │   ├── albedo.webp
  │   ├── normal.webp
  │   ├── roughness.webp
  │   └── ao.webp
  ├── flagstone_floor/   (chapel floor slabs)
  │   ├── albedo.webp
  │   ├── normal.webp
  │   ├── roughness.webp
  │   └── ao.webp
  ├── carved_limestone/  (ribs, altar, reredos, tracery, statue)
  │   ├── albedo.webp
  │   ├── normal.webp
  │   └── roughness.webp
  ├── aged_oak/          (benches, prie-dieu, entrance/sacristy doors)
  │   ├── albedo.webp
  │   ├── normal.webp
  │   ├── roughness.webp
  │   └── ao.webp
  └── antique_brass/     (altar candlesticks)
      ├── albedo.webp
      ├── normal.webp
      └── roughness.webp

Recommended CC0 sources (Poly Haven / AmbientCG):
- stone_wall:      Poly Haven "medieval_blocks_05" or "stone_wall_04"
- flagstone_floor: Poly Haven "stone_floor_02" or AmbientCG "PavingStones130"
- carved_limestone:AmbientCG "Rock035" / Poly Haven "limestone_wall"
- aged_oak:        Poly Haven "dark_wood" or "oak_veneer_01"
- antique_brass:   AmbientCG "Metal034" / Poly Haven "brass_pan"
