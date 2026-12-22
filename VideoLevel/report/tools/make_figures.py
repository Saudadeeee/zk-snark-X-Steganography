"""Draw the report's result figures from the repository's results.

Sources (relative to VideoLevel/):
  benchmark/results/v3/capacity_*.json, e2e_*.json, carrier_compare.md
  benchmark/results/cnn_v1/cnn_*.json        (earlier CNN run, labelled as such)
  benchmark/results/v3/baselines.json        (envelope sizes)

Outputs (relative to report/): figures/fig_*.pdf

Run from anywhere:  python report/tools/make_figures.py
"""

from __future__ import annotations

import glob
import json
import re
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

REPORT = Path(__file__).resolve().parents[1]
ROOT = REPORT.parent
RESULTS = ROOT / "benchmark" / "results" / "v3"
CNN = ROOT / "benchmark" / "results" / "cnn_v1"
OUT = REPORT / "figures"

# Validated categorical order (dataviz reference palette, slots 1-3), fixed per carrier.
COLOR = {"magnitude": "#257de0", "t1": "#f47230", "t1-spread": "#00b894"}
LABEL = {"magnitude": "magnitude LSB", "t1": "T1 sign", "t1-spread": "T1 sign, spread"}
INK, INK2, GRID = "#191919", "#666666", "#e6e6e6"

plt.rcParams.update({
    "font.family": "serif", "font.size": 8, "axes.titlesize": 8, "axes.labelsize": 8,
    "xtick.labelsize": 7, "ytick.labelsize": 7, "legend.fontsize": 7,
    "text.color": INK, "axes.labelcolor": INK2, "xtick.color": INK2, "ytick.color": INK2,
    "axes.edgecolor": INK2, "axes.linewidth": 0.6, "axes.spines.top": False,
    "axes.spines.right": False, "legend.frameon": False, "pdf.fonttype": 42,
})


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def grid(axis, which: str = "x") -> None:
    axis.grid(axis=which, color=GRID, linewidth=0.6)
    axis.set_axisbelow(True)


def envelope_bits() -> tuple[int, int]:
    """Registered and in-band envelope sizes in bits, as the benchmark recorded them."""
    sizes = load(RESULTS / "baselines.json")["bdlop_open_128"]["in_video_envelope_bytes"]
    return sizes["registered"] * 8, sizes["in_band"] * 8


def capacity_rows() -> list[dict]:
    """Mean carrier bits per 100 frames, per clip and carrier, from capacity scans."""
    rows = []
    for path in sorted(glob.glob(str(RESULTS / "capacity_*.json"))):
        entry = load(Path(path))[0]
        per_segment_frames = entry["frames"] / entry["segments_total"]
        bits = entry["carrier_bits_per_segment"]
        mean_per_100 = sum(bits) / len(bits) * 100 / per_segment_frames
        name = entry["video"].removesuffix("_g1.h264")
        clip, res, qp = re.match(r"(.+)_(cif|4cif)_q(\d+)", name).groups()
        rows.append({"clip": clip, "res": res.upper(), "qp": int(qp),
                     "carrier": entry.get("carrier", "magnitude"), "kbit": mean_per_100 / 1000,
                     "file": Path(path).name})
    return rows


