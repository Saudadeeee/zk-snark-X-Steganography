# Yêu cầu hệ thống và khả năng triển khai trên thiết bị biên

Cập nhật 2026-12-25. Áp dụng cho bản cài đặt Python hiện tại, bộ tham số `bdlop-open-128-v3`.
Bản dùng trong báo cáo là mục "System requirements and deployment on an edge device"
(`sec:eval-edge`) của cả ba tài liệu trong `report/`.

**Kết luận.** Phần mật mã và các thao tác khóa phù hợp với Raspberry Pi 5. Nhúng và kiểm chứng
clip ngắn CIF hoặc 4CIF theo kiểu ngoại tuyến được ước lượng là khả thi, tính bằng phút. Xử lý
luồng trực tiếp thì không khả thi với bản cài đặt này. Thời gian trên Pi là **ước lượng**, chưa
đo trên bo mạch thật.

## 1. Phần mềm

| Thành phần | Yêu cầu |
|---|---|
| Python | 3.12 |
| FFmpeg | bản 6 trở lên, có libx264 (`ffmpeg` và `ffprobe` trên `PATH`) |
| Gói Python | `requirements.lock`; trên Linux ARM64 cài được hết bằng wheel dựng sẵn |
| glibc (Linux) | 2.34 trở lên, do `pqcrypto` |
| GPU, trình biên dịch | không cần |
| Mạng | không cần khi thử thách lấy từ epoch beacon có chữ ký |
| Video đầu vào | H.264 Baseline, CAVLC, all-intra (chế độ mặc định) |

## 2. Phần cứng: số đo

Cách đo: mỗi lệnh CLI chạy trong tiến trình riêng, ghim vào một số nhân nhất định, ghi thời gian
thực và bộ nhớ đỉnh của cả cây tiến trình (gồm FFmpeg). Máy đo: AMD Ryzen 5 5625U, 31,4 GiB RAM,
Python 3.12.13, FFmpeg 9.0.2. Clip `city`, QP 22, chế độ đăng ký, `--carrier t1-geo
--chunk-bytes 8741`. Cả 13 trường hợp đều được kiểm chứng thành công.

| Clip | Khung | Khung mỗi đoạn | Nhân | Nhúng | Kiểm chứng |
|---|---|---|---|---|---|
| CIF | 30 | 100 | 1 | 110 s | 93 s |
| CIF | 30 | 100 | 4 | 44 s, 0,7 GiB | 29 s, 0,7 GiB |
| CIF | 100 | 100 | 1 | 285 s | 265 s |
| CIF | 100 | 100 | 4 | 120 s, 2,1 GiB | 94 s, 2,0 GiB |
| CIF | 300 | 100 | 4 | 132 s, 2,1 GiB | 98 s, 1,9 GiB |
| CIF | 100 | 30 | 4 | 46 s, 0,7 GiB | 30 s, 0,7 GiB |
| 4CIF | 30 | 100 | 1 | 340 s | 297 s |
| 4CIF | 30 | 100 | 4 | 137 s, 2,2 GiB | 114 s, 2,1 GiB |
| 4CIF | 100 | 100 | 4 | 413 s, 7,2 GiB | 413 s, 7,1 GiB |
| 4CIF | 100 | 30 | 4 | 140 s, 2,2 GiB | 121 s, 2,2 GiB |

Nhận xét:

- Bộ nhớ phụ thuộc **độ phân giải và số khung mỗi đoạn**, không phụ thuộc độ dài video. Chỉ các
  đoạn chứa envelope được phân tích, các đoạn còn lại chỉ được băm.
- `--frames-per-segment 30` là cách chính để giảm RAM. Hai bên phải dùng cùng giá trị, và các đoạn
  đầu phải đủ chỗ cho envelope.
- Tạo khóa, chứng chỉ, sổ đăng ký và phiên: khoảng 0,5 s và 41 MiB mỗi lệnh.

## 3. Thời gian nằm ở đâu

Khi kiểm chứng 30 khung CIF (`stages_cif30.json`): khoảng 80% thời gian nằm ở bộ phân tích
bitstream viết bằng Python, phần lattice chỉ 0,2%. FFmpeg giải mã cùng 30 khung đó trong 77 ms
trên một nhân. Vì vậy giới hạn về tốc độ nằm ở bản cài đặt, không ở giao thức. Chưa đo được một
bộ phân tích bằng mã máy sẽ nhanh hơn bao nhiêu, nên không nêu con số.

## 4. Raspberry Pi 5

