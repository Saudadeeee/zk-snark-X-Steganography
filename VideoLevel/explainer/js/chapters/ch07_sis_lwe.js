// Chapter 7: SIS and LWE in toy form; why noise makes linear algebra hard.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, matrix } from "../lib/ui.js";
import * as L from "../lib/lattice.js";

const Q = 97;
const n = 4, m = 6;

// Small deterministic generator so the page is the same on every load.
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1103515245 + 12345) >>> 0) / 2 ** 32; }

// Solve A s = b mod Q with Gaussian elimination on the first n rows (A is m x n).
function solve(A, b) {
  const M = A.slice(0, n).map((row, i) => [...row, b[i]]);
  const inv = (x) => { for (let y = 1; y < Q; y++) if ((x * y) % Q === 1) return y; return 0; };
  for (let c = 0; c < n; c++) {
    let p = c; while (p < n && M[p][c] % Q === 0) p++;
    if (p === n) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const iv = inv(L.mod(M[c][c], Q));
    M[c] = M[c].map((v) => L.mod(v * iv, Q));
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; M[r] = M[r].map((v, k) => L.mod(v - f * M[c][k], Q)); }
  }
  return M.map((row) => row[n]);
}

export default {
  async render(root) {
    root.append(
      ...chapterHeader(7, "SIS and LWE: the hard problems",
        withTerms("Two lattice problems carry all the security of this project. [[sis|SIS]] makes the commitment <em>binding</em> (you cannot change your mind). [[lwe|LWE]] makes it <em>hiding</em> (nobody learns your secret).")),
      idea("Idea in one sentence", "Linear equations are easy to solve, until you add a little noise or demand a short answer; then they become lattice problems with no known fast solution, classical or quantum."),
      html(withTerms(`<h2>LWE: Learning With Errors</h2>
      <p>Pick a secret vector s. Publish a random matrix A and b = A·s + e mod q, where e is small noise (here −2…2). Find s.</p>
      <ul><li>Without the noise this is school algebra: Gaussian elimination solves it instantly.</li>
      <li>With the noise every elimination step multiplies the error, and the answer becomes garbage. The best attacks turn it into a lattice problem (chapter 5).</li></ul>`)),
    );

    const r = rng(7);
    const A = Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(r() * Q)));
    const s = [5, 61, 18, 40];
    const e = Array.from({ length: m }, () => Math.floor(r() * 5) - 2);
    let noisy = true;
    const out = el("div");
    const draw = () => {
      const b = A.map((row, i) => L.mod(row.reduce((acc, v, k) => acc + v * s[k], 0) + (noisy ? e[i] : 0), Q));
      const guess = solve(A, b);
      const ok = guess && guess.every((v, i) => v === s[i]);
      out.replaceChildren(
        el("div", { class: "grid3" },
          el("div", {}, el("div", { class: "small muted" }, `Public A (${m}×${n}, mod ${Q})`), matrix(A)),
          el("div", {}, el("div", { class: "small muted" }, "Public b = A·s + e"), matrix(b.map((v) => [v]))),
          el("div", {}, el("div", { class: "small muted" }, "Noise e (secret)"), matrix(e.map((v) => [noisy ? v : 0])))),
        html(`<p class="small">Gaussian elimination gives s = <span class="mono">[${guess ? guess.join(", ") : "?"}]</span>. The real secret is <span class="mono">[${s.join(", ")}]</span>. ${ok ? "<b>Recovered.</b> Without noise the problem is easy." : "<b>Wrong.</b> A noise of ±2 is enough to throw elimination off completely."}</p>`));
    };
    root.append(widget(el("span", {}, "Toy LWE: try to recover s ", badge("model")),
      buttons([{ value: true, label: "With noise (LWE)" }, { value: false, label: "No noise" }], noisy, (v) => { noisy = v; draw(); }),
      out,
      el("p", { class: "small muted" }, "Toy size (n = 4, q = 97): a brute-force search would still find s here. Production uses vectors of 7 ring elements = 1,792 numbers mod 2^30.")));
    draw();

    root.append(
      html(withTerms(`<h2>SIS: Short Integer Solution</h2>
      <p>Given a random wide matrix A, find a <em>short</em> non-zero x with A·x = 0 mod q. Any x is easy (linear algebra). A short one, whose largest entry ([[infinity norm]]) is small, is a lattice problem.</p>
      <p>Why it matters: if two different openings gave the same commitment, their difference would be a short solution to SIS. So breaking [[binding]] is at least as hard as SIS.</p>
      <h2>The module versions</h2>
      <p>The project uses [[msis|Module-SIS]] and [[mlwe|Module-LWE]]: the same problems with ring elements (chapter 6) in place of numbers. They are smaller to store and faster to compute, and are the same problems as in ML-KEM and ML-DSA.</p>`)),
      el("div", { class: "grid2" },
        el("div", { class: "card", style: { margin: 0 } }, html(withTerms("<h3>Module-SIS → binding</h3><p>Opening one commitment two ways = a short vector x with B<sub>1</sub>·x = 0. Production v3: best attack β = 589, about 2<sup>156</sup> quantum.</p>"))),
        el("div", { class: "card", style: { margin: 0 } }, html(withTerms("<h3>Module-LWE → hiding</h3><p>A commitment looks like A·r + noise, indistinguishable from random. Production v3: best attack β = 580, about 2<sup>153</sup> quantum.</p>")))),
      callout("note", "Both are worst-case-to-average-case problems: Ajtai (1996) and Regev (2005) showed that solving random instances would solve hard lattice problems in every lattice of a given size. This is why cryptographers trust random instances."),
      codeRef([
        { file: "research/bdlop_params/bdlop_open_128_v3.estimate.json", what: "MSIS and MLWE attack estimates for production" },
        { file: "docs/LATTICE_ZK_BDLOP_SPEC.md", what: "assumptions: MSIS for binding, MLWE for hiding" },
      ]),
      takeaway("LWE: noisy linear equations, hard to solve. SIS: short solutions of linear equations, hard to find. The commitment hides by LWE and binds by SIS, both in their module form."),
    );
  },
};
