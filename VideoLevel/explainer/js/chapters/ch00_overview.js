// Chapter 0: the whole system in one page, with a clickable pipeline and the headline numbers.

import {
  el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, flow, stat, fmtInt,
} from "../lib/ui.js";
import data from "../../data/results.js";
import * as L from "../lib/lattice.js";

// One box per pipeline step; `n` is the chapter that explains it.
const EMBED = [
  { title: "Cover video", n: 1, text: "A normal H.264 file.",
    more: "The input is an ordinary [[h.264|H.264]] file, for example encoded by ffmpeg/libx264. Every frame is an [[idr|IDR frame]] by default. Nothing secret happens here." },
  { title: "Find carriers", n: 2, text: "One hiding spot per 4x4 block.",
    more: "The parser walks every [[4x4 block]] of luma and picks at most one [[carrier]]: a coefficient whose lowest bit can change without breaking the file, and that the verifier can find again in the stego video." },
  { title: "Keyed order + chunks", n: 3, text: "Sync key shuffles carriers; data is cut into chunks.",
    more: "The [[sync key]] puts the carriers in a secret [[keyed order]]. The data is cut into [[chunk|ZKBC chunks]], one per segment of 100 frames. A [[placeholder envelope]] of the right length fixes the layout first." },
  { title: "Statement", n: 12, text: "274 public bytes: video, carriers, session, registry.",
    more: "The [[statement]] names the relation, the [[parameter set]], the [[registry]], the verifier's [[session challenge]], the [[positions hash]] and the [[video commitment]]. The proof will be bound to exactly these bytes." },
  { title: "Lattice proof", n: 10, text: "BDLOP opening proof, ~8.7 kB.",
    more: "The holder proves in zero knowledge that it knows the opening of a [[bdlop|BDLOP]] [[commitment]] (its credential). The proof is a Fiat–Shamir [[opening proof]] that rests on lattice problems (chapters 5–11)." },
  { title: "Write bits", n: 15, text: "Envelope bits go into the carriers.",
    more: "The real [[envelope]] has exactly the placeholder's length, so the layout does not move. Its bits are written into the carriers; the file is patched in place, never re-encoded." },
];
const VERIFY = [
  { title: "Extract", n: 3, text: "Same key, same order, read bits.",
    more: "The [[verifier]] finds the same carriers in the stego video, sorts them with the same sync key and reads the chunks. It needs no cover and no [[sidecar]]." },
  { title: "Recompute", n: 12, text: "Digest, positions hash, statement.",
    more: "It recomputes the [[canonical digest]] and the [[positions hash]] from the stego video it holds, and builds the statement itself from its own pinned values." },
  { title: "Verify proof", n: 10, text: "Lattice check, ~45 ms.",
    more: "It checks the opening proof against that statement. One changed pixel outside the carriers changes the digest, so the statement differs and the proof fails." },
  { title: "Consume session", n: 14, text: "Each challenge works once.",
    more: "Last, it marks the session challenge as used. A second submission of the same video is a [[replay]] and is rejected." },
];

