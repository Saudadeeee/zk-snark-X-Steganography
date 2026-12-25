"""Where the time of one embedding and one verification goes, module by module.

The production CLI runs in this process with one analysis worker while a second
thread samples the call stack of the main thread. Each sample is charged to the
innermost frame that belongs to ``src/``, so numpy and ffmpeg time counts for the
module that asked for it. Sampling does not slow calls down the way cProfile
does, which matters for a parser made of many small functions.

    python -m benchmark.latticezk_stage_profile --out FILE.json [--frames 30]
"""

from __future__ import annotations

import argparse
import collections
import contextlib
import io
import json
import os
import secrets
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

from benchmark.latticezk_resource_profile import CARRIER, COVERS, REGISTRY, ROOT, SYNC_KEY_ENV, WORKERS_ENV
from benchmark.latticezk_resource_profile import host
from scripts.repro import cut_annexb
from src.lattice_zk import cli

SOURCE = str(ROOT / "src") + os.sep
SAMPLE_SECONDS = 0.005


def _module(frame) -> str:
    while frame is not None:
        name = frame.f_code.co_filename
        if name.startswith(SOURCE):
            return Path(name[len(SOURCE):]).as_posix()
        frame = frame.f_back
    return "other"


def sampled(argv: list[str]) -> dict:
    """Run one CLI command and return its report, wall time and time per module."""
    main_thread, counts, done = threading.get_ident(), collections.Counter(), threading.Event()

    def watch() -> None:
        while not done.wait(SAMPLE_SECONDS):
            counts[_module(sys._current_frames().get(main_thread))] += 1

    output, watcher = io.StringIO(), threading.Thread(target=watch, daemon=True)
    started = time.perf_counter()
    watcher.start()
    with contextlib.redirect_stdout(output):
        code = cli.main(argv)
    done.set()
    watcher.join()
    wall = time.perf_counter() - started
    if code:
        raise SystemExit(f"{argv[0]} failed: {output.getvalue()}")
    total = sum(counts.values())
    return {"report": json.loads(output.getvalue()), "wall_s": round(wall, 2), "samples": total,
            "share": {name: round(n / total, 4) for name, n in counts.most_common()}}


def native_decode_seconds(video: Path) -> float:
    """Best of five single-threaded full decodes by ffmpeg, the scale of a native parser."""
    times = []
    for _ in range(5):
        started = time.perf_counter()
        subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-f", "h264", "-i", str(video), "-f", "null", "-"],
                       check=True)
        times.append(time.perf_counter() - started)
    return round(min(times), 3)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--resolution", choices=sorted(COVERS), default="cif")
    parser.add_argument("--frames", type=int, default=30)
    arguments = parser.parse_args()
    out, source = arguments.out.resolve(), ROOT / COVERS[arguments.resolution]
    os.environ[WORKERS_ENV] = "1"
    os.environ[SYNC_KEY_ENV] = secrets.token_hex(32)
    here = Path.cwd()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        os.chdir(folder)
        try:
            cut_annexb(source, Path("cover.h264"), arguments.frames)
            Path("payload.bin").write_bytes(b"stage profile")
            decode = native_decode_seconds(Path("cover.h264"))
            sampled(["issuer-keygen", "--private", "issuer.key", "--public", "issuer.pub"])
            sampled(["credential-new", "--payload-file", "payload.bin", "--public", "cred.json",
                     "--private", "cred.secret"])
            sampled(["registry-sign", "--issuer-private", "issuer.key", "--epoch", "1",
                     "--credential", "cred.json", "--out", "registry.json", *CARRIER])
            session = sampled(["session-issue", "--database", "sessions.db", "--ttl-seconds", "864000",
                               "--credential", "cred.json", *REGISTRY, *CARRIER])["report"]
            embed = sampled(["embed", "--video", "cover.h264", "--output", "stego.h264", "--session",
                             session["challenge"], "--credential-private", "cred.secret", *REGISTRY, *CARRIER])
            verify = sampled(["verify", "--video", "stego.h264", "--database", "sessions.db",
                              "--ttl-seconds", "864000", "--credential", "cred.json", *REGISTRY, *CARRIER])
        finally:
            os.chdir(here)
    result = {"host": host(), "cover": source.name, "resolution": arguments.resolution,
              "frames": arguments.frames, "accepted": verify["report"]["valid"],
              "ffmpeg_decode_s": decode,
              "embed": {k: v for k, v in embed.items() if k != "report"},
              "verify": {k: v for k, v in verify.items() if k != "report"}}
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
