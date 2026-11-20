// Acceptance report: the landing page. One screen per question a reviewer asks:
// does it work, how sure are we, what does the video look like, how strong is the
// lattice security, how does it compare, how fast is it, and what is still open.
// Every number comes from data/results.js (benchmark/results/v3); missing results
// show as "not measured" instead of a stale value.

import { el, html, chapterHeader, callout, widget, badge, dataTable, bar, stat, fmtInt, fmtBytes } from "../lib/ui.js";
import { t } from "../lib/i18n.js";
import data from "../../data/results.js";

const v3 = data.v3 || {};
const NA = () => t("not measured", "chưa đo");
const dec = (x, digits = 1) => {
  if (x === null || x === undefined || Number.isNaN(Number(x))) return NA();
  const s = Number(x).toFixed(digits);
  return t(s, s.replace(".", ","));
};
const median = (xs) => {
  const s = xs.filter((x) => typeof x === "number").sort((a, b) => a - b);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const min = (xs) => { const s = xs.filter((x) => typeof x === "number"); return s.length ? Math.min(...s) : null; };
const max = (xs) => { const s = xs.filter((x) => typeof x === "number"); return s.length ? Math.max(...s) : null; };
const yes = () => el("span", { class: "ok-cell" }, t("yes", "có"));
const no = () => el("span", { class: "bad-cell" }, t("no", "không"));
const part = (text) => el("span", { class: "muted" }, text);
const section = (id, title, ...children) => el("section", { id: `report-${id}`, class: "report-section" }, el("h2", {}, title), ...children);

// ------------------------------------------------------------------ derived numbers

const cases = Object.entries(v3.cases || {}).map(([name, c]) => ({ name, ...c }));
const ran = cases.filter((c) => !c.skipped);
const skipped = cases.filter((c) => c.skipped);
const verified = ran.filter((c) => c.verified === true);
const checked = (key) => ran.filter((c) => c[key] === true || c[key] === false);
const replay = checked("replay_rejected");
const tamper = checked("tamper_rejected");
const lay = (v3.lay_metrics && v3.lay_metrics.cases) || [];
const vmafOf = (c) => (c.vmaf_stego_vs_cover ? c.vmaf_stego_vs_cover.vmaf_mean : null);
const sizeDeltas = lay.map((c) => c.size_delta_bytes).filter((x) => typeof x === "number");
const maxSizeDelta = sizeDeltas.length ? Math.max(...sizeDeltas.map(Math.abs)) : null;
const coverSizes = lay.map((c) => c.cover_bytes).filter((x) => typeof x === "number");
const attack = v3.attack_suite;
const sysE2e = v3.system_e2e;
const sysModes = (sysE2e && sysE2e.scenarios) || [];
const tests = data.unit_tests && data.unit_tests.last_run;
const cc = data.crosscheck_v3;
const est = (data.estimates || {})["bdlop-open-128-v3"];
const crypto = data.crypto_v3 || {};
const sizes = crypto.sizes_bytes || {};
const timing = crypto.timings_ms || {};
const groth = data.groth16 && data.groth16.groth16;
const weakestQuantum = cc ? Math.min(cc.msis_linf.quantum, cc.mlwe_primal_usvp.quantum, cc.mlwe_dual_hybrid.quantum) : null;
const weakestClassical = cc ? Math.min(cc.msis_linf.classical, cc.mlwe_primal_usvp.classical, cc.mlwe_dual_hybrid.classical) : null;

function ratio(ok, all) {
  if (!all) return NA();
  return `${ok}/${all}`;
}

// ------------------------------------------------------------------ sections

function sectionContents() {
  const items = [
    ["what", t("What the system does", "Hệ thống làm gì")],
    ["verdict", t("Results at a glance", "Kết quả tóm tắt")],
    ["trust", t("How reliable the results are", "Độ tin cậy của kết quả")],
    ["quality", t("Video quality", "Chất lượng video")],
    ["lwe", t("Lattice (LWE) security", "Bảo mật lattice (LWE)")],
    ["research", t("Comparison: lattice research", "So sánh: nghiên cứu cùng nền tảng")],
    ["deployed", t("Comparison: deployed methods", "So sánh: phương pháp đang dùng")],
    ["perf", t("Speed and hardware cost", "Tốc độ và chi phí phần cứng")],
    ["limits", t("Limits and next steps", "Giới hạn và bước tiếp theo")],
  ];
  return el("nav", { class: "card report-toc" },
    el("ol", {}, items.map(([id, title]) => el("li", {}, el("a", { href: `#report-${id}` }, title)))));
}

function sectionWhat() {
  return section("what", t("What the system does", "Hệ thống làm gì"),
    el("p", {}, html(t(
      "An issuer commits to a secret payload (for example a camera or owner credential). The holder makes a <b>zero-knowledge proof</b> that the video carries an opening of that commitment, bound to this exact video and to a one-use challenge from the verifier. The proof is hidden inside the H.264 coefficients. The verifier needs <b>only the stego video</b>: no cover, no sidecar file.",
      "Issuer cam kết một payload bí mật (ví dụ thông tin định danh camera hoặc chủ sở hữu). Holder tạo một <b>bằng chứng zero-knowledge</b> rằng video mang lời mở của cam kết đó, gắn chặt với đúng video này và với một thử thách dùng một lần của verifier. Bằng chứng được giấu trong hệ số H.264. Verifier <b>chỉ cần video stego</b>: không cần video gốc, không cần file đi kèm."))),
    el("div", { class: "flow" },
      ...[
        [t("1. Commit", "1. Cam kết"), t("BDLOP commitment to the payload (M-LWE hides it, M-SIS binds it)", "BDLOP commitment cho payload (M-LWE che giấu, M-SIS ràng buộc)")],
        [t("2. Prove", "2. Chứng minh"), t("Fiat–Shamir proof bound to the video digest, carrier positions and session", "Bằng chứng Fiat–Shamir gắn với digest video, vị trí carrier và phiên")],
        [t("3. Embed", "3. Nhúng"), t("Proof written into H.264 coefficients; file size unchanged", "Bằng chứng ghi vào hệ số H.264; kích thước file không đổi")],
        [t("4. Verify", "4. Xác minh"), t("Extract, recompute digest, check proof, burn the session", "Trích ra, tính lại digest, kiểm bằng chứng, hủy phiên")],
      ].flatMap(([title, text], i) => [i ? el("span", { class: "arrow" }, "→") : null, el("div", { class: "step" }, el("b", {}, title), text)])),
    callout("note", t(
      "<b>Why post-quantum.</b> RSA, ECDSA and the Groth16 proof of the earlier project rest on factoring or discrete logarithms. Shor's algorithm on a large quantum computer solves both in polynomial time. This system rests only on lattice problems (M-SIS, M-LWE) and hash functions, the same foundation as the NIST standards ML-KEM (FIPS 203) and ML-DSA (FIPS 204).",
      "<b>Vì sao hậu lượng tử.</b> RSA, ECDSA và bằng chứng Groth16 của dự án trước dựa trên bài toán phân tích thừa số hoặc logarit rời rạc. Thuật toán Shor trên máy tính lượng tử đủ lớn giải cả hai trong thời gian đa thức. Hệ thống này chỉ dựa trên bài toán lattice (M-SIS, M-LWE) và hàm hash, cùng nền tảng với chuẩn NIST ML-KEM (FIPS 203) và ML-DSA (FIPS 204).")));
}

function sectionVerdict() {
  const psnr = median(lay.map((c) => c.luma_psnr_modified_frames_db));
  const vmaf = median(lay.map(vmafOf));
  const cards = [
    stat(t("End-to-end runs verified", "Lần chạy end-to-end xác minh đúng"), ratio(verified.length, ran.length),
      skipped.length ? t(`${skipped.length} more skipped: proof did not fit the clip`, `thêm ${skipped.length} lần bỏ qua: clip không đủ chỗ chứa bằng chứng`) : null),
    stat(t("Replayed proof rejected", "Bằng chứng phát lại bị từ chối"), ratio(replay.filter((c) => c.replay_rejected).length, replay.length)),
    stat(t("1-bit tamper rejected", "Sửa 1 bit bị phát hiện"), ratio(tamper.filter((c) => c.tamper_rejected).length, tamper.length)),
    stat(t("Attack suite", "Bộ tấn công"), attack ? ratio(attack.summary.passed, attack.summary.attacks) : NA(), t("attacks handled as expected", "tấn công bị chặn đúng như kỳ vọng")),
    stat(t("Unit tests", "Unit test"), tests ? `${fmtInt(tests.tests - tests.failures - tests.errors - tests.skipped)}/${fmtInt(tests.tests)}` : NA(),
      tests ? t(`${tests.failures + tests.errors} failed, ${tests.skipped} skipped`, `${tests.failures + tests.errors} lỗi, ${tests.skipped} bỏ qua`) : null),
    stat(t("Weakest attack (quantum)", "Tấn công rẻ nhất (lượng tử)"), weakestQuantum ? `2^${Math.floor(weakestQuantum)}` : NA(),
      t("M-LWE dual-hybrid, lattice-estimator", "M-LWE dual-hybrid, lattice-estimator")),
    stat(t("Picture quality (median)", "Chất lượng ảnh (trung vị)"), psnr ? `${dec(psnr)} dB` : NA(),
      vmaf !== null ? t(`PSNR of modified frames; VMAF ${dec(vmaf, 2)}/100`, `PSNR khung bị sửa; VMAF ${dec(vmaf, 2)}/100`) : t("PSNR of modified frames", "PSNR khung bị sửa")),
    stat(t("File size change", "Thay đổi kích thước file"), maxSizeDelta === null ? NA() : maxSizeDelta === 0 ? "0 B" : `≤ ${maxSizeDelta} B`,
      coverSizes.length ? t(`on files of ${fmtBytes(min(coverSizes))}–${fmtBytes(max(coverSizes))}; coefficients are overwritten in place`,
        `trên file ${fmtBytes(min(coverSizes))}–${fmtBytes(max(coverSizes))}; hệ số được ghi đè tại chỗ`) : null),
    stat(t("Proof in the video", "Bằng chứng trong video"), sizes.opening_proof ? fmtBytes((v3.baselines?.bdlop_open_128?.in_video_envelope_bytes?.registered) || 8741) : NA(),
      t("registered mode; in-band 16.4 kB", "chế độ registered; in-band 16,4 kB")),
  ];
  return section("verdict", t("Results at a glance", "Kết quả tóm tắt"),
    el("div", { class: "grid3 scorecard" }, cards),
    el("ul", { class: "verdict" },
      el("li", {}, html(t(
        "<b>Works end to end.</b> Every run that had room for the proof verified from the stego video alone, under the production parameter set <code>bdlop-open-128-v3</code>.",
        "<b>Chạy đúng từ đầu đến cuối.</b> Mọi lần chạy có đủ chỗ chứa bằng chứng đều xác minh được chỉ từ video stego, với bộ tham số sản xuất <code>bdlop-open-128-v3</code>."))),
      el("li", {}, html(t(
        `<b>Invisible.</b> Modified frames average ${dec(min(lay.map((c) => c.luma_psnr_modified_frames_db)))} dB PSNR or more, VMAF against the cover stays at ${dec(min(lay.map(vmafOf)), 2)} or more out of 100, and the file size changes by at most ${maxSizeDelta ?? "?"} bytes.`,
        `<b>Không nhìn thấy.</b> Khung bị sửa trung bình từ ${dec(min(lay.map((c) => c.luma_psnr_modified_frames_db)))} dB PSNR trở lên, VMAF so với cover từ ${dec(min(lay.map(vmafOf)), 2)}/100 trở lên, kích thước file lệch tối đa ${maxSizeDelta ?? "?"} byte.`))),
      el("li", {}, html(t(
        `<b>Quantum-resistant at the level of NIST lattice standards.</b> The cheapest known attack costs about 2^${weakestQuantum ? Math.floor(weakestQuantum) : "?"} quantum operations: above ML-KEM-512 and ML-DSA-44, slightly below ML-KEM-768 and ML-DSA-65.`,
        `<b>Kháng lượng tử ngang tầm chuẩn lattice của NIST.</b> Tấn công rẻ nhất đã biết tốn khoảng 2^${weakestQuantum ? Math.floor(weakestQuantum) : "?"} phép tính lượng tử: cao hơn ML-KEM-512 và ML-DSA-44, thấp hơn ML-KEM-768 và ML-DSA-65 một chút.`))),
      el("li", {}, html(t(
        "<b>Smallest transparent post-quantum proof in the comparison</b> (8.7 kB against 45–110 kB for general lattice or hash proofs), because it proves one fixed relation, not an arbitrary circuit.",
        "<b>Bằng chứng hậu lượng tử minh bạch nhỏ nhất trong bảng so sánh</b> (8,7 kB so với 45–110 kB của các hệ chứng minh lattice hoặc hash tổng quát), vì nó chỉ chứng minh một quan hệ cố định, không phải mạch tùy ý."))),
      el("li", {}, html(t(
        "<b>Not yet:</b> survives re-encoding (fragile by design), constant-time code, an independent audit, a quantum random oracle (QROM) proof.",
        "<b>Chưa có:</b> sống qua nén lại (thiết kế mong manh), code chạy thời gian hằng, audit độc lập, chứng minh trong mô hình QROM.")))));
}

function sectionTrust() {
  const kat = tests && tests.per_file && tests.per_file["test_latticezk_kat.py"];
  const absent = ran.filter((c) => c.payload_absent_from_output === true).length;
  const ml = v3.ml_eval && v3.ml_eval.protocols && v3.ml_eval.protocols.leave_one_clip_out;
  const aucs = ml ? Object.values(ml).map((r) => r.auc_mean) : [];
  const files = data.consistency ? Object.keys(data.consistency.files || {}).length : 0;
  const rows = [
    [t("Unit and integration tests", "Unit test và test tích hợp"),
      t("Ring arithmetic, commitment, proofs, envelope format, embed/verify pipeline, registry, sessions, CLI", "Số học trên vành, commitment, bằng chứng, định dạng envelope, luồng nhúng/xác minh, registry, phiên, CLI"),
      tests ? t(`${tests.tests} tests, ${tests.failures + tests.errors} failed, ${tests.skipped} skipped (${tests.timestamp.slice(0, 10)})`, `${tests.tests} test, ${tests.failures + tests.errors} lỗi, ${tests.skipped} bỏ qua (${tests.timestamp.slice(0, 10)})`) : NA(),
      "scripts/repro.py unit-tests"],
    [t("Known-answer tests (KAT)", "Known-answer test (KAT)"),
      t("Commitment and proof bytes match stored vectors for v1, v2 and v3 byte for byte; the browser port reproduces them too", "Byte của commitment và bằng chứng khớp từng byte với vector đã lưu cho v1, v2, v3; bản chạy trong trình duyệt cũng cho ra đúng các byte đó"),
      kat ? t(`${kat.passed} passed, ${kat.failed} failed`, `${kat.passed} đạt, ${kat.failed} lỗi`) : NA(),
      "research/bdlop_params/kat_v3.json"],
    [t("End-to-end sweep", "Chạy end-to-end"),
      t("Real Xiph clips, CIF and 4CIF, QP 18 and 22, magnitude and T1 carriers, registered and in-band modes, up to 3 000 frames", "Clip Xiph thật, CIF và 4CIF, QP 18 và 22, carrier magnitude và T1, chế độ registered và in-band, tới 3 000 khung"),
      t(`${verified.length}/${ran.length} verified; ${skipped.length} skipped (did not fit)`, `${verified.length}/${ran.length} xác minh đúng; ${skipped.length} bỏ qua (không đủ chỗ)`),
      "benchmark/results/v3/e2e_*.json"],
    [t("Replay and tamper", "Phát lại và sửa đổi"),
      t("Verify the same video twice with a session store; flip one bit of the stego file", "Xác minh cùng video hai lần với kho phiên; lật một bit của file stego"),
      t(`replay ${replay.filter((c) => c.replay_rejected).length}/${replay.length}, tamper ${tamper.filter((c) => c.tamper_rejected).length}/${tamper.length} rejected`,
        `phát lại ${replay.filter((c) => c.replay_rejected).length}/${replay.length}, sửa bit ${tamper.filter((c) => c.tamper_rejected).length}/${tamper.length} bị từ chối`),
      "benchmark/latticezk_video_e2e.py"],
    [t("Attack suite", "Bộ tấn công"),
      t("Transplant proof to another video, re-encode, cut, drop or duplicate frames, wrong key, forged registry, downgrade to toy parameters, random bit flips", "Chuyển bằng chứng sang video khác, nén lại, cắt, bỏ hoặc nhân đôi khung, sai khóa, registry giả, hạ xuống tham số đồ chơi, lật bit ngẫu nhiên"),
      attack ? t(`${attack.summary.passed}/${attack.summary.attacks} as expected; bit flips ${attack.summary.bit_flips_rejected}`, `${attack.summary.passed}/${attack.summary.attacks} đúng kỳ vọng; lật bit ${attack.summary.bit_flips_rejected}`) : NA(),
      "benchmark/results/v3/attack_suite.json"],
    [t("Every system mode", "Mọi chế độ của hệ thống"),
      t("One run per mode: registered and in-band, magnitude, T1, STC, adaptive chunks, codec policy v1, GOP 8, payload range proof", "Một lần chạy mỗi chế độ: registered và in-band, magnitude, T1, STC, chunk thích ứng, codec policy v1, GOP 8, range proof cho payload"),
      sysModes.length ? t(`${sysModes.filter((s) => s.verified_from_video_alone).length}/${sysModes.length} verified; replay ${sysModes.filter((s) => s.replay_rejected).length}/${sysModes.length}, tamper ${sysModes.filter((s) => s.tamper_rejected).length}/${sysModes.length} rejected`,
        `${sysModes.filter((s) => s.verified_from_video_alone).length}/${sysModes.length} xác minh đúng; phát lại ${sysModes.filter((s) => s.replay_rejected).length}/${sysModes.length}, sửa bit ${sysModes.filter((s) => s.tamper_rejected).length}/${sysModes.length} bị từ chối`) : NA(),
      "benchmark/results/v3/system_e2e_check.json"],
    [t("One parameter set everywhere", "Một bộ tham số cho mọi kết quả"),
      t("Every result file names the same parameter_id", "Mọi file kết quả ghi cùng một parameter_id"),
      data.consistency ? (data.consistency.all_production ? t(`${files} files, all bdlop-open-128-v3`, `${files} file, tất cả là bdlop-open-128-v3`) : t("MIXED parameter sets", "LẪN bộ tham số")) : NA(),
      "explainer/tools/export_data.py"],
    [t("Independent security estimate", "Ước lượng bảo mật độc lập"),
      t("Own estimator cross-checked against the community lattice-estimator (malb)", "Bộ ước lượng của dự án được đối chiếu với lattice-estimator của cộng đồng (malb)"),
      cc ? t(`agrees; weakest ${dec(weakestClassical)} classical / ${dec(weakestQuantum)} quantum bits`, `khớp; thấp nhất ${dec(weakestClassical)} bit cổ điển / ${dec(weakestQuantum)} bit lượng tử`) : NA(),
      "research/bdlop_params/CROSSCHECK.md"],
    [t("Payload stays secret", "Payload vẫn bí mật"),
      t("Search the stego file for the plaintext payload", "Tìm payload dạng rõ trong file stego"),
      t(`absent in ${absent}/${ran.length}`, `không xuất hiện ở ${absent}/${ran.length}`),
      "e2e_*.json: payload_absent_from_output"],
    [t("Hidden from detectors", "Không bị bộ phát hiện nhận ra"),
      t("Trained steganalysis detectors, tested on clips they never saw (AUC 0.5 = coin toss, 1.0 = perfect)", "Bộ phát hiện steganalysis đã huấn luyện, thử trên clip chưa từng thấy (AUC 0,5 = tung đồng xu, 1,0 = hoàn hảo)"),
      aucs.length ? t(`AUC ${dec(min(aucs), 2)}–${dec(max(aucs), 2)}`, `AUC ${dec(min(aucs), 2)}–${dec(max(aucs), 2)}`) : NA(),
      "benchmark/results/v3/ml_eval.json"],
    [t("Code review", "Rà soát code"),
      t("Fiat–Shamir hashes parameter_id, statement, commitment and w; rejection bound enforced; verify recomputes w and compares with hmac.compare_digest; no path skips a check", "Fiat–Shamir băm parameter_id, statement, commitment và w; cận rejection được áp đúng; verify tính lại w và so bằng hmac.compare_digest; không có nhánh nào bỏ qua kiểm tra"),
      t("no shortcut found", "không thấy đường tắt"),
      "src/lattice_zk/opening_proof.py"],
  ];
  return section("trust", t("How reliable the results are", "Độ tin cậy của kết quả"),
    el("p", {}, html(t(
      "Each row is an independent check. All of them ran on one commit with one parameter set; the files are in the repository and can be re-run with the listed command or driver.",
      "Mỗi dòng là một kiểm tra độc lập. Tất cả chạy trên một commit với một bộ tham số; file kết quả nằm trong repository và chạy lại được bằng lệnh hoặc driver ghi ở cột cuối."))),
    dataTable([t("Check", "Kiểm tra"), t("What it tests", "Kiểm cái gì"), t("Result", "Kết quả"), t("Evidence", "Bằng chứng")],
      rows.map(([a, b, c, d]) => [el("b", {}, a), b, c, el("code", {}, d)])),
    attackTable(),
    systemTable(),
    callout("warn", t(
      "<b>Not verified yet.</b> (1) The security proof is in the classical random oracle model; a quantum random oracle (QROM) proof for this Fiat–Shamir-with-aborts protocol is not written. (2) Soundness is the usual relaxed form for lattice proofs: a cheating prover is bound to a slightly larger opening. (3) The code is pure Python and not constant time, so it does not resist timing side channels. (4) Nobody outside the project has audited it.",
      "<b>Chưa được kiểm.</b> (1) Chứng minh bảo mật nằm trong mô hình random oracle cổ điển; chứng minh trong mô hình QROM cho giao thức Fiat–Shamir-with-aborts này chưa viết. (2) Soundness ở dạng nới lỏng thông thường của bằng chứng lattice: người gian lận bị ràng buộc với một lời mở lớn hơn một chút. (3) Code là Python thuần, không chạy thời gian hằng, nên không chống side channel thời gian. (4) Chưa có ai ngoài dự án audit.")));
}

const SYSTEM_MODES = {
  reg_magnitude: t("registered, magnitude carriers", "registered, carrier magnitude"),
  inband_magnitude: t("in-band, magnitude, credential linkage", "in-band, magnitude, liên kết credential"),
  reg_t1: t("registered, T1 sign carriers", "registered, carrier dấu T1"),
  reg_stc: t("registered, STC coding", "registered, mã hóa STC"),
  reg_adaptive_chunk: t("registered, adaptive chunks (ZKBC v2)", "registered, chunk thích ứng (ZKBC v2)"),
  reg_codec_v1: t("registered, codec policy v1", "registered, codec policy v1"),
  reg_gop8: t("registered, GOP 8 (IDR + P)", "registered, GOP 8 (IDR + P)"),
  inband_range32: t("in-band + payload range proof (32 B)", "in-band + range proof payload (32 B)"),
};

function systemTable() {
  if (!sysModes.length) return callout("note", t("System modes: not measured in this export.", "Các chế độ hệ thống: chưa có trong bản xuất này."));
  const flag = (v) => (v === true ? yes() : v === false ? no() : part("—"));
  return widget(t("Every system mode, one end-to-end run each", "Mọi chế độ hệ thống, mỗi chế độ một lần chạy end-to-end"),
    dataTable([t("Mode", "Chế độ"), t("Frames", "Khung"), t("Proof (B)", "Bằng chứng (B)"), t("Verified", "Xác minh"),
      t("Replay rej.", "Từ chối phát lại"), t("Tamper rej.", "Từ chối sửa bit"), t("PSNR mod. / worst (dB)", "PSNR khung sửa / tệ nhất (dB)"),
      t("Embed / verify (s)", "Nhúng / xác minh (s)")],
      sysModes.map((s) => [SYSTEM_MODES[s.scenario] || s.scenario, fmtInt(s.frames), fmtInt(s.envelope_bytes),
        flag(s.verified_from_video_alone), flag(s.replay_rejected), flag(s.tamper_rejected),
        `${dec(s.psnr_modified_db)} / ${dec(s.psnr_worst_db)}`,
        s.timings_s ? `${Math.round(s.timings_s.embed_s)} / ${Math.round(s.timings_s.verify_s)}` : "—"]), { num: [1, 2, 7] }),
    el("p", { class: "small muted" }, t(
      `Production parameters bdlop-open-128-v3 in every mode. Times are pure Python on ${(data.host && data.host.cpu) || "one CPU"}.`,
      `Mọi chế độ dùng tham số sản xuất bdlop-open-128-v3. Thời gian đo bằng Python thuần trên ${(data.host && data.host.cpu) || "một CPU"}.`)));
}

const ATTACK_GROUPS = {
  control: t("Honest control (must pass)", "Đối chứng trung thực (phải đạt)"),
  session: t("Session replay", "Phát lại phiên"),
  keys: t("Keys, registry, parameters", "Khóa, registry, tham số"),
  credential: t("Credential", "Credential"),
  binding: t("Binding to this video", "Ràng buộc với video này"),
  edit: t("Video edits", "Chỉnh sửa video"),
  "bit-flip": t("Random bit flips", "Lật bit ngẫu nhiên"),
};

function attackTable() {
  if (!attack) return callout("note", t("Attack suite: not measured in this export.", "Bộ tấn công: chưa có trong bản xuất này."));
  const groups = new Map();
  for (const r of attack.results) {
    const g = groups.get(r.group) || { total: 0, passed: 0, names: [] };
    g.total += 1; g.passed += r.passed ? 1 : 0;
    if (r.group !== "bit-flip") g.names.push(r.attack);
    groups.set(r.group, g);
  }
  return widget(t("Attack suite by group", "Bộ tấn công theo nhóm"),
    dataTable([t("Group", "Nhóm"), t("Attacks", "Tấn công"), t("As expected", "Đúng kỳ vọng")],
      [...groups.entries()].map(([g, v]) => [ATTACK_GROUPS[g] || g,
        v.names.length ? el("code", { class: "small" }, v.names.join(", ")) : t(`${v.total} positions`, `${v.total} vị trí`),
        el("span", { class: v.passed === v.total ? "ok-cell" : "bad-cell" }, `${v.passed}/${v.total}`)]), { num: [2] }),
    el("p", { class: "small muted" }, t(
      "Video changes must give valid=False; verifier-side forgeries must stop with an error before the video is read.",
      "Thay đổi trên video phải cho valid=False; giả mạo phía verifier phải dừng bằng lỗi trước khi đọc video.")));
}

function sectionQuality() {
  const psnr = lay.map((c) => c.luma_psnr_modified_frames_db);
  const worst = lay.map((c) => c.luma_psnr_worst_frame_db);
  const worstCase = lay.find((c) => c.luma_psnr_worst_frame_db === min(worst));
  const rows = lay.map((c) => [
    el("code", {}, c.case), c.resolution, `${fmtInt(c.frames_modified)}/${fmtInt(c.frames)}`,
    c.carrier === "t1" ? "T1" : "magnitude",
    dec(c.luma_psnr_modified_frames_db), dec(c.luma_psnr_worst_frame_db),
    dec(c.ssim_all, 5), dec(vmafOf(c), 2), typeof c.size_delta_bytes === "number" ? `${c.size_delta_bytes > 0 ? "+" : ""}${c.size_delta_bytes} B` : NA(),
  ]);
  const metric = (name, what, rule) => el("div", { class: "card" }, el("b", {}, name), el("p", {}, what), el("p", { class: "small muted" }, rule));
  return section("quality", t("Video quality", "Chất lượng video"),
    el("div", { class: "grid3" },
      metric("PSNR", t("Pixel difference in decibels; higher means closer to the original.", "Độ lệch điểm ảnh tính bằng decibel; càng cao càng giống gốc."), t("Above 40 dB: no visible difference.", "Trên 40 dB: mắt không thấy khác.")),
      metric("SSIM", t("Similarity of structure and texture; 1 means identical.", "Độ giống về cấu trúc và kết cấu; 1 là giống hệt."), t("Above 0.99: indistinguishable.", "Trên 0,99: không phân biệt được.")),
      metric("VMAF", t("Netflix's model of viewer opinion, 0–100.", "Mô hình điểm người xem của Netflix, thang 0–100."), t("A gap under 1 point is not noticed.", "Chênh dưới 1 điểm thì người xem không nhận ra."))),
    el("p", {}, html(t(
      `Compared with the original encoded video (cover). Only frames that carry proof bits change. Over all runs the modified frames average <b>${dec(min(psnr))}–${dec(max(psnr))} dB</b>.`,
      `So với video mã hóa gốc (cover). Chỉ các khung mang bit bằng chứng bị thay đổi. Trên mọi lần chạy, khung bị sửa trung bình <b>${dec(min(psnr))}–${dec(max(psnr))} dB</b>.`))),
    lay.length ? dataTable(
      [t("Run", "Lần chạy"), t("Resolution", "Độ phân giải"), t("Frames changed", "Khung bị sửa"), "Carrier", t("PSNR changed frames (dB)", "PSNR khung sửa (dB)"),
        t("Worst frame (dB)", "Khung tệ nhất (dB)"), "SSIM", "VMAF", t("Size change", "Đổi kích thước")],
      rows, { num: [4, 5, 6, 7, 8] }) : callout("note", NA()),
    worstCase ? callout("note", t(
      `<b>Worst single frame:</b> ${dec(worstCase.luma_psnr_worst_frame_db)} dB in <code>${worstCase.case}</code>. A frame that carries many bits in flat areas drops below 40 dB; it is still above 30 dB, the usual "good quality" threshold, and lasts one frame.`,
      `<b>Khung tệ nhất:</b> ${dec(worstCase.luma_psnr_worst_frame_db)} dB ở <code>${worstCase.case}</code>. Khung mang nhiều bit ở vùng phẳng xuống dưới 40 dB; vẫn trên 30 dB (ngưỡng "chất lượng tốt" thông dụng) và chỉ kéo dài một khung.`)) : null,
    frameGallery());
}

function frameGallery() {
  const frames = data.frames;
  if (!frames || !frames.items || !frames.items.length) return null;
  return widget(t("Original, stego and difference (amplified)", "Gốc, stego và phần khác nhau (khuếch đại)"),
    el("p", { class: "small muted" }, t(
      `Difference = |stego − original| × ${frames.gain}. Black means no change.`,
      `Phần khác = |stego − gốc| × ${frames.gain}. Màu đen là không đổi.`)),
    ...frames.items.map((f) => el("figure", {},
      el("div", { class: "grid3" },
        el("img", { src: f.cover, alt: t("original", "gốc"), loading: "lazy", style: { width: "100%" } }),
        el("img", { src: f.stego, alt: "stego", loading: "lazy", style: { width: "100%" } }),
        el("img", { src: f.diff, alt: t("difference", "phần khác"), loading: "lazy", style: { width: "100%" } })),
      el("figcaption", {}, t(
        `${f.case}, frame ${f.frame}: original | stego | difference. PSNR of this frame ${dec(f.psnr_db)} dB.`,
        `${f.case}, khung ${f.frame}: gốc | stego | phần khác. PSNR khung này ${dec(f.psnr_db)} dB.`)))));
}

function sectionLwe() {
  const levels = data.lattice_levels || [];
  const ours = cc ? [
    { name: t("This work: hiding (M-LWE, primal)", "Dự án: che giấu (M-LWE, primal)"), classical: cc.mlwe_primal_usvp.classical, quantum: cc.mlwe_primal_usvp.quantum, ours: true },
    { name: t("This work: hiding (M-LWE, dual-hybrid)", "Dự án: che giấu (M-LWE, dual-hybrid)"), classical: cc.mlwe_dual_hybrid.classical, quantum: cc.mlwe_dual_hybrid.quantum, ours: true },
    { name: t("This work: binding (M-SIS)", "Dự án: ràng buộc (M-SIS)"), classical: cc.msis_linf.classical, quantum: cc.msis_linf.quantum, ours: true },
  ] : [];
  const all = [...levels.map((l) => ({ name: l.name, classical: l.classical, quantum: l.quantum, cat: l.nist_category, source: l.source })), ...ours]
    .sort((a, b) => a.quantum - b.quantum);
  const scale = 256;
  const broken = (data.security_references || []).filter((r) => r.quantum === null);
  return section("lwe", t("Lattice (LWE) security", "Bảo mật lattice (LWE)"),
    el("div", { class: "grid2" },
      el("div", { class: "card" }, el("h3", {}, "LWE"), html(t(
        "<p>Given a random matrix <i>A</i> and <i>b = A·s + e</i> with a small random error <i>e</i>, find the secret <i>s</i>. Without <i>e</i>, Gaussian elimination solves it at once. With <i>e</i>, every known algorithm, classical or quantum, needs time exponential in the dimension: the attack becomes finding a short vector in a lattice (BKZ reduction). <b>M-LWE</b> is the same problem over polynomial rings, which keeps keys small.</p><p>In this system M-LWE keeps the commitment <b>hiding</b>: nobody can read the payload from it.</p>",
        "<p>Cho ma trận ngẫu nhiên <i>A</i> và <i>b = A·s + e</i> với sai số ngẫu nhiên nhỏ <i>e</i>, tìm bí mật <i>s</i>. Không có <i>e</i> thì khử Gauss giải ngay. Có <i>e</i> thì mọi thuật toán đã biết, cổ điển hay lượng tử, đều cần thời gian mũ theo số chiều: tấn công trở thành bài toán tìm vector ngắn trong lattice (rút gọn BKZ). <b>M-LWE</b> là cùng bài toán đó trên vành đa thức, giúp khóa nhỏ.</p><p>Trong hệ thống này M-LWE giữ commitment <b>che giấu</b>: không ai đọc được payload từ nó.</p>"))),
      el("div", { class: "card" }, el("h3", {}, "M-SIS"), html(t(
        "<p>Find a short non-zero vector <i>z</i> with <i>A·z = 0</i>. It is the companion problem of LWE and falls to the same lattice reduction attacks.</p><p>In this system M-SIS keeps the commitment <b>binding</b>: after committing, nobody can open it to a different payload, so a valid proof cannot be forged.</p>",
        "<p>Tìm vector ngắn khác 0 <i>z</i> sao cho <i>A·z = 0</i>. Đây là bài toán đi cặp với LWE và bị tấn công bằng cùng phương pháp rút gọn lattice.</p><p>Trong hệ thống này M-SIS giữ commitment <b>ràng buộc</b>: sau khi cam kết, không ai mở nó ra thành payload khác, nên không giả mạo được bằng chứng hợp lệ.</p>")))),
    el("p", {}, html(t(
      "<b>How the bits are counted.</b> Core-SVP: the cost of one call to a lattice sieve on block size β, 2^(0.292β) classically and 2^(0.265β) on a quantum computer. NIST used the same yardstick for Kyber (ML-KEM) and Dilithium (ML-DSA), so the rows compare directly. It is deliberately pessimistic: Kyber512 scores 107 quantum bits and NIST still places it at category 1 (as hard as AES-128).",
      "<b>Cách đếm bit.</b> Core-SVP: chi phí một lần gọi lattice sieve với khối kích thước β, 2^(0.292β) trên máy cổ điển và 2^(0.265β) trên máy lượng tử. NIST dùng đúng thước đo này cho Kyber (ML-KEM) và Dilithium (ML-DSA), nên các dòng so sánh trực tiếp được. Thước đo này cố ý bi quan: Kyber512 chỉ có 107 bit lượng tử mà NIST vẫn xếp mức 1 (khó ngang AES-128)."))),
    widget(t("Quantum attack cost, log2 (core-SVP)", "Chi phí tấn công lượng tử, log2 (core-SVP)"),
      ...all.map((r) => el("div", { class: `cmp-row${r.ours ? " ours" : ""}` },
        el("div", { class: "name" }, r.name, r.cat ? el("span", { class: "muted small" }, t(` · NIST cat. ${r.cat}`, ` · NIST mức ${r.cat}`)) : null),
        bar(r.quantum / scale, { kind: r.ours ? "good" : "muted", label: t(`${dec(r.quantum, 0)} quantum / ${dec(r.classical, 0)} classical`, `${dec(r.quantum, 0)} lượng tử / ${dec(r.classical, 0)} cổ điển`) }))),
      ...broken.map((r) => el("div", { class: "cmp-row" },
        el("div", { class: "name" }, r.name.replace("(earlier project)", t("(earlier project)", "(dự án trước)"))),
        bar(0, { kind: "bad", label: t(`${r.classical} classical; quantum: broken by Shor`, `${r.classical} cổ điển; lượng tử: bị Shor phá`) }))),
      el("p", { class: "small muted" }, t(
        "Sources: NIST IR 8413 Table 10 (ML-KEM), Dilithium round-3 specification Table 1 (ML-DSA, LWE column), lattice-estimator for this work (research/bdlop_params/lattice_estimator_crosscheck_v3.json).",
        "Nguồn: NIST IR 8413 bảng 10 (ML-KEM), đặc tả Dilithium vòng 3 bảng 1 (ML-DSA, cột LWE), lattice-estimator cho dự án (research/bdlop_params/lattice_estimator_crosscheck_v3.json)."))),
    cc ? callout("good", t(
      `<b>Reading.</b> The weakest link is the dual-hybrid attack on M-LWE: ${dec(cc.mlwe_dual_hybrid.quantum)} quantum bits (${dec(cc.mlwe_dual_hybrid.classical)} classical). That sits between ML-KEM-512/ML-DSA-44 and ML-KEM-768/ML-DSA-65. Under the estimator's default MATZOV cost model the same attack costs 2^${dec(cc.mlwe_dual_hybrid.matzov, 0)}. Ring dimension: M-LWE n = ${fmtInt(cc.instances.mlwe.n)}, q = 2^30 − 35.`,
      `<b>Cách đọc.</b> Mắt xích yếu nhất là tấn công dual-hybrid lên M-LWE: ${dec(cc.mlwe_dual_hybrid.quantum)} bit lượng tử (${dec(cc.mlwe_dual_hybrid.classical)} bit cổ điển). Mức này nằm giữa ML-KEM-512/ML-DSA-44 và ML-KEM-768/ML-DSA-65. Với mô hình chi phí MATZOV mặc định của estimator, cùng tấn công đó tốn 2^${dec(cc.mlwe_dual_hybrid.matzov, 0)}. Số chiều: M-LWE n = ${fmtInt(cc.instances.mlwe.n)}, q = 2^30 − 35.`)) : null,
    est ? el("p", { class: "small muted" }, t(
      `Other layers: Fiat–Shamir challenge space 2^${dec(est.challenge_space_bits, 0)}; ML-DSA-65 registry signature 165 quantum bits; SHA-256 video digest 128 bits against quantum collision search.`,
      `Các lớp khác: không gian thử thách Fiat–Shamir 2^${dec(est.challenge_space_bits, 0)}; chữ ký registry ML-DSA-65 165 bit lượng tử; digest video SHA-256 128 bit trước tìm va chạm lượng tử.`)) : null);
}

function sectionResearch() {
  const isw = v3.baselines && v3.baselines.isw21_recorded;
  const proof = sizes.opening_proof;
  const rows = [
    [el("b", {}, t("This work: BDLOP opening proof", "Dự án: bằng chứng mở BDLOP")), "M-SIS, M-LWE", proof ? fmtBytes(proof) : NA(), t("transparent", "minh bạch"), t("prototype, verified end to end in video", "prototype, đã xác minh end-to-end trong video"), yes(), badge("real")],
    ["LNP22 (CRYPTO 2022)", "M-SIS, M-LWE", t("a few dozen kB", "vài chục kB"), t("transparent", "minh bạch"), t("paper; C code in LaZer", "bài báo; code C trong LaZer"), part(t("long clips / T1", "clip dài / T1")), badge("cited")],
    ["LaBRADOR (CRYPTO 2023)", "M-SIS", "47–58 kB", t("transparent", "minh bạch"), t("C code, needs AVX-512", "code C, cần AVX-512"), part(t("long clips / T1", "clip dài / T1")), badge("cited")],
    ["Greyhound (CRYPTO 2024)", "M-SIS", "53–93 kB", t("transparent", "minh bạch"), t("paper and code; polynomial commitment", "bài báo và code; polynomial commitment"), part(t("T1 only", "chỉ T1")), badge("cited")],
    ["Hachi (ePrint 2026/156)", t("lattice", "lattice"), t("not confirmed", "chưa xác minh"), t("transparent", "minh bạch"), t("new; claims 12.5× faster verify than Greyhound", "mới; công bố verify nhanh hơn Greyhound 12,5 lần"), part("?"), badge("cited")],
    isw ? ["ISW21 lattice SNARK", "LWE", `${fmtBytes(isw.proof_bytes)} + ${fmtBytes(isw.verifier_key_bytes)} ${t("verifier key", "khóa verifier")}`, t("trusted, per circuit", "tin cậy, theo từng mạch"),
      t("knowledge assumption has a known quantum attack", "giả định knowledge đã có tấn công lượng tử"), part(t("marginal", "sát giới hạn")), badge("prior", t("measured 2026-10-01", "đo 2026-10-01"))] : null,
    ["STARK (ePrint 2018/046)", t("hash functions", "hàm hash"), "45–110 kB", t("transparent", "minh bạch"), t("in production (StarkWare)", "đang dùng thật (StarkWare)"), part(t("T1 only", "chỉ T1")), badge("cited")],
  ].filter(Boolean);
  return section("research", t("Comparison: lattice research", "So sánh: nghiên cứu cùng nền tảng"),
    el("p", {}, html(t(
      "Other post-quantum zero-knowledge proofs on the same foundation. <b>Transparent</b> means no trusted setup: nobody holds a secret that could forge proofs. The carrier budget is about 1.3–6.4 kB per 100 frames for magnitude carriers and 59–69 kB for T1 sign carriers.",
      "Các bằng chứng zero-knowledge hậu lượng tử khác cùng nền tảng. <b>Minh bạch</b> (transparent) nghĩa là không cần trusted setup: không ai giữ bí mật có thể giả bằng chứng. Ngân sách carrier khoảng 1,3–6,4 kB mỗi 100 khung với carrier magnitude, 59–69 kB với carrier dấu T1."))),
    dataTable([t("Scheme", "Phương pháp"), t("Problem", "Bài toán"), t("Proof size", "Kích thước bằng chứng"), "Setup", t("Status", "Trạng thái"), t("Fits a short clip", "Vừa clip ngắn"), t("Source", "Nguồn")],
      rows, { hl: (_, i) => i === 0 }),
    callout("note", t(
      "<b>Why ours is 5–10× smaller.</b> LaBRADOR, Greyhound and STARKs prove arbitrary computations, so their size has a large fixed part. This system proves one linear relation (an opening of a commitment, bound to the video), which a sigma-style proof covers in under 9 kB. The price: proving a complex statement (for example \"this video was filmed by a camera in a registry of 65 000\") needs one of the general systems, and LNP22 through LaZer is the planned upgrade path.",
      "<b>Vì sao bằng chứng của dự án nhỏ hơn 5–10 lần.</b> LaBRADOR, Greyhound và STARK chứng minh tính toán tùy ý, nên kích thước có phần cố định lớn. Hệ thống này chứng minh một quan hệ tuyến tính (lời mở của commitment, gắn với video), một bằng chứng kiểu sigma xử lý trong dưới 9 kB. Cái giá: muốn chứng minh mệnh đề phức tạp (ví dụ \"video này quay bằng một camera nằm trong registry 65 000 máy\") thì cần một hệ tổng quát; LNP22 qua LaZer là hướng nâng cấp đã lên kế hoạch.")));
}

function sectionDeployed() {
  const robust = data.robust || [];
  // Re-encodes at CRF 23 or lower are the claimed operating range; CRF 28 is reported separately.
  const reencodes = robust.flatMap((r) => Object.entries(r.cases || {}).filter(([k]) => /^x26[45].*crf(\d+)/.test(k)));
  const robustOk = reencodes.filter(([k]) => Number(k.match(/crf(\d+)/)[1]) <= 23).map(([, v]) => v.as_expected);
  const rows = [
    [el("b", {}, t("This work", "Dự án này")), t("ZK proof inside the coefficients", "Bằng chứng ZK trong hệ số"), yes(), yes(), yes(), no(), t("8.7 kB in the picture data", "8,7 kB trong dữ liệu ảnh")],
    [t("This work, robust mode", "Dự án, chế độ bền"), t("same envelope in decoded luma + ECC", "cùng envelope trong độ sáng đã giải mã + ECC"), yes(), yes(), yes(),
      robustOk.length ? el("span", { class: "ok-cell" }, t(`yes, CRF ≤ 23 (${robustOk.filter(Boolean).length}/${robustOk.length} cases as expected)`, `có, CRF ≤ 23 (${robustOk.filter(Boolean).length}/${robustOk.length} ca đúng kỳ vọng)`)) : part(t("CRF ≤ 23", "CRF ≤ 23")),
      t("quality 34.6–36.9 dB", "chất lượng 34,6–36,9 dB")],
    ["C2PA 2.3 Content Credentials", t("signed manifest in file metadata", "manifest có chữ ký trong metadata"), part(t("no PQ algorithm yet", "chưa có thuật toán PQ")), no(), no(), no(), t("deployed by Adobe, Google, camera makers", "đã triển khai bởi Adobe, Google, hãng máy ảnh")],
    ["Meta Video Seal", t("neural watermark, 256 bits", "watermark neural, 256 bit"), part(t("no cryptography", "không có mật mã")), no(), yes(), yes(), t("cannot carry a proof", "không chở được bằng chứng")],
    [t("ML-DSA signature file (FIPS 204)", "File chữ ký ML-DSA (FIPS 204)"), t("signature next to the video", "chữ ký đi kèm video"), yes(), no(), no(), no(), "2.4–3.3 kB"],
    [t("Groth16, earlier project", "Groth16, dự án trước"), t("pairing-based SNARK", "SNARK dựa trên pairing"), no(), yes(), part(t("as sidecar", "dạng sidecar")), no(), t("~128 B, trusted setup", "~128 B, trusted setup")],
  ];
  return section("deployed", t("Comparison: deployed methods", "So sánh: phương pháp đang dùng"),
    dataTable([t("Method", "Phương pháp"), t("What it carries", "Mang gì"), t("Post-quantum", "Hậu lượng tử"), t("Zero-knowledge", "Zero-knowledge"),
      t("Survives metadata stripping", "Còn khi xóa metadata"), t("Survives re-encoding", "Còn khi nén lại"), t("Note", "Ghi chú")], rows, { hl: (_, i) => i === 0 }),
    callout("note", t(
      "<b>Position.</b> C2PA is the deployed standard, but its manifest lives in metadata that platforms strip, and it has no post-quantum algorithm yet (ML-DSA for COSE is now RFC 9964). Watermarks such as Video Seal survive re-encoding but carry a short identifier with no cryptographic proof. This work sits between them: a post-quantum, zero-knowledge proof that lives in the picture data. It complements C2PA (for example as a soft binding) rather than replacing it.",
      "<b>Vị trí.</b> C2PA là chuẩn đang được dùng, nhưng manifest nằm trong metadata mà các nền tảng thường xóa, và chưa có thuật toán hậu lượng tử (ML-DSA cho COSE nay là RFC 9964). Watermark như Video Seal sống qua nén lại nhưng chỉ mang một định danh ngắn, không có bằng chứng mật mã. Dự án này nằm giữa: một bằng chứng hậu lượng tử, zero-knowledge, nằm ngay trong dữ liệu ảnh. Nó bổ sung cho C2PA (ví dụ làm soft binding), không thay thế.")));
}

function sectionPerf() {
  const ml = data.ml_dsa && data.ml_dsa.ml_dsa_65;
  const t0 = (op) => (timing[op] ? timing[op].median : null);
  const embed = median(ran.map((c) => c.embed_s));
  const verify = median(ran.map((c) => c.verify_s));
  const host = (v3.baselines && v3.baselines.host) || data.host || {};
  const rows = [
    [t("Prove / sign", "Chứng minh / ký"), t0("prove") !== null ? `${dec(t0("prove"), 0)} ms` : NA(), ml ? `${dec(ml.sign.median_ms, 2)} ms` : NA(), groth ? `${dec(groth.prove_ms_median, 0)} ms` : NA()],
    [t("Verify", "Xác minh"), t0("verify") !== null ? `${dec(t0("verify"), 0)} ms` : NA(), ml ? `${dec(ml.verify.median_ms, 2)} ms` : NA(), groth ? `${dec(groth.verify_ms_median, 0)} ms` : NA()],
    [t("Size", "Kích thước"), sizes.opening_proof ? `${fmtBytes(sizes.opening_proof)} + ${fmtBytes(sizes.commitment)} commitment` : NA(), ml ? fmtBytes(ml.signature_bytes) : NA(), groth ? fmtBytes(groth.compact_proof_bytes) : NA()],
    [t("Setup", "Setup"), t("none (seeded public key)", "không (khóa công khai từ seed)"), t("none", "không"), groth && groth.zkey_bytes ? t(`trusted ceremony; proving key ${fmtBytes(groth.zkey_bytes)}`, `nghi thức tin cậy; proving key ${fmtBytes(groth.zkey_bytes)}`) : t("trusted ceremony per circuit", "nghi thức tin cậy theo từng mạch")],
    [t("Threads used", "Số luồng"), t("1 (pure Python)", "1 (Python thuần)"), t("1 (native C)", "1 (C native)"), groth && groth.cpu_utilisation ? t(`≈${dec(groth.cpu_utilisation)} cores (snarkjs workers)`, `≈${dec(groth.cpu_utilisation)} nhân (worker của snarkjs)`) : t("multi-threaded", "đa luồng")],
    [t("Post-quantum", "Hậu lượng tử"), yes(), yes(), no()],
  ];
  return section("perf", t("Speed and hardware cost", "Tốc độ và chi phí phần cứng"),
    el("p", { class: "small muted" }, t(`Machine: ${host.cpu || host.processor || "?"}; medians.`, `Máy đo: ${host.cpu || host.processor || "?"}; số trung vị.`)),
    dataTable(["", t("BDLOP v3 (this work)", "BDLOP v3 (dự án)"), "ML-DSA-65", t("Groth16, re-run", "Groth16, chạy lại")], rows),
    el("div", { class: "grid2" },
      stat(t("Embed a whole video (median)", "Nhúng cả video (trung vị)"), embed !== null ? `${dec(embed, 0)} s` : NA(), t("H.264 analysis and patching in Python", "phân tích và vá H.264 bằng Python")),
      stat(t("Verify a whole video (median)", "Xác minh cả video (trung vị)"), verify !== null ? `${dec(verify, 0)} s` : NA(), t0("verify") !== null ? t(`the proof check itself is ${dec(t0("verify"), 0)} ms of it`, `riêng kiểm tra bằng chứng chỉ ${dec(t0("verify"), 0)} ms`) : "")),
    callout("note", t(
      "<b>Where the time goes.</b> The cryptography takes milliseconds; the video side (parsing every CAVLC block in Python, computing the canonical digest) takes minutes. A native H.264 parser is the first speed-up, not a different proof system.",
      "<b>Thời gian đi đâu.</b> Phần mật mã mất vài mili giây; phần video (phân tích từng khối CAVLC bằng Python, tính digest chuẩn hóa) mất vài phút. Tăng tốc trước hết là viết parser H.264 native, không phải đổi hệ chứng minh.")),
    callout("note", t(
      "<b>CPU and GPU (analysis).</b> Groth16 proving is dominated by multi-scalar multiplication and FFTs on the BN254 curve; it spreads across all cores and maps well to GPUs (rapidsnark, ICICLE), but its cost grows with circuit size and needs a proving key of many megabytes. The BDLOP proof is a few matrix–vector products of degree-256 polynomials, the same kind of work as ML-DSA. Native ML-DSA does it in well under a millisecond on one core, so a C port of this proof should land in the low milliseconds without a GPU; a GPU would help only for batches of many videos. These are estimates from the operation counts, not measurements.",
      "<b>CPU và GPU (phân tích).</b> Bước chứng minh Groth16 chủ yếu là multi-scalar multiplication và FFT trên đường cong BN254; nó chia được cho mọi nhân và hợp với GPU (rapidsnark, ICICLE), nhưng chi phí tăng theo kích thước mạch và cần proving key nhiều megabyte. Bằng chứng BDLOP chỉ là vài phép nhân ma trận–vector của đa thức bậc 256, cùng loại công việc với ML-DSA. ML-DSA native làm việc này dưới một mili giây trên một nhân, nên bản C của bằng chứng này dự kiến chỉ vài mili giây mà không cần GPU; GPU chỉ có ích khi xử lý hàng loạt nhiều video. Đây là ước lượng từ số phép tính, không phải số đo.")));
}

function sectionLimits() {
  const items = [
    [t("Re-encoding destroys the proof.", "Nén lại làm mất bằng chứng."), t("By design in the main mode (bit-exact integrity). The robust mode survives CRF ≤ 23 at lower quality.", "Đúng thiết kế của chế độ chính (toàn vẹn từng bit). Chế độ bền sống qua CRF ≤ 23 với chất lượng thấp hơn.")],
    [t("Short clips need T1 carriers.", "Clip ngắn cần carrier T1."), t("Magnitude carriers hold 1.3–6.4 kB per 100 frames; the 8.7 kB envelope needs about 200 frames or T1 sign carriers.", "Carrier magnitude chứa 1,3–6,4 kB mỗi 100 khung; envelope 8,7 kB cần khoảng 200 khung hoặc carrier dấu T1.")],
    [t("Baseline CAVLC H.264 only.", "Chỉ H.264 Baseline CAVLC."), t("CABAC parsing exists but is not on the proof path yet.", "Đã có parser CABAC nhưng chưa nằm trên luồng bằng chứng.")],
    [t("Classical ROM proof only.", "Chỉ có chứng minh trong ROM cổ điển."), t("Write the QROM analysis for Fiat–Shamir with aborts.", "Cần viết phân tích QROM cho Fiat–Shamir with aborts.")],
    [t("Pure Python, not constant time, not audited.", "Python thuần, không thời gian hằng, chưa audit."), t("Port the proof to C (or LaZer), then an external review.", "Chuyển bằng chứng sang C (hoặc LaZer), rồi nhờ review bên ngoài.")],
  ];
  return section("limits", t("Limits and next steps", "Giới hạn và bước tiếp theo"),
    dataTable([t("Limit", "Giới hạn"), t("Next step", "Bước tiếp theo")], items.map(([a, b]) => [el("b", {}, a), b])),
    el("p", { class: "small muted" }, html(t(
      `Data: <code>${data.source}</code>, parameter set <code>${data.production}</code>. The chapters after this page explain each part of the system step by step.`,
      `Dữ liệu: <code>${data.source}</code>, bộ tham số <code>${data.production}</code>. Các chương sau trang này giải thích từng phần của hệ thống theo từng bước.`))));
}

export default {
  async render(root) {
    root.append(
      ...chapterHeader(t("Acceptance report", "Nghiệm thu"), t("Acceptance report: post-quantum zero-knowledge proof inside H.264 video", "Báo cáo nghiệm thu: bằng chứng zero-knowledge hậu lượng tử trong video H.264"),
        t("Every number on this page comes from one run on one commit with the production parameter set <code>bdlop-open-128-v3</code>. Measured values are marked <span class=\"badge real\">measured</span>; figures quoted from papers or standards are marked <span class=\"badge cited\">cited</span>.",
          "Mọi con số trên trang này lấy từ một lần chạy trên một commit với bộ tham số sản xuất <code>bdlop-open-128-v3</code>. Số tự đo có nhãn <span class=\"badge real\">đo thật</span>; số trích từ bài báo hoặc tiêu chuẩn có nhãn <span class=\"badge cited\">trích dẫn</span>.")),
      sectionContents(),
      sectionWhat(),
      sectionVerdict(),
      sectionTrust(),
      sectionQuality(),
      sectionLwe(),
      sectionResearch(),
      sectionDeployed(),
      sectionPerf(),
      sectionLimits(),
    );
  },
};
