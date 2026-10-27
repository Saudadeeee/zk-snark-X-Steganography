// Chapter 15: the full embed and verify chain, step by step, with what each tamper breaks.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, flow, select, dataTable } from "../lib/ui.js";

const EMBED = [
  ["Placeholder", "Build an all-zero envelope of the final length (8,741 B registered, v3)."],
  ["Chunk", "Cut it into ZKBC chunks of 1,250 bytes, each with a 23-byte header."],
  ["Find carriers", "Decode the cover, apply the stable carrier rule, order positions with the sync key."],
  ["Digests", "Hash the carrier positions and the canonical video (carrier bits fixed)."],
  ["Statement", "274 bytes: pins + session challenge + carrier count + both hashes."],
  ["Prove", "Opening proof of the credential for this statement (about 6 tries)."],
  ["Real envelope", "Same length as the placeholder, so the chunk layout cannot move."],
  ["Write bits", "Patch the carrier coefficients in the H.264 bitstream: the stego video."],
];
const VERIFY = [
  ["Check config", "Pins, parameter strength, credential, session source. Wrong: ValueError."],
  ["Extract", "Re-derive the carriers with the sync key and read the chunks back."],
  ["Canonical?", "The chunks must be exactly the canonical chunking of the envelope."],
  ["Rebuild", "Recompute positions hash and canonical digest from the stego video; build the statement."],
  ["Verify proof", "Bound check, w' = B₁z − c·t₁, hash seed comparison."],
  ["Consume", "Session challenge must be live; it is marked used atomically."],
];

// Tamper -> [verify step index that fails, reason string as returned by verify_video_proof]
const TAMPER = {
  none: [-1, "valid=True, reason \"ok\""],
  pin: [0, "ValueError: pins.relation_id is not the relation of (params, profile, credential, holder_id)"],
  toy: [0, "ValueError: parameter set below production strength (allow_toy_parameters not set)"],
  key: [1, "valid=False: \"extraction or envelope rejected: ValueError: …\" (wrong sync key: chunk headers do not parse)"],
  header: [2, "valid=False: \"carrier framing is not the canonical chunking of the envelope\""],
  pixel: [4, "valid=False: \"proof, statement binding, or session challenge rejected\" (canonical digest changed)"],
  proofbit: [4, "valid=False: \"proof, statement binding, or session challenge rejected\""],
  transcode: [1, "valid=False: \"extraction or envelope rejected: …\" (carriers gone after re-encoding)"],
  replay: [5, "valid=False: \"proof, statement binding, or session challenge rejected\" (challenge already consumed)"],
  other: [4, "valid=False: \"proof, statement binding, or session challenge rejected\" (proof made for another credential)"],
};
const TAMPER_LABEL = {
  none: "Nothing: honest video", pin: "Verifier pinned the wrong relation", toy: "Verifier configured toy parameters",
  key: "Verifier uses the wrong sync key", header: "Attacker rewrites a chunk header", pixel: "Attacker edits pixels in a frame",
  proofbit: "Attacker flips one proof bit in the video", transcode: "Video re-encoded (e.g. uploaded to a platform)",
  replay: "Same video shown a second time", other: "Proof copied from another holder's video",
};

