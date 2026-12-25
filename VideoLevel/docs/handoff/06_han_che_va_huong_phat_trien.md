# Giới hạn và hướng phát triển

Mục đích: liệt kê trung thực các giới hạn và việc còn lại, kèm nơi mỗi mục được xử lý/theo dõi.
cập nhật: 2026-12-10

Theo dõi chính: `docs/ROADMAP.md` (giai đoạn A → Q2, giai đoạn B → Q1) và
`docs/review/QUESTIONS.md` (câu hỏi mở cho reviewer mật mã).

## 1. Giới hạn mật mã

| Giới hạn | Mô tả | Theo dõi ở |
|---|---|---|
| ~~M-SIS quantum 127 < 128~~ (đã giải quyết 2026-10-26) | Bộ v3 nâng rank M-SIS lên 7: binding 172 / 156 bit; giá: envelope +7 %. | `CROSSCHECK.md` (v3) |
| **Soundness là "relaxed"** | Extractor chỉ cho relaxed opening (`‖r̄‖∞ ≤ 2B`), binding theo relaxed opening với chặn ℓ∞ lớn `8κB` (`β/q ≈ 1/17`); view ℓ2 vô nghĩa. | SPEC §4.3–4.4; QUESTIONS Q2, Q4 |
| **FS-with-aborts chưa chứng minh đầy đủ** | Mô phỏng prover-aborting trong classical ROM dựa trên lập luận min-entropy; cần reviewer xác nhận không vướng lỗi mà Barbosa et al. (2023) chỉ ra. Không có định lý QROM ("plausibly post-quantum"). | SPEC §4.2, §5; QUESTIONS Q1, Q10 |
| **Một khóa cam kết toàn cục** | `ck` nở từ `parameter_id`, dùng chung mọi user/registry; một lần rút gọn lattice ~2^140 phá binding cho mọi cam kết. | QUESTIONS Q9 (D9, mở) |
| **Cần review mật mã bên ngoài** | Hệ tự hiện thực, chưa kiểm toán. Một bài Q1 cần chuyên gia lattice đọc lại chứng minh. | ROADMAP B4; gói review `docs/review/` |

## 2. Giới hạn hệ thống và phạm vi

- **In-band ràng buộc cam kết, không ràng buộc con người**: chế độ in-band chỉ
  chứng minh biết opening của một cam kết; nó **không** xác thực người tạo. Liên
  kết cam kết ↔ người đến từ registry (registered) + holder id, và vẫn phải tin
  issuer. (SPEC §4.8)
- **Dễ vỡ khi mã hóa lại**: carrier ở mức hệ số CAVLC; transcode/re-encode gần
  như chắc chắn phá bằng chứng. Hệ hướng tới toàn vẹn luồng bit, không chịu
  được chỉnh sửa hợp lệ.
- **CABAC mới là bản thử**: Main/High CABAC đã chạy E2E và có test
  (`docs/CABAC_SUPPORT.md`), nhưng chưa có sweep đánh giá đầy đủ như luồng
  CAVLC; giới hạn kỹ thuật ở §3.
- **Giới hạn dung lượng**: clip QP cao hoặc nhiều chuyển động có thể không đủ
  chứa envelope; GOP>1 giảm dung lượng mạnh (xem `05_ket_qua.md` §6).
- **Thách thức phiên tương tác (một-lần)**: chống phát lại cần verifier cấp và
  tiêu thụ thách thức qua `SessionChallengeStore`; stateless mode **không** chống
  phát lại (chỉ chạy với `allow_replay=True`), và **không** chế độ nào chống
  relay. (QUESTIONS Q13)
- **Phát hiện được bởi steganalysis học máy ở một số carrier**: magnitude khó
  phát hiện (P_E ~0.4–0.47), nhưng **t1-spread** dễ hơn (CNN: P_E 0.15–0.31); khuếch đại
  biên độ làm lộ rõ. Bộ dò FLD (`benchmark/results/v3/ml_eval.json`) và CNN
  (`benchmark/results/cnn_v3/`) đều đã đo dưới v3. (`docs/CNN_STEGANALYSIS.md`,
  `docs/CARRIERS_VA_CHUNKING.md`)

## 3. Giới hạn kỹ thuật / chất lượng mã

