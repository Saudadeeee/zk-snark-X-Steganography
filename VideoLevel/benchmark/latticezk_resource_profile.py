"""Time, CPU time and peak memory of the production CLI, command by command.

Each case runs the real issuer / holder / verifier commands as separate
processes, the way a deployed device would run them, and samples the whole
process tree (Python workers and ffmpeg included). ``--cores`` pins the tree to
that many processors, so a four-core board can be imitated on a larger machine.

    python -m benchmark.latticezk_resource_profile --out DIR              # all cases
    python -m benchmark.latticezk_resource_profile --out DIR --only cif30_w4

A case whose result file exists is skipped, so a restart resumes.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import psutil

from scripts.repro import cut_annexb

ROOT = Path(__file__).resolve().parents[1]
SYNC_KEY_ENV = "ZKSTEGO_LATTICEZK_SYNC_KEY_HEX"
WORKERS_ENV = "ZKSTEGO_ANALYSIS_WORKERS"
CARRIER = ["--carrier", "t1-geo", "--chunk-bytes", "8741"]
REGISTRY = ["--registry", "registry.json", "--issuer-public", "issuer.pub", "--minimum-epoch", "1"]
SAMPLE_SECONDS = 0.25

COVERS = {
    "qcif": "data/encoded/grid/city_qcif_q22_g1.h264",
    "cif": "data/encoded/city_cif_q22_g1.h264",
    "4cif": "data/encoded/city_4cif_q22_g1.h264",
}
# name: (resolution, frames, analysis workers, processors; 0 = no pinning)
CASES = {
    "cif30_w1": ("cif", 30, 1, 1),
    "cif30_w2": ("cif", 30, 2, 2),
    "cif30_w4": ("cif", 30, 4, 4),
    "cif30_w8": ("cif", 30, 8, 0),
    "qcif100_w4": ("qcif", 100, 4, 4),
    "cif100_w1": ("cif", 100, 1, 1),
    "cif100_w4": ("cif", 100, 4, 4),
    "cif300_w4": ("cif", 300, 4, 4),
    "4cif30_w1": ("4cif", 30, 1, 1),
    "4cif30_w4": ("4cif", 30, 4, 4),
    "4cif100_w4": ("4cif", 100, 4, 4),
    "cif100_s30_w4": ("cif", 100, 4, 4),
    "4cif100_s30_w4": ("4cif", 100, 4, 4),
}
# Cases that replace the default segment of 100 frames; both sides use the same value.
SEGMENT_FRAMES = {"cif100_s30_w4": 30, "4cif100_s30_w4": 30}


def processors(count: int) -> list[int] | None:
    """``count`` processors on distinct physical cores where the machine has enough of them."""
    if count <= 0 or not hasattr(psutil.Process, "cpu_affinity"):
        return None
    logical = psutil.cpu_count() or 1
    physical = psutil.cpu_count(logical=False) or logical
    step = max(1, logical // physical)
    chosen = list(range(0, logical, step))[:count]
    return chosen if len(chosen) == count else list(range(min(count, logical)))


def run_measured(command: list[str], *, cwd: Path, environment: dict[str, str],
                 cores: int) -> tuple[str, dict]:
    """Run one command; return its output, wall time, CPU time and peak tree memory."""
    out_file = tempfile.TemporaryFile()
    started = time.perf_counter()
    process = psutil.Popen(command, cwd=cwd, env=environment, stdout=out_file, stderr=subprocess.STDOUT)
    pinned = processors(cores)
    seen: set[int] = set()
    peak = 0
    cpu: dict[tuple[int, float], float] = {}
    while process.poll() is None:
        total = 0
        try:
            tree = [process, *process.children(recursive=True)]
        except psutil.Error:
            tree = []
        for member in tree:
            try:
                if pinned and member.pid not in seen:
                    # Children inherit the mask; setting it again covers one started before it was set.
                    member.cpu_affinity(pinned)
                    seen.add(member.pid)
                total += member.memory_info().rss
                times = member.cpu_times()
                cpu[(member.pid, member.create_time())] = times.user + times.system
            except psutil.Error:
                continue
        peak = max(peak, total)
        time.sleep(SAMPLE_SECONDS)
    seconds = time.perf_counter() - started
    out_file.seek(0)
    output = out_file.read().decode("utf-8", "replace")
    out_file.close()
    if process.returncode != 0:
        raise RuntimeError(f"{command[3]} failed with exit code {process.returncode}: {output[-1500:]}")
    return output, {"wall_s": round(seconds, 3), "cpu_s": round(sum(cpu.values()), 3),
                    "peak_rss_mib": round(peak / 2**20, 1)}


def run_case(name: str, cover: Path | None = None) -> dict:
    resolution, frames, workers, cores = CASES[name]
    source = cover or ROOT / COVERS[resolution]
    segment = SEGMENT_FRAMES.get(name)
    carrier = [*CARRIER, *(["--frames-per-segment", str(segment)] if segment else [])]
    with tempfile.TemporaryDirectory(prefix="zkprofile_") as folder:
        work = Path(folder)
        frames = cut_annexb(source, work / "cover.h264", frames)
        (work / "payload.bin").write_bytes(b"resource profile payload")
        environment = dict(os.environ, PYTHONPATH=str(ROOT), PYTHONUTF8="1")
        environment[SYNC_KEY_ENV] = secrets.token_hex(32)
        environment[WORKERS_ENV] = str(workers)
        steps: dict[str, dict] = {}

        def cli(*arguments: str) -> dict:
            output, cost = run_measured(
                [sys.executable, "-m", "src.lattice_zk.cli", *arguments],
                cwd=work, environment=environment, cores=cores)
            steps[arguments[0]] = cost
            return json.loads(output[output.index("{"):])

        cli("issuer-keygen", "--public", "issuer.pub", "--private", "issuer.key")
        cli("credential-new", "--payload-file", "payload.bin", "--public", "cred.json",
            "--private", "cred.secret")
        cli("registry-sign", "--issuer-private", "issuer.key", "--epoch", "1",
            "--credential", "cred.json", "--out", "registry.json", *carrier)
        session = cli("session-issue", "--database", "sessions.db", "--ttl-seconds", "864000",
                      "--credential", "cred.json", *REGISTRY, *carrier)
        cli("embed", "--video", "cover.h264", "--output", "stego.h264", "--session",
            session["challenge"], "--credential-private", "cred.secret", *REGISTRY, *carrier)
        report = cli("verify", "--video", "stego.h264", "--database", "sessions.db",
                     "--ttl-seconds", "864000", "--credential", "cred.json", *REGISTRY, *carrier)
        return {
            "case": name, "cover": source.name, "resolution": resolution, "frames": frames,
            "frames_per_segment": segment or 100,
            "analysis_workers": workers, "pinned_processors": processors(cores),
            "cover_bytes": (work / "cover.h264").stat().st_size,
            "accepted": report["valid"], "steps": steps,
        }


def host() -> dict:
    ffmpeg = subprocess.run([shutil.which("ffmpeg") or "ffmpeg", "-version"],
                            capture_output=True, text=True).stdout.splitlines()
    return {
        "machine": platform.machine(), "system": platform.system(),
        "processor": platform.processor(), "python": platform.python_version(),
        "logical_processors": psutil.cpu_count(), "physical_cores": psutil.cpu_count(logical=False),
        "memory_gib": round(psutil.virtual_memory().total / 2**30, 1),
        "ffmpeg": ffmpeg[0].split(" Copyright")[0] if ffmpeg else None,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--only", nargs="+", choices=sorted(CASES), default=list(CASES))
    parser.add_argument("--video", type=Path, help="use this all-intra Baseline cover instead")
    arguments = parser.parse_args()
    arguments.out.mkdir(parents=True, exist_ok=True)
    for name in arguments.only:
        target = arguments.out / f"{name}.json"
        if target.exists():
            continue
        result = {"host": host(), **run_case(name, arguments.video)}
        target.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        costs = result["steps"]
        print(name, "accepted" if result["accepted"] else "REJECTED",
              "embed", costs["embed"], "verify", costs["verify"], flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
