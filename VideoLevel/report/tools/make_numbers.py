"""Write the report's result numbers and generated tables from the repository's results.

Sources (all relative to VideoLevel/):
  src/lattice_zk/params.py                         parameter set (authoritative)
  research/bdlop_params/*_v3*.json                 concrete-security estimates
  benchmark/results/v3/*.json, *.md, *.junit.xml   measured results

Outputs (relative to report/):
  generated/numbers.tex        one \\newcommand per number
  generated/tables/*.tex       tabular bodies, included inside table floats

Run from anywhere:  python report/tools/make_numbers.py
No number in the report is typed by hand; re-run this after a benchmark re-run.
"""

from __future__ import annotations

import glob
import json
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

REPORT = Path(__file__).resolve().parents[1]
ROOT = REPORT.parent
RESULTS = ROOT / "benchmark" / "results" / "v3"
RESEARCH = ROOT / "research" / "bdlop_params"
OUT = REPORT / "generated"

sys.path.insert(0, str(ROOT))
from src.lattice_zk import equality_proof, opening_proof  # noqa: E402
from src.lattice_zk import params as P  # noqa: E402


def load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def num(value: float | int, digits: int = 0) -> str:
    """Format with a thin space as thousands separator (LaTeX \\,)."""
    text = f"{value:,.{digits}f}" if digits else f"{int(round(value)):,}"
    return text.replace(",", "\\,")


class Macros:
    def __init__(self) -> None:
        self.lines: list[str] = []
        self.names: set[str] = set()

    def add(self, name: str, value: str, source: str) -> None:
        if not re.fullmatch(r"[A-Za-z]+", name):
            raise ValueError(f"macro name must be letters only: {name}")
        if name in self.names:
            raise ValueError(f"duplicate macro {name}")
        self.names.add(name)
        self.lines.append(f"\\newcommand{{\\{name}}}{{{value}}}% {source}")


def parameter_numbers(m: Macros) -> None:
    p = P.BDLOP_OPEN_128
    src = "src/lattice_zk/params.py"
    m.add("ParamSet", p.name, src)
    m.add("ParamDegree", num(p.degree), src)
    m.add("ParamModulus", num(p.modulus), src)
    m.add("ParamModulusBits", str(p.modulus_bits), src)
    m.add("ParamMsisRank", str(p.msis_rank), src)
    m.add("ParamMlweRank", str(p.mlwe_rank), src)
    m.add("ParamWidth", str(p.width), src)
    m.add("ParamChallengeWeight", str(p.challenge_weight), src)
    m.add("ParamChallengeBits", num(p.challenge_space_bits, 1), src)
    m.add("ParamMaskBound", num(p.mask_bound), src)
    m.add("ParamAcceptance", f"{p.acceptance_probability:.4f}", src)
    m.add("ParamExpectedAttempts", f"{1 / p.acceptance_probability:.2f}", src)
    m.add("ParamMaxPayloadBytes", num(p.max_payload_bytes), src)

    # Derived quantities used by the security bounds (docs/proofs/security.tex, Table 1).
    kn = p.width * p.degree
    p_acc = p.acceptance_probability
    m.add("ParamResponseBound", num(p.response_bound), src)
    m.add("ParamBeta", num(p.binding_norm_bound), src)
    m.add("ParamBetaBits", f"{math.log2(p.binding_norm_bound):.2f}", src)
    m.add("ParamEta", num(p.msis_rank * p.degree * math.log2(2 * p.response_bound + 1), 2), src)
    m.add("ParamKN", num(kn), src)
    m.add("ParamEqAcceptance", f"{p_acc ** 2:.4f}", src)
    m.add("ParamAttemptCap", num(opening_proof.MAX_ATTEMPTS), "src/lattice_zk/opening_proof.py")
    m.add("ParamEqAttemptCap", num(equality_proof.MAX_ATTEMPTS), "src/lattice_zk/equality_proof.py")
    m.add("ParamAbortFailBits",
          f"{opening_proof.MAX_ATTEMPTS * math.log2(1 - p_acc):.1f}", "derived")
    m.add("ParamEqAbortFailBits",
          f"{equality_proof.MAX_ATTEMPTS * math.log2(1 - p_acc ** 2):.1f}", "derived")


def write_params_table() -> None:
    p = P.BDLOP_OPEN_128
    rows = [
        (r"Ring degree", r"$N$", num(p.degree)),
        (r"Modulus", r"$q$", f"{num(p.modulus)} ($\\approx 2^{{{p.modulus_bits}}}$)"),
        (r"M-SIS rank (binding)", r"$n$", str(p.msis_rank)),
        (r"M-LWE rank (hiding)", r"$k_{\mathrm{LWE}}$", str(p.mlwe_rank)),
        (r"Commitment width", r"$k$", str(p.width)),
        (r"Challenge weight", r"$\kappa$", str(p.challenge_weight)),
        (r"Challenge space", r"$|\mathcal{C}|$", f"$2^{{{p.challenge_space_bits:.1f}}}$"),
        (r"Mask bound", r"$\gamma$", num(p.mask_bound)),
        (r"Acceptance probability", r"$p_{\mathrm{acc}}$", f"{p.acceptance_probability:.4f}"),
        (r"Commitment size", "", f"{num(p.commitment_bytes)} B"),
        (r"Opening proof size", "", f"{num(p.proof_bytes)} B"),
    ]
    body = ["\\begin{tabular}{@{}llr@{}}", "\\toprule", "Quantity & Symbol & Value \\\\", "\\midrule"]
    body += [f"{a} & {b} & {c} \\\\" for a, b, c in rows]
    body += ["\\bottomrule", "\\end{tabular}"]
    (OUT / "tables" / "params.tex").write_text("\n".join(body) + "\n", encoding="utf-8")


