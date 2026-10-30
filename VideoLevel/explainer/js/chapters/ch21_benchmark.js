// Chapter 21: the benchmark in plain numbers: quality, time, size, capacity, security,
// hiding and reliability of the v3 runs, next to the earlier Groth16 project and cited figures.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, select, buttons, dataTable, bar, stat, fmtInt, fmtBytes } from "../lib/ui.js";
import data from "../../data/results.js";

const v3 = data.v3;
const cases = v3.lay_metrics.cases;
const prior = data.prior_groth16;
const base = v3.baselines;
const est = data.estimates["bdlop-open-128-v3"];

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const range = (xs, digits = 1) => `${Math.min(...xs).toFixed(digits)}–${Math.max(...xs).toFixed(digits)}`;
const signed = (n) => (n > 0 ? `+${n}` : String(n));
const label = (c) => `${c.case} (${c.resolution}, ${c.frames} frames, ${c.carrier}, ${c.mode.startsWith("in-band") ? "in-band" : "registered"})`;
const carrierName = (c) => (c === "t1" ? "T1 sign" : "magnitude");

// Security of each layer of this system, in bits (log2 of the attack cost).
const LAYERS = [
  { part: "proof", name: "BDLOP binding (M-SIS): change the committed payload", classical: est.msis_binding.classical_bits, quantum: est.msis_binding.quantum_bits,
    note: `core-SVP, block size ${est.msis_binding.block_size}, research/bdlop_params/estimate_v3.json` },
  { part: "proof", name: "BDLOP hiding (M-LWE): read the payload from the commitment", classical: 164, quantum: 150,
    note: "dual hybrid attack, the lowest of the estimators in research/bdlop_params/CROSSCHECK.md (primal gives 169/153)" },
  { part: "proof", name: "Fiat–Shamir challenge: guess the challenge before proving", classical: Math.floor(est.challenge_space_bits), quantum: 128,
    note: `challenge space 2^${est.challenge_space_bits}; Grover halves the exponent, capped at the 256-bit SHAKE-256 output` },
  { part: "signature", name: "ML-DSA-65 registry signature: forge the issuer's relation registry", classical: 182, quantum: 165,
    note: "CRYSTALS-Dilithium round-3 specification, core-SVP" },
  { part: "hash", name: "SHA-256 second preimage: make a different video with the same digest", classical: 256, quantum: 128,
    note: "Grover search over 2^256" },
  { part: "hash", name: "SHA-256 collision: make two videos with one digest", classical: 128, quantum: 128,
    note: "birthday bound 2^128. The quantum BHT algorithm needs 2^85 steps but also 2^85 qubits of memory; counted with that memory it does not beat 2^128 (Bernstein, SHARCS 2009)" },
  { part: "key", name: "Session challenge (32 random bytes): reuse a proof for a new session", classical: 256, quantum: 128,
    note: "the verifier picks it fresh and consumes it once; a guess can only be tested against the live verifier" },
  { part: "key", name: "Sync key (32 bytes): find where the carriers are", classical: 256, quantum: 128,
    note: "exhaustive key search; Grover halves the exponent" },
];
const PARTS = [
  { key: "proof", title: "Proof and commitment: hides and binds the payload", refs: ["proof", "commitment"] },
  { key: "signature", title: "Signature: who issued the relation registry", refs: ["signature"] },
  { key: "hash", title: "Hash: fingerprint of the video and the statement", refs: ["hash"] },
  { key: "key", title: "Secret keys and one-use challenges", refs: ["key"] },
];
const SPEEDS = [
  { value: 1e9, label: "Laptop core (10⁹ tries/s)" },
  { value: 1e18, label: "Exascale supercomputer (10¹⁸/s)" },
  { value: 8e20, label: "Whole Bitcoin network (≈8·10²⁰/s)" },
];
const UNIVERSE_YEARS = 1.38e10;
const YEAR_S = 31557600;

function bruteForceTime(bits, rate) {
  const log10s = bits * Math.log10(2) - Math.log10(rate);
  if (log10s < Math.log10(60)) return `${Math.max(10 ** log10s, 0.001).toPrecision(2)} seconds`;
  if (log10s < Math.log10(86400)) return `${(10 ** log10s / 3600).toPrecision(2)} hours`;
  if (log10s < Math.log10(YEAR_S)) return `${(10 ** log10s / 86400).toPrecision(2)} days`;
  const log10y = log10s - Math.log10(YEAR_S);
  if (log10y < 6) return `${fmtInt(Math.round(10 ** log10y))} years`;
  const ratio = log10y - Math.log10(UNIVERSE_YEARS);
  return `10^${log10y.toFixed(0)} years` + (ratio > 0 ? ` (10^${ratio.toFixed(0)} times the age of the universe)` : "");
}

