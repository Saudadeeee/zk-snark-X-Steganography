"""Export the measured results the explainer shows into explainer/data/results.js.

Run from VideoLevel/:

    python explainer/tools/export_data.py

Sources (all checked into the repository):
- benchmark/results/q2/SUMMARY.md          end-to-end, capacity and steganalysis tables
- benchmark/results/q2/e2e_*.json           parameter set used by each end-to-end run
- benchmark/results/q2/crypto_bench_v3.json sizes and timings for bdlop-open-128-v3
- benchmark/results/q2/baselines_20261019.json  ML-DSA and Groth16 baselines
- research/bdlop_params/*.estimate.json     core-SVP security estimates
- benchmark/results/q2_v3/SUMMARY.md, e2e_*.json, capacity_*.json, baselines_v3.json   v3 re-run
- benchmark/results/q2_v3/lay_metrics_v3.json   file size, bitrate and VMAF per v3 run
- benchmark/results/q2_v3/unit_tests.junit.xml  last unit-test run (scripts/repro.py)
- benchmark/results/robust/robust_transcode_20261026_fp2.json   robust mode under transcoding
- scripts/repro.py and src/runtest/            the unit-test inventory

Figures from outside this repository (the earlier Groth16 project, published
security levels) are constants below, each with its source.

The output is an ES module (``export default {...}``) that the chapters import directly.
"""

from __future__ import annotations

import ast
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / "benchmark" / "results" / "q2"
ESTIMATES = ROOT / "research" / "bdlop_params"
RESULTS_V3 = ROOT / "benchmark" / "results" / "q2_v3"
ROBUST = ROOT / "benchmark" / "results" / "robust" / "robust_transcode_20261026_fp2.json"
OUTPUT = ROOT / "explainer" / "data" / "results.js"

# The earlier Groth16 project (StegoZKP_Video/VideoLevel, same i7-12700H host,
# Windows 11): benchmark/results/zkp_new.json, e2e_new.json and
# media_new/20261004T142448Z_1db00a/video_pipeline_new.json. Not re-run here.
PRIOR_GROTH16 = {
    "source": "earlier Groth16 project, StegoZKP_Video/VideoLevel/benchmark/results, runs "
              "20261004T141215Z_cbd529 (proof), 20261004T142215Z_6d009e (end to end) and "
              "20261004T142448Z_1db00a (media); same host; not re-run here",
    "message_bytes": 71,
    "payload_bytes": "201-204",
    "circuit_constraints": 8737,
    # Medians over 5 (Groth16) and 3 (PLONK) trials; snarkjs, Node start-up included.
    "groth16": {"proof_bytes": 129, "proof_json_bytes": 808, "prove_ms": 1552, "verify_ms": 928,
                "prove_peak_rss_mb": 729, "proving_key_mb": 4.2},
    "plonk": {"proof_json_bytes": 2254, "prove_ms": 21981, "verify_ms": 918,
              "prove_peak_rss_mb": 907, "proving_key_mb": 30.1},
    "e2e_foreman_cif_300f": {"sender_s": 2.78, "receiver_s": 1.99, "prove_s": 1.77, "verify_s": 1.45,
                             "embed_peak_rss_mb": 14.7, "size_change_bytes": 0, "bits_per_idr_cap": 64},
    "quality_akiyo_cif_30f": {"psnr_cover_to_stego_db": 57.27, "psnr_worst_frame_db": 51.07, "ssim": 0.9995},
    "checks": {"media_cases": "27/27", "e2e_trials": "5/5", "attacks": "11/11"},
    "other_primitives": {"ed25519": {"sign_ms": 0.057, "verify_ms": 0.158, "signature_bytes": 64},
                         "rsa_pss_2048": {"sign_ms": 2.97, "verify_ms": 0.19, "signature_bytes": 256}},
}

