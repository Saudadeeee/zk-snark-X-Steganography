// Chapter 18: the earlier Groth16 design against this lattice design, with log-scale bars.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, bar, dataTable, fmtInt } from "../lib/ui.js";
import { t } from "../lib/i18n.js";
import data from "../../data/results.js";

export default {
  async render(root) {
    root.append(
      ...chapterHeader(18, t("Groth16 vs lattice", "Groth16 và lattice"),
        withTerms(t("The earlier version of this project used [[groth16|Groth16]], a pairing-based [[snark|SNARK]]. Its proofs are tiny, but Shor's algorithm breaks pairings, and it needs a [[trusted setup]]. This chapter puts the two side by side.",
          "Phiên bản trước của dự án dùng [[groth16|Groth16]], một [[snark|SNARK]] dựa trên pairing. Bằng chứng của nó rất nhỏ, nhưng thuật toán Shor phá được pairing, và nó cần một [[trusted setup]]. Chương này đặt hai thiết kế cạnh nhau."))),
      idea(t("Idea in one sentence", "Ý chính trong một câu"), t("The lattice proof is about 60 times bigger, but post-quantum, transparent, and much faster to make in this code base.",
        "Bằng chứng lattice lớn hơn khoảng 60 lần, nhưng hậu lượng tử, không cần trusted setup, và tạo nhanh hơn nhiều trong code base này.")),
    );

    // v3 baseline rows; the Groth16 row was not re-run with v3, so it comes from the first (v1) baseline run.
    const v1Rows = new Map(data.tables.Baselines.rows.map((r) => [r[0], r]));
    const rows = data.v3.tables.Baselines.rows.map((r) => (r[3] === "--" ? [...v1Rows.get(r[0]), "v1"] : [...r, "v3"]));
    let metric = 3;
    const metricName = { 3: t("In-video bytes", "Byte trong video"), 4: t("Prove (ms)", "Chứng minh (ms)"), 5: t("Verify (ms)", "Xác minh (ms)") };
    const out = el("div");
    const draw = () => {
      const vals = rows.map((r) => Number(r[metric]));
      const maxLog = Math.log10(Math.max(...vals)) + 0.3;
      out.replaceChildren(...rows.flatMap((r, i) => [
        el("div", { class: "small" }, `${r[0]}${r[1] === "yes" ? "" : ` (PQ: ${r[1]})`}${r[7] === "v1" ? t(" · earlier run", " · lần chạy trước") : ""}`),
        bar(Math.max(0.02, Math.log10(vals[i]) / maxLog), { kind: r[1] === "yes" ? (r[2] === "yes" ? "good" : "") : "bad", label: `${fmtInt(vals[i])}` }),
      ]));
    };
    root.append(widget(el("span", {}, t("Side by side (log scale) ", "Cạnh nhau (thang log) "), badge("real")),
      buttons(Object.entries(metricName).map(([v, label]) => ({ value: Number(v), label })), metric, (v) => { metric = v; draw(); }),
      out,
      el("p", { class: "small muted" }, t("Green: post-quantum and zero-knowledge. Red: not post-quantum. ML-DSA is a signature, not a ZK proof: it shows who signed but reveals the public key. BDLOP and ML-DSA rows are from the v3 baseline run; Groth16 was not re-run, so its row is from the earlier v1 baseline run.",
        "Xanh: hậu lượng tử và không tiết lộ tri thức. Đỏ: không hậu lượng tử. ML-DSA là chữ ký, không phải bằng chứng ZK: nó cho biết ai ký nhưng lộ khóa công khai. Các hàng BDLOP và ML-DSA lấy từ lần chạy baseline v3; Groth16 không chạy lại, nên hàng của nó lấy từ lần chạy baseline v1 trước đó."))));
    draw();

    const g = data.groth16;
    const c = data.crypto_v3.timings_ms;
    const sec = (ms, digits) => t((ms / 1000).toFixed(digits), (ms / 1000).toFixed(digits).replace(".", ","));
    root.append(
      dataTable(["", t("Groth16 (earlier project)", "Groth16 (dự án trước)"), t("BDLOP lattice (this project)", "Lattice BDLOP (dự án này)")], [
        [t("Hard problem", "Bài toán khó"), t("discrete log / pairings on BN128", "logarit rời rạc / pairing trên BN128"), t("Module-SIS and Module-LWE", "Module-SIS và Module-LWE")],
        [t("Quantum computer", "Máy tính lượng tử"), t("broken by Shor", "bị Shor phá"), t("no known quantum attack", "chưa có tấn công lượng tử nào được biết")],
        [t("Setup", "Thiết lập"), t("trusted ceremony per circuit; leaked toxic waste = forged proofs", "nghi thức tin cậy cho mỗi mạch; lộ \"toxic waste\" = giả được bằng chứng"), t("transparent: key from a hash", "minh bạch: khóa sinh từ hash")],
        [t("Proof size", "Kích thước bằng chứng"), t(`${g.proof_size_bytes} B (${g.proof_bearing_payload_bytes} B in video)`, `${g.proof_size_bytes} B (${g.proof_bearing_payload_bytes} B trong video)`), t("8,672 B proof; 8,741 B registered envelope (v3)", "bằng chứng 8 672 B; envelope registered 8 741 B (v3)")],
        [t("What it can prove", "Chứng minh được gì"), t("any arithmetic circuit (here: a fingerprint check over Poseidon hashes)", "mọi mạch số học (ở đây: kiểm tra vân tay qua hash Poseidon)"), t("knowledge of a commitment opening (plus small add-ons)", "biết cách mở một cam kết (cộng vài phần mở rộng nhỏ)")],
        [t("Prove / verify here", "Chứng minh / xác minh ở đây"), t(`${sec(g.prove_time_ms, 1)} s / ${sec(g.verify_time_ms, 1)} s (via a subprocess bridge)`, `${sec(g.prove_time_ms, 1)} s / ${sec(g.verify_time_ms, 1)} s (qua cầu nối subprocess)`),
          t(`≈ ${sec(c.prove.median, 2)} s / ${sec(c.verify.median, 2)} s (pure Python, v3)`, `≈ ${sec(c.prove.median, 2)} s / ${sec(c.verify.median, 2)} s (Python thuần, v3)`)],
        [t("Carriers needed", "Số carrier cần"), t("about 1.2 kbit", "khoảng 1,2 kbit"), t("about 70 kbit: needs longer or higher-quality clips", "khoảng 70 kbit: cần clip dài hơn hoặc chất lượng cao hơn")],
      ]),
      callout("note", withTerms(t("The speed gap is partly engineering: Groth16 ran through a JavaScript prover called from Python, and pairings are expensive. The size gap is fundamental: lattice proofs carry vectors of thousands of numbers, while Groth16 needs three curve points.",
        "Khoảng cách tốc độ một phần do kỹ thuật: Groth16 chạy qua một prover JavaScript gọi từ Python, và pairing tốn kém. Khoảng cách kích thước là bản chất: bằng chứng lattice mang các vector hàng nghìn số, còn Groth16 chỉ cần ba điểm trên đường cong."))),
      html(withTerms(t(`<h2>Other options (short)</h2>
      <ul>
        <li><b>Hash-based STARKs</b>: post-quantum and transparent, but proofs are tens to hundreds of kB.</li>
        <li><b>Newer lattice proofs</b> (LNP22, LaBRADOR): prove richer statements, LaBRADOR gives proofs of about 50–60 kB even for very large statements.</li>
        <li><b>A plain ML-DSA signature</b>: 2.4–3.3 kB and fast, but not zero-knowledge: it reveals which key signed.</li>
      </ul>
      <p>Chapter 19 lists papers for each.</p>`,
      `<h2>Các lựa chọn khác (tóm tắt)</h2>
      <ul>
        <li><b>STARK dựa trên hash</b>: hậu lượng tử và minh bạch, nhưng bằng chứng dài hàng chục đến hàng trăm kB.</li>
        <li><b>Bằng chứng lattice mới hơn</b> (LNP22, LaBRADOR): chứng minh được statement phong phú hơn, LaBRADOR cho bằng chứng khoảng 50–60 kB ngay cả với statement rất lớn.</li>
        <li><b>Một chữ ký ML-DSA thuần</b>: 2,4–3,3 kB và nhanh, nhưng không phải zero-knowledge: nó lộ khóa nào đã ký.</li>
      </ul>
      <p>Chương 19 liệt kê bài báo cho từng lựa chọn.</p>`))),
      codeRef([
        { file: "src/legacy/", what: t("the Groth16-era code, kept for traceability only", "code thời Groth16, chỉ giữ để truy vết") },
        { file: "benchmark/results/q2/", what: t("<code>baselines</code> results used here", "kết quả <code>baselines</code> dùng ở đây") },
      ]),
      takeaway(t("Groth16: 129-byte proofs, broken by quantum computers, trusted setup. BDLOP: about 8.7 kB proofs, post-quantum, no trusted setup, and faster in this code.",
        "Groth16: bằng chứng 129 byte, bị máy tính lượng tử phá, cần trusted setup. BDLOP: bằng chứng khoảng 8,7 kB, hậu lượng tử, không cần trusted setup, và nhanh hơn trong code này.")),
    );
  },
};
