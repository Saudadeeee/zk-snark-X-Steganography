// Chapter 9: the BDLOP commitment, live: commit, hiding (fresh r), binding, transparent key.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, stat, fmtInt, shortHex } from "../lib/ui.js";
import * as L from "../lib/lattice.js";
import { sha256, utf8, toHex } from "../lib/hash.js";

export default {
  async render(root) {
    root.append(
      ...chapterHeader(9, "The BDLOP commitment",
        withTerms("A [[commitment]] is a sealed envelope for a value. [[bdlop|BDLOP]] (Baum, Damgård, Lyubashevsky, Oechsner, Peikert, 2018) builds one from lattices. In this project the holder's credential is a BDLOP commitment, and the proof shows that the holder can open it.")),
      idea("Idea in one sentence", "Multiply a short secret vector r by a public random matrix, and add the message on top: the result looks random (hiding), and no one can find a second short r that gives the same result (binding)."),
      html(withTerms(`<h2>The formula</h2>
      <p>Public key (from a hash, chapter 6): a matrix B<sub>1</sub> = [I | B<sub>1</sub>'] and a row b<sub>2</sub> = [0 | 1 | b<sub>2</sub>'] of ring elements.<br>
      Secret: the message m (a polynomial) and the [[randomness]] r, a vector of 15 polynomials whose coefficients are only −1, 0 or +1.</p>
      <p class="mono" style="font-size:1.05rem">t<sub>1</sub> = B<sub>1</sub>·r &nbsp;&nbsp;&nbsp; t<sub>2</sub> = ⟨b<sub>2</sub>, r⟩ + m</p>
      <ul>
        <li><b>[[hiding|Hiding]]</b>: (t<sub>1</sub>, t<sub>2</sub>) looks like random noise. Telling it apart from random would solve [[mlwe|Module-LWE]].</li>
        <li><b>[[binding|Binding]]</b>: t<sub>1</sub> fixes r. Two short r with the same t<sub>1</sub> give a short solution to [[msis|Module-SIS]].</li>
      </ul>`)),
    );

    let params = L.PARAMS.toy;
    let text = "camera-42 credential";
    let r = L.sampleRandomness(params);
    const out = el("div");
    const draw = () => {
      const t0 = performance.now();
      const payload = utf8(text).slice(0, params.maxPayloadBytes);
      const m = L.encodePayload(params, payload);
      const c = L.commit(params, m, r);
      const bytes = L.commitmentToBytes(params, c);
      const ms = performance.now() - t0;
      const rSample = Array.from(r[0].slice(0, 24)).map((v) => (v > 0 ? "+1" : v < 0 ? "−1" : " 0")).join(" ");
      out.replaceChildren(
        el("div", { class: "grid3" },
          stat("Commitment size", `${fmtInt(bytes.length)} B`, `${params.msisRank + 1} ring elements × ${params.degree} coefficients × ${params.modulusBits} bits`),
          stat("Randomness r", `${params.width} × ${params.degree}`, "coefficients in {−1, 0, +1}"),
          stat("Time", `${ms.toFixed(1)} ms`, "in your browser")),
        html(`<p class="small">r<sub>0</sub>, first 24 coefficients: <span class="mono">${rSample} …</span></p>
          <p class="small">t<sub>2</sub>, first 6 coefficients: <span class="mono">${Array.from(c.t2.slice(0, 6)).join(", ")} …</span></p>
          <p class="small">SHA-256(commitment) = <span class="mono">${shortHex(toHex(sha256(bytes)), 12)}</span></p>`));
    };
    const input = el("input", { type: "text", value: text, size: 30, oninput: () => { text = input.value; draw(); } });
    root.append(widget(el("span", {}, "Commit in your browser ", badge("live")),
      el("div", { class: "controls" },
        buttons([{ value: "toy", label: "Toy (N = 64)" }, { value: "v3", label: "Production v3 (N = 256)" }], "toy", (v) => { params = L.PARAMS[v]; r = L.sampleRandomness(params); draw(); }),
        el("label", {}, "Message ", input),
        el("button", { class: "btn primary", type: "button", onclick: () => { r = L.sampleRandomness(params); draw(); } }, "New randomness r")),
      out,
      el("p", { class: "small muted" }, "Same message, new r: a completely different commitment. That is hiding. Change one letter with the same r: t₂ changes, t₁ does not (t₁ depends only on r).")));
    draw();

    const v3 = L.PRODUCTION;
    root.append(
      html(withTerms(`<h2>No trusted setup</h2>
      <p>The key B<sub>1</sub>, b<sub>2</sub> is expanded with SHAKE-256 from the [[parameter id]], a hash of the public parameter values. Anyone can recompute it and nobody ever knew a trapdoor. This is a [[transparent setup]]. Groth16, in contrast, needs a ceremony whose secret must be destroyed (chapter 18).</p>
      <p>Production parameter id: <span class="mono">${shortHex(v3.parameterIdHex, 12)}</span>; SHA-256 of the expanded key: <span class="mono">${shortHex(toHex(L.keyDigest(v3)), 12)}</span> (same as <code>kat_v3.json</code>).</p>
      <h2>What the message is</h2>
      <p>In registered mode the commitment is the holder's credential: the message is an identifier, and only the holder knows r. The issuer lists the commitment in the registry. The holder never shows r; it proves it knows r (chapter 10). In in-band mode the envelope carries a fresh commitment together with the proof.</p>`)),
      callout("note", withTerms("The message slot holds up to 766 bytes in v3 (3 bytes per coefficient, minus a 2-byte length). The basic opening proof says nothing about what the message is; an optional range proof and <code>disclose</code> command can show parts of it.")),
      codeRef([
        { file: "src/lattice_zk/bdlop.py", line: 141, what: "<code>derive_key</code>: B₁' and b₂' from SHAKE-256(domain ‖ parameter id)" },
        { file: "src/lattice_zk/bdlop.py", line: 155, what: "<code>sample_randomness</code>: ternary r from 32 bytes of OS entropy" },
        { file: "src/lattice_zk/bdlop.py", line: 164, what: "<code>commit</code>; <code>verify_opening</code> (line 173)" },
        { file: "src/lattice_zk/codec.py", line: 36, what: "<code>encode_payload</code>: bytes to message polynomial" },
        { file: "explainer/js/lib/lattice.js", what: "the browser port used above" },
      ]),
      takeaway("BDLOP: t₁ = B₁·r, t₂ = ⟨b₂, r⟩ + m with a short ternary r. Hiding rests on Module-LWE, binding on Module-SIS, and the key comes from a hash, so there is no trusted setup."),
    );
  },
};