function sectionScorecard(root) {
  const vmafMeans = cases.map((c) => c.vmaf_stego_vs_cover.vmaf_mean);
  const deltas = cases.map((c) => c.size_delta_bytes);
  const cif = cases.filter((c) => c.resolution === "352x288" && c.frames === 300);
  const verified = cases.filter((c) => c.verify_reason === "ok").length;
  const skipped = Object.values(v3.cases).filter((c) => c.skipped).length;
  const weakest = Math.min(...LAYERS.map((l) => l.quantum));
  root.append(el("div", { class: "grid3 scorecard" },
    stat("Picture quality", `VMAF ${range(vmafMeans)}`, "stego against cover, 100 = identical; mean per video"),
    stat("File size change", `${signed(Math.min(...deltas))} to ${signed(Math.max(...deltas))} bytes`, `on files of ${fmtBytes(Math.min(...cases.map((c) => c.cover_bytes)))} to ${fmtBytes(Math.max(...cases.map((c) => c.cover_bytes)))}: about 0 %`),
    stat("Hidden proof", `${fmtInt(base.bdlop_open_128.in_video_envelope_bytes.registered)} B`, `registered envelope; in-band ${fmtInt(base.bdlop_open_128.in_video_envelope_bytes.in_band)} B`),
    stat("Embed a 10 s CIF clip", `${Math.round(median(cif.map((c) => c.embed_s)))} s`, `median of ${cif.length} runs; verify ${Math.round(median(cif.map((c) => c.verify_s)))} s`),
    stat("Make / check the proof", `${base.bdlop_open_128.timings_ms.prove.median.toFixed(0)} / ${base.bdlop_open_128.timings_ms.verify.median.toFixed(1)} ms`, "median; the rest of the time is video work"),
    stat("Weakest layer", `${weakest} bits`, "against a quantum attacker; 2^128 tries"),
    stat("Runs verified", `${verified} of ${verified}`, `${skipped} more case did not fit the video and was not run`),
  ));
}