def estimate_numbers(m: Macros) -> None:
    """Concrete security from two estimators.

    Claimed levels follow the rule used across the repository's docs: binding from the
    pq-crystals estimate (integer bits as it reports them); hiding from the lower of the
    lattice-estimator figures (dual hybrid), rounded down.
    """
    pqc = load(RESEARCH / "bdlop_open_128_v3.estimate.json")
    cross = load(RESEARCH / "lattice_estimator_crosscheck_v3.json")["results"]
    pqc_src = "research/bdlop_params/bdlop_open_128_v3.estimate.json"
    cross_src = "research/bdlop_params/lattice_estimator_crosscheck_v3.json"

    def rop(key: str) -> float:
        return cross[key]["result"]["rop_log2"]

    m.add("MsisClassical", str(pqc["msis_binding"]["classical_bits"]), pqc_src)
    m.add("MsisQuantum", str(pqc["msis_binding"]["quantum_bits"]), pqc_src)
    hiding_c = min(rop("mlwe.primal_usvp.core_svp_classical"), rop("mlwe.dual_hybrid.core_svp_classical"),
                   pqc["mlwe_hiding"]["primal_classical_bits"], pqc["mlwe_hiding"]["dual_classical_bits"])
    hiding_q = min(rop("mlwe.primal_usvp.core_svp_quantum"), rop("mlwe.dual_hybrid.core_svp_quantum"),
                   pqc["mlwe_hiding"]["primal_quantum_bits"])
    m.add("MlweClassical", str(int(hiding_c)), cross_src)
    m.add("MlweQuantum", str(int(hiding_q)), cross_src)

    def f1(x: float | None) -> str:
        if x is None:
            return "--"
        return str(x) if isinstance(x, int) else f"{x:.1f}"

    rows = [
        ("Binding (M-SIS, $\\ell_\\infty$)", "pq-crystals", pqc["msis_binding"]["classical_bits"],
         pqc["msis_binding"]["quantum_bits"], None),
        ("", "lattice-estimator", rop("msis_linf.lattice.core_svp_classical"),
         rop("msis_linf.lattice.core_svp_quantum"), rop("msis_linf.lattice.matzov")),
        ("Hiding (M-LWE), primal", "pq-crystals", pqc["mlwe_hiding"]["primal_classical_bits"],
         pqc["mlwe_hiding"]["primal_quantum_bits"], None),
        ("", "lattice-estimator", rop("mlwe.primal_usvp.core_svp_classical"),
         rop("mlwe.primal_usvp.core_svp_quantum"), rop("mlwe.primal_usvp.matzov")),
        ("Hiding (M-LWE), dual hybrid", "lattice-estimator", rop("mlwe.dual_hybrid.core_svp_classical"),
         rop("mlwe.dual_hybrid.core_svp_quantum"), rop("mlwe.dual_hybrid.matzov")),
    ]
    body = ["\\begin{tabular}{@{}llrrr@{}}", "\\toprule",
            "Property & Estimator & \\multicolumn{2}{c}{Core-SVP} & MATZOV \\\\",
            "\\cmidrule(lr){3-4}", " & & classical & quantum & \\\\", "\\midrule"]
    body += [f"{a} & {b} & {f1(c)} & {f1(d)} & {f1(e)} \\\\" for a, b, c, d, e in rows]
    body += ["\\midrule",
             f"\\multicolumn{{2}}{{@{{}}l}}{{\\textbf{{Claimed}}: binding / hiding}} & "
             f"{pqc['msis_binding']['classical_bits']} / {int(hiding_c)} & "
             f"{pqc['msis_binding']['quantum_bits']} / {int(hiding_q)} & \\\\",
             "\\bottomrule", "\\end{tabular}"]
    (OUT / "tables" / "estimates.tex").write_text("\n".join(body) + "\n", encoding="utf-8")