# Published security levels in bits (log2 of the attack cost). quantum None means
# Shor's algorithm breaks it in polynomial time on a large quantum computer.
SECURITY_REFERENCES = [
    {"name": "RSA-2048", "classical": 112, "quantum": None, "family": "signature",
     "source": "NIST SP 800-57 Part 1 Rev. 5, Table 2"},
    {"name": "ECDSA P-256 / Ed25519", "classical": 128, "quantum": None, "family": "signature",
     "source": "NIST SP 800-57 Part 1 Rev. 5, Table 2"},
    {"name": "ML-DSA-44", "classical": 123, "quantum": 112, "family": "signature",
     "source": "CRYSTALS-Dilithium round-3 specification, core-SVP"},
    {"name": "ML-DSA-65", "classical": 182, "quantum": 165, "family": "signature",
     "source": "CRYSTALS-Dilithium round-3 specification, core-SVP"},
    {"name": "Groth16 on BN254 (earlier project)", "classical": 100, "quantum": None, "family": "proof",
     "source": "about 100-110 bits after the exTNFS attack (Kim and Barbulescu, CRYPTO 2016; "
               "Barbulescu and Duquesne, J. Cryptology 2019)"},
    {"name": "Pedersen commitment, 256-bit curve", "classical": 128, "quantum": None, "family": "commitment",
     "source": "discrete logarithm, Pollard rho"},
    {"name": "AES-128 key", "classical": 128, "quantum": 64, "family": "key",
     "source": "exhaustive key search; Grover halves the exponent"},
    {"name": "AES-256 key", "classical": 256, "quantum": 128, "family": "key",
     "source": "exhaustive key search; Grover halves the exponent"},
    {"name": "SHA-256 collision", "classical": 128, "quantum": 85, "family": "hash",
     "source": "birthday bound; Brassard-Hoyer-Tapp is 2^85 but needs 2^85 quantum memory"},
    {"name": "SHA-1 collision (broken)", "classical": 63, "quantum": None, "family": "hash",
     "source": "SHAttered, Stevens et al., CRYPTO 2017: about 2^63 SHA-1 computations"},
]


def summary_tables(path: Path) -> dict[str, dict]:
    """Every markdown table in SUMMARY.md, keyed by the heading above it."""
    tables: dict[str, dict] = {}
    heading = None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            heading = line[3:].strip()
            continue
        if not line.startswith("|") or heading is None:
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if all(re.fullmatch(r"-+", cell) for cell in cells):
            continue
        table = tables.setdefault(heading, {"header": None, "rows": []})
        if table["header"] is None:
            table["header"] = cells
        else:
            table["rows"].append(cells)
    return tables


def e2e_parameter_sets() -> dict[str, str]:
    sets = {}
    for path in sorted(RESULTS.glob("e2e_*.json")):
        if path.name.endswith(".skipped.json"):
            continue
        report = json.loads(path.read_text(encoding="utf-8"))
        sets[path.stem.removeprefix("e2e_")] = report.get("parameter_set")
    return sets


def estimates() -> dict[str, dict]:
    out = {}
    for name in ("bdlop_open_128", "bdlop_open_128_v2", "bdlop_open_128_v3"):
        report = json.loads((ESTIMATES / f"{name}.estimate.json").read_text(encoding="utf-8"))
        out[report["parameter_set"]] = {
            "challenge_space_bits": report["challenge_space_bits"],
            "acceptance_probability": report["acceptance_probability"],
            "sizes_bytes": report["sizes_bytes"],
            "msis_binding": report["msis_binding"],
            "mlwe_hiding": report["mlwe_hiding"],
        }
    return out


def v3_cases() -> dict[str, dict]:
    out = {}
    for path in sorted(RESULTS_V3.glob("e2e_*.json")):
        report = json.loads(path.read_text(encoding="utf-8"))
        if path.name.endswith(".skipped.json"):
            out[path.name.removeprefix("e2e_").removesuffix(".skipped.json")] = {
                "skipped": True, "reason": report.get("reason") or report.get("error")}
            continue
        out[path.stem.removeprefix("e2e_")] = {
            "verified": report.get("verify_reason") == "ok",
            "replay_rejected": report.get("replay_rejected"),
            "tamper_rejected": report.get("tamper_rejected"),
            "carrier": report.get("carrier"),
            "mode": report.get("mode"),
        }
    return out


def v3_capacity() -> list[dict]:
    """Carrier type of each capacity scan, in the order SUMMARY.md lists them."""
    out = []
    for path in sorted(RESULTS_V3.glob("capacity_*.json")):
        scan = json.loads(path.read_text(encoding="utf-8"))[0]
        out.append({"scan": path.stem.removeprefix("capacity_"), "video": scan["video"],
                    "carrier": scan.get("carrier", "magnitude"), "frames": scan["frames"]})
    return out