function sectionQuality(root) {
  root.append(html(withTerms(`<h2 id="ch-21-quality">1. Video quality</h2>
    <p>Three scores compare two videos frame by frame. <b>VMAF</b> (Netflix's video quality model, 0–100) predicts what a viewer sees; a change of about 6 points is often quoted as the smallest one people notice. [[psnr|PSNR]] measures pixel error in decibels; above about 40 dB the change is very hard to see. [[ssim|SSIM]] measures kept structure; 1 means identical.</p>
    <p>The cover is already a compressed copy of the camera original (the "source"). So there are two losses: compression (source to cover) and embedding (cover to stego). The widget shows both.</p>`)));

  let current = cases[0].case;
  const out = el("div");
  const draw = () => {
    const c = cases.find((x) => x.case === current);
    const v = (m, name) => m ? el("div", {}, el("div", { class: "small" }, name), bar(m.vmaf_mean / 100, { kind: m.vmaf_mean >= 94 ? "good" : "warn", label: `mean ${m.vmaf_mean.toFixed(2)} · worst frame ${m.vmaf_min.toFixed(1)}` })) : null;
    out.replaceChildren(...[
      v(c.vmaf_cover_vs_source, "Compression only: cover against source"),
      v(c.vmaf_stego_vs_source, "Compression + embedding: stego against source"),
      v(c.vmaf_stego_vs_cover, "Embedding only: stego against cover"),
      c.vmaf_cover_vs_source ? null : el("p", { class: "small muted" }, "No source comparison: this cut is shorter than the raw source file, so the frames do not line up."),
      el("div", { class: "grid3" },
        stat("PSNR, whole video", `${c.psnr_average_db.toFixed(1)} dB`, "stego against cover"),
        stat("PSNR, changed frames", `${c.luma_psnr_modified_frames_db.toFixed(1)} dB`, `worst frame ${c.luma_psnr_worst_frame_db.toFixed(1)} dB; ${c.frames_modified} of ${c.frames} frames changed`),
        stat("SSIM", c.ssim_all.toFixed(5), "1 = identical"))].filter(Boolean));
  };
  root.append(widget(el("span", {}, "Pick a test video ", badge("real")),
    el("div", { class: "controls" }, el("label", {}, "Video ", select(cases.map((c) => ({ value: c.case, label: label(c) })), current, (x) => { current = x; draw(); }))),
    out));
  draw();

  root.append(el("details", {}, el("summary", {}, `All ${cases.length} videos`),
    dataTable(["Video", "Carrier", "VMAF mean", "VMAF worst", "PSNR (dB)", "PSNR changed (dB)", "SSIM"],
      cases.map((c) => [c.case, carrierName(c.carrier), c.vmaf_stego_vs_cover.vmaf_mean.toFixed(2), c.vmaf_stego_vs_cover.vmaf_min.toFixed(1),
        c.psnr_average_db.toFixed(1), c.luma_psnr_modified_frames_db.toFixed(1), c.ssim_all.toFixed(5)]), { num: [2, 3, 4, 5, 6] })));

  const psnrs = cases.map((c) => c.psnr_average_db);
  const robust = data.robust.map((r) => r.stego_psnr_db);
  root.append(widget("Compared with other modes",
    el("p", { class: "small" }, "PSNR of the whole stego video against its cover. Higher is closer to the cover. The clips and payloads differ, so read this as a rough comparison."),
    el("div", { class: "cmp-row ours" }, el("span", { class: "name" }, "This work (lattice proof, 8.7–16.4 kB) ", badge("real")), bar((Math.max(...psnrs) - 30) / 30, { kind: "good", label: `${range(psnrs)} dB` })),
    el("div", { class: "cmp-row" }, el("span", { class: "name" }, `Earlier Groth16 project (${prior.payload_bytes} B payload, akiyo) `, badge("prior")), bar((prior.quality_akiyo_cif_30f.psnr_cover_to_stego_db - 30) / 30, { label: `${prior.quality_akiyo_cif_30f.psnr_cover_to_stego_db} dB` })),
    el("div", { class: "cmp-row" }, el("span", { class: "name" }, "Robust mode, survives re-encoding (chapter 17) ", badge("real")), bar((Math.max(...robust) - 30) / 30, { kind: "warn", label: `${range(robust)} dB` })),
    el("p", { class: "small muted" }, "Bars start at 30 dB. The earlier project hid about 40 times less data, so it changed fewer coefficients. Robust mode must change the picture itself so the mark survives re-compression, which costs more quality.")));
}

