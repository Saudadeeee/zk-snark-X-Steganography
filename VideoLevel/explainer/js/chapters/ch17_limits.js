// Chapter 17: steganalysis results (P_E meters) and an honest list of limits.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, bar, dataTable } from "../lib/ui.js";
import data from "../../data/results.js";

// Lower end of a "0.142-0.168" range, or the single value.
const low = (s) => Number(String(s).split("-")[0]);

export default {
  async render(root) {
    root.append(
      ...chapterHeader(17, "Attacks and limits",
        withTerms("Two different questions: can someone <em>forge</em> a valid video (cryptography), and can someone <em>tell</em> that a video carries a proof ([[steganalysis]])? The first is well protected. The second depends on the carrier.")),
      idea("Idea in one sentence", "The proof cannot be forged or moved, but its presence can sometimes be detected, and the whole scheme breaks on re-encoding by design."),
      html(withTerms(`<h2>Detecting the hidden data</h2>
      <p>A detector looks at a frame and guesses "cover" or "stego". Its error rate [[p_e|P<sub>E</sub>]] is the average of false alarms and misses. P<sub>E</sub> = 0.5 is a coin flip (perfect hiding); P<sub>E</sub> = 0 is perfect detection.</p>`)),
    );

    const cnn = data.tables["CNN steganalysis"].rows.filter((r) => r[2] === "real");
    const learned = data.tables["Learned steganalysis (1300 frame pairs, clips: city, coastguard, container, deadline, hall_monitor)"].rows;
    const bestLearned = Math.min(...learned.map((r) => Number(r[2])));
    const meters = [
      ["Classical LSB tests (PoV, SPA)", 0.5, "no signal: p-values ≈ 1"],
      [`Hand-made features + classifier (best of ${learned.length})`, bestLearned, "weak signal"],
      ...cnn.map((r) => [`CNN, ${r[0]}, ${r[1]}`, low(r[5]), `P_E ${r[5]}, AUC ${r[6]}`]),
    ];
    root.append(widget(el("span", {}, "How well detectors do (frame level, real embedding strength) ", badge("real")),
      ...meters.flatMap(([label, pe, note]) => [
        el("div", { class: "small" }, `${label}: ${note}`),
        bar(pe / 0.5, { kind: pe >= 0.4 ? "good" : pe >= 0.3 ? "warn" : "bad", label: `P_E ${pe.toFixed(3)}` }),
      ]),
      el("p", { class: "small muted" }, "Full bar = P_E 0.5 (detector is guessing). Paired split = the detector saw frames of the same clips in training, which is the attacker's best case.")));

    root.append(
      callout("bad", withTerms("<b>T1-sign carriers are detectable.</b> A CNN reaches P<sub>E</sub> 0.14–0.28 on T1-spread, and near 0 on whole segments. Use the default magnitude carrier when hiding matters, and treat T1 as a capacity option only.")),
      html(withTerms("<h2>Known limits</h2>")),
      dataTable(["Limit", "What it means", "Status"], [
        ["Fragile by design", "Any [[transcoding|re-encoding]], crop or upload to a platform destroys the carriers; the video then simply fails to verify.", "Robust mode (src/robust/) is a separate, non-ZK option"],
        ["Not [[constant time]]", "Python big-integer maths and the abort loop leak timing about secrets.", "Research code; needs a constant-time port"],
        ["Classical ROM proof", "Fiat–Shamir with aborts is proven in the random-oracle model; full [[qrom|QROM]] proofs exist for related signatures, not for this exact protocol.", "\"Plausibly post-quantum\""],
        ["[[relaxed opening|Relaxed soundness]]", "Extraction gives a short r̄ and small c̄, not exactly r. Standard for lattice proofs.", "Accounted for in the binding estimate"],
        ["Self-implemented crypto", "No independent audit. KATs check consistency, not security.", "Unaudited prototype"],
        ["Video runs on v1", "The result tables used v1 (hiding about 125 quantum bits). Only four single v3 checks exist.", "Re-run the tables with v3"],
        ["Sync key = location secret", "Whoever has the sync key can find and strip the carriers. It does not protect the proof.", "By design"],
        ["Pure-Python speed", "Embed and verify take minutes per clip.", "Engineering, not protocol"],
      ].map((r) => r.map((c) => html(withTerms(c))))),
      html(withTerms(`<h2>What an attacker cannot do</h2>
      <ul>
        <li>Forge a proof for a credential without its r: would break [[msis|Module-SIS]] (binding) or the hash.</li>
        <li>Move a proof to another video or carrier set: the statement hashes both (chapter 12).</li>
        <li>Replay a video: the session challenge is consumed (chapter 14).</li>
        <li>Learn r or the credential message from the proof: zero-knowledge, with [[hiding]] by [[mlwe|Module-LWE]].</li>
      </ul>`)),
      codeRef([
        { file: "benchmark/results/q2/SUMMARY.md", what: "steganalysis tables" },
        { file: "docs/LATTICE_ZK_BDLOP_SPEC.md", what: "security claims and their assumptions" },
        { file: "docs/ROBUST_MODE.md", what: "the transcoding-resistant mode and what it gives up" },
      ]),
      takeaway("Forgery, transfer and replay are blocked by the proof, the statement and the session. Detection is weak for magnitude carriers and strong for T1-spread. The scheme is fragile, not constant time, and unaudited."),
    );
  },
};
