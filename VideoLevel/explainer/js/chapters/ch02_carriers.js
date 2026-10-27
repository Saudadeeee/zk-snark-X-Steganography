// Chapter 2: magnitude-LSB and T1-sign carriers, the stable-candidate rule, capacity table.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, matrix, buttons, dataTable } from "../lib/ui.js";
import data from "../../data/results.js";

// Zig-zag scan order of a 4x4 block (index into row-major).
const ZIGZAG = [0, 1, 4, 8, 5, 2, 3, 6, 9, 12, 13, 10, 7, 11, 14, 15];

// Mirrors core/stego.py stable_blind_candidate_index: first AC coefficient in scan order
// that is non-zero, not a trailing +-1, and has |level| >= 4.
function candidate(block) {
  const scan = ZIGZAG.map((i) => block[i]);
  let last = -1;
  scan.forEach((v, i) => { if (v) last = i; });
  let trailing = new Set();
  for (let i = last, n = 0; i >= 0 && n < 3; i--) {
    if (!scan[i]) continue;
    if (Math.abs(scan[i]) !== 1) break;
    trailing.add(i); n++;
  }
  for (let i = 1; i < 16; i++) {
    if (scan[i] && !trailing.has(i) && Math.abs(scan[i]) >= 4) return { scanIndex: i, pos: ZIGZAG[i] };
  }
  return null;
}

export default {
  async render(root) {
    root.append(
      ...chapterHeader(2, "Carriers: where the bits hide",
        withTerms("A [[carrier]] is one coefficient that can hold one hidden bit. It must survive two tests: changing it keeps the file valid, and the verifier can find it again <em>after</em> the change, without the original.")),
      idea("Idea in one sentence", "Pick at most one big coefficient per 4x4 block and use the lowest bit of its size: 4 and 5 differ by one, 6 and 7 differ by one, and both stay big."),
      html(withTerms(`<h2>Two kinds of carrier</h2>
      <ul>
        <li><b>[[magnitude-lsb|Magnitude-LSB]]</b> (default). The first suitable AC coefficient with |level| ≥ 4. The bit is |level| mod 2: writing a bit moves 4↔5, 6↔7, and so on. The value stays ≥ 4, so the verifier picks the same coefficient again. Few carriers, hard to detect.</li>
        <li><b>[[t1 sign|T1 sign]]</b>. The sign of a trailing ±1. CAVLC writes it as one raw bit, so flipping it keeps the file length. About 10–50x more carriers, but easier to detect (chapter 17).</li>
      </ul>`)),
    );

    // ---------------------------------------------- candidate widget
    let block = [9, -5, 3, 0, 6, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0];
    let bit = 0;
    const view = el("div", { class: "grid2" });
    const msg = el("p", { class: "small" });
    const draw = () => {
      const c = candidate(block);
      const after = block.slice();
      if (c) {
        const v = after[c.pos], mag = Math.abs(v);
        const want = (mag & ~1) | bit;
        after[c.pos] = Math.sign(v) * want;
      }
      const grid = (b) => [0, 1, 2, 3].map((r) => b.slice(4 * r, 4 * r + 4));
      const c2 = candidate(after);
      view.replaceChildren(
        el("div", {}, el("div", { class: "small muted" }, "Cover block (quantised levels)"), matrix(grid(block), { heat: 10, highlight: (r, k) => c && 4 * r + k === c.pos })),
        el("div", {}, el("div", { class: "small muted" }, `Stego block, hidden bit ${bit}`), matrix(grid(after), { heat: 10, highlight: (r, k) => c && 4 * r + k === c.pos })));
      msg.innerHTML = !c ? "No coefficient qualifies: this block carries nothing."
        : `Carrier = scan position ${c.scanIndex}, level ${block[c.pos]} → ${after[c.pos]}. `
          + (c2 && c2.pos === c.pos ? "The verifier re-derives the <b>same</b> position from the stego block. ✓" : "<b>Position moved</b>: the encoder would skip this block.");
    };
    const blocks = {
      "Typical": [9, -5, 3, 0, 6, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0],
      "Only small values": [3, 2, -1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "Big DC only": [40, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      "Strong texture": [12, -8, 7, 4, -6, 5, 2, 0, 4, -3, 1, 0, 0, 0, 0, 0],
    };
    root.append(widget(el("span", {}, "Pick the carrier of one block ", badge("model")),
      el("div", { class: "controls" },
        buttons(Object.keys(blocks).map((k) => ({ value: k, label: k })), "Typical", (k) => { block = blocks[k]; draw(); }),
        buttons([{ value: 0, label: "hide 0" }, { value: 1, label: "hide 1" }], 0, (v) => { bit = v; draw(); })),
      view, msg,
      el("p", { class: "small muted" }, "Same rule as stable_blind_candidate_index: skip DC, skip trailing ±1, need |level| ≥ 4. The real code also checks that the CAVLC code still fits (CAVLCSafetyFilter).")));
    draw();

    root.append(
      html(withTerms(`<h2>Changing fewer carriers: STC</h2>
      <p>Writing bits one by one changes about half the carriers (a random bit already matches half the time). A [[stc|syndrome-trellis code]] chooses <em>which</em> carriers to change so the same message needs fewer changes: about 0.37 changes per bit instead of 0.50 in the measurements. It is optional.</p>
      <h2>How much fits</h2>
      <p>The registered envelope is 7,589 B with v1 parameters and 8,741 B with v3: about 61–70 kbit. The [[capacity]] per 100 frames depends on the clip and the [[qp|QP]]:</p>`)),
    );
    const cap = data.tables["Carrier capacity"];
    root.append(widget(el("span", {}, "Magnitude-LSB capacity, measured ", badge("real")),
      dataTable(cap.header, cap.rows, { num: [1, 2, 3, 4], hl: (r) => r[5] === "no" }),
      el("p", { class: "small muted" }, "Highlighted rows: the registered envelope does not fit. 'fits' was computed for the v1 envelope sizes.")));

    root.append(
      callout("note", withTerms("Quality: the measured [[psnr|PSNR]] of modified frames is about 40–63 dB and [[ssim|SSIM]] about 0.9999 (chapter 16), so the change is invisible.")),
      codeRef([
        { file: "src/core/stego.py", line: 118, what: "<code>stable_blind_candidate_index</code>: the magnitude-LSB rule" },
        { file: "src/core/stego.py", line: 132, what: "<code>select_rederivable_stable_candidate</code>: checks that the verifier finds the same position" },
        { file: "src/core/stego.py", line: 165, what: "<code>CAVLCSafetyFilter</code>: rejects changes that break the code tables" },
        { file: "src/core/", what: "carrier analysis, cost model, matrix embedding / STC" },
      ]),
      takeaway("One carrier per 4x4 block at most: the lowest bit of a coefficient with |level| ≥ 4. The rule is stable under its own change, so blind extraction finds the same carriers."),
    );
  },
};