- **Phiên bản tham số**: sản xuất là `bdlop-open-128-v3` (2026-10-26). Mọi số
  đo hiện hành nằm ở `benchmark/results/v3/` (sweep 2026-11-20, E2E toàn hệ 8/8
  chế độ); CNN v3 ở `benchmark/results/cnn_v3/`; ngoại lệ là HD (v2), xem `07_checklist_ban_giao.md` §3.
  Codec policy v2 đã là mặc định.
- **Chế độ offline theo epoch**: chỉ chống phát lại theo từng verifier và
  trong cửa sổ `max_age_epochs`; không thay thế phiên tương tác khi cần chống
  phát lại toàn cục (SPEC §3.7).
- **Đính kèm range proof**: tốn 46–74 KB carrier (cần clip ≥ ~1 300 khung CIF)
  và vẫn lộ độ dài lớp `L` (giấu độ dài thật bằng đệm).
- **CABAC (Main/High)** (`docs/CABAC_SUPPORT.md`): chỉ lát I/IDR mang
  carrier, lát P/B khoá từng byte; chưa MBAFF/interlace, 4:2:2/4:4:4, >8 bit,
  lossless; lát IDR stego luôn khác libx264 ở byte cuối (flush chuẩn tắc) —
  dấu vết cấu trúc mà bộ dò có thể học; Python thuần chậm (~0,1 s/lát CIF).
- **Chế độ bền (semi-fragile)** (`docs/ROBUST_MODE.md`): xác thực bán-mong
  manh, không phải toàn vẹn chính xác — sửa giữ mọi trung bình luma ô 64×64
  trong ~8 mức và trung bình màu ô 128×128 (mẫu mỗi 6 khung) trong ~16 mức sẽ
  lọt; không bền với resize/crop; CRF 28 trên nội dung tĩnh hỏng ở
  300 khung CIF; QIM Δ 64–80 không che giấu; khoá đồng bộ công khai cho phép
  xoá (không giả) dấu.
- **Python không constant-time**: số nguyên lớn Python + vòng lặp rejection phụ
  thuộc dữ liệu → có kênh thời gian. Không dùng cho môi trường cần chống kênh
  phụ. (SPEC §7)
- **Chưa chạy trên thiết bị biên thật**: thời gian trên Raspberry Pi 5 là ước lượng từ số đo trên
  máy phát triển (`04_van_hanh.md`). Khoảng 80% thời gian kiểm chứng nằm ở bộ phân tích bitstream
  bằng Python, phần lattice chỉ 0,2%, nên bước đầu là viết lại bộ phân tích này bằng mã máy.
- **Kiểm thử chủ yếu là "chạy đúng"**: bộ test xác minh tính đúng chức năng và
  đối chiếu claim↔code (`docs/review/CLAIMS.md`). Fuzz mới có quy mô nhỏ (parser
  CABAC, `verify_video_proof` với clip đột biến trong
  `test_video_tool_limits.py`, `docs/review/SECURITY_REVIEW.md`), chưa có
  stress/fuzz diện rộng hay fuzz theo độ phủ; nhiều reduction/mô phỏng không có test thực thi
  (CLAIMS §"Gaps"). Phân phối đầu ra của simulator và tính đồng đều của
  SampleInBall/ternary sampler mới được lập luận, chưa kiểm thống kê mạnh.

## 4. Hướng phát triển và trạng thái (theo `docs/ROADMAP.md`)

Giai đoạn A (đủ chuẩn Q2) đã xong: A0 thí nghiệm (sweep v3), A1 gia cố mã, A2
hiệu năng verify (4,8×), A3 tái lập + CI, A5 mô hình + chứng minh, A6 CNN
steganalysis (số v1). A4 (bản thảo) bị bỏ khi bản thảo bị xóa 2026-10-28.

Giai đoạn B (hướng Q1):

- **B1** embedding thích nghi (STC): đã có mã và E2E; P_E học máy chỉ tăng nhẹ
  (0,41 → 0,43); chi phí `high-frequency` mới mô phỏng, chưa đo E2E.
- **B2** binary/payload-range proof: đã có và đã nối vào envelope in-band
  (phiên bản envelope 2, `--payload-range-bytes`).
- **B3** đánh giá rộng: GOP > 1 chỉ có `reg_gop8` chạy thật với v3 (các case
  GOP khác dùng `TOY`); 720p/1080p chỉ có số đo v2 (`benchmark/results/hd_v2/`).
- **B4** gói review mật mã: sẵn ở `docs/review/`; **chưa có người review ngoài**.

Các quyết định mở cho chủ mới được liệt kê trong `07_checklist_ban_giao.md` §4.
