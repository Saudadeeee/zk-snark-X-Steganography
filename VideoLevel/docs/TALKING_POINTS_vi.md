# Ghi chú trình bày: báo cáo tiến độ ngày 2026-11-20

Một trang cho buổi gặp. Mọi con số lấy từ `benchmark/results/v3/` (một commit, một máy, một bộ tham số
`bdlop-open-128-v3`); trang explainer (`#report`) có bảng và nguồn chi tiết.

## 1. Dự án làm gì (một câu)

Nhúng một bằng chứng zero-knowledge hậu lượng tử (lattice, M-LWE / M-SIS) vào bên trong video H.264, và
xác minh bằng chứng đó **chỉ từ video stego**: không cần file đi kèm, không cần video gốc. Bằng chứng gắn
với nội dung video, vị trí nhúng, một thử thách phiên dùng một lần và một relation registry ký bằng ML-DSA-65.

## 2. Đã đạt được gì

- **Chạy thật từ đầu đến cuối** trên clip chuẩn Xiph (CIF và 4CIF): 23/23 ca chạy được xác minh hợp lệ chỉ từ video stego;
  một cấu hình không vừa dung lượng được ghi là "skipped" chứ không bị bỏ đi (city CIF với carrier magnitude).
- **Mức bảo mật lượng tử:** mắt xích yếu nhất 150 bit lượng tử (165 bit cổ điển), đo bằng lattice-estimator
  độc lập. Cao hơn ML-KEM-512 / ML-DSA-44 (107 / 112), thấp hơn ML-KEM-768 / ML-DSA-65 (166 / 165).
- **Kích thước:** bằng chứng 8 672 B, envelope 8 741 B. Nhỏ hơn 5–10 lần so với LaBRADOR, Greyhound, STARK,
  vì chỉ chứng minh một quan hệ tuyến tính.
- **Chất lượng ảnh** (so với video cover trước khi nhúng): PSNR luma trung bình cả video 41–56 dB (39–48 dB
  nếu chỉ tính các khung bị sửa), SSIM ≥ 0,997, VMAF trung bình 95,2–99,99 (khung thấp nhất 89,1).
  Kích thước file đổi 0–4 byte, bitrate giữ nguyên.
- **Chống tấn công:** bộ tấn công 45/45 đúng kỳ vọng; 27/27 lần lật bit bị từ chối; phát lại (replay) và sửa
  1 bit bị từ chối ở cả 12 ca có kiểm tra.
- **Mọi chế độ của hệ thống** (`benchmark/results/v3/system_e2e_check.json`): 8/8 chế độ (registered, in-band,
  T1, STC, chunk thích ứng, codec policy v1, GOP 8, range proof payload 32 B) xác minh chỉ từ video, 8/8 từ
  chối replay và sửa 1 bit. Lớn nhất là range proof: envelope 63 094 B trên 3 000 khung, nhúng 15 phút,
  xác minh 6,5 phút.

## 3. Vì sao tin được các con số

- Chạy lại toàn bộ trên một commit và một máy (Ryzen 5 5625U), script tái lập trong `scripts/ops/`.
- Known-answer test cho cả ba bộ tham số; 483 unit test pytest pass, 2 skip (một test quyền file POSIX trên Windows, một test cần cover không có), 5 bộ test script đều pass. Test CABAC và robust (chạy tay): 92 pass, 30 skip, tất cả skip vì thiếu `data/raw/foreman_cif_300f.y4m` (không có trong manifest dữ liệu).
- Mức bit lattice kiểm chéo bằng công cụ độc lập; dùng con số thấp nhất (dual-hybrid), không dùng con số đẹp hơn.
- Mỗi số trên trang có nhãn: đo trên máy này, trích dẫn, hoặc từ dự án trước.

## 4. So sánh (phần chính)

| So với | Điểm mạnh của dự án | Cái giá |
|---|---|---|
| C2PA (chuẩn công nghiệp) | sống trong chính video, không bị mất khi bóc metadata; hậu lượng tử | C2PA chưa có thuật toán hậu lượng tử, nhưng có hệ sinh thái lớn |
| Chữ ký ML-DSA kèm file | payload ẩn (zero-knowledge), không cần file kèm | bằng chứng lớn hơn chữ ký (8,7 kB so với 3,3 kB) |
| Groth16 (dự án trước) | an toàn trước máy tính lượng tử, không cần trusted setup | lớn hơn khoảng 60 lần (129 B); Groth16 đo lại trên cùng máy: prove 0,77 s, verify 0,39 s (snarkjs, tính cả khởi động Node), BDLOP prove 0,14 s, verify 18 ms |
| Video Seal (Meta, watermark học máy) | bảo mật chứng minh được bằng mật mã; chở 8 741 B | Video Seal chịu được nén lại, dự án này thì không |
| LaBRADOR, Greyhound, LNP22 | nhỏ hơn 5–10 lần, đã chạy trong video | chỉ chứng minh mệnh đề đơn giản |

## 5. Điểm yếu (nói thẳng)

- Khung tệ nhất: PSNR 31–42 dB tuỳ ca, thấp nhất 31,3 dB (container in-band QP 22), do lỗi lan theo intra
  prediction ở vùng phẳng; mắt thường khó thấy nhưng đo được. Container cũng có VMAF thấp nhất (95,2).
- Video không chịu được nén lại (fragile); chế độ robust riêng thì hỏng ở CRF 28.
- Mật mã tự cài đặt, chưa kiểm toán, chưa constant-time; Python thuần nên embed mất 1,5–8 phút cho 300 khung CIF
  và 3,5–13 phút cho 600 khung 4CIF (phần lớn là phân tích carrier, không phải mật mã); verify 1,3–6 phút.
- Chứng minh bảo mật chỉ trong ROM cổ điển; soundness dạng relaxed.

## 6. Bước tiếp theo

LNP22 qua LaZer cho mệnh đề phức tạp hơn; port phần nóng sang C/Rust; chứng minh trong QROM; kiểm toán độc lập.

## Câu hỏi có thể gặp

- **LWE là gì?** Cho *A* và *b = A·s + e* với sai số nhỏ *e*, tìm *s*. Không có *e* thì giải ngay; có *e* thì mọi
  thuật toán đã biết, kể cả lượng tử, đều tốn thời gian mũ. ML-KEM và ML-DSA của NIST dựa trên đúng bài toán này.
- **150 bit có đủ không?** NIST xếp ML-KEM-512 (107 bit cùng thước đo) vào mức 1, khó ngang AES-128.
- **Sao không chỉ ký ML-DSA?** Chữ ký lộ nội dung được ký và cần file kèm; bằng chứng ở đây giữ payload kín và
  nằm trong video.
