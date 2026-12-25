"""Balanced evaluation grid: the same clips at every resolution and every QP.

The main evaluation (benchmark/results/v3) uses the public sequences at their
native sizes, so its conditions hold different clips and different numbers of
runs. This driver fills a full factorial grid instead:

    4 clips x 3 resolutions x 3 QPs, one cover of the same length per cell.

All resolutions come from the same 4CIF source by down-scaling, so a difference
between two cells is caused by the resolution or the QP and not by the content.
Every cell gets the same test cases:

    capacity   carrier bits of both carriers (magnitude LSB and T1 sign)
    e2e        embed, blind verification, replay, one flipped bit (T1 carrier)

    python -m benchmark.latticezk_grid                 # everything, resumable
    python -m benchmark.latticezk_grid --only qcif     # one resolution
    python -m benchmark.latticezk_grid --summary       # rewrite summary.json only

Every stego stream is also compared with its cover by the learned detector of
benchmark/latticezk_ml_steganalysis.py. Its features stay in tmp/grid/ and one
evaluation per resolution and QP, leave-one-clip-out over the same four clips,
is written as steg_{resolution}_q{qp}.json.

The default T1 contract orders carriers for a 22 x 18 macroblock picture (CIF)
whatever the real size is. One extra run per clip and resolution at QP 22 uses
the geometry contract t1-geo, which reads the picture size from the SPS, to
separate the effect of that order from the effect of the resolution:

    python -m benchmark.latticezk_grid --order         # order-geo_*.json, 12 runs

Results go to benchmark/results/grid_v3/. A finished cell is skipped, so an
interrupted run continues where it stopped.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
COVERS = ROOT / "data" / "encoded" / "grid"
RESULTS = ROOT / "benchmark" / "results" / "grid_v3"
WORK = ROOT / "tmp" / "grid"

CLIPS = ("city", "crew", "harbour", "soccer")
RESOLUTIONS = {"qcif": (176, 144), "cif": (352, 288), "4cif": (704, 576)}
QPS = (18, 22, 28)
CARRIERS = ("magnitude", "t1")
FRAMES = 100
ENCODER_THREADS = 9  # libx264 output depends on the thread count; same value as the manifest
ORDER_QP = 22  # QP of the carrier-order comparison
GEOMETRY = "geo_"  # name prefix of the geometry-order features and detector results
E2E_CHUNK_BYTES = 8741  # the registered v3 envelope in one segment


def cells(only: str | None = None):
    for resolution in RESOLUTIONS:
        if only in (None, resolution):
            for qp in QPS:
                for clip in CLIPS:
                    yield clip, resolution, qp


def cell_name(clip: str, resolution: str, qp: int) -> str:
    return f"{clip}_{resolution}_q{qp}"


def make_cover(clip: str, resolution: str, qp: int) -> Path:
    """Scale the 4CIF source and encode it all-intra, Baseline, with a fixed QP."""
    output = COVERS / f"{cell_name(clip, resolution, qp)}_g1.h264"
    if output.exists():
        return output
    COVERS.mkdir(parents=True, exist_ok=True)
    width, height = RESOLUTIONS[resolution]
    partial = output.with_name(output.name + ".part")
    command = ["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
               "-i", str(RAW / f"{clip}_4cif.y4m"), "-frames:v", str(FRAMES)]
    if resolution != "4cif":
        command += ["-vf", f"scale={width}:{height}:flags=lanczos+accurate_rnd+bitexact"]
    command += ["-c:v", "libx264", "-profile:v", "baseline", "-g", "1", "-bf", "0", "-qp", str(qp),
                "-threads", str(ENCODER_THREADS), "-f", "h264", str(partial)]
    subprocess.run(command, check=True, timeout=600)
    partial.replace(output)
    return output


def _run(command: list[str], log: Path, workers: int) -> int:
    environment = dict(os.environ, ZKSTEGO_ANALYSIS_WORKERS=str(workers))
    with log.open("w", encoding="utf-8") as sink:
        return subprocess.run(command, cwd=ROOT, env=environment, stdout=sink, stderr=sink,
                              check=False).returncode


def feature_file(clip: str, resolution: str, qp: int, prefix: str = "") -> Path:
    return WORK / f"features_{prefix}{cell_name(clip, resolution, qp)}.npz"


def extract_features(cover: Path, stego: Path, cell: tuple[str, str, int], workers: int,
                     prefix: str = "") -> int:
    clip, resolution, qp = cell
    width, height = RESOLUTIONS[resolution]
    return _run([sys.executable, "-m", "benchmark.latticezk_ml_steganalysis", "features",
                 "--cover", str(cover), "--stego", str(stego), "--label", clip,
                 "--macroblocks-per-frame", str(width * height // 256),
                 "--output", str(feature_file(*cell, prefix))],
                WORK / f"features_{prefix}{cell_name(*cell)}.log", workers)


def run_features(cell: tuple[str, str, int], workers: int) -> str:
    """Embed again without the security checks when the end-to-end run left no features."""
    name = f"features_{cell_name(*cell)}"
    if feature_file(*cell).exists():
        return f"skip {name}"
    cover = make_cover(*cell)
    stego, report = WORK / f"{name}.h264", WORK / f"{name}.json"
    for leftover in (stego, report):
        leftover.unlink(missing_ok=True)
    code = _run([sys.executable, "-m", "benchmark.latticezk_video_e2e", "--video", str(cover),
                 "--output", str(stego), "--report", str(report), "--registered", "--carrier", "t1",
                 "--chunk-bytes", str(E2E_CHUNK_BYTES), "--skip-security-checks"],
                WORK / f"{name}.embed.log", workers)
    if code == 0:
        code = extract_features(cover, stego, cell, workers)
    for leftover in (stego, report):
        leftover.unlink(missing_ok=True)
    return f"exit {code} {name}"


def evaluate_detector(resolution: str, qp: int, prefix: str = "") -> str:
    """Leave-one-clip-out detection error for one resolution and QP."""
    name = f"steg_{prefix}{resolution}_q{qp}"
    output = RESULTS / f"{name}.json"
    features = [feature_file(clip, resolution, qp, prefix) for clip in CLIPS]
    if output.exists() or not all(path.exists() for path in features):
        return f"skip {name}"
    code = _run([sys.executable, "-m", "benchmark.latticezk_ml_steganalysis", "evaluate",
                 *map(str, features), "--output", str(output)], WORK / f"{name}.log", 1)
    return f"exit {code} {name}"


def run_job(job: tuple[str, str, str, int], workers: int) -> str:
    """Run one test case. A case that cannot run leaves a ``.failed.log`` and no result."""
    kind, clip, resolution, qp = job
    name = f"{kind}_{cell_name(clip, resolution, qp)}"
    report = RESULTS / f"{name}.json"
    if report.exists():
        return f"skip {name}"
    cover = make_cover(clip, resolution, qp)
    log = WORK / f"{name}.log"
    started = time.perf_counter()
    if kind == "e2e":
        stego = WORK / f"{name}.h264"
        for leftover in (stego, WORK / f"{name}.json"):
            leftover.unlink(missing_ok=True)
        temporary = WORK / f"{name}.json"
        code = _run([sys.executable, "-m", "benchmark.latticezk_video_e2e", "--video", str(cover),
                     "--output", str(stego), "--report", str(temporary), "--registered",
                     "--carrier", "t1", "--chunk-bytes", str(E2E_CHUNK_BYTES)], log, workers)
        if code == 0 and not feature_file(clip, resolution, qp).exists():
            extract_features(cover, stego, (clip, resolution, qp), workers)
        stego.unlink(missing_ok=True)
    else:
        temporary = WORK / f"{name}.json"
        code = _run([sys.executable, "-m", "benchmark.latticezk_capacity_scan", str(cover),
                     "--carrier", kind.removeprefix("capacity-"), "--output", str(temporary)],
                    log, workers)
    seconds = time.perf_counter() - started
    if temporary.exists():  # also keep a report whose checks failed: the summary counts it
        temporary.replace(report)
    else:
        log.replace(WORK / f"{name}.failed.log")
    return f"exit {code} {name} {seconds:.0f}s"


def run_order(cell: tuple[str, str, int], workers: int) -> str:
    """Embed and verify with the geometry-aware T1 order and keep the steganalysis features.

    Quality and detectability are compared, so the replay and tamper checks are skipped.
    """
    name = f"order-geo_{cell_name(*cell)}"
    report = RESULTS / f"{name}.json"
    if report.exists() and feature_file(*cell, GEOMETRY).exists():
        return f"skip {name}"
    cover = make_cover(*cell)
    stego, temporary = WORK / f"{name}.h264", WORK / f"{name}.json"
    for leftover in (stego, temporary):
        leftover.unlink(missing_ok=True)
    code = _run([sys.executable, "-m", "benchmark.latticezk_video_e2e", "--video", str(cover),
                 "--output", str(stego), "--report", str(temporary), "--registered",
                 "--carrier", "t1-geo", "--chunk-bytes", str(E2E_CHUNK_BYTES),
                 "--skip-security-checks"], WORK / f"{name}.log", workers)
    if code == 0 and not report.exists():
        temporary.replace(report)
    if code == 0:
        code = extract_features(cover, stego, cell, workers, GEOMETRY)
    for leftover in (stego, temporary):
        leftover.unlink(missing_ok=True)
    return f"exit {code} {name}"


def summarise() -> dict:
    """Collect one row per cell; every number is read from the per-case files."""
    rows = []
    for clip, resolution, qp in cells():
        name = cell_name(clip, resolution, qp)
        row: dict = {"clip": clip, "resolution": resolution, "qp": qp, "frames": FRAMES}
        cover = COVERS / f"{name}_g1.h264"
        if cover.exists():
            data = cover.read_bytes()
            row["cover_bytes"] = len(data)
            row["cover_sha256"] = hashlib.sha256(data).hexdigest()
        for carrier in CARRIERS:
            path = RESULTS / f"capacity-{carrier}_{name}.json"
            if path.exists():
                entry = json.loads(path.read_text(encoding="utf-8"))[0]
                row[f"{carrier}_bits"] = sum(entry["carrier_bits_per_segment"])
        path = RESULTS / f"e2e_{name}.json"
        if path.exists():
            run = json.loads(path.read_text(encoding="utf-8"))
            quality = run["frame_quality"]
            row["e2e"] = {
                "verified": run["blind_video_only_verification"],
                "replay_rejected": run["replay_rejected"],
                "tamper_rejected": run["tamper_rejected"],
                "psnr_modified_frames_db": quality["luma_psnr_modified_frames_db"],
                "psnr_worst_frame_db": quality["luma_psnr_worst_frame_db"],
                "embed_s": run["timings_s"]["embed_s"], "verify_s": run["timings_s"]["verify_s"],
            }
        path = RESULTS / f"order-geo_{name}.json"
        if path.exists():
            run = json.loads(path.read_text(encoding="utf-8"))
            row["geometry_order"] = {
                "verified": run["blind_video_only_verification"],
                "psnr_modified_frames_db": run["frame_quality"]["luma_psnr_modified_frames_db"],
                "psnr_worst_frame_db": run["frame_quality"]["luma_psnr_worst_frame_db"],
            }
        rows.append(row)
    # ponytail: covers live in gitignored data/, so sizes and hashes come from the earlier summary
    # when the covers were removed.
    target = RESULTS / "summary.json"
    if target.exists():
        old = {(r["clip"], r["resolution"], r["qp"]): r for r in json.loads(target.read_text("utf-8"))["cells"]}
        for row in rows:
            before = old.get((row["clip"], row["resolution"], row["qp"]), {})
            for key in ("cover_bytes", "cover_sha256"):
                if key not in row and key in before:
                    row[key] = before[key]
    summary = {"clips": list(CLIPS), "resolutions": RESOLUTIONS, "qps": list(QPS), "frames": FRAMES,
               "cells": rows}
    target.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--only", choices=sorted(RESOLUTIONS), help="run one resolution")
    parser.add_argument("--jobs", type=int, default=3, help="test cases that run at the same time")
    parser.add_argument("--workers", type=int, default=3, help="analysis workers per test case")
    parser.add_argument("--summary", action="store_true", help="only rewrite summary.json")
    parser.add_argument("--order", action="store_true",
                        help="only run the carrier-order comparison (t1-geo at QP 22)")
    arguments = parser.parse_args()
    RESULTS.mkdir(parents=True, exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    if arguments.order:
        compared = [cell for cell in cells(arguments.only) if cell[2] == ORDER_QP]
        with ThreadPoolExecutor(arguments.jobs) as pool:
            for line in pool.map(lambda cell: run_order(cell, arguments.workers), compared):
                print(line, flush=True)
            for line in pool.map(lambda res: evaluate_detector(res, ORDER_QP, GEOMETRY),
                                 sorted({cell[1] for cell in compared})):
                print(line, flush=True)
    elif not arguments.summary:
        for cell in cells(arguments.only):
            make_cover(*cell)
        jobs = [(kind, *cell) for cell in cells(arguments.only)
                for kind in ("e2e", *(f"capacity-{carrier}" for carrier in CARRIERS))]
        with ThreadPoolExecutor(arguments.jobs) as pool:
            for line in pool.map(lambda job: run_job(job, arguments.workers), jobs):
                print(line, flush=True)
            for line in pool.map(lambda cell: run_features(cell, arguments.workers), cells(arguments.only)):
                print(line, flush=True)
            conditions = [(res, qp) for res in RESOLUTIONS if arguments.only in (None, res) for qp in QPS]
            for line in pool.map(lambda condition: evaluate_detector(*condition), conditions):
                print(line, flush=True)
    summary = summarise()
    done = sum("e2e" in row for row in summary["cells"])
    print(f"{done} of {len(summary['cells'])} cells have an end-to-end result")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
