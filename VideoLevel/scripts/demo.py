"""Live demonstration of the registered mode with the command-line tool.

    python scripts/demo.py prepare            # before the talk: keys, registry, session, embedding
    python scripts/demo.py run                # on stage: three verifications, Enter between them

``prepare`` writes everything to ``tmp/demo``.  ``run`` works on a copy of the
session database, so it can be rehearsed any number of times.  The altered copy
is verified first: a rejected video does not consume the challenge, so the
rejection cannot be put down to a used challenge.
"""

from __future__ import annotations

import argparse
import json
import os
import secrets
import shutil
import subprocess
import sys
import textwrap
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.repro import cut_annexb  # noqa: E402

WORK = ROOT / "tmp" / "demo"
SYNC_KEY_ENV = "ZKSTEGO_LATTICEZK_SYNC_KEY_HEX"
SESSION_TTL = str(60 * 24 * 3600)  # prepared well before the talk
# One chunk holds the whole 8 741-byte registered envelope, so a short clip is enough.
CARRIER = ["--carrier", "t1-geo", "--chunk-bytes", "8741"]
REGISTRY = ["--registry", "registry.json", "--issuer-public", "issuer.pub", "--minimum-epoch", "1"]


def cli(*arguments: str, show: bool = True) -> tuple[dict, float]:
    """Run one CLI command in the demo folder; return its JSON report and the seconds it took."""
    if show:
        print("\n$ python -m src.lattice_zk.cli " + " ".join(arguments), flush=True)
    environment = dict(os.environ, PYTHONPATH=str(ROOT), PYTHONUTF8="1")
    environment[SYNC_KEY_ENV] = (WORK / "sync.key").read_text().strip()
    started = time.perf_counter()
    done = subprocess.run([sys.executable, "-m", "src.lattice_zk.cli", *arguments], cwd=WORK,
                          env=environment, capture_output=True, text=True, encoding="utf-8")
    seconds = time.perf_counter() - started
    if done.returncode not in (0, 1) or not done.stdout.strip():
        raise SystemExit(f"command failed with exit code {done.returncode}:\n{done.stderr[-1500:]}")
    return json.loads(done.stdout), seconds


def prepare(arguments: argparse.Namespace) -> int:
    if WORK.exists():
        raise SystemExit(f"{WORK} exists; remove it to prepare again")
    WORK.mkdir(parents=True)
    frames = cut_annexb(arguments.video.resolve(), WORK / "cover.h264", arguments.frames)
    (WORK / "sync.key").write_text(secrets.token_hex(32))
    (WORK / "payload.bin").write_bytes(b"Graduation project demonstration")
    print(f"cover: first {frames} frames of {arguments.video.name}")

    cli("issuer-keygen", "--public", "issuer.pub", "--private", "issuer.key")
    cli("credential-new", "--payload-file", "payload.bin", "--public", "cred.json",
        "--private", "cred.secret")
    cli("registry-sign", "--issuer-private", "issuer.key", "--epoch", "1",
        "--credential", "cred.json", "--out", "registry.json", *CARRIER)
    session, _ = cli("session-issue", "--database", "sessions.db", "--ttl-seconds", SESSION_TTL,
                     "--credential", "cred.json", *REGISTRY, *CARRIER)
    _, seconds = cli("embed", "--video", "cover.h264", "--output", "stego.h264",
                     "--session", session["challenge"], "--credential-private", "cred.secret",
                     *REGISTRY, *CARRIER)
    print(f"embedded in {seconds:.0f} s")

    altered = bytearray((WORK / "stego.h264").read_bytes())
    altered[len(altered) // 2] ^= 0x01
    (WORK / "altered.h264").write_bytes(altered)
    subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
                    "-i", "cover.h264", "-i", "stego.h264", "-filter_complex",
                    "hstack,scale=iw*2:-2:flags=neighbor", "-c:v", "libx264", "-crf", "12",
                    "-pix_fmt", "yuv420p", "side_by_side.mp4"], cwd=WORK, check=True, timeout=300)
    print(f"ready: {WORK} (side_by_side.mp4 shows the cover on the left, the stego video on the right)")
    return 0


def run(arguments: argparse.Namespace) -> int:
    if not (WORK / "altered.h264").exists():
        raise SystemExit("run 'python scripts/demo.py prepare' first")
    shutil.copyfile(WORK / "sessions.db", WORK / "stage.db")
    steps = (("1. A copy with one bit flipped", "altered.h264", False),
             ("2. The stego video", "stego.h264", True),
             ("3. The same video again (replay)", "stego.h264", False))
    as_expected = True
    for title, video, expected in steps:
        if not arguments.no_pause:
            input("\n[Enter] ")
        print(f"\n=== {title}")
        report, seconds = cli("verify", "--video", video, "--database", "stage.db",
                              "--ttl-seconds", SESSION_TTL, "--credential", "cred.json",
                              *REGISTRY, *CARRIER)
        as_expected &= report["valid"] is expected
        reason = textwrap.shorten(report["reason"], 110, placeholder=" ...")
        print(f"valid={report['valid']}   ({seconds:.0f} s)\nreason: {reason}", flush=True)
    if not as_expected:
        print("\nUNEXPECTED RESULT", file=sys.stderr)
    return 0 if as_expected else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    command = commands.add_parser("prepare", help="keys, registry, session and embedding")
    command.add_argument("--video", type=Path, default=ROOT / "data/encoded/container_cif_q22_g1.h264")
    command.add_argument("--frames", type=int, default=30)
    command.set_defaults(handler=prepare)
    command = commands.add_parser("run", help="verify the altered copy, the video, and the video again")
    command.add_argument("--no-pause", action="store_true", help="do not wait for Enter")
    command.set_defaults(handler=run)
    arguments = parser.parse_args()
    return arguments.handler(arguments)


if __name__ == "__main__":
    raise SystemExit(main())