function sectionTime(root) {
  const t = base.bdlop_open_128.timings_ms;
  root.append(html(`<h2 id="ch-21-time">2. How long it takes</h2>
    <p>Wall time on one laptop (${base.host_note}). "Embed" is everything the sender does: analyse the video, build the proof, write it into the file. "Verify" is everything the receiver does with the stego video alone.</p>`));
  const rows = [...cases].sort((a, b) => a.embed_s / a.duration_s - b.embed_s / b.duration_s);
  const maxRate = Math.max(...rows.map((c) => c.embed_s / c.duration_s));
  root.append(widget(el("span", {}, "Seconds of work per second of video ", badge("real")),
    el("div", { class: "legend-row" }, el("span", {}, "blue = embed"), el("span", {}, "green = verify")),
    ...rows.map((c) => el("div", { class: "cmp-row" }, el("span", { class: "name small" }, `${c.case} (${c.duration_s.toFixed(0)} s video)`),
      el("div", {},
        bar(c.embed_s / c.duration_s / maxRate, { label: `embed ${Math.round(c.embed_s)} s (${(c.embed_s / c.duration_s).toFixed(1)} s/s)` }),
        bar(c.verify_s / c.duration_s / maxRate, { kind: "good", label: `verify ${Math.round(c.verify_s)} s (${(c.verify_s / c.duration_s).toFixed(1)} s/s)` })))),
    el("p", { class: "small muted" }, "4CIF (704×576) videos have four times the pixels of CIF (352×288); T1 spread runs touch many more frames.")));

  const crypto = (t.commit.median + t.prove.median + t.verify.median) / 1000;
  const cifEmbed = median(cases.filter((c) => c.resolution === "352x288" && c.frames === 300).map((c) => c.embed_s));
  root.append(callout("info", `<b>Where the time goes.</b> Commit + prove + verify of the lattice proof take ${(crypto * 1000).toFixed(0)} ms together, about ${(100 * crypto / cifEmbed).toFixed(2)} % of a typical ${Math.round(cifEmbed)} s CIF embed. The rest is pure-Python H.264 parsing and carrier analysis. A native parser would remove most of it; the proof itself is not the bottleneck.`));

  const g = prior.groth16, p = prior.plonk, e = prior.e2e_foreman_cif_300f;
  const rowsProof = [
    ["BDLOP opening proof (this work)", badge("real"), t.prove.median.toFixed(0), t.verify.median.toFixed(1), "yes"],
    ["Groth16, snarkjs (earlier project)", badge("prior"), fmtInt(g.prove_ms), fmtInt(g.verify_ms), "no"],
    ["PLONK, snarkjs (earlier project)", badge("prior"), fmtInt(p.prove_ms), fmtInt(p.verify_ms), "no"],
    ["ISW21 lattice proof (recorded)", badge("real"), base.isw21_recorded.prove_ms, base.isw21_recorded.verify_ms, "assumption broken"],
    ["ML-DSA-65 signature (not a proof)", badge("real"), base.ml_dsa.ml_dsa_65.sign.median_ms.toFixed(2), base.ml_dsa.ml_dsa_65.verify.median_ms.toFixed(3), "yes"],
    ["ML-DSA-44 signature (not a proof)", badge("real"), base.ml_dsa.ml_dsa_44.sign.median_ms.toFixed(2), base.ml_dsa.ml_dsa_44.verify.median_ms.toFixed(3), "yes"],
    ["Ed25519 signature (earlier project)", badge("prior"), prior.other_primitives.ed25519.sign_ms, prior.other_primitives.ed25519.verify_ms, "no"],
    ["RSA-PSS-2048 signature (earlier project)", badge("prior"), prior.other_primitives.rsa_pss_2048.sign_ms, prior.other_primitives.rsa_pss_2048.verify_ms, "no"],
  ];
  root.append(widget("The cryptography alone, compared",
    dataTable(["Scheme", "Source", "Make (ms)", "Check (ms)", "Post-quantum"], rowsProof, { num: [2, 3], hl: (r) => r[0].includes("this work") }),
    el("p", { class: "small muted" }, "The snarkjs times include starting Node.js. Signatures only say who signed; they do not hide the payload or prove a statement about it.")));

  const robust = data.robust;
  root.append(widget("Whole system, compared",
    dataTable(["System", "Source", "Video", "Send (s)", "Receive (s)", "Hidden data"], [
      ["This work, lattice proof", badge("real"), "CIF, 300 frames", String(Math.round(cifEmbed)), String(Math.round(median(cases.filter((c) => c.resolution === "352x288" && c.frames === 300).map((c) => c.verify_s)))), "8 741 B"],
      ["Earlier Groth16 project", badge("prior"), "foreman CIF, 300 frames", String(e.sender_s), String(e.receiver_s), `${prior.payload_bytes} B`],
      ["Robust mode (this repository)", badge("real"), "CIF, 300 frames", range(robust.map((r) => r.embed_s)), range(robust.map((r) => r.verify_s)), "watermark + ECC"],
    ], { num: [3, 4] }),
    el("p", { class: "small muted" }, "The earlier project wrote 64 bits per IDR frame from inside a native C encoder and checked a 129-byte proof. This work writes about 70 kbit and parses the video in Python, so it is about 50–100 times slower end to end.")));
}

