"""
_helpers.py - Shared utilities for the runtest suite.

Usage in every test file:
    from src.runtest._helpers import setup_path, section, run_test, PASS, FAIL, SKIP
    setup_path()   # must be called before importing src.*
"""

from dataclasses import dataclass
import atexit
import io
import os
import shutil
import subprocess
import sys
import tempfile


# -- Path setup ----------------------------------------------------------- #

def get_project_root() -> str:
    """Return absolute path to project root (two levels above this file)."""
    return os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def setup_path():
    """Add project root to sys.path so 'from src.X import Y' works."""
    root = get_project_root()
    if root not in sys.path:
        sys.path.insert(0, root)
    # Force UTF-8 stdout on Windows
    if hasattr(sys.stdout, 'buffer') and not isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')


def get_video(name: str = 'foreman_cif_q22_g1.h264') -> str:
    return os.path.join(get_project_root(), 'data', 'encoded', name)


_synthetic_dir = None


def synthetic_cavlc_clip(frames: int = 48, gop: int = 8) -> str:
    """Encode a small CIF Baseline (CAVLC) clip from ffmpeg's testsrc2 and return its path.

    The clip is made once per process in a temporary folder that is removed at exit, so
    suites that use it need no file under data/. Calls SKIP when ffmpeg is missing, so
    call it from inside a test function run by run_test.
    """
    global _synthetic_dir
    if shutil.which('ffmpeg') is None:
        SKIP('synthetic clip', 'ffmpeg not on PATH')
    if _synthetic_dir is None:
        _synthetic_dir = tempfile.mkdtemp(prefix='zkstego-clips-')
        atexit.register(shutil.rmtree, _synthetic_dir, True)
    path = os.path.join(_synthetic_dir, f'testsrc2_cif_g{gop}_{frames}f.h264')
    if not os.path.exists(path):
        subprocess.run(
            ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
             '-f', 'lavfi', '-i', 'testsrc2=size=352x288:rate=30', '-frames:v', str(frames),
             '-c:v', 'libx264', '-profile:v', 'baseline', '-g', str(gop), '-keyint_min', str(gop),
             '-sc_threshold', '0', '-bf', '0', '-qp', '22', '-threads', '1', '-f', 'h264', path],
            check=True, timeout=120,
        )
    return path


def get_output(name: str) -> str:
    path = os.path.join(get_project_root(), 'data', 'output', name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


def get_circuits_dir() -> str:
    return os.path.join(get_project_root(), 'legacy', 'circuits')


def node_available() -> bool:
    """Return True if 'node' executable is on PATH."""
    return shutil.which('node') is not None


# -- Output helpers ------------------------------------------------------- #

@dataclass(frozen=True)
class TestResult:
    name: str
    status: str
    detail: str = ''

    def __bool__(self) -> bool:
        return self.status == 'pass'


class SkipTest(Exception):
    def __init__(self, name: str, reason: str = ''):
        super().__init__(reason)
        self.name = name
        self.reason = reason

def section(title: str):
    print(f"\n{'=' * 60}")
    print(f"  {title}")
    print('=' * 60)


def PASS(name: str):
    print(f"  [PASS] {name}")


def FAIL(name: str, detail: str = ''):
    msg = f"  [FAIL] {name}"
    if detail:
        msg += f"\n         {detail}"
    print(msg)


def SKIP(name: str, reason: str = ''):
    msg = f"  [SKIP] {name}"
    if reason:
        msg += f"  ({reason})"
    print(msg)
    raise SkipTest(name, reason)


# -- Test runner ----------------------------------------------------------- #

def run_test(name: str, fn) -> TestResult:
    """
    Execute fn(). Print PASS/FAIL/SKIP and return a structured result.
    """
    try:
        fn()
        PASS(name)
        return TestResult(name, 'pass')
    except SkipTest as exc:
        return TestResult(name, 'skip', exc.reason)
    except AssertionError as exc:
        FAIL(name, str(exc))
        return TestResult(name, 'fail', str(exc))
    except Exception as exc:
        FAIL(name, f"{type(exc).__name__}: {exc}")
        return TestResult(name, 'fail', f"{type(exc).__name__}: {exc}")


def summarise(results: list, phase_name: str) -> int:
    """Print pass/fail/skip summary. Returns 0 pass, 1 fail, 2 incomplete."""
    normalised = []
    for index, result in enumerate(results):
        if isinstance(result, TestResult):
            normalised.append(result)
        else:
            status = 'pass' if bool(result) else 'fail'
            normalised.append(TestResult(f"legacy_{index}", status))

    passed = sum(1 for result in normalised if result.status == 'pass')
    failed = sum(1 for result in normalised if result.status == 'fail')
    skipped = sum(1 for result in normalised if result.status == 'skip')
    total = len(results)
    if failed:
        status = 'FAIL'
        exit_code = 1
    elif skipped:
        status = 'INCOMPLETE'
        exit_code = 2
    else:
        status = 'OK'
        exit_code = 0
    print(
        f"\n  {phase_name}: {passed}/{total} passed, "
        f"{failed} failed, {skipped} skipped  [{status}]"
    )
    return exit_code