export default {
  async render(root, { go }) {
    const v3 = L.PRODUCTION;
    root.append(
      ...chapterHeader(0, "The big picture",
        withTerms("A holder hides a [[zkp|zero-knowledge proof]] inside an [[h.264|H.264]] video. The proof is built from [[lattice|lattices]], so it is believed to resist [[quantum computer|quantum computers]]. A verifier checks it <em>from the video alone</em>: no original video and no side file.")),
      idea("Idea in one sentence",
        "Change the lowest bit of a few thousand compressed-video numbers so that they spell out a post-quantum proof, tied to this exact video and to a one-time question from the verifier."),
      html(withTerms(`<h2>What the system does, in plain words</h2>
      <ul>
        <li><b>Hidden, not attached.</b> The proof is written into the compressed picture data, not into metadata. This is [[steganography]]: the video still plays and looks the same.</li>
        <li><b>Proven, not claimed.</b> The hidden bytes are a zero-knowledge proof. It says: <em>the holder of a registered credential vouches for this exact video, for this verifier, now</em>. It reveals nothing else.</li>
        <li><b>Post-quantum.</b> The proof and the registry signature use lattice problems (Module-SIS, Module-LWE). No known quantum algorithm breaks them. The earlier version of this project used [[groth16|Groth16]], which [[shor|Shor's algorithm]] would break.</li>
        <li><b>Bound.</b> Edit one pixel, move the proof into another video, or send it twice, and verification fails.</li>
      </ul>`)),
    );

    const panel = el("div");
    const rows = el("div");
    let selected = { list: EMBED, i: 0 };
    const draw = () => {
      const mk = (list) => flow(list.map((s, i) => ({
        title: s.title, text: `${s.text}<br><span class="small muted">chapter ${s.n}</span>`,
        state: selected.list === list && selected.i === i ? "on" : "",
        onclick: () => { selected = { list, i }; draw(); },
      })));
      rows.replaceChildren(
        el("div", { class: "small muted" }, "Holder (embed)"), mk(EMBED),
        el("div", { class: "small muted", style: { marginTop: "6px" } }, "Verifier (stego video + sync key + issuer public key + its own session)"), mk(VERIFY));
      const s = selected.list[selected.i];
      panel.replaceChildren(el("div", { class: "callout note" },
        el("b", {}, s.title), html(`<p>${withTerms(s.more)}</p>`),
        el("button", { class: "btn primary", type: "button", onclick: () => go(s.n) }, `Open chapter ${s.n} →`)));
    };
    draw();
    root.append(widget("The whole pipeline (click a box)", rows, panel));

    const c = data.crypto_v3;
    root.append(
      html(`<h2>The production setting in numbers</h2>`),
      widget(el("span", {}, `Parameter set ${v3.name} `, badge("real")),
        el("div", { class: "grid3" },
          stat("Commitment", `${fmtInt(c.sizes_bytes.commitment)} B`, "the holder's credential"),
          stat("Opening proof", `${fmtInt(c.sizes_bytes.opening_proof)} B`, "what goes into the video in registered mode (+69 B header)"),
          stat("In-band envelope", `${fmtInt(c.sizes_bytes.in_band_envelope)} B`, "commitment + proof + header"),
          stat("Prove (median)", `${c.timings_ms.prove.median.toFixed(0)} ms`, `about ${c.mean_attempts.prove} tries (rejection sampling)`),
          stat("Verify (median)", `${c.timings_ms.verify.median.toFixed(0)} ms`, "pure Python, one thread"),
          stat("Groth16 proof, for scale", `${data.groth16.proof_size_bytes} B`, "small, but not post-quantum")),
        callout("warn", withTerms(`<b>Big, not tiny.</b> A lattice proof is about 60 times larger than a Groth16 proof. That is the price of post-quantum security without a [[trusted setup]]. A 100-frame CIF clip offers 10–550 kbit of carriers, so the proof still fits (chapter 2).`))),
    );

    const card = (title, body) => el("div", { class: "card", style: { margin: 0 } }, el("h3", {}, title), html(withTerms(body)));
    root.append(
      html("<h2>Who is involved</h2>"),
      el("div", { class: "grid3" },
        card("Issuer", "<p>Publishes a [[registry]] of allowed relations and credentials, signed with [[ml-dsa|ML-DSA-65]]. Anyone can check the signature with the issuer's public key.</p>"),
        card("Holder", "<p>Knows the secret opening of its credential (a BDLOP commitment). Embeds the proof into its video. Never reveals the secret.</p>"),
        card("Verifier", "<p>Issues a fresh [[session challenge]], receives the stego video, extracts and checks the proof. Learns <em>that</em> the credential holder made it, nothing more.</p>")),
    );

    root.append(
      el("div", { class: "card" },
        el("h3", {}, "How to read this site"),
        html(withTerms(`<ul>
          <li><b>Part I</b> (1–3): how a video becomes bits, and where the hidden bits go. <b>Part II</b> (4–7): why post-quantum, and what a lattice is. <b>Part III</b> (8–11): the zero-knowledge proof itself. <b>Part IV</b> (12–15): how the proof is tied to the video. <b>Part V</b> (16–19): results, limits, the Groth16 comparison and further reading.</li>
          <li>Every widget says where its numbers come from:</li>
        </ul>`)),
        el("ul", { style: { listStyle: "none", paddingLeft: "1.4em" } },
          el("li", {}, badge("real"), " measured by the project's Python benchmarks on real video (benchmark/results/q2)."),
          el("li", {}, badge("live"), " real lattice cryptography running in your browser. The code reproduces the Python known-answer tests byte for byte."),
          el("li", {}, badge("model"), " toy numbers that show the idea; not the real sizes.")),
        html(withTerms(`<ul>
          <li>Dotted words, like [[lattice]] or [[mlwe|Module-LWE]], show a short definition on hover; click to open the glossary.</li>
          <li><span class="kbd">←</span> and <span class="kbd">→</span> move between chapters. Each chapter ends with "Where this lives in the code" and a takeaway.</li>
        </ul>`))),
      codeRef([
        { file: "src/lattice_zk/video_pipeline.py", line: 398, what: "<code>embed_video_proof</code>: the holder side, top to bottom" },
        { file: "src/lattice_zk/video_pipeline.py", line: 515, what: "<code>verify_video_proof</code>: the verifier side" },
        { file: "src/lattice_zk/opening_proof.py", what: "the lattice zero-knowledge proof" },
        { file: "src/lattice_zk/cli.py", what: "command line: issuer-keygen, credential-new, registry-sign, session-issue, embed, verify" },
        { file: "docs/LATTICE_ZK_BDLOP_SPEC.md", what: "the authoritative protocol specification" },
      ]),
      takeaway("A lattice-based zero-knowledge proof is hidden in the carriers of an H.264 file. It is bound to the video content, the carrier positions, a signed registry and a one-use verifier challenge, and it is checked from the stego video alone."),
    );
  },
};