def size_and_time_numbers(m: Macros) -> None:
    bench = load(RESULTS / "crypto_bench.json")
    src = "benchmark/results/v3/crypto_bench.json"
    sizes = bench["sizes_bytes"]
    m.add("SizeCommitment", num(sizes["commitment"]), src)
    m.add("SizeOpeningProof", num(sizes["opening_proof"]), src)
    m.add("SizeEqualityProof", num(sizes["equality_proof"]), src)
    m.add("SizeEnvInBand", num(sizes["in_band_envelope"]), src)
    m.add("SizeGroth", num(sizes["baseline_groth16_proof"]), src)
    m.add("SizeMldsaFortyFour", num(sizes["baseline_ML-DSA-44_signature"]), src)
    m.add("SizeMldsaSixtyFive", num(sizes["baseline_ML-DSA-65_signature"]), src)
    timings = bench["timings_ms"]
    m.add("TimeCommitMs", num(timings["commit"]["median"], 1), src)
    m.add("TimeProveMs", num(timings["prove"]["median"], 1), src)
    m.add("TimeVerifyMs", num(timings["verify"]["median"], 1), src)
    m.add("TimeEqProveMs", num(timings["equality_prove"]["median"], 1), src)
    m.add("TimeEqVerifyMs", num(timings["equality_verify"]["median"], 1), src)
    m.add("BenchRuns", str(bench["runs"]), src)
    registered = load(RESULTS / "baselines.json")["bdlop_open_128"]["in_video_envelope_bytes"]["registered"]
    m.add("SizeEnvRegistered", num(registered), "benchmark/results/v3/baselines.json")


def system_numbers(m: Macros) -> None:
    system = load(RESULTS / "system_e2e_check.json")
    src = "benchmark/results/v3/system_e2e_check.json"
    scenarios = system["scenarios"]
    ok = [s for s in scenarios if s["verified_from_video_alone"] and s["replay_rejected"] and s["tamper_rejected"]]
    m.add("SysScenarios", str(len(scenarios)), src)
    m.add("SysVerified", str(len(ok)), src)

    attack = load(RESULTS / "attack_suite.json")["summary"]
    src = "benchmark/results/v3/attack_suite.json"
    m.add("AttackTotal", str(attack["attacks"]), src)
    m.add("AttackPassed", str(attack["passed"]), src)
    m.add("AttackBitFlips", attack["bit_flips_rejected"].replace("/", "/"), src)


def e2e_numbers(m: Macros) -> None:
    src = "benchmark/results/v3/e2e_*.json"
    runs = [load(Path(p)) for p in sorted(glob.glob(str(RESULTS / "e2e_*.json")))
            if not p.endswith(".skipped.json")]
    skipped = len(glob.glob(str(RESULTS / "e2e_*.skipped.json")))
    verified = [r for r in runs if r.get("verify_reason") == "ok"]
    psnr = [r["frame_quality"]["luma_psnr_modified_frames_db"] for r in verified]
    worst = [r["frame_quality"]["luma_psnr_worst_frame_db"] for r in verified]
    ssim = [r["decoded_quality"]["ssim_all"] for r in verified]
    m.add("EtoECases", str(len(runs)), src)
    m.add("EtoEVerified", str(len(verified)), src)
    m.add("EtoESkipped", str(skipped), src)
    m.add("EtoEPsnrMin", f"{min(psnr):.1f}", src)
    m.add("EtoEPsnrMax", f"{max(psnr):.1f}", src)
    m.add("EtoEWorstMin", f"{min(worst):.1f}", src)
    m.add("EtoESsimMin", f"{min(ssim):.4f}", src)


def steganalysis_numbers(m: Macros) -> None:
    src = "benchmark/results/v3/carrier_compare.md"
    text = (RESULTS / "carrier_compare.md").read_text(encoding="utf-8")
    learned = text.split("## Learned steganalysis", 1)[1]
    values = {}
    for line in learned.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 6 and cells[0] in ("magnitude", "t1", "t1-spread"):
            values[cells[0]] = cells
    m.add("FldMagnitudeCombined", values["magnitude"][3], src)
    m.add("FldTOneCombined", values["t1"][3], src)
    m.add("FldTOneSpreadCombined", values["t1-spread"][3], src)


def test_numbers(m: Macros) -> None:
    src = "benchmark/results/v3/unit_tests.junit.xml"
    suite = ET.parse(RESULTS / "unit_tests.junit.xml").getroot().find("testsuite")
    total = int(suite.get("tests"))
    skipped = int(suite.get("skipped"))
    failed = int(suite.get("failures")) + int(suite.get("errors"))
    m.add("TestsTotal", num(total), src)
    m.add("TestsSkipped", num(skipped), src)
    m.add("TestsFailed", num(failed), src)
    m.add("TestsPassed", num(total - skipped - failed), src)


def main() -> int:
    (OUT / "tables").mkdir(parents=True, exist_ok=True)
    m = Macros()
    parameter_numbers(m)
    estimate_numbers(m)
    size_and_time_numbers(m)
    system_numbers(m)
    e2e_numbers(m)
    steganalysis_numbers(m)
    test_numbers(m)
    write_params_table()
    header = ["% Generated by report/tools/make_numbers.py. Do not edit by hand.", ""]
    (OUT / "numbers.tex").write_text("\n".join(header + m.lines) + "\n", encoding="utf-8")
    print(f"wrote {len(m.lines)} macros and {len(list((OUT / 'tables').glob('*.tex')))} tables")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