Bo mạch có bốn nhân Cortex-A76 ở 2,4 GHz [1] và các bản RAM từ 1 đến 16 GB [2].

Cách ước lượng thời gian, với T1 và T4 là số đo của máy đo ở một và bốn nhân:

- Giả định: một nhân của Pi chậm hơn một nhân của máy đo **2 đến 3 lần**. Đây là giả định, không
  có nguồn trích dẫn.
- Cận dưới: `2 × T4` (Pi tăng tốc theo số nhân như máy đo).
- Cận trên: `3 × T1 × 764 / 1604` (tăng tốc theo điểm Geekbench 6 đơn và đa nhân của Pi 5 [3]).

| Tác vụ (đoạn 30 khung) | Thời gian ước lượng | Bộ nhớ (đo trên máy đo) | Đánh giá |
|---|---|---|---|
| Tạo khóa, chứng chỉ, sổ đăng ký, phiên | dưới 1,6 s | 41 MiB | khả thi |
| Tạo proof | 0,29–0,43 s | nhỏ | khả thi |
| Kiểm tra proof | 0,04–0,05 s | nhỏ | khả thi |
| Kiểm chứng / nhúng clip CIF | 59–134 s / 88–157 s | 0,7 GiB | ngoại tuyến, bản 2 GB |
| Kiểm chứng / nhúng clip 4CIF | 228–425 s / 273–486 s | 2,2 GiB | ngoại tuyến, bản 4 GB |
| Kiểm chứng luồng CIF trực tiếp | gấp 56–113 lần thời lượng | | không khả thi |

Dòng cuối giả sử mỗi đoạn 100 khung mang một proof. Ngay máy đo cũng mất khoảng 28 lần thời lượng.

**Đã kiểm tra chức năng trên ARM64** (`arm64_functional.json`): máy ảo QEMU giả lập bốn nhân
Cortex-A76, 4 GiB, Ubuntu 24.04. 77 test KAT và BDLOP đạt. Video nhúng trên x86 được ARM chấp nhận
và ngược lại. Bản lật một bit và bản phát lại bị từ chối. Giả lập không cho biết tốc độ.

**Hệ điều hành.** Nên dùng Ubuntu 24.04 LTS arm64 [4], có sẵn Python 3.12 và FFmpeg 6.1 [5].
Raspberry Pi OS hiện tại dùng Python 3.13 [6], nên phải cài riêng Python 3.12.

## 5. Cách triển khai hợp lý hiện nay

- Pi quay và nén video. Việc nhúng và kiểm chứng chạy theo lô, trên Pi hoặc trên một máy mạnh hơn
  mà bên giữ khóa tin cậy.
- Dùng một proof cho cả tệp dài. Trên máy đo, thêm 200 khung CIF làm việc nhúng lâu thêm khoảng
  12 s, tức 1,8 lần thời lượng của chúng.
- Pi 5 không có bộ mã hóa H.264 phần cứng [7], nên bước nén bằng libx264 cũng dùng CPU.

Những điểm chưa giải quyết:

- Mã Python không chạy trong thời gian hằng. Người có quyền đo thời gian trên thiết bị nằm ngoài
  mô hình hiện tại.
- Khóa đồng bộ và bí mật của người giữ nằm trong tệp trên thiết bị, chưa dùng phần cứng bảo vệ khóa.
- Chưa có số đo nhiệt độ, điện năng và tốc độ trên bo mạch thật.

## 6. Đo trên bo mạch thật

```bash
python -m benchmark.latticezk_resource_profile --out THU_MUC
```

So kết quả với bảng ở mục 4, rồi thay ước lượng trong báo cáo bằng số đo.

## Nguồn

Số đo: `benchmark/results/resource_v3/`; driver: `benchmark/latticezk_resource_profile.py`,
`benchmark/latticezk_stage_profile.py`; công thức ước lượng: `report/tools/make_numbers.py`.

1. <https://www.raspberrypi.com/news/introducing-raspberry-pi-5/>
2. <https://www.raspberrypi.com/products/raspberry-pi-5/>
3. <https://www.raspberrypi.com/news/benchmarking-raspberry-pi-5/>
4. <https://documentation.ubuntu.com/release-notes/24.04/>
5. <https://packages.ubuntu.com/noble/arm64/ffmpeg>
6. <https://www.raspberrypi.com/documentation/computers/os.html>
7. Raspberry Pi Ltd, white paper RP-010033-WP-1, "H.264 encoding performance on Raspberry Pi 5 series computers"
