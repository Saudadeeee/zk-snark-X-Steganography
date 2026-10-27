// Chapter 1: frames, YUV, macroblocks, 4x4 transform and quantisation, entropy coding, GOP.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, matrix, slider, buttons } from "../lib/ui.js";

// H.264 4x4 forward core transform Cf X Cf^T (without the scaling, which quantisation absorbs).
const CF = [[1, 1, 1, 1], [2, 1, -1, -2], [1, -1, -1, 1], [1, -2, 2, -1]];
const mul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, v, k) => s + v * B[k][j], 0)));
const T = (A) => A[0].map((_, j) => A.map((row) => row[j]));
// Scaling of the core transform per position (a^2, ab/2, b^2/4 pattern), as in the textbook.
const SCALE = [[0.25, 0.158, 0.25, 0.158], [0.158, 0.1, 0.158, 0.1], [0.25, 0.158, 0.25, 0.158], [0.158, 0.1, 0.158, 0.1]];
const qstep = (qp) => 0.625 * 2 ** (qp / 6);

const BLOCKS = {
  flat: [[2, 1, 0, 1], [1, 2, 1, 0], [0, 1, 2, 1], [1, 0, 1, 2]],
  edge: [[-30, -28, 26, 31], [-29, -30, 28, 30], [-31, -27, 29, 32], [-28, -30, 27, 29]],
  texture: [[18, -22, 15, -9], [-20, 24, -11, 13], [12, -16, 21, -18], [-7, 14, -19, 23]],
};

export default {
  async render(root) {
    root.append(
      ...chapterHeader(1, "From pixels to H.264",
        withTerms("A video is a stack of pictures. [[h.264|H.264]] shrinks it about 100 times by predicting each block, transforming the error and rounding it away. The numbers that survive the rounding are where this project hides bits.")),
      idea("Idea in one sentence", "Compressed video is mostly small integers called coefficients; changing one of them by 1 changes the picture almost invisibly."),
      html(withTerms(`<h2>Five steps from a camera to a file</h2>
      <ol>
        <li><b>[[frame|Frames]].</b> A CIF clip has 352 x 288 pixels per frame and 30 frames per second.</li>
        <li><b>[[yuv|YUV]].</b> Each pixel becomes brightness ([[luma]], Y) plus colour (U, V). The eye is sharp for brightness, so colour is stored at quarter size. All carriers of this project are in luma.</li>
        <li><b>[[macroblock|Macroblocks]] and prediction.</b> The frame is cut into 16 x 16 squares. Each is predicted from pixels already coded (its neighbours, or an earlier frame). Only the prediction error, the <em>residual</em>, is coded.</li>
        <li><b>Transform and [[quantisation]].</b> Each [[4x4 block]] of residual is turned into 16 frequency [[coefficient|coefficients]], then divided by a step size set by the [[qp|QP]] and rounded. Most become 0.</li>
        <li><b>Entropy coding.</b> The few non-zero numbers are written as bits with [[cavlc|CAVLC]] (Baseline profile) or [[cabac|CABAC]] (Main/High).</li>
      </ol>`)),
    );

    // ---------------------------------------------------- transform widget
    let kind = "texture", qp = 22;
    const out = el("div", { class: "grid3" });
    const note = el("p", { class: "small" });
    const draw = () => {
      const X = BLOCKS[kind];
      const Y = mul(mul(CF, X), T(CF));
      const step = qstep(qp);
      const Z = Y.map((row, i) => row.map((v, j) => Math.trunc((v * SCALE[i][j]) / step + Math.sign(v) / 3)));
      const nz = Z.flat().filter((v) => v !== 0).length;
      const big = Z.flat().filter((v, i) => i > 0 && Math.abs(v) >= 4).length;
      out.replaceChildren(
        el("div", {}, el("div", { class: "small muted" }, "Residual (pixels)"), matrix(X, { heat: 32 })),
        el("div", {}, el("div", { class: "small muted" }, "Transform"), matrix(Y.map((r) => r.map((v) => Math.round(v))), { heat: 400 })),
        el("div", {}, el("div", { class: "small muted" }, `Quantised (QP ${qp}, step ${step.toFixed(1)})`), matrix(Z, { heat: 8, highlight: (r, c) => (r || c) && Math.abs(Z[r][c]) >= 4 })));
      note.innerHTML = withTerms(`${nz} of 16 coefficients survive. ${big ? `<b>${big}</b> AC coefficient(s) have |level| ≥ 4 (highlighted): those are possible [[magnitude-lsb|magnitude-LSB carriers]] (chapter 2).` : "None has |level| ≥ 4, so this block offers no magnitude carrier."}`);
    };
    root.append(widget(el("span", {}, "4x4 transform and quantisation ", badge("model")),
      el("div", { class: "controls" },
        buttons([{ value: "flat", label: "Flat area" }, { value: "edge", label: "Edge" }, { value: "texture", label: "Texture" }], kind, (v) => { kind = v; draw(); }),
        slider({ label: "QP ", min: 10, max: 40, value: qp, onInput: (v) => { qp = v; draw(); } })),
      out, note,
      el("p", { class: "small muted" }, "Integer core transform of H.264 with textbook scaling; the real encoder adds rate-distortion rounding.")));
    draw();

    root.append(
      html(withTerms(`<h2>Two things to remember for later</h2>
      <p><b>Lower QP means more carriers.</b> At QP 18 many coefficients stay large; at QP 28 almost none do. The capacity table in chapter 2 shows a 15x drop from QP 22 to QP 28.</p>
      <p><b>Key frames and the [[gop|GOP]].</b> An [[idr|IDR frame]] is coded from itself only; a [[p-frame|P-frame]] is coded from earlier frames. If you change a coefficient in a frame that later frames copy from, the error spreads (drift). The default policy is therefore <b>all-intra</b> (GOP 1): every frame is an IDR. With GOP &gt; 1 the policy <code>idr-carriers-inter-raw-v1</code> hides bits only in IDR frames and binds the P-slices byte for byte.</p>`)),
      callout("note", withTerms("The project never decodes and re-encodes. It parses the bitstream, changes a few coefficient codes, and writes the file back. A [[nal unit]] keeps its structure; only some bits inside it change.")),
      codeRef([
        { file: "src/bitstream/cavlc.py", what: "CAVLC residual parser and writer (Baseline profile)" },
        { file: "src/bitstream/rbsp_patch.py", what: "patching coefficient codes inside a NAL unit" },
        { file: "src/bitstream/cabac/", what: "CABAC path for Main/High profile" },
        { file: "src/transport/gop_policy.py", line: 218, what: "<code>inspect_segment</code>: checks the GOP policy of each segment" },
      ]),
      takeaway("H.264 turns each 4x4 block into a few small integers. The larger ones can carry a hidden bit in their lowest bit; how many there are depends on the content and on the QP."),
    );
  },
};
