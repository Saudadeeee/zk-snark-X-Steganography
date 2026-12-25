"""Write the Vietnamese copies of the drawings, tables and charts of the short report.

The English sources stay the only place where numbers and geometry live:
figures/tikz/*.tex, generated/tables/*.tex and tools/make_figures.py. This
script replaces the words in them, and stops when a phrase it should replace
is no longer in the source, or when a chart shows a text it has no translation
for. An edit of the English text therefore cannot leave a stale copy behind.

Outputs (relative to report/): short-vi/generated/{tikz,tables}/*.tex,
short-vi/generated/fig_*.pdf

Run after make_numbers.py:  python report/tools/make_vi.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import make_figures as mf  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402
from matplotlib.text import Text
from matplotlib.ticker import Formatter  # noqa: E402

REPORT = Path(__file__).resolve().parents[1]
OUT = REPORT / "short-vi" / "generated"

# Every key must occur in the source; all its occurrences are replaced.
TIKZ: dict[str, list[tuple[str, str]]] = {
    "intro": [
        (r"\textbf{Holder}\\commit, prove,\\embed $\pi$", r"\textbf{Người giữ}\\cam kết, chứng\\minh, nhúng $\pi$"),
        (r"\textbf{Verifier}\\extract $\pi$,\\check it", r"\textbf{Bên kiểm chứng}\\tách $\pi$,\\kiểm tra"),
        (r"\textbf{Accept}\\or\\\textbf{reject}", r"\textbf{Chấp nhận}\\hoặc\\\textbf{từ chối}"),
        ("{cover video}", "{video gốc}"),
        (r"stego video, $\pi$ inside", r"video đã giấu tin, chứa $\pi$"),
        ("secret payload $p$", "payload bí mật $p$"),
        (r"issuer's signed\\registry", r"sổ đăng ký có chữ\\ký bên phát hành"),
        ("one-use session challenge", "thử thách phiên dùng một lần"),
        ("The verifier learns", "Bên kiểm chứng biết"),
        (r"a payload is committed in this video,\\", r"video này có một payload đã được cam kết,\\"),
        (r"the proof is bound to these bytes, this session\\", r"chứng minh gắn với đúng các byte này, phiên này\\"),
        (r"and this signed registry, and in registered mode\\", r"và sổ đăng ký đã ký này, và ở chế độ đăng ký thì\\"),
        ("the issuer registered the commitment.", "bên phát hành đã đăng ký cam kết đó."),
        ("The verifier does not learn", "Bên kiểm chứng không biết"),
        (r"the payload $p$,\\", r"payload $p$,\\"),
        (r"the commitment randomness $r$,\\", r"giá trị ngẫu nhiên $r$ của cam kết,\\"),
        (r"the cover video.\\", r"video gốc.\\"),
    ],
    "aborts": [
        (r"candidate $z=y+cr$: uniform window $[-\gamma+1,\gamma]$ shifted by $|cr|\le\kappa$",
         r"ứng viên $z=y+cr$: khoảng phân bố đều $[-\gamma+1,\gamma]$ dịch đi $|cr|\le\kappa$"),
        (r"accept if $|z|\le B=\gamma-\kappa-1$: uniform and independent of $r$",
         r"nhận nếu $|z|\le B=\gamma-\kappa-1$: phân bố đều, độc lập với $r$"),
        ("{reject}", "{loại}"),
    ],
    "twopass": [
        (r"\textbf{Placeholder}\\zero bytes of the exact\\envelope length",
         r"\textbf{Giữ chỗ}\\các byte 0, đúng bằng\\độ dài envelope"),
        (r"\textbf{Layout}\\chunks, positions $P$,\\digest $D$", r"\textbf{Bố cục}\\các chunk, vị trí $P$,\\digest $D$"),
        (r"\textbf{Prove}\\statement $x(P,D)$,\\then the proof $\pi$",
         r"\textbf{Chứng minh}\\mệnh đề $x(P,D)$,\\rồi chứng minh $\pi$"),
        (r"\textbf{Real envelope}\\same length, so it fits\\the same layout",
         r"\textbf{Envelope thật}\\cùng độ dài nên vừa\\đúng bố cục cũ"),
        ("$P$ and $D$ stay valid, since $D$ is computed with every carrier set to a fixed value",
         "$P$ và $D$ vẫn đúng, vì $D$ được tính khi mọi hệ số mang tin đặt về một giá trị cố định"),
    ],
    "h264": [
        (r"\textbf{(a) stream}, one picture per IDR slice", r"\textbf{(a) luồng}, mỗi hình một slice IDR"),
        (r"\textbf{(b) picture},\\one macroblock marked", r"\textbf{(b) hình},\\đánh dấu một macroblock"),
        (r"\textbf{(c) macroblock}, $16\times16$ luma,\\one $4\times4$ block marked",
         r"\textbf{(c) macroblock}, $16\times16$ mẫu\\độ sáng, đánh dấu một khối $4\times4$"),
        (r"\textbf{(d) block}, quantised\\transform coefficients", r"\textbf{(d) khối}, hệ số biến đổi\\đã lượng tử hóa"),
        ("9 nonzero, 2 trailing ones", "9 khác 0, 2 trailing one"),
        (r"{T1 signs\\", r"{dấu T1\\"), (r"{levels\\", r"{các mức\\"),
        ("(e) CAVLC code of the block", "(e) mã CAVLC của khối"),
        ("{T1 carriers}", "{hệ số mang tin T1}"), ("{magnitude carrier}", "{hệ số mang tin loại biên độ}"),
    ],
    "layers": [
        ("watermark variant that survives transcoding", "biến thể thủy vân chịu được chuyển mã"),
        ("ring, BDLOP, opening and equality proofs, statement, envelopes, pipeline, CLI",
         "vành, BDLOP, chứng minh mở và bằng nhau, mệnh đề, envelope, quy trình, CLI"),
        (r"blind synchronisation, ZKBC chunks,\\GOP policy, canonical digest",
         r"đồng bộ không cần video gốc,\\chunk ZKBC, chính sách GOP, digest chuẩn hóa"),
        (r"ML-DSA-65 registry,\\one-use sessions, beacons", r"sổ đăng ký ML-DSA-65,\\phiên dùng một lần, beacon"),
        (r"carrier analysis, ordering, cost model, CAVLC patching, bounded \texttt{ffmpeg} runner",
         r"phân tích hệ số, thứ tự, mô hình chi phí, vá CAVLC, chạy \texttt{ffmpeg} có giới hạn"),
        ("H.264 parsing and patching: CAVLC (Baseline) and CABAC (Main, High)",
         "phân tích và vá H.264: CAVLC (Baseline) và CABAC (Main, High)"),
    ],
    "embed": [
        ("{cover H.264}", "{H.264 gốc}"), ("{stego H.264}", "{H.264 đã giấu tin}"),
        (r"\textbf{Analyse}\\check the GOP,\\find carriers", r"\textbf{Phân tích}\\kiểm tra GOP,\\tìm hệ số"),
        (r"\textbf{Order}\\keyed carrier order", r"\textbf{Sắp xếp}\\thứ tự hệ số theo khóa"),
        (r"\textbf{Placeholder}\\envelope of the\\final length", r"\textbf{Giữ chỗ}\\envelope đúng\\độ dài cuối"),
        (r"\textbf{Statement} $x$\\positions, digest, pins, session",
         r"\textbf{Mệnh đề} $x$\\vị trí, digest, giá trị ghim, phiên"),
        (r"\textbf{Prove}\\BDLOP opening,\\retry on abort", r"\textbf{Chứng minh}\\mở BDLOP,\\lặp khi bị loại"),
        (r"\textbf{Frame}\\ZKBC chunks in\\ZKVP frames", r"\textbf{Đóng khung}\\chunk ZKBC\\trong khung ZKVP"),
        (r"\textbf{Patch}\\write the bits into the carriers", r"\textbf{Vá}\\ghi các bit vào hệ số mang tin"),
        (r"synchronisation\\key (shared)", r"khóa đồng bộ\\(dùng chung)"),
        (r"session challenge,\\registry pins", r"thử thách phiên,\\giá trị ghim"),
        (r"payload $p$ or\\opening of $t_c$", r"payload $p$ hoặc\\cách mở của $t_c$"),
        ("{coefficients}", "{hệ số}"),
    ],
    "roles": [
        (r"\textbf{Issuer}\\ML-DSA-65 key", r"\textbf{Bên phát hành}\\khóa ML-DSA-65"),
        (r"\textbf{Holder}\\payload $p$ or credential", r"\textbf{Người giữ}\\payload $p$ hoặc chứng chỉ"),
        (r"\textbf{Verifier}\\pins $pk_I$, session store", r"\textbf{Bên kiểm chứng}\\ghim $pk_I$, kho phiên"),
        ("untrusted channel: copy, cut, edit, re-encode",
         "kênh không tin cậy: sao chép, cắt, sửa, mã hóa lại"),
        ("signed registry", "sổ đăng ký đã ký"), ("credential $t_c$", "chứng chỉ $t_c$"),
        ("session challenge", "thử thách phiên"), ("optional disclosure of $p$", "công bố $p$ khi cần"),
        ("embed, send", "nhúng, gửi"), ("verify, consume", "kiểm chứng, dùng"),
    ],
    "verify": [
        ("{received H.264}", "{H.264 nhận được}"),
        (r"\textbf{Set-up}\\signed registry,\\pins, session", r"\textbf{Thiết lập}\\sổ đăng ký, giá\\trị ghim, phiên"),
        (r"\textbf{Analyse}\\same carriers,\\same order", r"\textbf{Phân tích}\\cùng hệ số,\\cùng thứ tự"),
        (r"\textbf{Recompute}\\positions hash $h_{\mathrm{pos}}$, digest $D$",
         r"\textbf{Tính lại}\\băm vị trí $h_{\mathrm{pos}}$, digest $D$"),
        (r"\textbf{Extract}\\frames, chunks,\\envelope", r"\textbf{Tách}\\khung, chunk,\\envelope"),
        (r"\textbf{Chunks}\\equal to the\\canonical split?", r"\textbf{Chunk}\\đúng cách chia\\chuẩn?"),
        (r"\textbf{Statement} $x$\\pins, session,\\$h_{\mathrm{pos}}$ and $D$",
         r"\textbf{Mệnh đề} $x$\\ghim, phiên,\\$h_{\mathrm{pos}}$ và $D$"),
        (r"\textbf{Proof}\\valid for $x$?", r"\textbf{Chứng minh}\\hợp lệ với $x$?"),
        (r"\textbf{Session}\\still unused?\\consume it", r"\textbf{Phiên}\\chưa dùng?\\đánh dấu đã dùng"),
        (r"registry, pins,\\session challenge", r"sổ đăng ký, giá trị\\ghim, thử thách phiên"),
        (r"a failure in steps 2 to 8 ends here: \texttt{valid=False} with a reason",
         r"mọi lỗi ở bước 2 đến 8 kết thúc tại đây: \texttt{valid=False} kèm lý do"),
        (r"a wrong set-up raises an error\\before any video is read",
         r"thiết lập sai gây lỗi ngay,\\trước khi đọc video"),
    ],
    "envelope": [
        ("in-band mode", "chế độ in-band"), ("commitment $t$", "cam kết $t$"),
        ("opening proof $\\pi$", "chứng minh mở $\\pi$"),
        ("registered mode", "chế độ đăng ký"), ("($t$ is in the signed registry)", "($t$ nằm trong sổ đăng ký đã ký)"),
        (r"\textbf{ZKBC} chunk, one per carrying segment", r"chunk \textbf{ZKBC}, mỗi đoạn mang tin một chunk"),
        ("{ver.}", "{p.b.}"), ("{index}", "{số tt.}"), ("{count}", "{số ch.}"), ("{total}", "{tổng}"),
        ("{size}", "{cỡ}"), ("{CRC all}", "{CRC cả}"), ("{CRC part}", "{CRC phần}"),
        ("part of the envelope", "một phần của envelope"), ("23-byte header", "phần đầu 23 byte"),
    ],
    "carriers": [
        (r"$4\times4$ block,\\small numbers give\\the scan order", r"khối $4\times4$,\\số nhỏ là thứ tự\\quét"),
        ("AC coefficients in scan order", "các hệ số AC theo thứ tự quét"),
        (r"magnitude carrier\\bit = LSB of $|6|$, flip gives $7$",
         r"loại biên độ, bit = LSB\\của $|6|$, đảo thành $7$"),
        (r"T1 sign carriers, bit = sign,\\flip gives $\mp1$, one used per block",
         r"loại dấu T1, bit = dấu, đảo\\thành $\mp1$, mỗi khối dùng một"),
    ],
    "fsa": [
        (r"\textbf{Prover}", r"\textbf{Bên chứng minh}"), (r"\textbf{Verifier}", r"\textbf{Bên kiểm chứng}"),
        (r"\hfill mask", r"\hfill mặt nạ"), (r"\hfill challenge", r"\hfill thử thách"),
        (r"\hfill response", r"\hfill đáp ứng"),
        (r"if $\infnorm{z}\le B$ send $\pi=(h,z)$,", r"nếu $\infnorm{z}\le B$ thì gửi $\pi=(h,z)$,"),
        (r"else restart at \step{1}, at most $\Amax$ times", r"nếu không, về \step{1}, tối đa $\Amax$ lần"),
        ("parse $\\pi=(h,z)$ strictly", "đọc $\\pi=(h,z)$, đúng định dạng"),
        (r"reject if $\infnorm{z}>B$", r"từ chối nếu $\infnorm{z}>B$"),
        ("equals $B_1y$", "bằng $B_1y$"), ("accept iff $h$ equals", "chấp nhận khi và chỉ khi $h$ bằng"),
    ],
    "illustration": [
        ("(a) cover", "(a) gốc"), (r"\textbf{(b) stego}, the proof is inside", r"\textbf{(b) đã giấu tin}, có chứng minh"),
        (r"\textbf{(c) change}, amplified $\IllGain$ times", r"\textbf{(c) thay đổi}, khuếch đại $\IllGain$ lần"),
    ],
}

CARRIERS = [("magnitude LSB", "biên độ"), ("T1 sign, spread", "dấu T1, rải đoạn")]
TABLES: dict[str, list[tuple[str, str]]] = {
    "params": [
        ("Quantity & Symbol & Value", "Đại lượng & Ký hiệu & Giá trị"), ("Ring degree", "Bậc của vành"),
        ("Modulus", "Mô-đun"), ("M-SIS rank (binding)", "Hạng M-SIS (ràng buộc)"),
        ("M-LWE rank (hiding)", "Hạng M-LWE (che giấu)"), ("Commitment width", "Độ rộng cam kết"),
        ("Challenge weight", "Trọng số thử thách"), ("Challenge space", "Không gian thử thách"),
        ("Mask bound", "Cận của mặt nạ"), ("Acceptance probability", "Xác suất chấp nhận"),
        ("Commitment size", "Kích thước cam kết"), ("Opening proof size", "Kích thước chứng minh mở"),
    ],
    "estimates": [
        ("Property & Estimator", "Tính chất & Công cụ ước lượng"),
        ("classical & quantum", "cổ điển & lượng tử"),
        ("Binding (M-SIS, ", "Ràng buộc (M-SIS, "), ("Hiding (M-LWE), primal", "Che giấu (M-LWE), primal"),
        ("Hiding (M-LWE), dual hybrid", "Che giấu (M-LWE), dual hybrid"),
        (r"\textbf{Claimed}: binding / hiding", r"\textbf{Công bố}: ràng buộc / che giấu"),
    ],
    "e2e_summary": [
        (r"Carrier & Mode & Runs & Envelope (B) & PSNR mod.\ (dB) & Worst (dB) & SSIM min & Replay+tamper",
         r"Hệ số & Chế độ & Lần chạy & Envelope (B) & PSNR sửa (dB) & Thấp nhất & SSIM min & Phát lại+sửa"),
        *CARRIERS, ("T1 sign", "dấu T1"), ("registered", "đăng ký"),
    ],
    "grid": [
        ("{Magnitude}", "{Biên độ}"), ("{T1 sign}", "{Dấu T1}"),
        ("End-to-end run with T1 carriers", "Lần chạy đầu cuối với loại dấu T1"),
        ("Size & QP & Clips & kbit & fits & kbit & fits & Verified & Attacks & PSNR (dB) & Worst & SSIM",
         "Cỡ & QP & Video & kbit & vừa & kbit & vừa & Hợp lệ & Tấn công & PSNR (dB) & Thấp nhất & SSIM"),
    ],
    "steg_classical": [
        (r"Carrier & Cases & PoV $P$(embed) max & Mag.\ hist.\ $p$ min & T1-sign $p$ min",
         r"Hệ số & Số ca & PoV $P$(nhúng) max & Hist.\ biên độ $p$ min & Dấu T1 $p$ min"),
        *CARRIERS, ("T1 sign", "dấu T1"),
    ],
    "steg_overview": [
        ("Experiment & Carrier & Clips & Pairs & Paired $P_E$", "Thí nghiệm & Hệ số & Video & Cặp & $P_E$ theo cặp"),
        ("Leave one clip out", "Để riêng một video"), ("& folds", "& từng phần"),
        ("Carrier comparison", "So sánh loại hệ số"), ("Feature study", "Nghiên cứu đặc trưng"),
        ("Adaptive carriers", "Hệ số thích nghi"), ("magnitude, direct", "biên độ, trực tiếp"),
        ("& magnitude &", "& biên độ &"), ("T1 sign, packed", "dấu T1, dồn đoạn"),
        ("T1 sign, spread", "dấu T1, rải đoạn"), ("STC, uniform cost", "STC, chi phí đều"),
        ("STC, texture cost", "STC, chi phí theo kết cấu"),
    ],
    "attacks": [
        ("Group & Cases & $n$ & Expected & Pass", "Nhóm & Trường hợp & $n$ & Kỳ vọng & Đạt"),
        ("Honest control & stateless; session store & 2 & accepted",
         "Đối chứng trung thực & không trạng thái; có kho phiên & 2 & chấp nhận"),
        ("Session misuse & replay; foreign or wrong challenge",
         "Dùng sai phiên & phát lại; thử thách của phiên khác hoặc sai"),
        ("Wrong keys / downgrade & wrong sync key; attacker-signed registry; toy parameters",
         "Sai khóa / hạ cấp & sai khóa đồng bộ; sổ đăng ký do kẻ tấn công ký; tham số thử nghiệm"),
        ("Credential misuse & unregistered holder; key without opening",
         "Dùng sai chứng chỉ & người giữ chưa đăng ký; có khóa nhưng không có cách mở"),
        ("Envelope moved / removed & envelope on other video; cover only",
         "Chuyển / bỏ envelope & envelope đặt sang video khác; chỉ có video gốc"),
        ("Video edits & re-encode; truncate; drop, duplicate or append frames",
         "Sửa video & mã hóa lại; cắt ngắn; bỏ, lặp hoặc thêm khung hình"),
        ("Single bit flips & random positions in the stego stream",
         "Lật một bit & vị trí ngẫu nhiên trong luồng đã giấu tin"),
        ("rejected", "từ chối"),
    ],
    "system": [
        ("Scenario & Envelope (B) & Carriers & PSNR (dB) & Embed / verify (s) & All checks & Extra checks",
         "Kịch bản & Envelope (B) & Hệ số & PSNR (dB) & Nhúng / kiểm (s) & Mọi kiểm tra & Kiểm tra thêm"),
        ("In-band, magnitude", "In-band, biên độ"),
        ("In-band + 32-byte range proof", "In-band + chứng minh khoảng 32 byte"),
        ("Registered, adaptive chunks", "Đăng ký, chunk thích nghi"),
        ("Registered, codec policy v1", "Đăng ký, chính sách codec v1"),
        ("Registered, magnitude", "Đăng ký, biên độ"), ("Registered, T1 sign", "Đăng ký, dấu T1"),
        ("Registered, ", "Đăng ký, "), ("& yes &", "& đạt &"), ("link + disclosure", "liên kết + công bố"),
        ("P-slice tamper", "sửa P-slice"), ("RBSP padding", "đệm RBSP"),
    ],
    "comparison": [
        ("Scheme & PQ & ZK & In-video bytes & Prove (ms) & Verify (ms) & Setup",
         "Lược đồ & PQ & ZK & Byte trong video & Tạo (ms) & Kiểm (ms) & Thiết lập"),
        ("BDLOP opening proof (this work)", "Chứng minh mở BDLOP (đồ án này)"),
        ("(re-run, snarkjs)", "(chạy lại, snarkjs)"), ("ML-DSA-65 signature", "Chữ ký ML-DSA-65"),
        ("ISW21 lattice SNARK (recorded)", "SNARK trên lưới ISW21 (số đã ghi)"),
        ("transparent (seeded key)", "minh bạch (khóa từ seed)"), ("trusted, per circuit", "tin cậy, theo từng mạch"),
        ("trusted, designated verifier", "tin cậy, chỉ định bên kiểm"), ("& none", "& không cần"),
        ("& partly$", "& một phần$"), ("stat.\\ ", "thống kê "), ("& yes", "& có"), ("& no ", "& không "),
    ],
}

CHARTS = {
    "magnitude LSB": "loại biên độ", "T1 sign": "loại dấu T1", "T1 sign, spread": "dấu T1, rải đoạn",
    "registered\nenvelope fits": "đủ chỗ\nđăng ký", "in-band\nenvelope fits": "đủ chỗ\nin-band",
    "300 frames are\nnot enough": "300 khung hình\nvẫn không đủ",
    "Carrier capacity at QP 22, kbit per 100 frames (log scale), more is better":
        "Sức chứa ở QP 22, kbit trên 100 khung hình (thang log), càng lớn càng tốt",
    "Quality of the cover: QP 18 is the best picture, QP 28 the smallest file":
        "Chất lượng video gốc: QP 18 cho hình đẹp nhất, QP 28 cho tệp nhỏ nhất",
    "shaded: registered envelope\ndoes not fit in 100 frames": "vùng tô: không đủ chỗ\ncho envelope đăng ký",
    "kbit in 100 frames (log scale)": "kbit trong 100 khung hình (thang log)",
    "Luma PSNR against the cover (dB),\nhigher is closer": "PSNR độ sáng so với video gốc (dB),\ncàng cao càng giống",
    "FLD ensemble\nleave-one-clip-out": "tổ hợp FLD\nđể riêng một video", "FLD ensemble\npaired split": "tổ hợp FLD\nchia theo cặp",
    "0.5: detector only guesses": "0,5: bộ phát hiện chỉ đoán mò",
    "Detection error $P_E$,\nhigher is better hidden": "Sai số phát hiện $P_E$,\ncàng cao càng khó phát hiện",
    "CIF, 100 frames": "CIF, 100 khung hình", "CIF, 300 frames": "CIF, 300 khung hình",
    "CIF, 100 frames,\nsegment 30": "CIF, 100 khung hình,\nđoạn 30", "4CIF, 100 frames": "4CIF, 100 khung hình",
    "4CIF, 100 frames,\nsegment 30": "4CIF, 100 khung hình,\nđoạn 30",
    "2 GB": "2 GB", "4 GB": "4 GB", "8 GB": "8 GB",
    "Peak memory with four cores (GiB);\ndashed: board memory sizes":
        "Bộ nhớ đỉnh với bốn nhân (GiB);\nnét đứt: các mức bộ nhớ của bo mạch",
    "1 s of CIF, verify": "1 s CIF, kiểm chứng", "1 s of CIF, embed": "1 s CIF, nhúng",
    "3.3 s of CIF, verify": "3,3 s CIF, kiểm chứng", "3.3 s of CIF, embed": "3,3 s CIF, nhúng",
    "1 s of 4CIF, verify": "1 s 4CIF, kiểm chứng", "1 s of 4CIF, embed": "1 s 4CIF, nhúng",
    "Time (s, log scale), less is better": "Thời gian (s, thang log),\ncàng ngắn càng tốt",
    "host, four cores, measured": "máy đo, bốn nhân, số đo",
    "Raspberry Pi 5, estimated range": "Raspberry Pi 5, khoảng ước lượng",
}
# Clip names, sizes, numbers and mathtext stay as they are.
KEEP = re.compile(r"^(?:[\d.,\s$\\mathdefault{}^×x\-−–]*|Q?4?CIF.*|QP ?\d+|[a-z]+(?:_[a-z0-9]+)*|hall monitor)$")


def replace_all(name: str, text: str, pairs: list[tuple[str, str]]) -> str:
    # Two passes through private marks, so that no translation is translated again.
    for i, (old, _) in enumerate(pairs):
        if old not in text:
            raise SystemExit(f"{name}: source no longer contains {old!r}")
        text = text.replace(old, f"\x00{i}\x01")
    for i, (_, new) in enumerate(pairs):
        text = text.replace(f"\x00{i}\x01", new)
    return text


def decimal_commas(text: str) -> str:
    """0.35 -> 0{,}35 in LaTeX source; lengths, key values and comments stay as they are."""
    lines = []
    for line in text.split("\n"):
        body, percent, comment = re.match(r"((?:\\.|[^%\\])*)(%?)(.*)", line).groups()
        body = re.sub(r"(?<![\d.=])(\d+)\.(\d+)(?!\d|\.\d|[\d.]*(?:pt|mm|cm|em|ex|\\(?:line|text)width))", r"\1{,}\2", body)
        lines.append(body + percent + comment)
    return "\n".join(lines)


class VietnameseTicks(Formatter):
    """The original tick labels, translated and with decimal commas."""

    def __init__(self, inner: Formatter) -> None:
        self.inner = inner

    def __call__(self, x, pos=None):
        label = self.inner(x, pos)
        return CHARTS.get(label, label.replace(".", ","))

    def set_locs(self, locs) -> None:
        self.inner.set_locs(locs)

    def get_offset(self) -> str:
        return self.inner.get_offset()


def translate_ticks(figure: Figure) -> None:
    for axes in figure.axes:
        for axis in (axes.xaxis, axes.yaxis):
            axis.set_major_formatter(VietnameseTicks(axis.get_major_formatter()))


def translate_chart(figure: Figure) -> None:
    unknown = set()
    for item in figure.findobj(Text):
        source = item.get_text()
        if not source.strip():
            continue
        if source in CHARTS:
            item.set_text(CHARTS[source])
        elif re.fullmatch(r"[−-]?\d+\.\d+", source):
            item.set_text(source.replace(".", ","))
        elif source not in CHARTS.values() and not KEEP.match(source):
            unknown.add(source)
    if unknown:
        raise SystemExit(f"charts: no translation for {sorted(unknown)}")


def main() -> int:
    for kind, source, table in (("tikz", REPORT / "figures" / "tikz", TIKZ),
                                ("tables", REPORT / "generated" / "tables", TABLES)):
        (OUT / kind).mkdir(parents=True, exist_ok=True)
        for name, pairs in table.items():
            text = replace_all(name, (source / f"{name}.tex").read_text(encoding="utf-8"), pairs)
            if kind == "tables":
                text = decimal_commas(text)
            (OUT / kind / f"{name}.tex").write_text(
                f"% Written by report/tools/make_vi.py. Do not edit.\n{text}", encoding="utf-8", newline="\n")

    for name in ("numbers.tex", "illustration.tex"):
        numbers = decimal_commas((REPORT / "generated" / name).read_text(encoding="utf-8"))
        (OUT / name).write_text(
            f"% Written by report/tools/make_vi.py. Do not edit.\n{numbers}", encoding="utf-8", newline="\n")

    save = Figure.savefig

    def save_translated(self, *args, **kwargs):
        translate_ticks(self)
        self.canvas.draw()  # creates the tick labels
        translate_chart(self)
        return save(self, *args, **kwargs)

    Figure.savefig = save_translated
    mf.OUT = OUT
    env_reg, env_inb = mf.envelope_bits()
    mf.fig_capacity(env_reg, env_inb)
    mf.fig_grid_capacity(env_reg)
    mf.fig_grid_quality()
    mf.fig_steganalysis(with_cnn=False)
    mf.fig_resources()
    print(f"wrote {len(TIKZ)} drawings, {len(TABLES)} tables, 5 charts to {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
