"""Draw the report's result figures from the repository's results.

Sources (relative to VideoLevel/):
  benchmark/results/v3/capacity_*.json, e2e_*.json, carrier_compare.md
  benchmark/results/cnn_v3/cnn_*.json        (CNN detector on the v3 envelope)
  benchmark/results/v3/baselines.json        (envelope sizes)
  benchmark/results/grid_v3/*.json           (balanced grid: resolution x QP x clip)
  benchmark/results/resource_v3/*.json       (time and memory of the CLI)

Outputs (relative to report/): figures/fig_*.pdf

Run from anywhere:  python report/tools/make_figures.py
"""

from __future__ import annotations

import glob
import json
import re
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_numbers import pi_estimate, resource_cases  # noqa: E402

REPORT = Path(__file__).resolve().parents[1]
ROOT = REPORT.parent
RESULTS = ROOT / "benchmark" / "results" / "v3"
CNN = ROOT / "benchmark" / "results" / "cnn_v3"
BALANCED = ROOT / "benchmark" / "results" / "grid_v3"
OUT = REPORT / "figures"

# Validated categorical order (dataviz reference palette, slots 1-3), fixed per carrier.
COLOR = {"magnitude": "#257de0", "t1": "#f47230", "t1-spread": "#00b894"}
LABEL = {"magnitude": "magnitude LSB", "t1": "T1 sign", "t1-spread": "T1 sign, spread"}
INK, INK2, GRID = "#191919", "#666666", "#e6e6e6"
BAD = "#f1efec"  # shaded area: the envelope does not fit, or the detector wins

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
    """One row per clip at QP 22; a dot right of a need line means the envelope fits in 300 frames."""
    capacity = {}
    for r in capacity_rows():
        # Drop the reduced-segment duplicates (_s2, _s6).
        if r["qp"] == 22 and not re.search(r"_s\d+\.json$", r["file"]):
            capacity.setdefault((r["res"], r["clip"]), {})[r["carrier"]] = r["kbit"]
    figure, axis = plt.subplots(figsize=(6.3, 3.7), layout="constrained")
    axis.set_xscale("log")
    need_reg, need_inb = (bits / 3 / 1000 for bits in (env_reg, env_inb))
    y, ticks = 0.0, []
    for res in ("CIF", "4CIF"):
        rows = sorted(((clip, v) for (r, clip), v in capacity.items() if r == res),
                      key=lambda row: row[1].get("magnitude", 0))
        axis.text(-0.01, y - 0.85, res, transform=axis.get_yaxis_transform(), fontsize=7.5,
                  weight="bold", ha="right", va="center")
        for clip, values in rows:
            ticks.append((y, clip.replace("_", " ")))
            if len(values) == 2:
                axis.plot(sorted(values.values()), [y, y], color=GRID, linewidth=1.4, zorder=1)
            for carrier, value in values.items():
                axis.plot(value, y, "o", markersize=5.5, color=COLOR[carrier],
                          markeredgecolor="white", markeredgewidth=0.6, zorder=3)
            y += 1
        y += 1.1
    low = min(min(v.values()) for v in capacity.values()) * 0.75
    high = max(max(v.values()) for v in capacity.values()) * 1.35
    axis.set_xlim(low, high)
    axis.set_ylim(y - 1.5, -2.6)
    axis.axvspan(low, need_reg, color=BAD, linewidth=0, zorder=0)
    axis.text((low * need_reg) ** 0.5, -1.6, "300 frames are\nnot enough", ha="center", va="center",
              fontsize=6.5, color=INK2)
    for need, name, style in ((need_reg, "registered\nenvelope fits", "--"),
                              (need_inb, "in-band\nenvelope fits", ":")):
        axis.axvline(need, color=INK, linestyle=style, linewidth=0.8, zorder=1)
        axis.annotate(name, (need * 1.04, -1.6), fontsize=6.5, va="center", ha="left")
    axis.set_yticks([t[0] for t in ticks], [t[1] for t in ticks])
    axis.tick_params(axis="y", length=0)
    axis.set_xlabel("Carrier capacity at QP 22, kbit per 100 frames (log scale), more is better")
    handles = [axis.plot([], [], "o", markersize=5.5, color=COLOR[c], label=LABEL[c])[0]
               for c in ("magnitude", "t1")]
    axis.legend(handles=handles, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncol=2)
    grid(axis)
    figure.savefig(OUT / "fig_capacity.pdf", metadata={"CreationDate": None})
    plt.close(figure)


