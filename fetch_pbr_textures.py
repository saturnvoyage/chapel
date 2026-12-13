#!/usr/bin/env python3
"""
Download CC0 scanned PBR texture sets from Poly Haven and convert them to
lightweight WebP maps inside `assets/textures/<slot>/` for Hilda's Personal Chapel.

Usage:
    pip install pillow
    python3 fetch_pbr_textures.py --dir ./chapel-beeswax-candle --res 1k
"""

import argparse
import io
import json
import sys
import urllib.request
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print("Error: Pillow is required to convert textures to WebP.")
    print("Install it with:  pip install pillow")
    sys.exit(1)

USER_AGENT = "HildasPersonalChapel-TextureFetcher/1.0"

# Verified CC0 Poly Haven texture sets matched to chapel_env.webp
TEXTURE_SETS = {
    "stone_wall": {
        "slug": "medieval_blocks_05",
        "maps": ("albedo", "normal", "roughness", "ao"),
    },
    "flagstone_floor": {
        "slug": "cobblestone_floor_02",
        "maps": ("albedo", "normal", "roughness", "ao"),
    },
    "carved_limestone": {
        "slug": "plastered_stone_wall",
        "maps": ("albedo", "normal", "roughness"),
    },
    "aged_oak": {
        "slug": "black_oak_veneer",
        "maps": ("albedo", "normal", "roughness", "ao"),
    },
}

MAP_KEY_ALIASES = {
    "albedo": ("Diffuse", "diff", "col", "Color"),
    "normal": ("nor_gl", "NormalGL", "nor"),
    "roughness": ("Rough", "rough", "Roughness"),
    "ao": ("AO", "ao"),
    "arm": ("arm", "ARM"),
}


def http_get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=45) as resp:
        return resp.read()


def pick_map_url(api_data: dict, map_kind: str, res: str) -> str | None:
    lower_lookup = {k.lower(): k for k in api_data.keys()}
    for alias in MAP_KEY_ALIASES[map_kind]:
        real_key = lower_lookup.get(alias.lower())
        if not real_key or not isinstance(api_data[real_key], dict):
            continue
        res_dict = api_data[real_key]
        chosen_res = res if res in res_dict else ("1k" if "1k" in res_dict else next(iter(res_dict.keys()), None))
        if not chosen_res or not isinstance(res_dict[chosen_res], dict):
            continue
        fmt_dict = res_dict[chosen_res]
        # Prefer PNG for normal maps (less compression artifacts), JPG for diffuse/rough/ao
        fmt_order = ("png", "jpg") if map_kind == "normal" else ("jpg", "png")
        for fmt in fmt_order:
            entry = fmt_dict.get(fmt)
            if isinstance(entry, dict) and entry.get("url"):
                return entry["url"]
    return None


def download_image(url: str) -> Image.Image:
    raw = http_get(url)
    return Image.open(io.BytesIO(raw))


def save_webp(img: Image.Image, out_path: Path, is_normal: bool = False) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if is_normal:
        img.convert("RGB").save(out_path, "WEBP", quality=92, method=5)
    elif img.mode in ("L", "I", "F"):
        img.convert("L").save(out_path, "WEBP", quality=86, method=5)
    else:
        img.convert("RGB").save(out_path, "WEBP", quality=86, method=5)


def fetch_set(slot: str, slug: str, needed_maps: tuple[str, ...], base_dir: Path, res: str) -> None:
    print(f"\n[{slot}] Querying Poly Haven asset '{slug}' ({res})...")
    api_url = f"https://api.polyhaven.com/files/{slug}"
    api_data = json.loads(http_get(api_url).decode("utf-8"))

    out_dir = base_dir / "assets" / "textures" / slot
    out_dir.mkdir(parents=True, exist_ok=True)

    arm_img = None
    for map_kind in needed_maps:
        url = pick_map_url(api_data, map_kind, res)
        out_file = out_dir / f"{map_kind}.webp"

        if url:
            print(f"  -> Downloading {map_kind}: {url}")
            img = download_image(url)
            if map_kind in ("roughness", "ao"):
                img = img.convert("L")
            save_webp(img, out_file, is_normal=(map_kind == "normal"))
            print(f"     Saved {out_file} ({out_file.stat().st_size // 1024} KB)")
        elif map_kind in ("ao", "roughness"):
            # Fallback: extract R (AO) or G (Roughness) from packed ARM map
            if arm_img is None:
                arm_url = pick_map_url(api_data, "arm", res)
                if arm_url:
                    print(f"  -> Downloading packed ARM fallback: {arm_url}")
                    arm_img = download_image(arm_url).convert("RGB")
            if arm_img is not None:
                r_ch, g_ch, _b_ch = arm_img.split()
                ch = r_ch if map_kind == "ao" else g_ch
                save_webp(ch, out_file, is_normal=False)
                print(f"     Extracted {map_kind} from ARM -> {out_file} ({out_file.stat().st_size // 1024} KB)")
            else:
                print(f"  !! Warning: '{map_kind}' not available for '{slug}', procedural fallback will be used.")
        else:
            print(f"  !! Warning: '{map_kind}' not available for '{slug}', procedural fallback will be used.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch CC0 Poly Haven PBR textures for Hilda's Personal Chapel.")
    parser.add_argument(
        "--dir",
        type=Path,
        default=Path("."),
        help="Path to the chapel project root (containing index.html and assets/). Default: current directory.",
    )
    parser.add_argument(
        "--res",
        choices=("1k", "2k"),
        default="1k",
        help="Texture resolution to download (1k is fast & lightweight for GitHub Pages; 2k is sharper). Default: 1k.",
    )
    args = parser.parse_args()

    if not (args.dir / "assets").exists():
        print(f"Note: '{args.dir / 'assets'}' does not exist yet — creating it.")

    for slot, cfg in TEXTURE_SETS.items():
        try:
            fetch_set(slot, cfg["slug"], cfg["maps"], args.dir, args.res)
        except Exception as exc:
            print(f"  !! Failed to fetch '{slot}' ({cfg['slug']}): {exc}")

    print("\nDone! Refresh your local chapel server to see the scanned PBR textures.")


if __name__ == "__main__":
    main()