def fig_capacity(env_reg: int, env_inb: int) -> None:
    rows = capacity_rows()
    # Left: QP 22, one row per clip; drop the reduced-segment duplicates (_s2, _s6).
    left = {}
    for r in rows:
        if r["qp"] != 22 or re.search(r"_s\d+\.json$", r["file"]):
            continue
        left[(r["res"], r["clip"], r["carrier"])] = r["kbit"]
    clips = sorted({(res, clip) for res, clip, _ in left}, key=lambda k: (k[0] != "CIF", k[1]))
    figure, (ax1, ax2) = plt.subplots(1, 2, figsize=(6.3, 3.0), width_ratios=[2.1, 1],
                                      layout="constrained")
    height = 0.38
    seen: set[str] = set()
    for i, key in enumerate(clips):
        for j, carrier in enumerate(("magnitude", "t1")):
            value = left.get((*key, carrier))
            if value is None:
                continue
            ax1.barh(i + (j - 0.5) * height if (*key, "t1") in left else i, value,
                     height=height, color=COLOR[carrier], edgecolor="white", linewidth=0.8,
                     label=None if carrier in seen else LABEL[carrier])
            seen.add(carrier)
    ax1.set_yticks(range(len(clips)), [f"{clip.replace('_', ' ')} ({res})" for res, clip in clips])
    ax1.set_xscale("log")
    for bits, name, style, side in ((env_reg, "registered", "--", "right"),
                                    (env_inb, "in-band", ":", "left")):
        need = bits / 3 / 1000
        ax1.axvline(need, color=INK, linestyle=style, linewidth=0.8)
        ax1.text(need * (0.95 if side == "right" else 1.05), -1.0, f"{name} envelope,\n300 frames",
                 fontsize=6.5, color=INK, ha=side, va="bottom")
    ax1.set_xlabel("Carrier capacity (kbit per 100 frames, log scale)")
    ax1.legend(loc="lower right")
    grid(ax1)
    ax1.set_ylim(len(clips) - 0.5, -1.9)

    # Right: effect of QP on magnitude carriers.
    series = {}
    for r in rows:
        if r["carrier"] != "magnitude" or re.search(r"_s\d+\.json$", r["file"]):
            continue
        series.setdefault((r["clip"], r["res"]), {})[r["qp"]] = r["kbit"]
    shown = [(k, v) for k, v in series.items() if len(v) >= 2]
    markers = ("o", "s", "^")
    for (key, values), marker in zip(sorted(shown), markers):
        qps = sorted(values)
        ax2.plot(qps, [values[q] for q in qps], marker=marker, markersize=4, linewidth=1.2,
                 color=INK2, label=f"{key[0]} ({key[1]})")
    ax2.set_yscale("log")
    ax2.set_xticks([18, 22, 28])
    ax2.set_xlabel("QP")
    ax2.set_ylabel("kbit per 100 frames")
    ax2.legend(loc="upper right")
    grid(ax2, "y")
    figure.savefig(OUT / "fig_capacity.pdf", metadata={"CreationDate": None})
    plt.close(figure)


def e2e_rows() -> list[dict]:
    rows = []
    for path in sorted(glob.glob(str(RESULTS / "e2e_*.json"))):
        if path.endswith(".skipped.json"):
            continue
        run = load(Path(path))
        if run.get("verify_reason") != "ok":
            continue
        case = Path(path).stem.removeprefix("e2e_")
        carrier = run.get("carrier", "magnitude")
        if carrier == "t1" and "spread" in case:
            carrier = "t1-spread"
        rows.append({"case": case, "carrier": carrier, "mode": run["mode"],
                     "psnr": run["frame_quality"]["luma_psnr_modified_frames_db"],
                     "worst": run["frame_quality"]["luma_psnr_worst_frame_db"]})
    return rows


def short_case(case: str) -> str:
    text = case.replace("_cif", " CIF").replace("4cif", " 4CIF").replace("3000f", " 3000f")
    text = re.sub(r"_q(\d+)", r" q\1", text)
    text = text.replace("_inband_link", " in-band+link").replace("_inband", " in-band")
    text = text.replace("_reg_t1v2", " (v2)")
    text = re.sub(r"_reg.*", "", text)
    return text.replace("_", " ")