RESOLUTIONS = (("qcif", "QCIF, 176 × 144"), ("cif", "CIF, 352 × 288"), ("4cif", "4CIF, 704 × 576"))
CLIP_MARKER = {"city": "o", "crew": "s", "harbour": "^", "soccer": "D"}
GRID_QPS = (18, 22, 28)


def balanced(kind: str) -> dict[tuple[str, str, int], dict]:
    """Results of one case kind of the balanced grid, keyed by (clip, resolution, QP)."""
    rows = {}
    for path in BALANCED.glob(f"{kind}_*_q*.json"):
        match = re.fullmatch(rf"{kind}_([a-z]+)_(qcif|cif|4cif)_q(\d+)", path.stem)
        if match:
            entry = load(path)
            rows[(match[1], match[2], int(match[3]))] = entry[0] if isinstance(entry, list) else entry
    return rows


def _grid_panels(height: float):
    figure, axes = plt.subplots(1, 3, figsize=(6.3, height), sharey=True, layout="constrained")
    for axis, (_, title) in zip(axes, RESOLUTIONS):
        axis.set_title(title, color=INK)
        axis.set_xticks(range(3), [f"QP {q}" for q in GRID_QPS])
        axis.set_xlim(-0.45, 2.45)
        grid(axis, "y")
    figure.supxlabel("Quality of the cover: QP 18 is the best picture, QP 28 the smallest file",
                     fontsize=7.5, color=INK2)
    return figure, axes


def _clip_handles(axis, color: str) -> list:
    return [axis.plot([], [], marker=m, linestyle="none", markersize=4.2, color=color, label=clip)[0]
            for clip, m in CLIP_MARKER.items()]


def fig_grid_capacity(env_reg: int) -> None:
    """Capacity of the same 4 clips at 3 resolutions and 3 QPs, 100 frames each."""
    figure, axes = _grid_panels(2.75)
    need = env_reg / 1000
    for carrier in ("magnitude", "t1"):
        rows = balanced(f"capacity-{carrier}")
        for axis, (res, _) in zip(axes, RESOLUTIONS):
            for clip, marker in CLIP_MARKER.items():
                points = [(i, sum(rows[(clip, res, q)]["carrier_bits_per_segment"]) / 1000)
                          for i, q in enumerate(GRID_QPS) if (clip, res, q) in rows]
                if points:
                    axis.plot(*zip(*points), marker=marker, markersize=4.2, linewidth=0.9,
                              color=COLOR[carrier], markeredgecolor="white", markeredgewidth=0.5)
    axes[0].set_yscale("log")
    low = axes[0].get_ylim()[0]
    for axis in axes:
        axis.axhspan(low, need, color=BAD, linewidth=0, zorder=0)
        axis.axhline(need, color=INK, linestyle="--", linewidth=0.8, zorder=1)
    axes[0].set_ylim(low, None)
    axes[0].text(-0.38, low * 1.25, "shaded: registered envelope\ndoes not fit in 100 frames",
                 fontsize=6.3, va="bottom", color=INK2)
    axes[0].set_ylabel("kbit in 100 frames (log scale)")
    handles = [axes[0].plot([], [], "-", linewidth=2, color=COLOR[c], label=LABEL[c])[0]
               for c in ("magnitude", "t1")] + _clip_handles(axes[0], INK2)
    figure.legend(handles=handles, loc="outside upper center", ncol=6, columnspacing=1.2,
                  handletextpad=0.4)
    figure.savefig(OUT / "fig_grid_capacity.pdf", metadata={"CreationDate": None})
    plt.close(figure)


