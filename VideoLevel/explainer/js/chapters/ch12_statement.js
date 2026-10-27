// Chapter 12: the 274-byte video statement; change one field and the proof fails.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, dataTable, shortHex, select } from "../lib/ui.js";
import * as L from "../lib/lattice.js";
import { sha256, sha3_256, utf8, toHex, fromHex, concat, beUint } from "../lib/hash.js";

// Field order and width as in VideoStatement.to_bytes (video_proof.py).
const FIELDS = [
  ["version", 2, "statement format version (1)"],
  ["relation_id", 32, "which relation: parameters, carrier profile, mode, credential"],
  ["parameter_id", 32, "which lattice parameter set"],
  ["registry_root", 32, "hash of the signed registry the verifier trusts"],
  ["registry_epoch", 8, "registry version number"],
  ["session_challenge", 32, "the verifier's one-use random challenge"],
  ["codec_policy_id", 32, "which codec rules (all-intra, GOP policy)"],
  ["carrier_profile_id", 32, "which carrier rule and chunk size"],
  ["carrier_count", 8, "how many carriers the envelope uses"],
  ["positions_hash", 32, "hash of the exact carrier positions"],
  ["video_commitment", 32, "hash of the canonical video digest"],
];
const STATEMENT_DOMAIN = utf8("zkstego/lattice-zk/video-statement/v1\0");

export default {
  async render(root) {
    root.append(
      ...chapterHeader(12, "The statement: what the proof is about",
        withTerms("A proof on its own only says \"I know r\". The [[statement]] says <em>for what</em>: this video, these carriers, this session, this registry. It is hashed into the Fiat–Shamir challenge, so the proof is valid for exactly one statement.")),
      idea("Idea in one sentence", "Pack every fact the verifier cares about into 274 fixed bytes, feed them into the challenge hash, and any change to the video, carriers or session makes the proof fail."),
      dataTable(["Field", "Bytes", "Meaning"], FIELDS.map(([n, w, m]) => [el("code", {}, n), w, m]), { num: [1] }),
      el("p", { class: "small muted" }, "Total 2 + 8 × 32 + 2 × 8 = 274 bytes. Integers are big-endian. The verifier builds every field itself, from its pins and from the stego video; nothing is taken from the envelope on trust."),
    );

    // Build a sample statement from labelled stand-in digests.
    const digest = (label) => sha256(utf8(label));
    const base = {
      version: beUint(1, 2), relation_id: digest("relation"), parameter_id: fromHex(L.PRODUCTION.parameterIdHex),
      registry_root: digest("registry"), registry_epoch: beUint(3, 8), session_challenge: digest("session-1"),
      codec_policy_id: digest("codec"), carrier_profile_id: digest("profile"), carrier_count: beUint(61304, 8),
      positions_hash: digest("positions"), video_commitment: digest("video"),
    };
    const encode = (s) => concat(...FIELDS.map(([n]) => s[n]));

    const params = L.PRODUCTION;
    const r = L.sampleRandomness(params);
    const commitment = L.commit(params, L.encodePayload(params, utf8("credential")), r);
    let proof = null;
    const out = el("div");
    let changed = "none";
    const mutate = (name) => {
      const s = { ...base };
      if (name !== "none") { const b = s[name].slice(); b[b.length - 1] ^= 1; s[name] = b; }
      return s;
    };
    const draw = () => {
      if (!proof) return;
      const s = mutate(changed);
      const bytes = encode(s);
      const t = performance.now();
      const res = L.verify(params, bytes, commitment, proof);
      const ms = performance.now() - t;
      const sid = sha3_256(concat(STATEMENT_DOMAIN, bytes));
      out.replaceChildren(
        html(`<p class="small">Statement: ${bytes.length} bytes, statement id <span class="mono">${shortHex(toHex(sid), 10)}</span>.</p>`),
        el("div", { class: `callout ${res.valid ? "good" : "bad"}` }, html(`<b>${changed === "none" ? "Unchanged statement" : `Last bit of <code>${changed}</code> flipped`}:</b> ${res.valid ? "proof valid ✓" : "proof rejected ✗"} (${res.reason}, ${ms.toFixed(0)} ms)`)));
    };
    const picker = select([{ value: "none", label: "nothing (original)" }, ...FIELDS.map(([n]) => ({ value: n, label: n }))], changed, (v) => { changed = v; draw(); });
    const status = el("p", { class: "small muted" }, "Proving once with v3…");
    root.append(widget(el("span", {}, "Change one field, verify again ", badge("live")),
      el("div", { class: "controls" }, el("label", {}, "Flip one bit in ", picker)),
      status, out,
      el("p", { class: "small muted" }, "Field values are stand-ins (hashes of labels), but the layout, the v3 proof and the verification are real. Each field is covered by the challenge hash, so every change fails.")));
    setTimeout(() => {
      const p = L.prove(params, encode(base), commitment, r);
      proof = p.proof;
      status.textContent = `Proof made for the original statement (${p.attempts} tries, ${proof.length} bytes). Now pick a field.`;
      draw();
    }, 30);

    root.append(
      html(withTerms(`<h2>Where the fields come from</h2>
      <ul>
        <li><b>From the video</b>: <code>positions_hash</code> and <code>carrier_count</code> come from blind extraction (chapter 3). <code>video_commitment</code> hashes the [[canonical digest]]: the video with every carrier bit set to a fixed value, so it is the same before and after embedding.</li>
        <li><b>From the verifier's pins</b>: relation, parameter, registry root and epoch, codec policy, carrier profile (chapter 13).</li>
        <li><b>From the session</b>: the 32-byte challenge the verifier issued (chapter 14).</li>
      </ul>
      <h2>[[domain separation|Domain separation]]</h2>
      <p>Every hash in the system starts with a fixed label, such as <code>zkstego/lattice-zk/video-statement/v1\\0</code>. A hash made for one purpose can then never be mistaken for a hash made for another. The ids hash canonical bytes, never file names or class names, so moving code does not change them.</p>`)),
      callout("note", withTerms("Re-encoding the video changes the [[positions hash]] and the [[video commitment]], so the proof fails. That is the point of a fragile proof. The separate robust mode (<code>src/robust/</code>) trades this for survival under transcoding.")),
      codeRef([
        { file: "src/lattice_zk/video_proof.py", line: 111, what: "<code>VideoStatement</code> and <code>to_bytes</code>" },
        { file: "src/lattice_zk/video_proof.py", line: 271, what: "<code>build_statement</code>; <code>video_commitment</code> (line 240)" },
        { file: "src/transport/video_canonicalization.py", line: 193, what: "<code>canonical_video_sha256</code>" },
      ]),
      takeaway("The statement is 274 bytes: ids of the relation, parameters, registry, codec and carrier profile, the session challenge, and hashes of the carrier positions and the video. Change any of it and the proof fails."),
    );
  },
};
