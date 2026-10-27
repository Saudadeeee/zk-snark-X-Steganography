// Chapter 11: parameter sets v1/v2/v3, security estimates against the 128-bit line.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, dataTable, bar, fmtInt } from "../lib/ui.js";
import * as L from "../lib/lattice.js";
import data from "../../data/results.js";

const NAMES = ["bdlop-open-128-v1", "bdlop-open-128-v2", "bdlop-open-128-v3"];

export default {
  async render(root) {
    const est = data.estimates;
    root.append(
      ...chapterHeader(11, "Choosing the parameters",
        withTerms("A [[parameter set]] fixes every number: ring degree N, modulus q, matrix sizes, challenge weight, mask size. Each choice trades size and speed against security. The [[lattice estimator]] turns the numbers into [[security bits]].")),
      idea("Idea in one sentence", "Make the matrices bigger and the attacks need a larger BKZ block size β; bits of security are roughly 0.292·β (classical) and 0.265·β (quantum)."),
      html(withTerms(`<h2>What each knob does</h2>
      <ul>
        <li><b>N = 256, q ≈ 2<sup>30</sup></b>: ring size and modulus. Bigger q makes room for the mask, but makes the lattice problems easier.</li>
        <li><b>n (MSIS rank)</b>: rows of B<sub>1</sub>. More rows = harder to find a second opening = stronger binding.</li>
        <li><b>λ (MLWE rank)</b>: extra columns of randomness. More = commitment looks more random = stronger hiding.</li>
        <li><b>κ = 60</b>: ±1 entries in the challenge. Sets the 2<sup>257</sup> challenge space.</li>
        <li><b>γ = 2<sup>17</sup></b>: mask size. Bigger γ = fewer aborts, larger proof, weaker binding.</li>
      </ul>`)),
    );

    const rows = NAMES.map((name) => {
      const e = est[name]; const p = L.PARAMS[name.slice(-2)];
      return [name.replace("bdlop-open-128-", ""), `n=${p.msisRank}, λ=${p.mlweRank}`, fmtInt(e.sizes_bytes.commitment), fmtInt(e.sizes_bytes.proof),
        `β ${e.msis_binding.block_size} · ${e.msis_binding.quantum_bits}`, `β ${e.mlwe_hiding.primal_block_size} · ${e.mlwe_hiding.primal_quantum_bits}`,
        (1 / e.acceptance_probability).toFixed(2)];
    });
    root.append(widget(el("span", {}, "The three production candidates ", badge("real")),
      dataTable(["Set", "Ranks", "Commitment (B)", "Proof (B)", "Binding: β · quantum bits", "Hiding: β · quantum bits", "Tries"], rows, { num: [2, 3, 6], hl: (r) => r[0] === "v3" }),
      el("p", { class: "small muted" }, "Source: research/bdlop_params/*.estimate.json from the lattice estimator (core-SVP model). v3 is production.")));

    let kind = "quantum";
    const meters = el("div");
    const draw = () => {
      const max = 200, line = 128 / max;
      meters.replaceChildren(...NAMES.flatMap((name) => {
        const e = est[name];
        const b = kind === "quantum" ? e.msis_binding.quantum_bits : e.msis_binding.classical_bits;
        const h = kind === "quantum" ? e.mlwe_hiding.primal_quantum_bits : e.mlwe_hiding.primal_classical_bits;
        const short = name.slice(-2);
        return [
          el("div", { class: "small" }, `${short} binding (MSIS)`), bar(b / max, { kind: b < 128 ? "bad" : "good", label: `${b} bits`, mark: line }),
          el("div", { class: "small" }, `${short} hiding (MLWE)`), bar(h / max, { kind: h < 128 ? "bad" : "good", label: `${h} bits`, mark: line }),
        ];
      }));
    };
    root.append(widget(el("span", {}, "Against the 128-bit line ", badge("real")),
      buttons([{ value: "quantum", label: "Quantum (0.265 β)" }, { value: "classical", label: "Classical (0.292 β)" }], kind, (v) => { kind = v; draw(); }),
      meters,
      el("p", { class: "small muted" }, "The mark is 128 bits. Red bars miss it: v1 hiding and v1/v2 binding fall below 128 quantum bits. v3 clears both.")));
    draw();

    root.append(
      callout("warn", withTerms("Every end-to-end video run in the results (chapter 16) used <b>v1</b>, before v3 existed. The v3 numbers come from the crypto benchmark only. The envelope grows from 7,589 to 8,741 bytes (registered), so the runs need re-doing for v3 to confirm capacity and quality.")),
      html(withTerms(`<h2>How the estimate works</h2>
      <p>The estimator finds the cheapest known attack: turn the problem into a lattice, then run BKZ with block size β until it finds a short enough vector. The [[core-svp|core-SVP]] model charges 2<sup>0.292β</sup> classical or 2<sup>0.265β</sup> quantum operations for one SVP call in dimension β, and ignores everything else. That is deliberately pessimistic for the defender.</p>
      <p>The [[parameter id]] is SHA3-256 of a domain string plus all these numbers in fixed-width form. Change one number and the id, the key and every known-answer test change.</p>`)),
      codeRef([
        { file: "src/lattice_zk/params.py", line: 189, what: "<code>BDLOP_OPEN_128_V3</code>; v1 line 156, v2 line 173, alias line 200, TOY line 203" },
        { file: "research/bdlop_params/", what: "estimator scripts, <code>*.estimate.json</code>, <code>kat_v*.json</code>" },
        { file: "src/runtest/test_latticezk_kat.py", what: "checks parameter ids, key digests and proofs against the KAT files" },
      ]),
      takeaway("v3 (N = 256, q = 2^30 − 35, n = λ = 7) gives about 156 quantum bits for binding and 153 for hiding, with a 7,680-byte commitment and an 8,672-byte proof. The video runs still need repeating with v3."),
    );
  },
};
