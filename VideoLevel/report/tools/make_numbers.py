"""Write the report's result numbers and generated tables from the repository's results.

Sources (all relative to VideoLevel/):
  src/lattice_zk/params.py                         parameter set (authoritative)
  research/bdlop_params/*_v3*.json                 concrete-security estimates
  benchmark/results/v3/*.json, *.md, *.junit.xml   measured results
  benchmark/results/grid_v3/*.json                 balanced grid (resolution x QP x clip)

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
BALANCED = ROOT / "benchmark" / "results" / "grid_v3"
RESOURCES = ROOT / "benchmark" / "results" / "resource_v3"
RESEARCH = ROOT / "research" / "bdlop_params"
OUT = REPORT / "generated"

sys.path.insert(0, str(ROOT))
from src.lattice_zk import binary_proof, equality_proof, opening_proof, payload_range_proof  # noqa: E402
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
    m.add("ParamEqExpectedAttempts", f"{1 / p_acc ** 2:.1f}", src)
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
    # Honest controls are expected to be accepted; every other case is an attack.
    cases = load(RESULTS / "attack_suite.json")["results"]
    controls = [c for c in cases if c["expected"] == "accepted"]
    hostile = [c for c in cases if c["expected"] != "accepted"]
    m.add("AttackControls", str(len(controls)), src)
    m.add("AttackControlsPassed", str(sum(c["passed"] for c in controls)), src)
    m.add("AttackHostile", str(len(hostile)), src)
    m.add("AttackHostilePassed", str(sum(c["passed"] for c in hostile)), src)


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
    embed_min = [r["timings_s"]["embed_s"] / 60 for r in verified]
    verify_min = [r["timings_s"]["verify_s"] / 60 for r in verified]
    m.add("EtoEEmbedMinutesMin", f"{min(embed_min):.1f}", src)
    m.add("EtoEEmbedMinutesMax", f"{max(embed_min):.1f}", src)
    m.add("EtoEVerifyMinutesMin", f"{min(verify_min):.1f}", src)
    m.add("EtoEVerifyMinutesMax", f"{max(verify_min):.1f}", src)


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


def _best(protocol: dict) -> tuple[str, float, list[float]]:
    """Detector with the lowest mean P_E in one protocol, its mean, and its per-fold P_E."""
    key = min(protocol, key=lambda k: protocol[k]["p_e_mean"])
    return key, protocol[key]["p_e_mean"], [f["p_e"] for f in protocol[key]["folds"]]


def steganalysis_overview(m: Macros) -> None:
    """One row per learned-steganalysis experiment, so every P_E in the report has a source row."""
    src = ("benchmark/results/v3/carrier_compare_learned.json, ml_eval.json, "
           "adaptive_e2e.json")
    compare = load(RESULTS / "carrier_compare_learned.json")
    feature = load(RESULTS / "ml_eval.json")
    adaptive = load(RESULTS / "adaptive_e2e.json")["detection"]
    experiments = [
        ("Carrier comparison", "magnitude", compare["magnitude"]),
        ("", "T1 sign, packed", compare["t1"]),
        ("", "T1 sign, spread", compare["t1-spread"]),
        ("Feature study", "magnitude", feature),
        ("Adaptive carriers", "magnitude, direct", adaptive["b1mag"]),
        ("", "STC, uniform cost", adaptive["b1adapt"]),
        ("", "STC, texture cost", adaptive["b1adtex"]),
    ]
    rows, loco, group = [], {}, ""
    for experiment, carrier, report in experiments:
        group = experiment or group  # blank cells continue the experiment above
        _, paired, _ = _best(report["protocols"]["paired_half_split"])
        _, mean, folds = _best(report["protocols"]["leave_one_clip_out"])
        loco[(group, carrier)] = (mean, folds)
        space = "\\addlinespace " if experiment and rows else ""
        rows.append(f"{space}{experiment} & {carrier} & {len(folds)} & {num(report['frame_pairs'])} & "
                    f"{paired:.3f} & {mean:.3f} & {min(folds):.3f}--{max(folds):.3f}")
    write_table("steg_overview", "@{}llrrrrr@{}",
                "Experiment & Carrier & Clips & Pairs & Paired $P_E$ & \\multicolumn{2}{c@{}}{Leave one clip out} \\\\\n"
                "\\cmidrule(l){6-7}\n & & & & & $P_E$ & folds", rows)

    magnitude = [v for (e, c), v in loco.items() if c.startswith("magnitude")]
    m.add("StegMagLocoMin", f"{min(v[0] for v in magnitude):.3f}", src)
    m.add("StegMagLocoMax", f"{max(v[0] for v in magnitude):.3f}", src)
    m.add("StegMagFoldMin", f"{min(min(v[1]) for v in magnitude):.3f}", src)
    m.add("StegExperiments", str(len({e for e, _ in loco})), src)
    direct = loco[("Adaptive carriers", "magnitude, direct")][1]
    stc = [loco[("Adaptive carriers", c)][1] for c in ("STC, uniform cost", "STC, texture cost")]
    separate = all(min(f) > max(direct) for f in stc)
    m.add("StcFoldsSeparate", "do not overlap" if separate else "overlap", src)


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


# Raspberry Pi 5 at 2.4 GHz, Geekbench 6 (Raspberry Pi Ltd, "Benchmarking Raspberry Pi 5", 2023).
PI_SINGLE, PI_MULTI = 764, 1604
# Assumed ratio of one Pi 5 core to one core of the measuring host, as a range.
PI_SLOWDOWN = (2, 3)
RESOURCE_CASES = ("cif30_w1", "cif30_w4", "cif100_w1", "cif100_w4", "cif300_w4", "4cif30_w1", "4cif30_w4", "4cif100_w4",
                  "cif100_s30_w4", "4cif100_s30_w4")
# Share of the running time per group of modules under src/.
STAGES = {"Parse": ("bitstream/",), "Crypto": ("lattice_zk/",)}


def resource_cases() -> dict[str, dict]:
    """Profile of the CLI per case; the driver writes no other file with ``steps``."""
    rows = {p.stem: load(p) for p in sorted(RESOURCES.glob("*.json"))}
    return {name: row for name, row in rows.items() if "steps" in row}


def pi_estimate(rows: dict[str, dict], clip: str, step: str) -> tuple[float, float]:
    """Seconds on a Raspberry Pi 5, as a range (an estimate, not a measurement).

    Low: the four cores scale as they do on the host. High: they scale only as far
    as the published multi-core score of the board.
    """
    one = rows[f"{clip}_w1"]["steps"][step]["wall_s"]
    four = rows[f"{clip}_w4"]["steps"][step]["wall_s"]
    return PI_SLOWDOWN[0] * four, PI_SLOWDOWN[1] * one * PI_SINGLE / PI_MULTI


def resource_numbers(m: Macros) -> None:
    rows = resource_cases()
    src = "benchmark/results/resource_v3/*.json"
    if any(not row["accepted"] for row in rows.values()):
        raise SystemExit("a resource profile case was not accepted")
    m.add("PiSingle", num(PI_SINGLE), "Raspberry Pi Ltd, Geekbench 6")
    m.add("PiMulti", num(PI_MULTI), "Raspberry Pi Ltd, Geekbench 6")
    m.add("PiSlowMin", str(PI_SLOWDOWN[0]), "assumption")
    m.add("PiSlowMax", str(PI_SLOWDOWN[1]), "assumption")
    for name, key in (("CifThirty", "cif30"), ("CifHundred", "cif100"), ("CifThreeHundred", "cif300"),
                      ("FourCifThirty", "4cif30"), ("FourCifHundred", "4cif100"),
                      ("CifShort", "cif100_s30"), ("FourCifShort", "4cif100_s30")):
        for step in ("embed", "verify"):
            part = name + step.capitalize()
            four = rows[f"{key}_w4"]["steps"][step]
            m.add(f"Res{part}", num(four["wall_s"]), src)
            m.add(f"Res{part}Gib", num(four["peak_rss_mib"] / 1024, 1), src)
            if f"{key}_w1" in rows:
                one = rows[f"{key}_w1"]["steps"][step]
                m.add(f"Res{part}One", num(one["wall_s"]), src)
                m.add(f"Res{part}OneGib", num(one["peak_rss_mib"] / 1024, 1), src)
                low, high = pi_estimate(rows, key, step)
                m.add(f"Pi{part}Low", num(low), src + " (estimate)")
                m.add(f"Pi{part}High", num(high), src + " (estimate)")
    short = [rows["cif30_w4"]["steps"][s] for s in ("issuer-keygen", "credential-new", "registry-sign", "session-issue")]
    m.add("ResRoleSecondsMax", num(max(s["wall_s"] for s in short), 1), src)
    m.add("PiRoleSecondsHigh", num(max(s["wall_s"] for s in short) * PI_SLOWDOWN[1], 1),
          "resource_v3/cif30_w4.json (estimate)")
    clip_seconds = 100 / 30
    host_verify = rows["cif100_w4"]["steps"]["verify"]["wall_s"]
    m.add("ResVerifyTimesReal", num(host_verify / clip_seconds), src)
    for end, value in zip(("Low", "High"), pi_estimate(rows, "cif100", "verify")):
        m.add(f"PiVerifyTimesReal{end}", num(value / clip_seconds), src + " (estimate)")
    marginal = rows["cif300_w4"]["steps"]["embed"]["wall_s"] - rows["cif100_w4"]["steps"]["embed"]["wall_s"]
    m.add("ResEmbedMarginalSeconds", num(marginal), src)
    m.add("ResEmbedMarginalReal", num(marginal / (200 / 30), 1), src)
    m.add("ResRoleMibMax", num(max(s["peak_rss_mib"] for s in short)), src)
    m.add("ResCifMbit", num(rows["cif100_w4"]["cover_bytes"] * 8 / (100 / 30) / 1e6, 1), src)
    timings = load(RESULTS / "crypto_bench.json")["timings_ms"]
    for name in ("prove", "verify"):
        for end, factor in zip(("Low", "High"), PI_SLOWDOWN):
            m.add(f"PiCrypto{name.capitalize()}{end}", num(timings[name]["median"] * factor),
                  "crypto_bench.json (estimate)")
            m.add(f"PiCrypto{name.capitalize()}Seconds{end}", num(timings[name]["median"] * factor / 1000, 2),
                  "crypto_bench.json (estimate)")
    table = []
    for name in RESOURCE_CASES:
        row, cores = rows[name], name.split("_w")[1]
        steps = row["steps"]
        table.append(" & ".join([
            row["resolution"].upper(), str(row["frames"]), str(row.get("frames_per_segment", 100)), cores,
            num(steps["embed"]["wall_s"]), num(steps["embed"]["peak_rss_mib"] / 1024, 1),
            num(steps["verify"]["wall_s"]), num(steps["verify"]["peak_rss_mib"] / 1024, 1)]))
    write_table("resources", "@{}lrrrrrrr@{}",
                "Resolution & Frames & Segment & Cores & \\multicolumn{2}{c}{Embed (s, GiB)} & "
                "\\multicolumn{2}{c@{}}{Verify (s, GiB)}", table)
    src = "benchmark/results/resource_v3/stages_cif30.json"
    data = load(RESOURCES / "stages_cif30.json")
    m.add("StageNativeMs", num(1000 * data["ffmpeg_decode_s"]), src)
    for step in ("embed", "verify"):
        for name, modules in STAGES.items():
            share = sum(v for k, v in data[step]["share"].items() if k.startswith(modules))
            m.add(f"Stage{step.capitalize()}{name}", num(100 * share, 1 if share < 0.01 else 0), src)


def write_table(name: str, spec: str, header: str, rows: list[str], note_rows: list[str] | None = None) -> None:
    body = [f"\\begin{{tabular}}{{{spec}}}", "\\toprule", header + " \\\\", "\\midrule"]
    body += [r + " \\\\" for r in rows]
    if note_rows:
        body += ["\\midrule"] + [r + " \\\\" for r in note_rows]
    body += ["\\bottomrule", "\\end{tabular}"]
    (OUT / "tables" / f"{name}.tex").write_text("\n".join(body) + "\n", encoding="utf-8")


def e2e_carrier(case: str, run: dict) -> str:
    carrier = run.get("carrier", "magnitude")
    return "t1-spread" if carrier == "t1" and "spread" in case else carrier


CARRIER_NAME = {"magnitude": "magnitude LSB", "t1": "T1 sign", "t1-spread": "T1 sign, spread"}


def median(values: list[float]) -> float:
    ordered = sorted(values)
    mid = len(ordered) // 2
    return ordered[mid] if len(ordered) % 2 else (ordered[mid - 1] + ordered[mid]) / 2


def evaluation_tables(m: Macros) -> None:
    """Curated evaluation tables (chapter 9) from benchmark/results/v3."""
    # Setup: clips and host.
    runs = {}
    for path in sorted(glob.glob(str(RESULTS / "e2e_*.json"))):
        if not path.endswith(".skipped.json"):
            runs[Path(path).stem.removeprefix("e2e_")] = load(Path(path))
    clips = {}
    for run in runs.values():
        name = run["input_video"].removesuffix(".h264")
        match = re.match(r"(.+?)(\d+f)?_(cif|4cif)_q(\d+)_g1", name)
        clip, _, res, qp = match.groups()
        clips.setdefault(res.upper(), set()).add(clip.replace("_", " "))
    m.add("EvalClipsCif", ", ".join(sorted(clips.get("CIF", ()))), "benchmark/results/v3/e2e_*.json")
    m.add("EvalClipsFourCif", ", ".join(sorted(clips.get("4CIF", ()))), "benchmark/results/v3/e2e_*.json")
    host = load(RESULTS / "baselines.json")["host"]
    m.add("EvalCpu", host["cpu"].replace(" with Radeon Graphics", ""), "benchmark/results/v3/baselines.json")
    m.add("EvalPython", host["python"], "benchmark/results/v3/baselines.json")

    # End-to-end summary by carrier and mode.
    groups: dict[tuple[str, str], list[dict]] = {}
    for case, run in runs.items():
        if run.get("verify_reason") != "ok":
            continue
        mode = "in-band" if run["mode"].startswith("in-band") else "registered"
        groups.setdefault((e2e_carrier(case, run), mode), []).append(run)
    rows = []
    order = {"magnitude": 0, "t1": 1, "t1-spread": 2}
    for (carrier, mode), items in sorted(groups.items(), key=lambda kv: (order[kv[0][0]], kv[0][1] != "registered")):
        psnr = [r["frame_quality"]["luma_psnr_modified_frames_db"] for r in items]
        worst = [r["frame_quality"]["luma_psnr_worst_frame_db"] for r in items]
        ssim = [r["decoded_quality"]["ssim_all"] for r in items]
        checked = [r for r in items if r.get("replay_rejected") is not None]
        security = (f"{sum(1 for r in checked if r['replay_rejected'] and r['tamper_rejected'])}/{len(checked)}"
                    if checked else "--")
        rows.append(f"{CARRIER_NAME[carrier]} & {mode} & {len(items)} & {num(items[0]['envelope_bytes'])} & "
                    f"{min(psnr):.1f}--{max(psnr):.1f} & {min(worst):.1f} & {min(ssim):.4f} & {security}")
    write_table("e2e_summary", "@{}llrrrrrr@{}",
                "Carrier & Mode & Runs & Envelope (B) & PSNR mod.\\ (dB) & Worst (dB) & SSIM min & Replay+tamper",
                rows)

    # Classical steganalysis by carrier.
    rows = []
    by_carrier: dict[str, list[dict]] = {}
    for path in sorted(glob.glob(str(RESULTS / "steg_*.json"))):
        case = Path(path).stem.removeprefix("steg_")
        if case not in runs:
            continue
        by_carrier.setdefault(e2e_carrier(case, runs[case]), []).append(load(Path(path)))
    for carrier in ("magnitude", "t1", "t1-spread"):
        items = by_carrier.get(carrier, [])
        if not items:
            continue
        pov = max(s["pairs_of_values_attack"]["stego"]["embedding_probability"] for s in items)
        hist = min(s["magnitude_histogram"]["p_value"] for s in items)
        sign = min(s["trailing_one_signs"]["p_value"] for s in items)
        detected = sum(1 for s in items if s["trailing_one_signs"]["p_value"] < 0.05
                       or s["magnitude_histogram"]["p_value"] < 0.05)
        spa = max(abs(s["pixel_reference_detectors"]["spa_stego"] - s["pixel_reference_detectors"]["spa_cover"])
                  for s in items)
        rows.append(f"{CARRIER_NAME[carrier]} & {len(items)} & {pov:.3f} & {hist:.3f} & {sign:.3f} & "
                    f"{detected}/{len(items)} & {spa:.4f}")
    write_table("steg_classical", "@{}lrrrrrr@{}",
                "Carrier & Cases & PoV $P$(embed) max & Mag.\\ hist.\\ $p$ min & T1-sign $p$ min & "
                "$p<0.05$ & $|\\Delta\\mathrm{SPA}|$ max", rows)

    # Feature-based learned steganalysis (magnitude carriers, v3).
    ml = load(RESULTS / "ml_eval.json")
    m.add("MlFramePairs", num(ml["frame_pairs"]), "benchmark/results/v3/ml_eval.json")
    m.add("MlClips", str(len(ml["clips"])), "benchmark/results/v3/ml_eval.json")
    rows = []
    for features in ("coefficient", "pixel", "combined"):
        for detector, label in (("logistic", "logistic"), ("fld_ensemble", "FLD ensemble")):
            key = f"{features}/{detector}"
            a = ml["protocols"]["paired_half_split"][key]
            b = ml["protocols"]["leave_one_clip_out"][key]
            rows.append(f"{features} & {label} & {a['p_e_mean']:.3f} & {a['auc_mean']:.3f} & "
                        f"{b['p_e_mean']:.3f} & {b['auc_mean']:.3f}")
    worst = min(v["p_e_mean"] for p in ml["protocols"].values() for v in p.values())
    m.add("MlWorstPe", f"{worst:.3f}", "benchmark/results/v3/ml_eval.json")
    write_table("steg_ml", "@{}llrrrr@{}",
                "Features & Detector & \\multicolumn{2}{c}{Paired split} & \\multicolumn{2}{c@{}}{Leave one clip out} \\\\\n"
                "\\cmidrule(lr){3-4}\\cmidrule(l){5-6}\n & & $P_E$ & AUC & $P_E$ & AUC", rows)

    steganalysis_overview(m)
    cnn_numbers(m)

    # Attack suite by group.
    attack = load(RESULTS / "attack_suite.json")
    names = {"control": "Honest control", "session": "Session misuse", "keys": "Wrong keys / downgrade",
             "credential": "Credential misuse", "binding": "Envelope moved / removed",
             "edit": "Video edits", "bit-flip": "Single bit flips"}
    examples = {"control": "stateless; session store", "session": "replay; foreign or wrong challenge",
                "keys": "wrong sync key; attacker-signed registry; toy parameters",
                "credential": "unregistered holder; key without opening",
                "binding": "envelope on other video; cover only",
                "edit": "re-encode; truncate; drop, duplicate or append frames",
                "bit-flip": "random positions in the stego stream"}
    counts: dict[str, list[dict]] = {}
    for r in attack["results"]:
        counts.setdefault(r["group"], []).append(r)
    rows = []
    for group in ("control", "session", "keys", "credential", "binding", "edit", "bit-flip"):
        items = counts.get(group, [])
        outcomes = sorted({r["expected"] for r in items})
        outcome = ", ".join("\\texttt{ValueError}" if o == "ValueError" else o for o in outcomes)
        rows.append(f"{names[group]} & {examples[group]} & {len(items)} & {outcome} & "
                    f"{sum(r['passed'] for r in items)}/{len(items)}")
    write_table("attacks", "@{}l>{\\raggedright\\arraybackslash}p{0.30\\linewidth}rlr@{}",
                "Group & Cases & $n$ & Expected & Pass", rows)
    m.add("AttackFixture", Path(attack["fixture"]).name.replace("_", "\\_"), "benchmark/results/v3/attack_suite.json")

    # System modes.
    system = load(RESULTS / "system_e2e_check.json")
    labels = {"inband_magnitude": "In-band, magnitude", "inband_range32": "In-band + 32-byte range proof",
              "reg_adaptive_chunk": "Registered, adaptive chunks", "reg_codec_v1": "Registered, codec policy v1",
              "reg_gop8": "Registered, GOP 8", "reg_magnitude": "Registered, magnitude",
              "reg_stc": "Registered, STC", "reg_t1": "Registered, T1 sign"}
    rows = []
    for s in system["scenarios"]:
        extra = []
        if s.get("p_slice_tamper_rejected"):
            extra.append("P-slice tamper")
        if s.get("trailing_rbsp_zero_rejected"):
            extra.append("RBSP padding")
        if s.get("credential_linkage"):
            extra.append("link + disclosure")
        ok = s["verified_from_video_alone"] and s["replay_rejected"] and s["tamper_rejected"]
        rows.append(f"{labels.get(s['scenario'], s['scenario'])} & {num(s['envelope_bytes'])} & "
                    f"{num(s['carriers_used'])} & {s['psnr_modified_db']:.1f} & "
                    f"{s['timings_s']['embed_s']:.0f} / {s['timings_s']['verify_s']:.0f} & "
                    f"{'yes' if ok else 'no'} & {', '.join(extra) if extra else '--'}")
    write_table("system", "@{}lrrrrll@{}",
                "Scenario & Envelope (B) & Carriers & PSNR (dB) & Embed / verify (s) & All checks & Extra checks",
                rows)
    m.add("SysDate", system["date"], "benchmark/results/v3/system_e2e_check.json")

    # Comparison with other proof and signature systems.
    base = load(RESULTS / "baselines.json")
    groth = load(RESULTS / "groth16_rerun.json")
    crypto = load(RESULTS / "crypto_bench.json")["timings_ms"]
    isw = base["isw21_recorded"]
    mldsa = base["ml_dsa"]["ml_dsa_65"]
    rows = [
        f"BDLOP opening proof (this work) & yes & yes & {num(base['bdlop_open_128']['in_video_envelope_bytes']['registered'])}"
        f" / {num(base['bdlop_open_128']['in_video_envelope_bytes']['in_band'])} & "
        f"{crypto['prove']['median']:.0f} & {crypto['verify']['median']:.1f} & transparent (seeded key)",
        f"Groth16, BN254 (re-run, snarkjs) & no & yes & {groth['groth16']['compact_proof_bytes']} & "
        f"{groth['groth16']['prove_ms_median']:.0f} & {groth['groth16']['verify_ms_median']:.0f} & trusted, per circuit",
        f"ML-DSA-65 signature & yes & no & {num(mldsa['signature_bytes'])} & {mldsa['sign']['median_ms']:.1f} & "
        f"{mldsa['verify']['median_ms']:.2f} & none",
        f"ISW21 lattice SNARK (recorded) & partly$^{{a}}$ & stat.\\ $2^{{-40}}$ & {num(isw['in_video_envelope_bytes'])} & "
        f"{isw['prove_ms']} & {isw['verify_ms']} & trusted, designated verifier",
    ]
    write_table("comparison", "@{}lccrrrl@{}",
                "Scheme & PQ & ZK & In-video bytes & Prove (ms) & Verify (ms) & Setup", rows)
    m.add("GrothConstraints", num(groth["circuit_constraints"]), "benchmark/results/v3/groth16_rerun.json")
    m.add("GrothProveMs", num(groth["groth16"]["prove_ms_median"]), "benchmark/results/v3/groth16_rerun.json")
    m.add("GrothVerifyMs", num(groth["groth16"]["verify_ms_median"]), "benchmark/results/v3/groth16_rerun.json")


GRID_CLIPS = ("city", "crew", "harbour", "soccer")
GRID_RESOLUTIONS = (("qcif", "QCIF"), ("cif", "CIF"), ("4cif", "4CIF"))
GRID_QPS = (18, 22, 28)
QP_WORD = {18: "High", 22: "Mid", 28: "Low"}  # picture quality, for macro names
RES_WORD = {"qcif": "Qcif", "cif": "Cif", "4cif": "FourCif"}


def _grid_case(kind: str, clip: str, res: str, qp: int) -> dict | None:
    path = BALANCED / f"{kind}_{clip}_{res}_q{qp}.json"
    if not path.exists():
        return None
    entry = load(path)
    return entry[0] if isinstance(entry, list) else entry


def _span(values: list[float], digits: int) -> str:
    low, high = (num(v, digits) for v in (min(values), max(values)))
    return low if low == high else f"{low}--{high}"


def signed(value: float) -> str:
    """One decimal, with a real minus sign when the value is below zero."""
    return f"{value:.1f}" if value >= 0 else f"$-${-value:.1f}"


def cnn_numbers(m: Macros) -> None:
    """Per-frame P_E of the CNN detector on the v3 clips (seed 1)."""
    folder = ROOT / "benchmark" / "results" / "cnn_v3"

    def error(stem: str) -> float:
        return load(folder / f"{stem}.json")["summary"]["frame_p_e_mean"]

    for carrier, word in (("magnitude", "Magnitude"), ("t1_spread", "TOneSpread")):
        for protocol, name in (("loco", "Loco"), ("paired", "Paired")):
            stem = f"cnn_{carrier}_{protocol}"
            m.add(f"CnnPe{word}{name}", f"{error(stem):.2f}", f"benchmark/results/cnn_v3/{stem}.json")
        stem = f"cnn_{carrier}_paired_margin_a2"
        m.add(f"CnnPe{word}Doubled", f"{error(stem):.2f}", f"benchmark/results/cnn_v3/{stem}.json")
    folds = load(folder / "cnn_t1_spread_loco.json")["folds"]
    m.add("CnnPeTOneSpreadHardest", f"{min(f['frame']['p_e'] for f in folds):.2f}",
          "benchmark/results/cnn_v3/cnn_t1_spread_loco.json")


def grid_detector_error(stem: str) -> float:
    """Lowest mean P_E of the feature-based detectors, leave one clip out."""
    protocols = load(BALANCED / f"{stem}.json")["protocols"]
    return min(d["p_e_mean"] for d in protocols["leave_one_clip_out"].values())


def carrier_order(m: Macros) -> None:
    """PSNR and detector error at QP 22, default T1 order and the order that reads the picture size."""
    src = "benchmark/results/grid_v3/{e2e,order-geo}_*_q22.json"
    src_steg = "benchmark/results/grid_v3/steg_{,geo_}*_q22.json"
    key = "luma_psnr_modified_frames_db"
    rows, gains = [], {res: [] for res, _ in GRID_RESOLUTIONS}
    for clip in GRID_CLIPS:
        cells = [clip.capitalize()]
        for res, _ in GRID_RESOLUTIONS:
            default, geometry = _grid_case("e2e", clip, res, 22), _grid_case("order-geo", clip, res, 22)
            if not (default and geometry and geometry["verify_reason"] == "ok"):
                cells += ["--", "--", "--"]
                continue
            before, after = default["frame_quality"][key], geometry["frame_quality"][key]
            gains[res].append(after - before)
            cells += [f"{before:.1f}", f"{after:.1f}", f"${after - before:+.1f}$"]
        rows.append(" & ".join(cells))
    cells = ["\\midrule\n$P_E$"]
    for res, _ in GRID_RESOLUTIONS:
        before, after = grid_detector_error(f"steg_{res}_q22"), grid_detector_error(f"steg_geo_{res}_q22")
        cells += [f"{before:.3f}", f"{after:.3f}", f"${after - before:+.3f}$"]
    rows.append(" & ".join(cells))
    names = " & ".join(f"\\multicolumn{{3}}{{c}}{{{name}}}" for _, name in GRID_RESOLUTIONS)
    write_table("grid_order", "@{}l*{3}{rrr}@{}",
                f" & {names} \\\\\n"
                "\\cmidrule(lr){2-4}\\cmidrule(lr){5-7}\\cmidrule(l){8-10}\n"
                "Clip" + " & default & geometry & change" * 3, rows)
    for res, values in gains.items():
        if len(values) == len(GRID_CLIPS):
            m.add(f"GridOrderGain{RES_WORD[res]}Min", signed(min(values)), src)
            m.add(f"GridOrderGain{RES_WORD[res]}Max", signed(max(values)), src)
            before, after = grid_detector_error(f"steg_{res}_q22"), grid_detector_error(f"steg_geo_{res}_q22")
            m.add(f"GridOrderPe{RES_WORD[res]}Default", f"{before:.3f}", src_steg)
            m.add(f"GridOrderPe{RES_WORD[res]}Geometry", f"{after:.3f}", src_steg)


def balanced_grid(m: Macros) -> None:
    """Nine conditions with the same four clips and the same three cases per clip."""
    src = "benchmark/results/grid_v3/*.json"
    need = opening_envelope_bits()
    rows, runs, errors, count, fits_total = [], [], [], 0, {"magnitude": 0, "t1": 0}
    for res, res_name in GRID_RESOLUTIONS:
        for qp in GRID_QPS:
            cells = {kind: [c for clip in GRID_CLIPS if (c := _grid_case(kind, clip, res, qp))]
                     for kind in ("e2e", "capacity-magnitude", "capacity-t1")}
            count += sum(map(len, cells.values()))
            if not all(cells.values()):
                continue
            capacity = {c: [sum(e["carrier_bits_per_segment"]) for e in cells[f"capacity-{c}"]]
                        for c in ("magnitude", "t1")}
            fits = {c: sum(bits >= need for bits in capacity[c]) for c in capacity}
            for c in fits:
                fits_total[c] += fits[c]
            e2e = cells["e2e"]
            runs += e2e
            good = [e for e in e2e if e["verify_reason"] == "ok"]
            safe = [e for e in e2e if e["replay_rejected"] and e["tamper_rejected"]]
            psnr = [e["frame_quality"]["luma_psnr_modified_frames_db"] for e in e2e]
            worst = min(e["frame_quality"]["luma_psnr_worst_frame_db"] for e in e2e)
            m.add(f"GridPsnr{RES_WORD[res]}{QP_WORD[qp]}", _span(psnr, 1), src)
            m.add(f"GridWorst{RES_WORD[res]}{QP_WORD[qp]}", f"{worst:.1f}", src)
            ssim = min(e["decoded_quality"]["ssim_all"] for e in e2e)
            detector = "--"
            if (BALANCED / f"steg_{res}_q{qp}.json").exists():
                error = grid_detector_error(f"steg_{res}_q{qp}")
                errors.append(error)
                detector = f"{error:.2f}"
                m.add(f"GridPe{RES_WORD[res]}{QP_WORD[qp]}", detector, src)
            space = "\\addlinespace " if qp == GRID_QPS[0] and rows else ""
            digits = 1 if max(capacity["magnitude"]) < 100_000 else 0
            rows.append(
                f"{space}{res_name if qp == GRID_QPS[0] else ''} & {qp} & {len(e2e)} & "
                f"{_span([b / 1000 for b in capacity['magnitude']], digits)} & {fits['magnitude']}/{len(capacity['magnitude'])} & "
                f"{_span([b / 1000 for b in capacity['t1']], 0)} & {fits['t1']}/{len(capacity['t1'])} & "
                f"{len(good)}/{len(e2e)} & {len(safe)}/{len(e2e)} & {_span(psnr, 1)} & {worst:.1f} & "
                f"{ssim:.3f} & {detector}")
    write_table("grid", "@{}lrrrcrcccrrrr@{}",
                " & & & \\multicolumn{2}{c}{Magnitude} & \\multicolumn{2}{c}{T1 sign} & "
                "\\multicolumn{6}{c@{}}{End-to-end run with T1 carriers} \\\\\n"
                "\\cmidrule(lr){4-5}\\cmidrule(lr){6-7}\\cmidrule(l){8-13}\n"
                "Size & QP & Clips & kbit & fits & kbit & fits & Verified & Attacks & PSNR (dB) & Worst & "
                "SSIM & $P_E$", rows)
    total = len(GRID_CLIPS) * len(GRID_RESOLUTIONS) * len(GRID_QPS)
    if errors:
        m.add("GridPeMin", f"{min(errors):.2f}", src)
        m.add("GridPeMax", f"{max(errors):.2f}", src)
    spreads: dict[str, list[float]] = {"magnitude": [], "t1": []}
    for carrier, values in spreads.items():
        for clip in GRID_CLIPS:
            for res, _ in GRID_RESOLUTIONS:
                scans = [_grid_case(f"capacity-{carrier}", clip, res, qp) for qp in GRID_QPS]
                if all(scans):
                    bits = [sum(scan["carrier_bits_per_segment"]) for scan in scans]
                    values.append(max(bits) / min(bits))
    m.add("GridMagnitudeSpreadMin", f"{min(spreads['magnitude']):.0f}", src)
    m.add("GridMagnitudeSpreadMax", f"{max(spreads['magnitude']):.0f}", src)
    m.add("GridTOneSpreadMax", f"{max(spreads['t1']):.1f}", src)
    key = "luma_psnr_modified_frames_db"
    pairs = [[_grid_case("e2e", clip, res, qp) for res in ("cif", "4cif")]
             for clip in GRID_CLIPS for qp in GRID_QPS]
    pairs = [pair for pair in pairs if all(pair)]
    m.add("GridFourCifBelowCif", str(sum(large["frame_quality"][key] < small["frame_quality"][key]
                                         for small, large in pairs)), src)
    m.add("GridFourCifPairs", str(len(pairs)), src)
    good = [run["frame_quality"] for clip in GRID_CLIPS for res in ("cif", "4cif") for qp in (18, 22)
            if (run := _grid_case("e2e", clip, res, qp))]
    m.add("GridPsnrScopeMin", f"{min(q[key] for q in good):.1f}", src)
    m.add("GridWorstScopeMin", f"{min(q['luma_psnr_worst_frame_db'] for q in good):.1f}", src)
    m.add("GridClips", str(len(GRID_CLIPS)), src)
    m.add("GridCells", str(total), src)
    m.add("GridCases", str(count), src)
    m.add("GridRuns", str(len(runs)), src)
    m.add("GridVerified", str(sum(e["verify_reason"] == "ok" for e in runs)), src)
    m.add("GridAttacksRejected", str(sum(bool(e["replay_rejected"] and e["tamper_rejected"]) for e in runs)), src)
    m.add("GridMagnitudeFits", str(fits_total["magnitude"]), src)
    m.add("GridTOneFits", str(fits_total["t1"]), src)


def opening_envelope_bits() -> int:
    """Registered envelope size in bits, as the benchmark recorded it."""
    return load(RESULTS / "baselines.json")["bdlop_open_128"]["in_video_envelope_bytes"]["registered"] * 8


def extension_tables(m: Macros) -> None:
    """Tables for chapter 7: GOP > 1, syndrome-trellis coding, binary and range proofs."""
    gop = load(RESULTS / "gop_summary.json")
    rows = []
    for g in gop:
        verified = "yes" if g.get("verified") else "does not fit"
        p_slice = {True: "yes", False: "no", None: "--"}[g.get("p_slice_tamper_rejected")]
        quality = (f"{g['luma_psnr_modified_frames_db']:.1f} & {g['luma_psnr_worst_frame_db']:.1f}"
                   if g.get("verified") else "-- & --")
        rows.append(f"{g['clip']} & {g['gop']} & {g['carrier_bits_per_100_frames'] / 1000:.1f} & "
                    f"{g['carrier_bits_per_idr']:.0f} & {num(g['registered_128_frames_needed_estimate'])} & "
                    f"{verified} & {p_slice} & {quality}")
    write_table("gop", "@{}lrrrrllrr@{}",
                "Clip & GOP & kbit/100 fr. & bit/IDR & Frames for $E_{\\mathrm{reg}}$ & Verified (toy) & "
                "P-slice tamper rej. & PSNR mod. & Worst", rows)
    toy = {g["e2e_envelope_bytes"] for g in gop if g.get("e2e_envelope_bytes")}
    m.add("GopToyEnvelope", num(min(toy)), "benchmark/results/v3/gop_summary.json")
    # Frames the registered envelope needs on container at GOP 1 and GOP 8 (short report).
    frames = {g["gop"]: g["registered_128_frames_needed_estimate"] for g in gop if g["clip"] == "container"}
    m.add("GopFramesOne", num(frames[1]), "benchmark/results/v3/gop_summary.json")
    m.add("GopFramesEight", num(frames[8]), "benchmark/results/v3/gop_summary.json")

    ada = load(RESULTS / "adaptive_e2e.json")
    names = {"magnitude": "direct", "adaptive": "STC, uniform cost", "adaptive-texture": "STC, texture cost"}
    rows = []
    for case, c in sorted(ada["cases"].items(), key=lambda kv: (kv[0].split("_")[0], kv[1]["carrier"] != "magnitude", kv[1]["carrier"])):
        clip = case.split("_")[0]
        fq = c["frame_quality"]
        rows.append(f"{clip} & {names[c['carrier']]} & {num(c['carriers_used'])} & {num(c['changes']['coefficients'])} & "
                    f"{c['changes_per_envelope_bit']:.3f} & {fq['luma_psnr_modified_frames_db']:.1f} & "
                    f"{fq['luma_psnr_worst_frame_db']:.1f}")
    write_table("adaptive", "@{}llrrrrr@{}",
                "Clip & Coding & Carriers & Changes & Changes/bit & PSNR mod. & Worst", rows)
    per_bit = {"direct": [], "stc": []}
    for c in ada["cases"].values():
        per_bit["direct" if c["carrier"] == "magnitude" else "stc"].append(c["changes_per_envelope_bit"])
    src = "benchmark/results/v3/adaptive_e2e.json"
    m.add("StcChangesPerBitMin", f"{min(per_bit['stc']):.2f}", src)
    m.add("StcChangesPerBitMax", f"{max(per_bit['stc']):.2f}", src)
    m.add("DirectChangesPerBit", f"{max(per_bit['direct']):.2f}", src)
    det = ada["detection"]
    worst = {}
    for mode, label in (("b1mag", "direct"), ("b1adapt", "uniform"), ("b1adtex", "texture")):
        worst[label] = min(v["p_e_mean"] for v in det[mode]["protocols"]["leave_one_clip_out"].values())
    m.add("StcPeDirect", f"{worst['direct']:.3f}", "benchmark/results/v3/adaptive_e2e.json")
    m.add("StcPeUniform", f"{worst['uniform']:.3f}", "benchmark/results/v3/adaptive_e2e.json")
    m.add("StcPeTexture", f"{worst['texture']:.3f}", "benchmark/results/v3/adaptive_e2e.json")

    src = "src/lattice_zk/binary_proof.py, payload_range_proof.py"
    m.add("SizeBinaryProof", num(binary_proof.BINARY_128.proof_bytes), src)
    bp = binary_proof.BINARY_128
    bsrc = "src/lattice_zk/binary_proof.py"
    b_acc = bp.acceptance_probability
    m.add("BinSet", bp.name, bsrc)
    m.add("BinLiftReps", str(bp.lift_repetitions), bsrc)
    m.add("BinCheckReps", str(bp.check_repetitions), bsrc)
    m.add("BinAuxWidth", str(bp.aux_width), bsrc)
    m.add("BinResponsePolys", str(bp.response_polys), bsrc)
    m.add("BinAcceptance", f"{b_acc:.5f}", bsrc)
    m.add("BinExpectedAttempts", f"{1 / b_acc:.0f}", bsrc)
    m.add("BinAttemptCap", num(binary_proof.MAX_ATTEMPTS), bsrc)
    m.add("BinAbortFailBits", f"{binary_proof.MAX_ATTEMPTS * math.log2(1 - b_acc):.1f}", bsrc)
    rounds = bp.round_soundness_log2
    m.add("BinRbrBits", f"{-bp.soundness_bits:.1f}", bsrc)
    m.add("BinLiftBits", f"{rounds['lift']:.1f}", bsrc)
    m.add("BinCheckBits", f"{rounds['check']:.1f}", bsrc)
    m.add("BinCombineBits", f"{rounds['combine']:.0f}", bsrc)
    m.add("BinChallengeBits", f"{rounds['challenge']:.1f}", bsrc)
    m.add("BinCollBits", f"{math.log2(13) + 2 * 64 - 256:.1f}", bsrc + " (Q = 2^64)")
    pr = payload_range_proof.PAYLOAD_RANGE_128
    psrc = "src/lattice_zk/payload_range_proof.py"
    m.add("PaySet", pr.name, psrc)
    m.add("PayMaxBytes", str(pr.max_payload_bytes), psrc)
    m.add("PayAcceptanceOne", f"{pr.acceptance_probability(32):.4f}", psrc)
    m.add("PayAcceptanceFour", f"{pr.acceptance_probability(128):.5f}", psrc)
    m.add("PayAttemptCap", num(payload_range_proof.MAX_ATTEMPTS), psrc)
    m.add("PayAbortFailOne", f"{payload_range_proof.MAX_ATTEMPTS * math.log2(1 - pr.acceptance_probability(32)):.0f}", psrc)
    m.add("PayAbortFailFour", f"{payload_range_proof.MAX_ATTEMPTS * math.log2(1 - pr.acceptance_probability(128)):.0f}", psrc)
    m.add("PayStep", num(pr.proof_bytes(64) - pr.proof_bytes(32)), psrc)
    rows = [f"Binary message ($\\bar m\\in\\{{0,1\\}}^{{256}}$) & -- & {num(binary_proof.BINARY_128.proof_bytes)}"]
    for low, high in ((0, 32), (33, 64), (65, 96), (97, 128)):
        rows.append(f"Payload range, $L={low}$--${high}$ bytes & {high // 32} & "
                    f"{num(payload_range_proof.PAYLOAD_RANGE_128.proof_bytes(high))}")
    rows.append(f"Opening proof (for scale) & -- & {num(P.BDLOP_OPEN_128.proof_bytes)}")
    write_table("proofs", "@{}lrr@{}", "Proof & $\\ell$ & Bytes", rows)
    robust_path = ROOT / "benchmark" / "results" / "robust" / "robust_transcode_20261026_fp2.json"
    robust = load(robust_path)
    rsrc = "benchmark/results/robust/robust_transcode_20261026_fp2.json"
    runs = robust["runs"]
    columns = [(r["clip"].split("_cif")[0], r["mode"]) for r in runs]
    case_names = list(runs[0]["cases"])
    labels = {"stego": "stego as embedded", "x264_crf18": "x264 CRF 18", "x264_crf23": "x264 CRF 23",
              "x264_main_cabac_crf23": "x264 Main (CABAC) CRF 23", "x265_crf23": "x265 CRF 23",
              "x264_crf28": "x264 CRF 28"}
    rows = []
    for case in case_names:
        cells = []
        for r in runs:
            c = r["cases"].get(case)
            cells.append("--" if c is None else ("\\checkmark" if c["valid"] else "$\\times$"))
        expected = runs[0]["cases"][case]["expected"]
        label = labels.get(case, case.replace("tamper_", "edit: ").replace("_", " "))
        rows.append(f"{label} & {expected} & " + " & ".join(cells))
    clips = []
    for clip, _ in columns:
        if clip not in clips:
            clips.append(clip)
    header = ("Case & Expected & " + " & ".join(f"\\multicolumn{{2}}{{c}}{{{c}}}" for c in clips) + " \\\\\n"
              + "".join(f"\\cmidrule(lr){{{3 + 2 * i}-{4 + 2 * i}}}" for i in range(len(clips))) + "\n & & "
              + " & ".join("reg." if mode == "registered" else "in-b." for _, mode in columns))
    write_table("robust", "@{}ll" + "c" * len(columns) + "@{}", header, rows)
    accepted = sum(1 for r in runs for k, c in r["cases"].items() if c["expected"] == "accept" and k != "stego" and c["valid"])
    acc_total = sum(1 for r in runs for k, c in r["cases"].items() if c["expected"] == "accept" and k != "stego")
    rejected = sum(1 for r in runs for c in r["cases"].values() if c["expected"] == "reject" and not c["valid"])
    rej_total = sum(1 for r in runs for c in r["cases"].values() if c["expected"] == "reject")
    m.add("RobustAccepted", f"{accepted}/{acc_total}", rsrc)
    m.add("RobustRejected", f"{rejected}/{rej_total}", rsrc)
    psnr = [r["stego_psnr_db"] for r in runs]
    m.add("RobustPsnrMin", f"{min(psnr):.1f}", rsrc)
    m.add("RobustPsnrMax", f"{max(psnr):.1f}", rsrc)

    m.add("SizeRangeProofMin", num(payload_range_proof.PAYLOAD_RANGE_128.proof_bytes(32)), src)
    m.add("SizeRangeProofMax", num(payload_range_proof.PAYLOAD_RANGE_128.proof_bytes(128)), src)


TEST_GROUPS = (  # (label, regex on the test module name), first match wins
    ("Lattice cryptography and KATs",
     r"test_latticezk_(bdlop|ring|equality|binary_proof|payload_range_proof|linkage|numeric_margins|kat|video_proof|envelope)"),
    ("Pipeline, CLI, evaluation drivers", r"test_latticezk_"),
    ("Registry, sessions, epoch beacons", r"test_(zkp_session|epoch_challenges)"),
    ("Hardening (D5, D7, D8; tool limits)", r"test_(hardening|video_tool_limits)"),
    ("Robust mode", r"test_robust_"),
    ("CABAC", r"test_cabac_"),
    ("CAVLC bitstream and H.264 syntax windows",
     r"test_(h264_syntax|cavlc|rbsp_patch|patchability|extract_bits|phase2\d|analysis_cache|parallel_analysis"
     r"|perf_fastpath|pipeline_coeff|safety_filter)"),
    ("Carriers, ordering, transport", r"test_"),
)


def implementation_tables(m: Macros) -> None:
    """Code size per package and test groups (chapter 8)."""
    rows = []
    total_lines = 0
    roles = {"lattice_zk": "commitments, proofs, statement, pipeline, CLI",
             "transport": "carrier sync, chunking, GOP policy, digest",
             "registry": "signed registry, sessions, beacons, ML-DSA",
             "core": "carrier analysis, ordering, patching, ffmpeg runner",
             "bitstream": "CAVLC and CABAC parsing and re-encoding",
             "robust": "semi-fragile watermark mode"}
    for package, role in roles.items():
        files = [p for p in (ROOT / "src" / package).rglob("*.py") if "legacy" not in p.parts]
        lines = sum(len(p.read_text(encoding="utf-8").splitlines()) for p in files)
        total_lines += lines
        rows.append(f"\\src{{src/{package}/}} & {role} & {len(files)} & {num(lines)}".replace("_", "\\_"))
    tests = sorted((ROOT / "src" / "runtest").glob("test_*.py"))
    test_lines = sum(len(p.read_text(encoding="utf-8").splitlines()) for p in tests)
    rows.append(f"\\src{{src/runtest/}} & tests & {len(tests)} & {num(test_lines)}")
    write_table("code", "@{}llrr@{}", "Package & Role & Files & Lines", rows)
    m.add("CodeLines", num(total_lines), "src/ (without legacy)")

    suite = ET.parse(RESULTS / "unit_tests.junit.xml").getroot()
    counts: dict[str, list[int]] = {label: [0, 0] for label, _ in TEST_GROUPS}
    for case in suite.iter("testcase"):
        module = case.get("classname") or case.get("name")
        parts = [p for p in module.split(".") if p.startswith("test_")]
        name = parts[0] if parts else module
        for label, pattern in TEST_GROUPS:
            if re.match(pattern, name):
                counts[label][0] += 1
                counts[label][1] += case.find("skipped") is not None
                break
    rows = [f"{label} & {num(n)} & {num(s)}" for label, (n, s) in counts.items() if n]
    write_table("tests", "@{}lrr@{}", "Group & Cases & Skipped", rows,
                [f"\\textbf{{Total}} & {num(sum(n for n, _ in counts.values()))} & "
                 f"{num(sum(s for _, s in counts.values()))}"])
    repro = (ROOT / "scripts" / "repro.py").read_text(encoding="utf-8")
    suites = re.search(r"SCRIPT_SUITES = \((.*?)\)", repro, re.S).group(1)
    m.add("ScriptSuites", str(len(re.findall(r"\"[^\"]+\.py\"", suites))), "scripts/repro.py")
    m.add("KatFiles", str(len(list(RESEARCH.glob("kat_v*.json")))), "research/bdlop_params/kat_v*.json")


def parameter_appendix_tables(m: Macros) -> None:
    """Appendix C: derived quantities, version history, flattened instances, KAT vectors."""
    p = P.BDLOP_OPEN_128
    n, lam, N, k = p.msis_rank, p.mlwe_rank, p.degree, p.width
    rows = [
        f"Randomness width & $k=n+\\lambda+1$ & {k}",
        f"Response bound & $B=\\gamma-\\kappa-1$ & {num(p.response_bound)}",
        f"Binding norm bound & $\\beta=8\\kappa B$ & {num(p.binding_norm_bound)} ($2^{{{math.log2(p.binding_norm_bound):.2f}}}$)",
        f"Challenge space & $\\log_2\\binom{{N}}{{\\kappa}}+\\kappa$ & {p.challenge_space_bits:.1f} bits",
        f"Acceptance & $\\bigl((2B+1)/2\\gamma\\bigr)^{{kN}}$ & {p.acceptance_probability:.4f}",
        f"Response coefficient size & $\\lceil\\log_2(2B+1)\\rceil$ & {p.response_bits} bits",
        f"Commitment & $(n+1)N\\lceil\\log_2q\\rceil/8$ & {num(p.commitment_bytes)} B",
        f"Opening proof & $32+kN\\cdot{p.response_bits}/8$ & {num(p.proof_bytes)} B",
        f"Payload capacity & $N\\lfloor(\\lceil\\log_2q\\rceil-1)/8\\rfloor-2$ & {num(p.max_payload_bytes)} B",
    ]
    checks = [
        f"\\multicolumn{{3}}{{@{{}}l}}{{Constructor checks: $2\\beta<q$ "
        f"({2 * p.binding_norm_bound / p.modulus:.3f}\\,$q$); $2\\sqrt2<\\sqrt q$; "
        f"$\\log_2|\\Cset|\\ge{P.MIN_CHALLENGE_SPACE_BITS}$ for default sets}}",
    ]
    write_table("derivation", "@{}llr@{}", "Quantity & Formula & Value", rows, checks)

    versions = [(P.BDLOP_OPEN_128_V1, "bdlop_open_128.estimate.json", "lattice_estimator_crosscheck.json"),
                (P.BDLOP_OPEN_128_V2, "bdlop_open_128_v2.estimate.json", "lattice_estimator_crosscheck_v2.json"),
                (P.BDLOP_OPEN_128_V3, "bdlop_open_128_v3.estimate.json", "lattice_estimator_crosscheck_v3.json")]
    rows = []
    for v, est, cross in versions:
        pqc = load(RESEARCH / est)
        res = load(RESEARCH / cross)["results"]
        hid_c = min(res["mlwe.primal_usvp.core_svp_classical"]["result"]["rop_log2"],
                    res["mlwe.dual_hybrid.core_svp_classical"]["result"]["rop_log2"],
                    pqc["mlwe_hiding"]["primal_classical_bits"])
        hid_q = min(res["mlwe.primal_usvp.core_svp_quantum"]["result"]["rop_log2"],
                    res["mlwe.dual_hybrid.core_svp_quantum"]["result"]["rop_log2"],
                    pqc["mlwe_hiding"]["primal_quantum_bits"])
        mark = " (default)" if v is p else ""
        rows.append(f"\\texttt{{{v.name}}}{mark} & {v.msis_rank} & {v.mlwe_rank} & {v.width} & "
                    f"{num(v.commitment_bytes)} & {num(v.proof_bytes)} & "
                    f"{pqc['msis_binding']['classical_bits']} / {pqc['msis_binding']['quantum_bits']} & "
                    f"{int(hid_c)} / {int(hid_q)}")
    write_table("versions", "@{}lrrrrrcc@{}",
                "Set & $n$ & $\\lambda$ & $k$ & Commit. (B) & Proof (B) & M-SIS bits & M-LWE bits", rows)

    rows = [
        f"M-SIS (binding) & $B_1\\in\\Rq^{{{n}\\times{k}}}$ & SIS: ${num(n * N)}\\times{num(k * N)}$, "
        f"$\\ell_\\infty\\le\\beta$",
        f"M-LWE (hiding) & rank $\\lambda={lam}$, ${n + 1}$ ring samples & LWE: dim.\\ ${num(lam * N)}$, "
        f"${num((n + 1) * N)}$ samples, ternary",
    ]
    write_table("instances", "@{}lll@{}", "Problem & Module form & Flattened instance", rows)

    kat = load(RESEARCH / "kat_v3.json")
    rows = []
    for vec in kat["vectors"]:
        rows.append(f"{vec['name']} & {num(vec['payload_bytes'])} & {vec['opening_attempts']} & "
                    f"{vec['equality_attempts']} & \\texttt{{{vec['commitment_sha256'][:16]}}} & "
                    f"\\texttt{{{vec['opening_proof_sha256'][:16]}}}")
    write_table("kat", "@{}lrrrll@{}",
                "Vector & Payload (B) & Open att. & Eq.\\ att. & Commitment SHA-256 & Proof SHA-256", rows)
    m.add("KatParameterId", kat["parameter_id"][:16], "research/bdlop_params/kat_v3.json")
    m.add("KatKeyDigest", kat["key_sha256"][:16], "research/bdlop_params/kat_v3.json")


def main() -> int:
    (OUT / "tables").mkdir(parents=True, exist_ok=True)
    m = Macros()
    parameter_numbers(m)
    estimate_numbers(m)
    size_and_time_numbers(m)
    system_numbers(m)
    e2e_numbers(m)
    resource_numbers(m)
    steganalysis_numbers(m)
    test_numbers(m)
    evaluation_tables(m)
    carrier_order(m)
    balanced_grid(m)
    extension_tables(m)
    implementation_tables(m)
    parameter_appendix_tables(m)
    write_params_table()
    header = ["% Generated by report/tools/make_numbers.py. Do not edit by hand.", ""]
    (OUT / "numbers.tex").write_text("\n".join(header + m.lines) + "\n", encoding="utf-8")
    print(f"wrote {len(m.lines)} macros and {len(list((OUT / 'tables').glob('*.tex')))} tables")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