export default {
  async render(root) {
    root.append(
      ...chapterHeader(15, "Embed and verify, end to end",
        withTerms("This chapter joins the pieces. Embedding needs the carrier positions inside the statement, but the positions depend on the envelope length. The [[placeholder envelope]] breaks that loop.")),
      idea("Idea in one sentence", "Fix the layout with a dummy envelope of the right length, prove over that layout, then write the real envelope into exactly the same places; the verifier redoes every step from the stego video alone."),
    );

    let current = 0;
    const detail = el("div", { class: "card" });
    const embedFlow = el("div");
    const drawEmbed = () => {
      embedFlow.replaceChildren(flow(EMBED.map(([t], i) => ({ title: `${i + 1}. ${t}`, state: i === current ? "on" : i < current ? "pass" : "", onclick: () => { current = i; drawEmbed(); } }))));
      detail.replaceChildren(html(`<b>${current + 1}. ${EMBED[current][0]}</b><p class="small">${EMBED[current][1]}</p>`));
    };
    root.append(widget(el("span", {}, "Embed, step by step ", badge("model")), embedFlow, detail,
      el("div", { class: "controls" },
        el("button", { class: "btn", type: "button", onclick: () => { current = Math.max(0, current - 1); drawEmbed(); } }, "Back"),
        el("button", { class: "btn primary", type: "button", onclick: () => { current = Math.min(EMBED.length - 1, current + 1); drawEmbed(); } }, "Next"))));
    drawEmbed();

    let tamper = "none";
    const verifyFlow = el("div");
    const reason = el("div");
    const drawVerify = () => {
      const [fail, msg] = TAMPER[tamper];
      verifyFlow.replaceChildren(flow(VERIFY.map(([t, text], i) => ({
        title: `${i + 1}. ${t}`, text: `<span class="small">${text}</span>`,
        state: fail === -1 || i < fail ? "pass" : i === fail ? "fail" : "",
      }))));
      const isConfig = msg.startsWith("ValueError");
      reason.replaceChildren(el("div", { class: `callout ${fail === -1 ? "good" : isConfig ? "warn" : "bad"}` },
        html(`<b>Result:</b> <span class="mono small">${msg}</span>${isConfig ? "<br><span class=\"small\">Raised before the video is read: the verifier is misconfigured, not the video.</span>" : ""}`)));
    };
    root.append(widget(el("span", {}, "Verify: what each attack breaks ", badge("model")),
      el("div", { class: "controls" }, el("label", {}, "Scenario ", select(Object.keys(TAMPER).map((k) => ({ value: k, label: TAMPER_LABEL[k] })), tamper, (v) => { tamper = v; drawVerify(); }))),
      verifyFlow, reason,
      el("p", { class: "small muted" }, "Reason strings are copied from verify_video_proof. The end-to-end benchmark runs the replay and one-bit tamper cases on real video (chapter 16).")));
    drawVerify();

    root.append(
      html(withTerms(`<h2>Two kinds of failure</h2>
      <p>The verifier keeps a strict split, so that operators can tell "my setup is wrong" from "this video is bad":</p>`)),
      dataTable(["Cause", "Result", "Examples"], [
        ["Verifier [[misconfiguration]]", el("code", {}, "raise ValueError"), "pins for another relation, in-band pins with a registered profile, toy parameters, both or neither session source"],
        ["Anything in the video", el("code", {}, "valid=False, reason"), "wrong carriers, bad chunk framing, edited frames, bad proof, replayed or expired session"],
      ].map((r) => r.map((c) => (typeof c === "string" ? html(withTerms(c)) : c)))),
      callout("note", withTerms("Why check that chunks are <em>canonical</em>: a chunk header has a few free fields. Without the check, an attacker could change those carrier bits while the envelope, and so the proof, stayed the same. The check makes the carrier bits a unique function of the envelope.")),
      codeRef([
        { file: "src/lattice_zk/video_pipeline.py", line: 398, what: "<code>embed_video_proof</code>: placeholder, context, statement, envelope, embed" },
        { file: "src/lattice_zk/video_pipeline.py", line: 515, what: "<code>verify_video_proof</code>; configuration checks in <code>_require_verifier_configuration</code> (line 479)" },
        { file: "src/lattice_zk/video_proof.py", line: 354, what: "<code>placeholder_envelope</code>" },
        { file: "docs/handoff/02_kien_truc.md", what: "full call chain (Vietnamese)" },
      ]),
      takeaway("Embed: placeholder, carriers, digests, statement, proof, real envelope, write. Verify redoes everything from the stego video and accepts only if the chunks are canonical, the proof checks, and the session is fresh."),
    );
  },
};