def robust_runs() -> list[dict]:
    report = json.loads(ROBUST.read_text(encoding="utf-8"))
    return [{
        "clip": run["clip"], "mode": run["mode"], "frames": run["frames"],
        "stego_psnr_db": run["stego_psnr_db"], "stego_ssim": run["stego_ssim"],
        "embed_s": run["embed_seconds"], "verify_s": run["cases"]["stego"]["verify_seconds"],
        "cases": {name: {"expected": case["expected"], "valid": case["valid"],
                         "as_expected": case["outcome_as_expected"]}
                  for name, case in run["cases"].items()},
    } for run in report["runs"]]


def unit_tests() -> dict:
    """The test lists in scripts/repro.py, test functions per file, and the last JUnit run."""
    repro = (ROOT / "scripts" / "repro.py").read_text(encoding="utf-8")
    groups = {}
    for name in ("LATTICE_ZK_PYTEST", "TOUCHED_MODULE_PYTEST", "SCRIPT_SUITES"):
        block = re.search(rf"^{name} = \((.*?)^\)", repro, re.S | re.M).group(1)
        groups[name] = re.findall(r'"([^"]+\.py)"', block)
    files = []
    for group, names in groups.items():
        for name in names:
            text = (ROOT / "src" / "runtest" / name).read_text(encoding="utf-8")
            docstring = ast.get_docstring(ast.parse(text)) or ""
            files.append({"file": name, "group": group,
                          "about": " ".join(docstring.split("\n\n")[0].split()),
                          "tests": len(re.findall(r"^\s*(?:async\s+)?def test_", text, re.M))})
    junit = RESULTS_V3 / "unit_tests.junit.xml"
    run = None
    if junit.is_file():
        root = ET.parse(junit).getroot()
        suites = [root] if root.tag == "testsuite" else list(root)
        per_file: dict[str, dict] = {}
        for suite in suites:
            for case in suite.iter("testcase"):
                key = case.get("classname", "").split(".")[-1] + ".py"
                entry = per_file.setdefault(key, {"passed": 0, "failed": 0, "skipped": 0, "error": 0})
                outcome = "passed"
                for child in case:
                    if child.tag in ("failure", "error", "skipped"):
                        outcome = "failed" if child.tag == "failure" else child.tag
                        entry.setdefault("messages", []).append((child.get("message") or "")[:200])
                entry[outcome] += 1
        run = {
            "timestamp": suites[0].get("timestamp"),
            "seconds": round(sum(float(s.get("time", 0)) for s in suites), 1),
            "tests": sum(int(s.get("tests", 0)) for s in suites),
            "failures": sum(int(s.get("failures", 0)) for s in suites),
            "errors": sum(int(s.get("errors", 0)) for s in suites),
            "skipped": sum(int(s.get("skipped", 0)) for s in suites),
            "per_file": per_file,
        }
    return {"groups": groups, "files": files, "last_run": run}


def main() -> int:
    tables = summary_tables(RESULTS / "SUMMARY.md")
    crypto = json.loads((RESULTS / "crypto_bench_v3.json").read_text(encoding="utf-8"))
    baselines = json.loads((RESULTS / "baselines_20261019.json").read_text(encoding="utf-8"))
    data = {
        "source": "benchmark/results/q2 and research/bdlop_params (exported by explainer/tools/export_data.py)",
        "tables": tables,
        "e2e_parameter_sets": e2e_parameter_sets(),
        "crypto_v3": {key: crypto[key] for key in ("parameter_set", "runs", "sizes_bytes", "timings_ms", "mean_attempts", "expected_attempts", "note")},
        "ml_dsa": baselines.get("ml_dsa"),
        "groth16": baselines.get("groth16_bn128"),
        "estimates": estimates(),
        "v3": {
            "tables": summary_tables(RESULTS_V3 / "SUMMARY.md"),
            "cases": v3_cases(),
            "capacity_scans": v3_capacity(),
            "lay_metrics": json.loads((RESULTS_V3 / "lay_metrics_v3.json").read_text(encoding="utf-8")),
            "baselines": json.loads((RESULTS_V3 / "baselines_v3.json").read_text(encoding="utf-8")),
        },
        "robust": robust_runs(),
        "prior_groth16": PRIOR_GROTH16,
        "security_references": SECURITY_REFERENCES,
        "unit_tests": unit_tests(),
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(data, indent=1, ensure_ascii=False)
    OUTPUT.write_text(f"// Generated by explainer/tools/export_data.py. Do not edit.\nexport default {body};\n", encoding="utf-8")
    print(f"wrote {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size} bytes, {len(tables)} tables)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
