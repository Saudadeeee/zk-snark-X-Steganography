// Chapter 13: signed relation registry, envelope layouts (ZKLB/ZKLR), verifier pins.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, dataTable, bar, fmtInt } from "../lib/ui.js";
import * as L from "../lib/lattice.js";
import data from "../../data/results.js";

export default {
  async render(root) {
    const v3 = L.PRODUCTION;
    root.append(
      ...chapterHeader(13, "Registry and envelopes",
        withTerms("The verifier must know <em>which</em> proof to accept: which relation, which parameters, which credential. An issuer publishes that list as a [[registry]] signed with [[ml-dsa|ML-DSA-65]], a post-quantum signature. The proof travels inside the video as an [[envelope]].")),
      idea("Idea in one sentence", "The issuer signs a short list of allowed relations; the verifier pins one entry from it, and only proofs for that exact entry pass."),
      html(withTerms(`<h2>The signed registry</h2>
      <p>Each record describes one relation: the proof suite, the hash of the parameter set, the verifier key hash and the policy hash. Its [[relation id]] is SHA-256 of a domain label and the record as canonical JSON (sorted keys, no spaces). The registry adds an [[epoch]] number and the signer's id, and the issuer signs it all.</p>
      <p>The verifier turns a registry it trusts into [[verifier pins]]: relation id, parameter id, registry root, epoch, codec policy and carrier profile. Pins are fixed before the video is opened. A wrong pin is a configuration error (an exception), not a bad video.</p>`)),
    );

    const ml = data.ml_dsa;
    root.append(el("div", { class: "grid3" },
      el("div", { class: "card", style: { margin: 0 } }, html(`<h3>ML-DSA-65</h3><p class="small">FIPS 204, the NIST lattice signature (was Dilithium).<br>Signature ${fmtInt(ml.ml_dsa_65.signature_bytes)} B, public key ${fmtInt(ml.ml_dsa_65.public_key_bytes)} B.<br>Sign ${ml.ml_dsa_65.sign.median_ms.toFixed(1)} ms, verify ${ml.ml_dsa_65.verify.median_ms.toFixed(2)} ms (median).</p>`)),
      el("div", { class: "card", style: { margin: 0 } }, html("<h3>Who signs what</h3><p class=\"small\">The registry, the credentials and the offline epoch beacons are signed. The video proof itself is <b>not</b> a signature: it is a zero-knowledge proof.</p>")),
      el("div", { class: "card", style: { margin: 0 } }, html("<h3>Why sign at all</h3><p class=\"small\">Without the signature anyone could add a relation with their own parameters, for example a toy set with a tiny challenge space, and have it accepted.</p>"))));

    // ------------------------------------------- envelope layouts
    const layouts = {
      registered: [["magic \"ZKLR\"", 4], ["version", 1], ["parameter id", 32], ["session challenge", 32], ["proof π", v3.proofBytes]],
      inband: [["magic \"ZKLB\"", 4], ["version", 1], ["parameter id", 32], ["session challenge", 32], ["commitment t", v3.commitmentBytes], ["proof π", v3.proofBytes]],
    };
    let mode = "registered";
    const out = el("div");
    const draw = () => {
      const parts = layouts[mode];
      const total = parts.reduce((a, [, n]) => a + n, 0);
      out.replaceChildren(
        ...parts.map(([name, n]) => el("div", {}, el("div", { class: "small" }, `${name}: ${fmtInt(n)} B`), bar(n / total, { label: `${((n / total) * 100).toFixed(1)} %` }))),
        html(`<p class="small"><b>Total ${fmtInt(total)} bytes</b> = ${Math.ceil(total / 1250)} chunks of up to 1,250 bytes, each with a 23-byte ZKBC header (chapter 3).</p>`));
    };
    root.append(widget(el("span", {}, "Envelope layout, production v3 ", badge("live")),
      buttons([{ value: "registered", label: "Registered (ZKLR)" }, { value: "inband", label: "In-band (ZKLB)" }], mode, (v) => { mode = v; draw(); }),
      out));
    draw();

    root.append(
      dataTable(["Mode", "Where the commitment is", "Who can produce a valid video", "v3 envelope"], [
        [el("b", {}, "Registered"), "in the registry (the holder's credential)", "only the holder of r for that credential", "8,741 B"],
        [el("b", {}, "In-band"), "in the envelope, fresh each time", "anyone with a valid session; proves the video is bound, not who made it", "16,421 B"],
      ]),
      callout("note", withTerms("In-band mode proves that the proof is tied to this video and session, but the commitment is new each time, so it says nothing about identity unless a [[credential]] is linked separately (the <code>linkage</code> and <code>equality_proof</code> modules). Registered mode is the one that answers \"was this made by an authorised holder?\".")),
      codeRef([
        { file: "src/registry/zkp_registry.py", line: 57, what: "<code>RelationRecord</code> and <code>relation_id</code>; <code>SignedZkpRelationRegistry</code> (line 105)" },
        { file: "src/lattice_zk/video_pipeline.py", line: 297, what: "<code>pins_from_registry</code>; <code>relation_id</code> (line 288)" },
        { file: "src/lattice_zk/video_proof.py", line: 289, what: "<code>encode_envelope</code>; <code>create_registered_envelope</code> (line 440)" },
        { file: "src/registry/lattice_pq.py", line: 357, what: "ML-DSA-65 <code>sign</code> / <code>verify</code> (line 365)" },
      ]),
      takeaway("An ML-DSA-signed registry lists allowed relations; the verifier pins one. The envelope is 8,741 bytes (registered: proof only) or 16,421 bytes (in-band: commitment plus proof) in v3."),
    );
  },
};