def fig_grid_quality() -> None:
    """Luma PSNR of the 36 balanced end-to-end runs, mean over modified frames."""
    rows = balanced("e2e")
    figure, axes = _grid_panels(2.4)
    for axis, (res, _) in zip(axes, RESOLUTIONS):
        for clip, marker in CLIP_MARKER.items():
            points = [(i, rows[(clip, res, q)]["frame_quality"]["luma_psnr_modified_frames_db"])
                      for i, q in enumerate(GRID_QPS) if (clip, res, q) in rows]
            if points:
                axis.plot(*zip(*points), marker=marker, markersize=4.2, linewidth=0.9,
                          color=COLOR["t1"], markeredgecolor="white", markeredgewidth=0.5)
    axes[0].set_ylabel("Luma PSNR against the cover (dB),\nhigher is closer")
    figure.legend(handles=_clip_handles(axes[0], COLOR["t1"]), loc="outside upper center", ncol=4)
    figure.savefig(OUT / "fig_grid_quality.pdf", metadata={"CreationDate": None})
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
    text = case.replace("_cif", " CIF").replace("4cif", " 4CIF").replace("3000f", " 3000 frames")
    text = re.sub(r"_q(\d+)", r" QP \1", text).replace("hall CIF", "hall monitor CIF")
    text = text.replace("_inband_link", ", in-band + link").replace("_inband", ", in-band")
    text = text.replace("_reg_t1v2", ", repeated")
    text = re.sub(r"_reg.*", "", text).replace("_spread", "")
    return text.replace("_", " ")


def fig_quality() -> None:
    """One row per verified run, grouped by carrier: mean and worst frame."""
    rows = e2e_rows()
    figure, axis = plt.subplots(figsize=(6.3, 4.1), layout="constrained")
    y, ticks = 0.0, []
    for carrier in COLOR:
        group = sorted((r for r in rows if r["carrier"] == carrier), key=lambda r: -r["psnr"])
        axis.text(0.005, y - 0.85, f"{LABEL[carrier]} carriers", transform=axis.get_yaxis_transform(),
                  fontsize=7.5, weight="bold", va="center")
        for r in group:
            ticks.append((y, short_case(r["case"])))
            axis.plot([r["worst"], r["psnr"]], [y, y], color=COLOR[carrier], linewidth=1.2, alpha=0.45)
            axis.plot(r["worst"], y, "o", markersize=4, markerfacecolor="white",
                      markeredgecolor=COLOR[carrier], markeredgewidth=1.0)
            axis.plot(r["psnr"], y, "o", markersize=5, color=COLOR[carrier], markeredgecolor="white",
                      markeredgewidth=0.6)
            y += 1
        y += 1.3
    axis.set_yticks([t[0] for t in ticks], [t[1] for t in ticks])
    axis.tick_params(axis="y", length=0)
    axis.set_ylim(y - 1.6, -1.6)
    axis.set_xlabel("Luma PSNR against the cover (dB), higher is closer to the cover")
    axis.plot([], [], "o", markersize=4, markerfacecolor="white", markeredgecolor=INK2,
              label="worst single frame")
    axis.plot([], [], "o", markersize=5, color=INK2, label="mean over the modified frames")
    axis.legend(loc="lower center", bbox_to_anchor=(0.5, 1.0), ncol=2)
    grid(axis)
    figure.savefig(OUT / "fig_quality.pdf", metadata={"CreationDate": None})
    plt.close(figure)


def fig_steganalysis(with_cnn: bool = True) -> None:
    """FLD bars of the carrier comparison, plus the CNN unless with_cnn is False.

    The version without CNN (fig_steganalysis_v3.pdf) is used by the short report.
    """
    text = (RESULTS / "carrier_compare.md").read_text(encoding="utf-8").split("## Learned steganalysis", 1)[1]
    fld = {}
    for line in text.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 6 and cells[0] in COLOR:
            fld[cells[0]] = {"loco": float(cells[3]), "paired": float(cells[5])}
    groups = [("FLD ensemble\nleave-one-clip-out", fld, "loco"),
              ("FLD ensemble\npaired split", fld, "paired")]
    if with_cnn:
        cnn = {}
        for carrier, stem in (("magnitude", "cnn_magnitude"), ("t1-spread", "cnn_t1_spread")):
            cnn[carrier] = {p: load(CNN / f"{stem}_{p}.json")["summary"]["frame_p_e_mean"]
                            for p in ("loco", "paired")}
        groups += [("CNN\nleave-one-clip-out", cnn, "loco"),
                   ("CNN\npaired split", cnn, "paired")]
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
    axis.text(-0.48, 0.507, "0.5: detector only guesses", ha="left", va="bottom", fontsize=6.5)
    axis.set_xticks(range(len(groups)), [g[0] for g in groups])
    axis.set_ylim(0, 0.58)
    axis.set_xlim(-0.5, len(groups) - 0.5)
    axis.set_ylabel("Detection error $P_E$,\nhigher is better hidden")
    axis.legend(loc="upper left", ncol=3, bbox_to_anchor=(0, 1.16))
    grid(axis, "y")
    name = "fig_steganalysis.pdf" if with_cnn else "fig_steganalysis_v3.pdf"
    figure.savefig(OUT / name, metadata={"CreationDate": None})
    plt.close(figure)


