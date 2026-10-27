// Chapter 3: keyed carrier order (live SHA-256, same domain as core/carrier_order.py),
// ZKBC chunk framing, placeholder envelope and canonical chunking.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, slider, buttons, fmtInt } from "../lib/ui.js";
import { sha256, utf8, concat, beUint, toHex } from "../lib/hash.js";

const KEY_DOMAIN = utf8("zkstego/carrier-order/sps-geometry-low-drift-v1\0");
const CHUNK_HEADER = 23;
const CHUNK_BYTES = 1250;

// struct ">qqq" for small non-negative values.
const q64 = (v) => beUint(v, 8);

export default {
  async render(root) {
    root.append(
      ...chapterHeader(3, "Blind sync and chunks",
        withTerms("The verifier has only the stego video. It must find the same carriers, in the same order, and know where the data starts and ends. This is [[blind extraction]].")),
      idea("Idea in one sentence", "Sort carriers by a keyed hash so holder and verifier agree on the order, and wrap the data in self-checking chunks so a wrong key or a damaged video is noticed at once."),
      html(withTerms(`<h2>Step 1: the same carriers</h2>
      <p>Chapter 2's rule is stable: the stego block gives the same carrier as the cover block. So the verifier gets the same <em>set</em> of positions <code>(macroblock, block, coefficient)</code>.</p>
      <h2>Step 2: the same order, kept secret</h2>
      <p>Each position gets a sort key <code>SHA-256(domain ‖ len ‖ sync key ‖ position)</code>. With the [[sync key]] both sides compute the same [[keyed order]]. Without it the order looks random, and an outsider does not know which carrier holds which bit.</p>
      <p>Two details: the bottom 2/9 of each picture's macroblock rows come first (changes there spread least into later prediction), and slots of different pictures are interleaved, so the data is spread over the whole video.</p>`)),
    );

    // ------------------------------------------------ keyed-order widget
    let keyText = "demo sync key";
    const positions = [];
    for (let mb = 0; mb < 9; mb++) positions.push([mb * 37 % 396, mb % 16, 1 + (mb * 5) % 15]);
    const list = el("ol", { class: "mono small" });
    const draw = () => {
      const secret = utf8(keyText);
      const prefix = concat(KEY_DOMAIN, beUint(secret.length, 4), secret);
      const ranked = positions.map((p) => ({ p, h: toHex(sha256(prefix, q64(p[0]), q64(p[1]), q64(p[2]))) }))
        .sort((a, b) => (a.h < b.h ? -1 : 1));
      list.replaceChildren(...ranked.map(({ p, h }) => el("li", {}, `mb ${String(p[0]).padStart(3)} blk ${String(p[1]).padStart(2)} coef ${String(p[2]).padStart(2)}   key ${h.slice(0, 16)}…`)));
    };
    const input = el("input", { type: "text", value: keyText, oninput: () => { keyText = input.value || " "; draw(); } });
    root.append(widget(el("span", {}, "Keyed order of 9 carriers ", badge("live")),
      el("div", { class: "controls" }, el("label", {}, "Sync key ", input)),
      list,
      el("p", { class: "small muted" }, "Real SHA-256 with the domain string of core/carrier_order.py. Change one letter of the key: the order changes completely. (The real key is 32 random bytes; the row-priority rule is left out here.)")));
    draw();

    root.append(html(withTerms(`<h2>Step 3: chunks</h2>
      <p>The [[envelope]] (chapter 13) is cut into pieces of 1,250 B. Each piece gets a 23-byte header and goes into one segment of 100 frames. The header holds the magic <code>ZKBC</code>, version, index, count, total size, chunk size and two CRC-32 checksums. A wrong key yields random bits, the magic does not match, and extraction stops.</p>`)));

    let envelope = 8741;
    const out = el("div", { class: "grid3" });
    const drawChunks = () => {
      const count = Math.ceil(envelope / CHUNK_BYTES);
      const bits = (envelope + count * CHUNK_HEADER) * 8;
      out.replaceChildren(
        el("div", { class: "stat" }, el("div", { class: "label" }, "Chunks"), el("div", { class: "value" }, count), el("div", { class: "small muted" }, `${count} segments × 100 frames needed`)),
        el("div", { class: "stat" }, el("div", { class: "label" }, "Header overhead"), el("div", { class: "value" }, `${count * CHUNK_HEADER} B`), el("div", { class: "small muted" }, "23 B per chunk")),
        el("div", { class: "stat" }, el("div", { class: "label" }, "Carriers filled"), el("div", { class: "value" }, fmtInt(bits)), el("div", { class: "small muted" }, "one bit per carrier")));
    };
    const sizes = buttons([
      { value: 8741, label: "registered v3 (8,741 B)" }, { value: 16421, label: "in-band v3 (16,421 B)" }, { value: 7589, label: "registered v1 (7,589 B)" },
    ], envelope, (v) => { envelope = v; drawChunks(); });
    root.append(widget(el("span", {}, "How an envelope is chunked ", badge("model")), el("div", { class: "controls" }, sizes), out));
    drawChunks();

    root.append(
      html(withTerms(`<h2>Two rules that close loopholes</h2>
      <p><b>[[placeholder envelope|Placeholder first]].</b> The statement must name the carrier positions, but the proof is made <em>from</em> the statement. To break the circle, embedding first lays out an all-zero envelope of the exact final length. This fixes chunks and positions. Then the statement and the real proof are made, and the real envelope must have the same chunk lengths, or embedding stops with an error.</p>
      <p><b>[[canonical chunking|Canonical chunking]].</b> The verifier re-chunks the extracted envelope itself and requires the hidden chunks to be <em>exactly</em> that. Any other framing of the same bytes is rejected: <code>"carrier framing is not the canonical chunking of the envelope"</code>. So there is only one valid way to carry a given proof.</p>`)),
      callout("warn", withTerms("The sync key hides <em>where</em> the bits are. It is not what makes the proof valid: the proof is checked by the lattice cryptography in Part III. A verifier must have the sync key to find the proof, so treat it as shared, not as a strong secret.")),
      codeRef([
        { file: "src/core/carrier_order.py", line: 113, what: "<code>order_carriers</code>: row priority, keyed hash, round-robin interleave" },
        { file: "src/transport/blind_payload_chunks.py", line: 12, what: "<code>CHUNK_HEADER</code> (ZKBC v1, 23 B) and <code>pack_payload_chunks</code> (line 47)" },
        { file: "src/transport/adaptive_chunks.py", what: "ZKBC v2: chunk sizes that follow the capacity of each segment" },
        { file: "src/lattice_zk/video_proof.py", line: 354, what: "<code>placeholder_envelope</code>" },
        { file: "src/transport/blind_sync.py", what: "blind sync: fixed, streaming and adaptive variants" },
      ]),
      takeaway("The sync key gives both sides the same carrier order. The data travels in CRC-checked ZKBC chunks; a placeholder fixes the layout before the proof exists, and only the canonical chunking is accepted."),
    );
  },
};