function sectionSize(root) {
  root.append(html(`<h2 id="ch-21-size">3. Size</h2>
    <p>The proof replaces bits that are already in the video, so the file does not grow. The table shows the change in bytes and how much of the file the hidden envelope occupies.</p>`));
  root.append(el("details", {}, el("summary", {}, "File size per video"),
    dataTable(["Video", "Cover", "Stego", "Change (B)", "Bitrate", "Envelope share of file"],
      cases.map((c) => [c.case, fmtBytes(c.cover_bytes), fmtBytes(c.stego_bytes), signed(c.size_delta_bytes),
        `${(c.cover_bitrate_kbps / 1000).toFixed(1)} Mbit/s`, `${(100 * c.envelope_bytes / c.cover_bytes).toFixed(3)} %`]), { num: [1, 2, 3, 4, 5] }),
    el("p", { class: "small muted" }, "A change of a few bytes comes from the bitstream writer re-packing a slice whose codes changed length; it is not the payload. Bitrates are high because the covers are all-intra (every frame a key frame).")));

  const max = Math.log10(30000);
  const items = [
    ["Ed25519 signature (not post-quantum)", 64, "prior"],
    ["Groth16 proof, compact (not post-quantum)", prior.groth16.proof_bytes, "prior"],
    ["RSA-2048 signature (not post-quantum)", 256, "prior"],
    ["PLONK proof, JSON (not post-quantum)", prior.plonk.proof_json_bytes, "prior"],
    ["ML-DSA-44 signature", base.ml_dsa.ml_dsa_44.signature_bytes, "real"],
    ["ML-DSA-65 signature", base.ml_dsa.ml_dsa_65.signature_bytes, "real"],
    ["BDLOP opening proof (this work)", base.bdlop_open_128.proof_bytes, "real", true],
    ["Registered envelope in the video (this work)", base.bdlop_open_128.in_video_envelope_bytes.registered, "real", true],
    ["In-band envelope in the video (this work)", base.bdlop_open_128.in_video_envelope_bytes.in_band, "real", true],
    ["ISW21 envelope (recorded; assumption broken)", base.isw21_recorded.in_video_envelope_bytes, "real"],
  ];
  root.append(widget("Proof and signature sizes (log scale)",
    ...items.map(([name, bytes, kind, ours]) => el("div", { class: `cmp-row${ours ? " ours" : ""}` }, el("span", { class: "name" }, name, " ", badge(kind)),
      bar(Math.log10(bytes) / max, { kind: ours ? "good" : kind === "prior" ? "muted" : "", label: `${fmtInt(bytes)} B` }))),
    el("p", { class: "small" }, "Other post-quantum proof systems ", badge("cited"), ": hash-based STARKs are typically tens to a few hundred kB; the lattice system LaBRADOR (Beullens and Seiler, CRYPTO 2023) is about 50 kB for large circuits. Not measured here."),
    el("p", { class: "small muted" }, "Each step on the log scale is 10 times larger. Pairing-based Groth16 is tiny but a quantum computer breaks it; post-quantum objects are kilobytes.")));
}

function sectionCapacity(root) {
  const fpsOf = new Map(cases.map((c) => [c.cover, c.fps.split("/").map(Number).reduce((a, b) => a / b)]));
  const t = v3.tables["Carrier capacity"];
  const reg = base.bdlop_open_128.in_video_envelope_bytes.registered * 8, inb = base.bdlop_open_128.in_video_envelope_bytes.in_band * 8;
  const rows = t.rows.map((r, i) => {
    const scan = v3.capacity_scans[i] || {};
    const fps = fpsOf.get(r[0]) || 30000 / 1001;
    const perFrame = Number(r[3]) / 100;
    return [r[0], carrierName(scan.carrier), r[1], fmtInt(Math.round(perFrame)), `${(reg / perFrame / fps).toFixed(1)} s`, `${(inb / perFrame / fps).toFixed(1)} s`, r[5], r[6]];
  });
  root.append(html(withTerms(`<h2 id="ch-21-capacity">4. Capacity: how much video the proof needs</h2>
    <p>Capacity is the number of [[carrier|carrier]] bits a video offers. Two carrier kinds exist (chapter 2): <b>magnitude</b> (least significant bit of a coefficient level) and <b>T1 sign</b> (the sign of a ±1 trailing coefficient). T1 offers about ten times more bits but is easier to detect (section 6).</p>`)),
    widget(el("span", {}, "Carrier capacity per video ", badge("real")),
      dataTable(["Video", "Carrier", "Frames", "Bits per frame", "Video needed (registered)", "Video needed (in-band)", "Registered fits", "In-band fits"], rows,
        { num: [2, 3, 4, 5], hl: (r) => r[6] === "no" }),
      el("p", { class: "small muted" }, `"Video needed" = envelope bits (${fmtInt(reg)} registered, ${fmtInt(inb)} in-band) ÷ mean bits per frame ÷ frame rate. Real embedding also needs sync and chunk headers and uses the worst stretch, not the mean, so the "fits" columns are the final word. Highlighted: does not fit.`)),
    callout("info", "At QP 22 most 10-second CIF clips (coastguard, container, hall) held the registered proof with the magnitude carrier. City did not: it offers 71 508 magnitude bits against 69 928 needed, and the headers and worst stretch tip it over; the T1 carrier gives it over seven times more room. The in-band envelope needs about twice the video. Lower quality settings (higher QP) leave fewer non-zero coefficients and less room."));
}

