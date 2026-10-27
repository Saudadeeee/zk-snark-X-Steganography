// Chapter 4: why post-quantum: Shor, Grover, which primitives fall, NIST standards.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, dataTable, slider } from "../lib/ui.js";

export default {
  async render(root) {
    root.append(
      ...chapterHeader(4, "Why post-quantum",
        withTerms("Most proofs and signatures in use today rest on two problems: factoring and discrete logarithms. A large [[quantum computer]] would solve both quickly with [[shor|Shor's algorithm]]. [[pqc|Post-quantum cryptography]] uses problems that quantum computers are not known to solve.")),
      idea("Idea in one sentence", "A provenance proof should outlive the video it protects; if it rests on elliptic curves, a future quantum computer can forge it."),
      html(withTerms(`<h2>Two quantum algorithms, two different effects</h2>
      <ul>
        <li><b>[[shor|Shor]] (1994)</b> factors numbers and solves discrete logarithms in polynomial time. That <em>breaks</em> RSA, ECDSA, Ed25519 and pairing-based proofs such as [[groth16|Groth16]] completely: no key size helps.</li>
        <li><b>[[grover|Grover]] (1996)</b> speeds up brute-force search by a square root. A 256-bit hash still gives about 128 bits of security. Symmetric crypto survives with bigger sizes.</li>
      </ul>
      <p>No quantum computer today can run Shor at a useful size. But a forged provenance proof in 15 years is still a forged proof about today's video. This is the [[harvest now|"harvest now"]] argument: long-lived evidence should move first.</p>`)),
    );

    const rows = [
      ["RSA, ECDSA, Ed25519 signatures", "factoring / discrete log", "broken (Shor)", "no"],
      ["Groth16 zk-SNARK (BN254 pairings)", "discrete log on curves", "broken (Shor)", "no"],
      ["SHA-256, SHA3-256 hashes", "pre-image search", "Grover: 256 → ~128 bits", "yes"],
      ["AES-256", "key search", "Grover: 256 → ~128 bits", "yes"],
      ["ML-DSA (FIPS 204), signature of the registry", "Module-LWE / Module-SIS", "no known quantum attack", "yes"],
      ["BDLOP commitment + opening proof (this project)", "Module-LWE / Module-SIS", "no known quantum attack", "yes"],
    ];
    root.append(widget(el("span", {}, "What a quantum computer breaks ", badge("model")),
      dataTable(["Primitive", "Rests on", "Quantum effect", "Used safely here"], rows, { hl: (r) => r[3] === "no" })));

    let bits = 256;
    const out = el("p", { class: "small" });
    const draw = () => { out.innerHTML = `A ${bits}-bit hash: classical brute force ~2<sup>${bits}</sup>, Grover ~2<sup>${bits / 2}</sup>. ${bits / 2 >= 128 ? "Still ≥ 128-bit." : "<b>Below 128 bits.</b>"}`; };
    root.append(widget(el("span", {}, "Grover halves the exponent ", badge("model")),
      slider({ label: "Hash output bits ", min: 128, max: 512, step: 32, value: bits, onInput: (v) => { bits = v; draw(); } }), out));
    draw();

    root.append(
      html(withTerms(`<h2>The standards</h2>
      <p>In August 2024 NIST published the first post-quantum standards:</p>
      <ul>
        <li><b>FIPS 203, [[ml-kem|ML-KEM]]</b> (Kyber): key exchange, from Module-LWE.</li>
        <li><b>FIPS 204, [[ml-dsa|ML-DSA]]</b> (Dilithium): signatures, from Module-LWE and Module-SIS. This project signs its registry and epoch beacons with <b>ML-DSA-65</b>.</li>
        <li><b>FIPS 205, SLH-DSA</b> (SPHINCS+): signatures from hashes only.</li>
      </ul>
      <p>Two of three are lattice schemes. There is <em>no</em> NIST standard for zero-knowledge proofs. The opening proof of this project is research code that uses the same lattice family and the same design idea as Dilithium ("Fiat–Shamir with aborts", chapter 10).</p>`)),
      callout("warn", withTerms("\"Post-quantum\" here means: built only from problems with no known quantum attack, and hashes. The security proof of Fiat–Shamir is classical (random oracle model). A full quantum proof ([[qrom|QROM]]) exists for similar schemes, but was not done for this exact protocol. The project calls it \"plausibly post-quantum\".")),
      codeRef([
        { file: "src/registry/lattice_pq.py", line: 357, what: "<code>LatticeSigner</code>: ML-DSA-65 sign and verify (line 365)" },
        { file: "src/lattice_zk/", what: "the lattice proof itself (no pairings, no elliptic curves)" },
        { file: "src/legacy/", what: "the earlier Groth16 + ML-DSA sidecar system, kept for comparison only" },
      ]),
      takeaway("Shor breaks every elliptic-curve and pairing proof, including Groth16. This project replaces them with lattice constructions from the same family as the new NIST standards, plus SHA-3 and SHA-256."),
    );
  },
};
