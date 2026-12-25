"""Cut the illustration pictures of the reports out of a real cover and stego video.

The pair is made once with the evaluation driver (about four minutes):

  python -m benchmark.latticezk_video_e2e --video data/encoded/grid/city_cif_q22_g1.h264 \
      --output tmp/thumbs/city_cif_q22_stego.h264 --report tmp/thumbs/city.json \
      --registered --carrier t1 --chunk-bytes 8741
  python report/tools/make_thumbnails.py

Outputs (relative to report/): figures/thumbs/*.png, generated/illustration.tex.
The videos are not in the repository, so the pictures are committed.
"""

from __future__ import annotations

import argparse
import hashlib
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPORT = Path(__file__).resolve().parents[1]
ROOT = REPORT.parent
sys.path.insert(0, str(ROOT))
from src.lattice_zk import bdlop, opening_proof  # noqa: E402
from src.lattice_zk.params import BDLOP_OPEN_128  # noqa: E402

OUT = REPORT / "figures" / "thumbs"
WIDTH, HEIGHT = 352, 288
MACROBLOCK = 90        # the macroblock and block shown in the coefficient figures
GAIN = 8               # amplification of the difference picture


def first_frame(path: Path, pixel_format: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-protocol_whitelist", "file", "-f", "h264", "-i", str(path),
         "-frames:v", "1", "-pix_fmt", pixel_format, "-f", "rawvideo", "-"],
        check=True, capture_output=True, timeout=120).stdout
    if pixel_format == "rgb24":
        return np.frombuffer(raw, np.uint8).reshape(HEIGHT, WIDTH, 3)
    return np.frombuffer(raw[:WIDTH * HEIGHT], np.uint8).reshape(HEIGHT, WIDTH)


def save(array: np.ndarray, name: str, scale: int = 1) -> None:
    image = Image.fromarray(array)
    if scale > 1:
        image = image.resize((image.width * scale, image.height * scale), Image.Resampling.NEAREST)
    image.save(OUT / name, optimize=True)


def wide(array: np.ndarray) -> np.ndarray:
    """Centre crop to the 27.6 x 15.5 proportion of a diagram box."""
    rows = round(WIDTH * 15.5 / 27.6)
    top = (HEIGHT - rows) // 2
    return array[top:top + rows]


def envelope_picture() -> np.ndarray:
    """One grey pixel per byte of a real opening proof under the production set."""
    params = BDLOP_OPEN_128
    message = np.zeros(256, dtype=np.int64)
    randomness = bdlop.sample_randomness(params, hashlib.sha256(b"illustration").digest())
    commitment = bdlop.commit(params, message, randomness)
    proof = opening_proof.prove_with_stats(
        params, b"illustration", commitment, randomness,
        mask_seed=hashlib.sha256(b"illustration mask").digest()).proof
    return np.frombuffer(proof[:204 * 42], np.uint8).reshape(42, 204)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cover", type=Path, default=ROOT / "data/encoded/grid/city_cif_q22_g1.h264")
    parser.add_argument("--stego", type=Path, default=ROOT / "tmp/thumbs/city_cif_q22_stego.h264")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    cover, stego = (first_frame(p, "rgb24") for p in (args.cover, args.stego))
    luma_cover, luma_stego = (first_frame(p, "gray") for p in (args.cover, args.stego))
    save(wide(cover), "cover.png")
    save(wide(stego), "stego.png")
    save(cover, "picture.png")
    save(stego, "picture_stego.png")
    row, col = divmod(MACROBLOCK, WIDTH // 16)
    save(luma_cover[16 * row:16 * row + 16, 16 * col:16 * col + 16], "macroblock.png", 16)
    change = np.abs(luma_cover.astype(int) - luma_stego.astype(int))
    save(np.clip(255 - GAIN * change, 0, 255).astype(np.uint8), "difference.png")
    save(envelope_picture(), "envelope.png", 3)

    mse = float((change ** 2).mean())
    values = {
        "IllPsnr": f"{10 * math.log10(255 ** 2 / mse):.1f}",
        "IllMaxChange": str(int(change.max())),
        "IllMeanChange": f"{change.mean():.2f}",
        "IllGain": str(GAIN),
    }
    (REPORT / "generated" / "illustration.tex").write_text(
        "% Written by report/tools/make_thumbnails.py. Do not edit.\n"
        + "".join(f"\\newcommand{{\\{k}}}{{{v}}}\n" for k, v in values.items()), encoding="utf-8")
    print(values, sorted(p.name for p in OUT.glob("*.png")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
