// Chapter 10: Fiat-Shamir with aborts, live: prove with an attempt log, verify, tamper,
// attempt histogram, and a 1-D picture of why rejection sampling hides the secret.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, dataTable, fmtInt, shortHex } from "../lib/ui.js";
import * as L from "../lib/lattice.js";
import { utf8, toHex } from "../lib/hash.js";

const later = () => new Promise((resolve) => setTimeout(resolve, 20));

export default {
  async render(root) {
    const v3 = L.PRODUCTION;
    root.append(
      ...chapterHeader(10, "Opening proof with aborts",
        withTerms("The holder proves it knows the short r behind its commitment, without showing r. The trick, from Lyubashevsky (2009), is to <em>throw away</em> any answer that could leak r and try again. It is the same trick ML-DSA uses.")),
      idea("Idea in one sentence", "Hide the secret c·r under a much bigger random mask y, and only send z = y + c·r when it lands in a zone where every secret would look the same."),
      html(withTerms(`<h2>The protocol</h2>
      <ol>
        <li>Draw a fresh [[mask]] y with coefficients in [−γ+1, γ], γ = 2<sup>17</sup>. Compute w = B<sub>1</sub>·y.</li>
        <li>[[challenge|Challenge]]: c = SampleInBall(Hash(parameters ‖ statement ‖ commitment ‖ w)), 60 coefficients ±1.</li>
        <li>[[response|Response]]: z = y + c·r.</li>
        <li>If any coefficient of z has |z<sub>i</sub>| &gt; B = γ − κ − 1, <b>abort</b> and go back to step 1.</li>
        <li>Proof π = (32-byte seed of c, z packed into ${v3.responseBits}-bit numbers).</li>
      </ol>
      <p><b>Verify:</b> check ‖z‖<sub>∞</sub> ≤ B, compute w' = B<sub>1</sub>·z − c·t<sub>1</sub>, and check Hash(… ‖ w') gives the same seed. It works because B<sub>1</sub>·z − c·B<sub>1</sub>·r = B<sub>1</sub>·y = w.</p>`)),
    );

    // --------------------------------------------- 1-D rejection picture
    const G = 20, S = 5, W = 460, H = 150;
    const canvas = el("canvas", { class: "plot", width: W, height: H, style: { maxWidth: "100%" } });
    let mode = "raw";
    const drawHist = () => {
      const ctx = canvas.getContext("2d");
      const css = getComputedStyle(document.documentElement);
      const c1 = css.getPropertyValue("--accent").trim() || "#36c";
      const c2 = css.getPropertyValue("--bad").trim() || "#c33";
      const ink = css.getPropertyValue("--ink-3").trim() || "#888";
      ctx.clearRect(0, 0, W, H);
      const lo = -G - S, hi = G + S, span = hi - lo + 1, bw = W / span;
      const bound = G - S;
      for (const [shift, color, off] of [[+S, c1, 0], [-S, c2, bw / 2]]) {
        ctx.fillStyle = color;
        for (let z = lo; z <= hi; z++) {
          const y = z - shift;
          let p = y > -G && y <= G ? 1 : 0;
          if (mode === "reject" && Math.abs(z) > bound) p = 0;
          if (p) ctx.fillRect((z - lo) * bw + off, 20, bw / 2 - 1, H - 40);
        }
      }
      ctx.fillStyle = ink;
      ctx.font = "12px sans-serif";
      ctx.fillText(`z = y + c·r, mask y uniform in [−${G - 1}, ${G}], c·r = +${S} (blue) or −${S} (red)`, 4, 14);
      if (mode === "reject") {
        ctx.strokeStyle = ink; ctx.setLineDash([4, 3]);
        for (const z of [-bound, bound]) { const x = (z - lo + (z > 0 ? 1 : 0)) * bw; ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, H - 18); ctx.stroke(); }
        ctx.setLineDash([]);
      }
      ctx.fillText(String(lo), 2, H - 4); ctx.fillText(String(hi), W - 22, H - 4); ctx.fillText("0", (0 - lo) * bw, H - 4);
    };
    const note = el("p", { class: "small" });
    const setNote = () => {
      note.innerHTML = mode === "raw"
        ? "Without aborts the two ranges are shifted: a z near the right edge means c·r was positive. <b>That leaks the secret.</b>"
        : `With aborts only |z| ≤ ${G - S} is sent. In that zone both colours are flat and identical: z tells nothing about c·r. The price: some tries are thrown away.`;
    };
    root.append(widget(el("span", {}, "Why aborting hides the secret (one coefficient) ", badge("model")),
      buttons([{ value: "raw", label: "Send every z" }, { value: "reject", label: "Abort outside the bound" }], mode, (v) => { mode = v; drawHist(); setNote(); }),
      canvas, note));
    drawHist(); setNote();
    window.addEventListener("themechange", drawHist);

    // --------------------------------------------- live prove / verify
    let params = L.PARAMS.v3;
    let statementText = "statement bytes (chapter 12 builds the real 274-byte one)";
    let state = null;
    const log = el("div");
    const result = el("div");
    const stmtInput = el("input", { type: "text", value: statementText, size: 44, oninput: () => { statementText = stmtInput.value; } });
    const proveBtn = el("button", { class: "btn primary", type: "button" }, "Prove");
    const verifyBtn = el("button", { class: "btn", type: "button", disabled: true }, "Verify");
    const tamperBtn = el("button", { class: "btn", type: "button", disabled: true }, "Flip 1 bit of the proof, verify");
    const otherBtn = el("button", { class: "btn", type: "button", disabled: true }, "Verify against another statement");
    const show = (label, res, ms) => result.replaceChildren(el("div", { class: `callout ${res.valid ? "good" : "bad"}` },
      html(`<b>${label}:</b> ${res.valid ? "valid ✓" : "rejected ✗"} (${res.reason}), ${ms.toFixed(0)} ms`)));

    proveBtn.onclick = async () => {
      proveBtn.disabled = true;
      result.replaceChildren(el("p", { class: "small muted" }, "Proving…"));
      log.replaceChildren();
      await later();
      const r = L.sampleRandomness(params);
      const m = L.encodePayload(params, utf8("credential"));
      const commitment = L.commit(params, m, r);
      const attempts = [];
      const t0 = performance.now();
      const p = L.prove(params, utf8(statementText), commitment, r, { onAttempt: (a) => attempts.push(a) });
      const ms = performance.now() - t0;
      state = { commitment, proof: p.proof, statement: utf8(statementText) };
      const rows = attempts.slice(-12).map((a) => [a.attempt, fmtInt(a.maxAbs), fmtInt(params.responseBound), a.accepted ? "send" : "abort"]);
      log.replaceChildren(
        dataTable(["Try", "max |z_i|", "bound B", "result"], rows, { num: [0, 1, 2], hl: (row) => row[3] === "send" }),
        html(`<p class="small">${p.attempts} tries, ${ms.toFixed(0)} ms. Proof: <b>${fmtInt(p.proof.length)} B</b>, starts <span class="mono">${shortHex(toHex(p.proof.subarray(0, 32)), 8)}</span>. Expected tries for ${params.name}: ${(1 / params.acceptanceProbability).toFixed(2)}.</p>`));
      result.replaceChildren();
      for (const b of [verifyBtn, tamperBtn, otherBtn]) b.disabled = false;
      proveBtn.disabled = false;
    };
    verifyBtn.onclick = () => { const t = performance.now(); const res = L.verify(params, state.statement, state.commitment, state.proof); show("Verify", res, performance.now() - t); };
    tamperBtn.onclick = () => {
      const bad = state.proof.slice(); const i = 40 + Math.floor(Math.random() * (bad.length - 41)); bad[i] ^= 1 << Math.floor(Math.random() * 8);
      const t = performance.now(); show(`Bit flipped in byte ${i}`, L.verify(params, state.statement, state.commitment, bad), performance.now() - t);
    };
    otherBtn.onclick = () => { const t = performance.now(); show("Other statement", L.verify(params, utf8(statementText + "!"), state.commitment, state.proof), performance.now() - t); };

    root.append(widget(el("span", {}, "Prove and verify in your browser ", badge("live")),
      el("div", { class: "controls" },
        buttons([{ value: "v3", label: "Production v3" }, { value: "toy", label: "Toy" }], "v3", (v) => { params = L.PARAMS[v]; for (const b of [verifyBtn, tamperBtn, otherBtn]) b.disabled = true; log.replaceChildren(); result.replaceChildren(); }),
        el("label", {}, "Statement ", stmtInput)),
      el("div", { class: "controls" }, proveBtn, verifyBtn, tamperBtn, otherBtn),
      log, result,
      el("p", { class: "small muted" }, "Same code as the Python reference: it reproduces kat_v3.json byte for byte. A flipped bit either breaks the bound check or changes w', so the hash seed no longer matches.")));

    // --------------------------------------------- histogram of attempts
    const histOut = el("div");
    const histBtn = el("button", { class: "btn", type: "button" }, "Make 20 v3 proofs");
    histBtn.onclick = async () => {
      histBtn.disabled = true;
      const counts = [];
      const p = L.PARAMS.v3;
      const r = L.sampleRandomness(p);
      const c = L.commit(p, L.encodePayload(p, utf8("x")), r);
      for (let i = 0; i < 20; i++) {
        histOut.textContent = `proof ${i + 1} of 20…`;
        await later();
        counts.push(L.prove(p, utf8(`s${i}`), c, r).attempts);
      }
      const max = Math.max(...counts);
      const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
      const rows = [];
      for (let k = 1; k <= max; k++) rows.push([k, "█".repeat(counts.filter((x) => x === k).length) || "·"]);
      histOut.replaceChildren(dataTable(["Tries", "Proofs"], rows, { num: [0] }),
        html(`<p class="small">Mean ${mean.toFixed(2)} tries; theory ${(1 / p.acceptanceProbability).toFixed(2)} (acceptance ${(p.acceptanceProbability * 100).toFixed(0)} %). The measured benchmark mean over 50 proofs was 4.36.</p>`));
      histBtn.disabled = false;
    };
    root.append(widget(el("span", {}, "How many tries? ", badge("live")), histBtn, histOut));

    root.append(
      html(withTerms(`<h2>Two safety details</h2>
      <p><b>[[hedged mask|Hedged masks]].</b> If the same mask y were ever used with two different challenges, two responses z, z' would give (c − c')·r, and r would leak. The mask seed is therefore a hash of fresh randomness <em>and</em> the statement, commitment and r. A broken random generator still yields different masks for different statements.</p>
      <p><b>[[relaxed opening|Relaxed opening]].</b> From two proofs with the same w one can extract a short r̄ and a small c̄ with B<sub>1</sub>·r̄ = c̄·t<sub>1</sub>. That is weaker than "the prover knows exactly r", but it is the standard lattice guarantee, and it still binds by Module-SIS with a larger norm (the binding estimate in chapter 11 uses it).</p>`)),
      callout("warn", withTerms("The Python reference, and this port, are not [[constant time]]. The number of aborts and the timing of each step depend on the secret. That is fine for research, not for a device an attacker can time.")),
      codeRef([
        { file: "src/lattice_zk/opening_proof.py", line: 149, what: "<code>prove_with_stats</code>: the abort loop (at most 512 tries, line 33)" },
        { file: "src/lattice_zk/opening_proof.py", line: 134, what: "<code>_respond</code>: z = y + c·r and the bound check" },
        { file: "src/lattice_zk/opening_proof.py", line: 184, what: "<code>verify</code>: bound check, w' = B₁z − c·t₁, seed comparison" },
        { file: "src/lattice_zk/opening_proof.py", line: 87, what: "<code>hedged_mask_key</code>" },
        { file: "src/lattice_zk/sampling.py", line: 60, what: "<code>mask_vector</code> and <code>challenge_poly</code> (line 69)" },
      ]),
      takeaway("Send z = y + c·r only when it falls inside a zone where every secret looks alike; otherwise abort and retry. About 6 tries on average, an 8,672-byte proof, and verification is one matrix product and one hash."),
    );
  },
};