def fig_resources() -> None:
    """Peak memory of an embedding, and time per clip on the host and (estimated) on a Raspberry Pi 5."""
    rows = resource_cases()
    figure, (left, right) = plt.subplots(1, 2, figsize=(6.1, 2.5), layout="constrained",
                                         gridspec_kw={"width_ratios": [1, 1.15]})
    cases = [("cif100_w4", "CIF, 100 frames"), ("cif300_w4", "CIF, 300 frames"),
             ("cif100_s30_w4", "CIF, 100 frames,\nsegment 30"), ("4cif100_w4", "4CIF, 100 frames"),
             ("4cif100_s30_w4", "4CIF, 100 frames,\nsegment 30")]
    peaks = [max(rows[c]["steps"][s]["peak_rss_mib"] for s in ("embed", "verify")) / 1024 for c, _ in cases]
    left.barh(range(len(cases)), peaks, height=0.5, color=COLOR["magnitude"])
    for i, peak in enumerate(peaks):
        left.annotate(f"{peak:.1f}", (peak, i), (3, 0), textcoords="offset points", va="center", fontsize=7,
                      bbox={"facecolor": "white", "edgecolor": "none", "pad": 0.8})
    for size in (2, 4, 8):
        left.axvline(size, color=INK2, linewidth=0.7, linestyle=(0, (4, 3)), zorder=0)
        left.annotate(f"{size} GB", (size, -0.62), ha="center", va="bottom", fontsize=6.5, color=INK2,
                      annotation_clip=False)
    left.set_yticks(range(len(cases)), [label for _, label in cases])
    left.set_ylim(len(cases) - 0.5, -0.6)
    left.set_xlim(0, 9)
    left.set_xlabel("Peak memory with four cores (GiB);\ndashed: board memory sizes")
    left.tick_params(axis="y", length=0)

    bars = [(clip, label, step) for clip, label in (("cif30", "1 s of CIF"), ("cif100", "3.3 s of CIF"),
                                                    ("4cif30", "1 s of 4CIF")) for step in ("verify", "embed")]
    for i, (clip, _, step) in enumerate(bars):
        y = i + 0.35 * (i // 2)
        low, high = pi_estimate(rows, clip, step)
        host_time = rows[f"{clip}_w4"]["steps"][step]["wall_s"]
        right.barh(y, high - low, left=low, height=0.42, color=COLOR["t1"],
                   label="Raspberry Pi 5, estimated range" if i == 0 else None)
        right.plot([host_time], [y], "o", markersize=5, color=COLOR["magnitude"], markeredgecolor="white",
                   markeredgewidth=0.6, label="host, four cores, measured" if i == 0 else None)
    ticks = [i + 0.35 * (i // 2) for i in range(len(bars))]
    right.set_yticks(ticks, [f"{label}, {step}" for _, label, step in bars])
    right.set_ylim(ticks[-1] + 0.6, -0.6)
    right.set_xscale("log")
    right.set_xlim(10, 1000)
    right.set_xlabel("Time (s, log scale), less is better")
    right.tick_params(axis="y", length=0)
    grid(right)
    figure.legend(loc="outside upper right", ncol=2)
    figure.savefig(OUT / "fig_resources.pdf", metadata={"CreationDate": None})
    plt.close(figure)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    env_reg, env_inb = envelope_bits()
    fig_capacity(env_reg, env_inb)
    fig_quality()
    fig_grid_capacity(env_reg)
    fig_grid_quality()
    fig_resources()
    fig_steganalysis()
    fig_steganalysis(with_cnn=False)
    print("wrote", ", ".join(sorted(p.name for p in OUT.glob("fig_*.pdf"))))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
