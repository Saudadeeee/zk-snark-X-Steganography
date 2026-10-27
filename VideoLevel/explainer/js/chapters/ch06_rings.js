// Chapter 6: the polynomial ring Z_q[X]/(X^N+1), negacyclic wrap-around, modules.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons } from "../lib/ui.js";
import * as L from "../lib/lattice.js";

const N = 8, Q = 17;

function schoolbook(a, b) {
  const full = new Array(2 * N - 1).fill(0);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) full[i + j] += a[i] * b[j];
  return full;
}

const fmtPoly = (p) => {
  const terms = [];
  p.forEach((v, i) => { if (v) terms.push(`${v < 0 ? "−" : terms.length ? "+" : ""}${Math.abs(v) === 1 && i ? "" : Math.abs(v)}${i ? (i === 1 ? "X" : `X<sup>${i}</sup>`) : ""}`); });
  return terms.length ? terms.join(" ").replace(/ \+/g, " + ").replace(/ −/g, " − ") : "0";
};

export default {
  async render(root) {
    root.append(
      ...chapterHeader(6, "Polynomial rings",
        withTerms("A plain lattice needs huge random matrices. Lattice schemes save space by using a [[polynomial ring]]: one ring element is a polynomial with N = 256 coefficients, and multiplying two of them mixes all coefficients at once.")),
      idea("Idea in one sentence", "Multiply polynomials as usual, but replace X^N by −1 and reduce every coefficient mod q; that one rule turns 256 numbers into a single algebraic object."),
      html(withTerms(`<h2>The rule</h2>
      <p>The ring is <b>R<sub>q</sub> = Z<sub>q</sub>[X] / (X<sup>N</sup> + 1)</b>. In words:</p>
      <ul>
        <li>An element is a polynomial a<sub>0</sub> + a<sub>1</sub>X + … + a<sub>N−1</sub>X<sup>N−1</sup>.</li>
        <li>Coefficients are numbers mod the [[modulus]] q. Production uses q = 2<sup>30</sup> − 35, a prime.</li>
        <li>X<sup>N</sup> = −1. A term that runs past X<sup>N−1</sup> comes back at the start with its sign flipped. This is [[negacyclic|negacyclic]] wrap-around.</li>
      </ul>`)),
    );

    let a = [3, 0, 1, 0, 0, 0, 0, 2];
    let b = [0, 1, 0, 0, 0, 0, 1, 0];
    const out = el("div");
    const draw = () => {
      const full = schoolbook(a, b);
      const wrapped = new Array(N).fill(0);
      full.forEach((v, k) => { if (k < N) wrapped[k] += v; else wrapped[k - N] -= v; });
      const lib = L.polyMul(Int32Array.from(a), Int32Array.from(b), Q);
      const reduced = Array.from(lib, (v) => L.center(v, Q));
      out.replaceChildren(html(`
        <p class="mono small">a(X) = ${fmtPoly(a)}<br>b(X) = ${fmtPoly(b)}</p>
        <p class="small"><b>1. Normal product</b> (degree up to ${2 * N - 2}):<br><span class="mono">${fmtPoly(full)}</span></p>
        <p class="small"><b>2. Replace X<sup>${N}</sup> by −1</b> (high terms wrap with a minus):<br><span class="mono">${fmtPoly(wrapped)}</span></p>
        <p class="small"><b>3. Reduce mod ${Q}</b> (centred in −8…8):<br><span class="mono">${fmtPoly(reduced)}</span></p>`));
    };
    const presets = {
      "X⁷ · X": [[0, 0, 0, 0, 0, 0, 0, 1], [0, 1, 0, 0, 0, 0, 0, 0]],
      "Mixed": [[3, 0, 1, 0, 0, 0, 0, 2], [0, 1, 0, 0, 0, 0, 1, 0]],
      "Big values": [[9, 12, 5, 0, 7, 0, 3, 16], [5, 0, 0, 11, 0, 2, 0, 1]],
    };
    root.append(widget(el("span", {}, `Multiply in Z_${Q}[X]/(X^${N}+1) `, badge("live")),
      buttons(Object.keys(presets).map((k) => ({ value: k, label: k })), "Mixed", (k) => { [a, b] = presets[k]; draw(); }),
      out,
      el("p", { class: "small muted" }, "Step 3 is computed by polyMul in js/lib/lattice.js, the same function the live proofs use with N = 256. Try X⁷ · X: the answer is −1.")));
    draw();

    root.append(
      html(withTerms(`<h2>From rings to modules</h2>
      <p>A [[module]] is a short vector of ring elements, and a matrix of them. The BDLOP key B<sub>1</sub> is a 7 × 15 matrix of ring elements in production. Written out as plain numbers, that is a 1,792 × 3,840 matrix, but its left 7 × 7 part is the identity and the other 56 polynomials are generated from a hash, so nothing large is stored or sent.</p>
      <p>"Module-SIS" and "Module-LWE" (chapter 7) are the lattice problems for such vectors. Their hardness is assumed, like the hardness of factoring was for RSA, and it is the same assumption behind ML-KEM and ML-DSA.</p>`)),
      callout("note", "Why X^N + 1 with N a power of 2: multiplication is cheap (it can use the number-theoretic transform, a fast Fourier transform mod q), and the ring has good algebraic structure. Kyber and Dilithium use the same shape with N = 256."),
      codeRef([
        { file: "src/lattice_zk/ring.py", line: 76, what: "<code>poly_mul</code>: negacyclic multiplication; <code>mat_vec</code> (line 94)" },
        { file: "src/lattice_zk/fast_ring.py", what: "faster multiplication used by default" },
        { file: "src/lattice_zk/params.py", line: 189, what: "production degree N = 256 and modulus q = 2^30 − 35" },
      ]),
      takeaway("R_q = Z_q[X]/(X^256 + 1): polynomials whose high terms wrap around with a minus sign. Vectors and matrices of them (modules) are the building blocks of every lattice scheme in this project."),
    );
  },
};