def fig_quality() -> None:
    rows = e2e_rows()
    order = {"magnitude": 0, "t1": 1, "t1-spread": 2}
    rows.sort(key=lambda r: (order[r["carrier"]], -r["psnr"]))
    figure, axis = plt.subplots(figsize=(6.3, 3.9), layout="constrained")
    seen = set()
    for i, r in enumerate(rows):
        color = COLOR[r["carrier"]]
        axis.plot([r["worst"], r["psnr"]], [i, i], color=color, linewidth=1.0)
        axis.plot(r["psnr"], i, "o", markersize=4.5, color=color, markeredgecolor="white",
                  markeredgewidth=0.6, label=LABEL[r["carrier"]] if r["carrier"] not in seen else None)
        axis.plot(r["worst"], i, "o", markersize=4, markerfacecolor="white", markeredgecolor=color,
                  markeredgewidth=1.0)
        seen.add(r["carrier"])
    axis.set_yticks(range(len(rows)), [short_case(r["case"]) for r in rows])
    axis.invert_yaxis()
    axis.set_xlabel("Luma PSNR against the cover (dB)")
    axis.plot([], [], "o", markersize=4.5, color=INK2, label="mean, modified frames")
    axis.plot([], [], "o", markersize=4, markerfacecolor="white", markeredgecolor=INK2,
              label="worst frame")
    axis.legend(loc="lower center", bbox_to_anchor=(0.35, 1.0), ncol=3)
    grid(axis)
    figure.savefig(OUT / "fig_quality.pdf", metadata={"CreationDate": None})
    plt.close(figure)


def fig_steganalysis(with_cnn: bool = True) -> None:
    """FLD bars of the v3 carrier comparison, plus the v1 CNN run unless with_cnn is False.

    The version without CNN (fig_steganalysis_v3.pdf) is used by the short report.
    """
    text = (RESULTS / "carrier_compare.md").read_text(encoding="utf-8").split("## Learned steganalysis", 1)[1]
    fld = {}
    for line in text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 6 and cells[0] in COLOR:
            fld[cells[0]] = {"loco": float(cells[3]), "paired": float(cells[5])}
    groups = [("FLD ensemble (v3)\nleave-one-clip-out", fld, "loco"),
              ("FLD ensemble (v3)\npaired split", fld, "paired")]
    if with_cnn:
        cnn = {}
        for carrier, stem in (("magnitude", "cnn_magnitude"), ("t1-spread", "cnn_t1_spread")):
            cnn[carrier] = {p: load(CNN / f"{stem}_{p}.json")["summary"]["frame_p_e_mean"]
                            for p in ("loco", "paired")}
        groups += [("CNN (v1 run)\nleave-one-clip-out", cnn, "loco"),
                   ("CNN (v1 run)\npaired split", cnn, "paired")]
    figure, axis = plt.subplots(figsize=(6.3 if with_cnn else 4.6, 2.5), layout="constrained")
    width = 0.26
    for g, (_, source, protocol) in enumerate(groups):
        for j, carrier in enumerate(COLOR):
            if carrier not in source:
                continue
            value = source[carrier][protocol]
            x = g + (j - 1) * width
            axis.bar(x, value, width=width - 0.02, color=COLOR[carrier], edgecolor="white",
                     linewidth=0.8, label=LABEL[carrier] if g == 0 else None)
            axis.text(x, value + 0.01, f"{value:.2f}", ha="center", va="bottom", fontsize=6, color=INK,
                      bbox={"facecolor": "white", "edgecolor": "none", "pad": 0.6})
    axis.axhline(0.5, color=INK, linestyle="--", linewidth=0.8)
    axis.text(-0.45, 0.505, "chance", ha="left", va="bottom", fontsize=6.5)
    axis.set_xticks(range(len(groups)), [g[0] for g in groups])
    axis.set_ylim(0, 0.58)
    axis.set_ylabel("Detection error $P_E$ (higher hides better)")
    axis.legend(loc="upper left", ncol=3, bbox_to_anchor=(0, 1.16))
    grid(axis, "y")
    name = "fig_steganalysis.pdf" if with_cnn else "fig_steganalysis_v3.pdf"
    figure.savefig(OUT / name, metadata={"CreationDate": None})
    plt.close(figure)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    env_reg, env_inb = envelope_bits()
    fig_capacity(env_reg, env_inb)
    fig_quality()
    fig_steganalysis()
    fig_steganalysis(with_cnn=False)
    print("wrote", ", ".join(sorted(p.name for p in OUT.glob("fig_*.pdf"))))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