function sectionSecurity(root) {
  root.append(html(withTerms(`<h2 id="ch-21-security">5. Security: how many tries to break it</h2>
    <p>A security level of <b>n bits</b> means the best known attack needs about 2<sup>n</sup> basic steps. Each extra bit doubles the work. A [[quantum computer]] helps in two ways: [[grover|Grover's algorithm]] halves the exponent of a plain search, and [[shor|Shor's algorithm]] breaks RSA and elliptic curves outright. Lattice problems ([[sis|SIS]], [[lwe|LWE]]) have no known quantum shortcut beyond a small gain.</p>`)));

  root.append(widget(el("span", {}, "Each layer of this system ", badge("real")),
    dataTable(["What the attacker tries", "Classical bits", "Quantum bits", "Where the number comes from"],
      LAYERS.map((l) => [l.name, l.classical, l.quantum, l.note]), { num: [1, 2], hl: (r) => r[2] === Math.min(...LAYERS.map((l) => l.quantum)) }),
    el("p", { class: "small muted" }, "Highlighted: the weakest layers. A chain is as strong as its weakest link, so the whole system is rated 128 bits against a quantum attacker.")));

  const all = [...LAYERS.map((l) => ({ name: `${l.name} (this work)`, classical: l.classical, quantum: l.quantum })),
    ...data.security_references.map((r) => ({ name: r.name, classical: r.classical, quantum: r.quantum }))];
  let pick = 0, rate = SPEEDS[1].value, quantum = false;
  const out = el("div");
  const draw = () => {
    const item = all[pick];
    const bits = quantum ? item.quantum : item.classical;
    if (bits === null || bits === undefined) {
      out.replaceChildren(el("p", { class: "bad-cell" }, item.classical < 80
        ? "Already broken: this was done in practice with ordinary computers."
        : "Broken by Shor's algorithm: a large quantum computer solves it in polynomial time (hours, not ages). The number of tries is no longer the limit."));
      return;
    }
    out.replaceChildren(el("div", { class: "grid3" },
      stat("Tries needed", `2^${bits}`, `≈ 10^${(bits * Math.log10(2)).toFixed(0)}`),
      stat("Time at this speed", bruteForceTime(bits, rate), quantum ? "generous to the attacker: quantum steps are far slower than classical ones" : "")));
  };
  root.append(widget(el("span", {}, "Brute-force calculator ", badge("model")),
    el("div", { class: "controls" }, el("label", {}, "Target ", select(all.map((a, i) => ({ value: i, label: a.name })), pick, (x) => { pick = Number(x); draw(); }))),
    el("div", { class: "controls" }, buttons(SPEEDS, rate, (x) => { rate = x; draw(); })),
    el("div", { class: "controls" }, buttons([{ value: false, label: "Classical attacker" }, { value: true, label: "Quantum attacker" }], quantum, (x) => { quantum = x; draw(); })),
    out,
    el("p", { class: "small muted" }, `Time = 2^bits ÷ tries per second. The universe is about ${UNIVERSE_YEARS.toExponential(2)} years old. The Bitcoin figure counts SHA-256 hashes on special chips, the largest computing effort that exists.`)));
  draw();

  let q = false;
  const cmp = el("div");
  const drawCmp = () => {
    cmp.replaceChildren(...PARTS.flatMap((part) => {
      const ours = LAYERS.filter((l) => l.part === part.key).map((l) => ({ ...l, ours: true }));
      const refs = data.security_references.filter((r) => part.refs.includes(r.family) && !(part.key === "signature" && r.name === "ML-DSA-65"));
      return [el("div", { class: "cmp-group" }, part.title),
        ...[...ours, ...refs].map((r) => {
          const bits = q ? r.quantum : r.classical;
          const broken = bits === null || bits === undefined;
          return el("div", { class: `cmp-row${r.ours ? " ours" : ""}` }, el("span", { class: "name" }, r.ours ? `${r.name.split(":")[0]} (this work)` : r.name, " ", badge(r.ours ? "real" : "cited")),
            bar(broken ? 0 : bits / 256, { kind: broken ? "bad" : bits >= 128 ? "good" : "warn", mark: 0.5, label: broken ? (r.classical < 80 ? "broken today" : "broken by Shor") : `${bits} bits` }));
        })];
    }));
  };
  root.append(widget("Each part, compared with what others use",
    el("div", { class: "controls" }, buttons([{ value: false, label: "Classical" }, { value: true, label: "Quantum" }], q, (x) => { q = x; drawCmp(); })),
    el("div", { class: "legend-row" }, el("span", {}, "black line = 128 bits, the usual target"), el("span", { class: "ok-cell" }, "green ≥ 128"), el("span", {}, "orange < 128"), el("span", { class: "bad-cell" }, "red = broken")),
    cmp));
  drawCmp();

  root.append(callout("warn", withTerms("<b>Read these numbers with care.</b> Lattice bit levels come from the [[core-svp|core-SVP]] cost model (the cost of the best known lattice reduction, one common convention); other models give somewhat higher numbers. The cited figures use each standard's own convention. The cryptography here is self-implemented and has not been audited, so an implementation bug could matter more than any of these numbers.")));
}

