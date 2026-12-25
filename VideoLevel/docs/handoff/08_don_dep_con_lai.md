# Dọn dẹp còn lại (từ đợt dọn dẹp 10/2026)

Mục đích: ghi lại đợt dọn dẹp đã làm và danh sách file kết quả phải giữ.
Trích từ `docs/CLEANUP_INVENTORY.md` (nay đã xóa; tài liệu đó là một bản ghi
dọn dẹp tạm thời). **Bản đồ di dời/xóa file đầy đủ nằm trong git history
của đợt dọn dẹp 10/2026.** Đây chỉ giữ hai thứ một người duy trì còn cần:
trạng thái của đợt xóa second pass và các file kết quả phải giữ.

## 1. Xóa second pass (đã xong)

Danh sách xóa second pass từng ghi ở đây (31 script `benchmark/legacy/` không
test nào chạy, `latticezk_profile.py`, `verifier_blind_keyed.py`, các demo và
fixture native luôn bị skip, `legacy/docker/`, `legacy/ci.yml`, các tài liệu
baseline tiền-lattice trong `docs/legacy/` và các kết quả `sec*`/diagnostic cũ)
đã được xóa ở commit `e80b2b2` ("second-pass cleanup"). Danh sách đầy đủ: xem
commit đó. Không còn mục xóa nào chờ phê duyệt.

## 2. Giữ có chủ đích

- `benchmark/results/v3/**` và `cnn_v3/**` (kết quả hiện tại), `cnn_v1/**` (CNN lần đầu, để đối
  chiếu), `hd_v2/**` (thiếu nguồn HD; mỗi thư mục có README), `robust/**`.
- `sec1_quality_data.json` (đọc bởi `test_phase7_regression_cases`).
- `sec45_trust_evidence_data.json` và `trust_corpus_validation.json` (đọc bởi
  `src.legacy.trust.product_readiness` trong `test_future_trust_architecture`).
