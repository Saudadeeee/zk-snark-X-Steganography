// Chapter 16: measured results: crypto benchmark (v3) and the result tables (v1 video runs).

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, select, dataTable, stat, fmtInt } from "../lib/ui.js";
import data from "../../data/results.js";

const NOTES = {
  "End-to-end runs": "One row per full embed + verify on a real Xiph clip. PSNR mod. = average over modified frames only. All rows used parameter set v1.",
  "Carrier capacity": "Bits available per 100 frames with the default magnitude carrier. Low-quality encodes (QP 28) have too few non-zero coefficients.",
  "Targeted classical steganalysis": "Classical tests for LSB-style changes: p-values near 1 and SPA close to the cover mean no detection.",
  "CNN steganalysis": "A trained neural network. P_E = 0.5 means guessing. T1-spread is clearly detected; magnitude is not, at real strength.",
  "Baselines": "Prove/verify times for this work are from the v1 benchmark. ISW21 is a recorded earlier design whose KS assumption is broken.",
};

export default {
  async render(root) {
    const c = data.crypto_v3;
    root.append(
      ...chapterHeader(16, "Measured results",
        withTerms("Every number here comes from the project's benchmarks (<code>benchmark/results/q2/</code>), exported by <code>explainer/tools/export_data.py</code>. Quality is measured with [[psnr|PSNR]] and [[ssim|SSIM]], hiding with [[steganalysis]] (chapter 17).")),
      idea("Idea in one sentence", "The proof is about 10 kB and takes a quarter of a second; the video work (decoding, carrier analysis, patching) takes minutes and dominates the total time."),
      el("div", { class: "grid3" },
        stat("Prove (v3)", `${c.timings_ms.prove.median.toFixed(0)} ms`, `median of ${c.runs}; mean ${c.mean_attempts.prove} tries`),
        stat("Verify (v3)", `${c.timings_ms.verify.median.toFixed(0)} ms`, "median; pure Python"),
        stat("In-band envelope (v3)", `${fmtInt(c.sizes_bytes.in_band_envelope)} B`, `commitment ${fmtInt(c.sizes_bytes.commitment)} + proof ${fmtInt(c.sizes_bytes.opening_proof)}`)),
      el("p", { class: "small muted" }, c.note),
      callout("warn", withTerms("The video tables below were produced with parameter set <b>v1</b> (7,589-byte registered envelope). v1 hiding is about 125 quantum bits, below the 128-bit target. Four single v3 runs (8,741 bytes) on one clip passed in October 2026; re-running the full tables with v3 is open work.")),
    );

    const names = Object.keys(data.tables);
    let name = names[0];
    const out = el("div");
    const draw = () => {
      const t = data.tables[name];
      const num = t.header.map((_, i) => i).filter((i) => t.rows.every((r) => /^[-\d.,/ ]+$|^--$/.test(r[i])));
      out.replaceChildren(
        el("p", { class: "small" }, NOTES[name] || ""),
        dataTable(t.header, t.rows, { num }),
        el("p", { class: "small muted" }, `${t.rows.length} rows.`));
    };
    root.append(widget(el("span", {}, "Result tables ", badge("real")),
      el("div", { class: "controls" }, el("label", {}, "Table ", select(names.map((n) => ({ value: n, label: n })), name, (v) => { name = v; draw(); }))),
      out));
    draw();

    root.append(
      html(withTerms(`<h2>How to read the end-to-end table</h2>
      <ul>
        <li><b>Verified</b>: the clean stego video passed. Every run did.</li>
        <li><b>Replay rej. / Tamper rej.</b>: the second verification and a one-bit change were both rejected. "--" means the check was not run for that case.</li>
        <li><b>PSNR mod.</b>: 40–50 dB is visually lossless. <b>Worst</b> is the single worst frame.</li>
        <li><b>Embed / Verify (s)</b>: wall time, almost all spent in pure-Python H.264 parsing and carrier analysis, not in the proof.</li>
      </ul>`)),
      codeRef([
        { file: "benchmark/latticezk_video_e2e.py", what: "end-to-end driver (embed, verify, replay, tamper)" },
        { file: "benchmark/results/q2/SUMMARY.md", what: "all tables in one file" },
        { file: "ARTIFACT.md", what: "which driver produced which paper table" },
        { file: "explainer/tools/export_data.py", what: "copies the numbers into explainer/data/results.js" },
      ]),
      takeaway("The v3 proof takes about 220 ms to make and 50 ms to check in Python. Every v1 video run verified, with 40–50 dB PSNR on modified frames; the first v3 video runs also verified, but the full v3 tables are still to do."),
    );
  },
};