function sectionHiding(root) {
  const cls = v3.tables["Targeted classical steganalysis"];
  const flagged = cls.rows.filter((r) => r.slice(1, 5).some((x, i) => i >= 2 && Number(x) < 0.05));
  const ml = Object.entries(v3.tables).find(([k]) => k.startsWith("Learned"));
  root.append(html(withTerms(`<h2 id="ch-21-hiding">6. Can a detector tell?</h2>
    <p>[[steganalysis|Steganalysis]] tries to tell stego videos from clean ones. Two kinds were run. <b>Classical tests</b> look for the statistical traces of bit flipping; a p-value below 0.05 means "probably changed". <b>Learned detectors</b> are trained on pairs of clean and stego frames; their error rate P<sub>E</sub> is 0.5 when they can only guess and 0 when they are always right.</p>`)));
  root.append(widget(el("span", {}, "Classical tests ", badge("real")),
    el("p", {}, `${cls.rows.length - flagged.length} of ${cls.rows.length} videos pass every test. Flagged (p < 0.05): ${flagged.map((r) => r[0]).join(", ") || "none"}. These use the T1 sign carrier without spreading; spreading the changes over more frames raises the p-value above 0.05.`),
    el("details", {}, el("summary", {}, "All p-values"), dataTable(cls.header, cls.rows, { num: [1, 2, 3, 4, 5, 6], hl: (r) => flagged.includes(r) }))));
  root.append(widget(el("span", {}, "Learned detectors ", badge("real")),
    el("p", { class: "small" }, ml[0].replace(/^Learned steganalysis/, "Trained and tested on")),
    ...ml[1].rows.map((r) => el("div", { class: "cmp-row" }, el("span", { class: "name small" }, `${r[1]} (${r[0].replace(/_/g, " ")})`),
      bar(Number(r[2]) / 0.5, { kind: Number(r[2]) >= 0.4 ? "good" : "warn", mark: 1, label: `P_E ${r[2]} · AUC ${r[3]}` }))),
    el("p", { class: "small muted" }, "The full bar is 0.5 (pure guessing). \"Leave one clip out\" tests on a clip the detector never saw, the realistic case; there the best detector errs 42–45 % of the time. With paired training the best reaches 36 %: weak, but better than a coin.")));
}

function sectionReliability(root) {
  const checked = cases.filter((c) => c.replay_rejected !== null);
  const robustCols = Object.keys(data.robust[0].cases);
  root.append(html(`<h2 id="ch-21-reliability">7. Does it work every time?</h2>`),
    el("div", { class: "grid3" },
      stat("Clean stego video accepted", `${cases.filter((c) => c.verify_reason === "ok").length} / ${cases.length}`, "every run, from the video alone"),
      stat("Replay rejected", `${checked.filter((c) => c.replay_rejected).length} / ${checked.length}`, `the same proof shown twice; checked on ${checked.length} runs`),
      stat("1-bit tamper rejected", `${checked.filter((c) => c.tamper_rejected).length} / ${checked.length}`, "one bit of the video flipped")));
  root.append(widget(el("span", {}, "Robust mode after re-encoding and tampering ", badge("real")),
    el("p", { class: "small" }, "The lattice proof itself is fragile on purpose: any re-encode breaks it. The separate robust mode (chapter 17) should survive normal re-encoding and still catch edits. ✓ = the expected outcome, ✗ = not."),
    dataTable(["Run", ...robustCols.map((c) => c.replace(/_/g, " "))],
      data.robust.map((r) => [`${r.clip} ${r.mode}`, ...robustCols.map((c) => {
        const x = r.cases[c];
        return el("span", { class: x.as_expected ? "ok-cell" : "bad-cell", title: `expected ${x.expected}, got ${x.valid ? "accept" : "reject"}` }, `${x.as_expected ? "✓" : "✗"} ${x.valid ? "accept" : "reject"}`);
      })])),
    el("p", { class: "small muted" }, "Every edit (patch, dropped or swapped frame, recolour, downscale) is caught. Strong compression (x264 CRF 28) removes the mark in most runs, and Main-profile CABAC re-encoding failed once.")));
}

