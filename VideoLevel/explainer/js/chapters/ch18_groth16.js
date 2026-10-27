// Chapter 18: the earlier Groth16 design against this lattice design, with log-scale bars.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, bar, dataTable, fmtInt } from "../lib/ui.js";
import data from "../../data/results.js";

export default {
  async render(root) {
    root.append(
      ...chapterHeader(18, "Groth16 vs lattice",
        withTerms("The earlier version of this project used [[groth16|Groth16]], a pairing-based [[snark|SNARK]]. Its proofs are tiny, but Shor's algorithm breaks pairings, and it needs a [[trusted setup]]. This chapter puts the two side by side.")),
      idea("Idea in one sentence", "The lattice proof is about 60 times bigger, but post-quantum, transparent, and much faster to make in this code base."),
    );

    const rows = data.tables.Baselines.rows;
    let metric = 3;
    const metricName = { 3: "In-video bytes", 4: "Prove (ms)", 5: "Verify (ms)" };
    const out = el("div");
    const draw = () => {
      const vals = rows.map((r) => Number(r[metric]));
      const maxLog = Math.log10(Math.max(...vals)) + 0.3;
      out.replaceChildren(...rows.flatMap((r, i) => [
        el("div", { class: "small" }, `${r[0]}${r[1] === "yes" ? "" : ` (PQ: ${r[1]})`}`),
        bar(Math.max(0.02, Math.log10(vals[i]) / maxLog), { kind: r[1] === "yes" ? (r[2] === "yes" ? "good" : "") : "bad", label: `${fmtInt(vals[i])}` }),
      ]));
    };
    root.append(widget(el("span", {}, "Side by side (log scale) ", badge("real")),
      buttons(Object.entries(metricName).map(([v, label]) => ({ value: Number(v), label })), metric, (v) => { metric = v; draw(); }),
      out,
      el("p", { class: "small muted" }, "Green: post-quantum and zero-knowledge. Red: not post-quantum. ML-DSA is a signature, not a ZK proof: it shows who signed but reveals the public key. BDLOP rows are from the v1 run.")));
    draw();

    const g = data.groth16;
    root.append(
      dataTable(["", "Groth16 (earlier project)", "BDLOP lattice (this project)"], [
        ["Hard problem", "discrete log / pairings on BN128", "Module-SIS and Module-LWE"],
        ["Quantum computer", "broken by Shor", "no known quantum attack"],
        ["Setup", "trusted ceremony per circuit; leaked toxic waste = forged proofs", "transparent: key from a hash"],
        ["Proof size", `${g.proof_size_bytes} B (${g.proof_bearing_payload_bytes} B in video)`, "8,672 B proof; 8,741 B registered envelope (v3)"],
        ["What it can prove", "any arithmetic circuit (here: a fingerprint check over Poseidon hashes)", "knowledge of a commitment opening (plus small add-ons)"],
        ["Prove / verify here", `${(g.prove_time_ms / 1000).toFixed(1)} s / ${(g.verify_time_ms / 1000).toFixed(1)} s (via a subprocess bridge)`, "≈ 0.22 s / 0.05 s (pure Python, v3)"],
        ["Carriers needed", "about 1.2 kbit", "about 70 kbit: needs longer or higher-quality clips"],
      ]),
      callout("note", withTerms("The speed gap is partly engineering: Groth16 ran through a JavaScript prover called from Python, and pairings are expensive. The size gap is fundamental: lattice proofs carry vectors of thousands of numbers, while Groth16 needs three curve points.")),
      html(withTerms(`<h2>Other options (short)</h2>
      <ul>
        <li><b>Hash-based STARKs</b>: post-quantum and transparent, but proofs are tens to hundreds of kB.</li>
        <li><b>Newer lattice proofs</b> (LNP22, LaBRADOR): prove richer statements, LaBRADOR gives proofs of about 50–60 kB even for very large statements.</li>
        <li><b>A plain ML-DSA signature</b>: 2.4–3.3 kB and fast, but not zero-knowledge: it reveals which key signed.</li>
      </ul>
      <p>Chapter 19 lists papers for each.</p>`)),
      codeRef([
        { file: "src/legacy/", what: "the Groth16-era code, kept for traceability only" },
        { file: "benchmark/results/q2/", what: "<code>baselines</code> results used here" },
      ]),
      takeaway("Groth16: 129-byte proofs, broken by quantum computers, trusted setup. BDLOP: about 8.7 kB proofs, post-quantum, no trusted setup, and faster in this code."),
    );
  },
};