function sectionLimits(root) {
  root.append(html(`<h2 id="ch-21-needs">8. What the verifier needs</h2>
    <ul>
      <li><b>Memory:</b> 1–3 GB for one CIF video; 4CIF with the default 8 analysis workers peaks near 7 GB (set <code>ZKSTEGO_ANALYSIS_WORKERS=2</code>). These are run notes, not measured per case.</li>
      <li><b>Software:</b> Python 3.12, ffmpeg/ffprobe 8 with libx264. No GPU, no trusted setup file.</li>
      <li><b>Inputs:</b> the stego video, the issuer's ML-DSA public key, the signed registry, the sync key and a fresh session challenge.</li>
      <li><b>Not needed:</b> the original cover video or any file sent beside the video.</li>
    </ul>
    <h2 id="ch-21-not-measured">9. What this benchmark does not show</h2>
    <ul>
      <li>One run per video; no spread over repeated runs for the end-to-end times.</li>
      <li>One host (a laptop, single-threaded crypto). Server CPUs will differ.</li>
      <li>Memory was not recorded per run.</li>
      <li>VMAF uses the default model (v0.6.1), tuned for living-room TV viewing.</li>
      <li>Only all-intra Xiph test clips (CIF and 4CIF). No phone, screen or HD footage in this sweep.</li>
      <li>Earlier-project and cited figures were not re-run here; they come from different clips and settings.</li>
    </ul>`));
}

export default {
  async render(root) {
    root.append(
      ...chapterHeader(21, "Benchmark in plain numbers",
        withTerms("What a user would ask: does the video still look the same, how long does it take, how big is it, how much video is needed, and how hard is it to break? Numbers come from the v3 sweep (<code>benchmark/results/q2_v3/</code>), one row per real Xiph test clip.")),
      idea("Idea in one sentence", "The hidden proof leaves the picture visually unchanged and the file the same size, and its weakest part would take 2<sup>128</sup> tries even for a quantum attacker; the price is a few minutes of Python work per 10-second clip."),
      el("div", { class: "legend-row" }, badge("real"), "measured in this repository", badge("prior"), "measured by the earlier Groth16 project", badge("cited"), "published figure", badge("model"), "calculator"),
    );
    sectionScorecard(root);
    sectionQuality(root);
    sectionTime(root);
    sectionSize(root);
    sectionCapacity(root);
    sectionSecurity(root);
    sectionHiding(root);
    sectionReliability(root);
    sectionLimits(root);
    root.append(
      codeRef([
        { file: "benchmark/latticezk_video_e2e.py", what: "end-to-end runs: embed, verify, replay and tamper checks" },
        { file: "benchmark/latticezk_lay_metrics.py", what: "file size, bitrate and VMAF of the finished videos" },
        { file: "benchmark/results/q2_v3/SUMMARY.md", what: "the v3 tables (end to end, capacity, steganalysis, baselines)" },
        { file: "benchmark/results/q2_v3/lay_metrics_v3.json", what: "per-video size, bitrate and VMAF" },
        { file: "research/bdlop_params/CROSSCHECK.md", what: "lattice security estimates from several estimators" },
        { file: "benchmark/results/robust/robust_transcode_20261026_fp2.json", what: "robust-mode re-encoding and tamper runs" },
        { file: "explainer/tools/export_data.py", what: "copies all of this into explainer/data/results.js, with the sources of the cited numbers" },
      ]),
      takeaway("Quality: VMAF 95–100 against the cover. Size: unchanged. Proof: 8.7 kB, made in 0.1 s and checked in 0.02 s. Whole run: 2–20 minutes per clip in pure Python. Security: 128 bits or more at every layer, also against quantum computers. Hidden from classical tests except unspread T1; learned detectors do only a little better than guessing."),
    );
  },
};
