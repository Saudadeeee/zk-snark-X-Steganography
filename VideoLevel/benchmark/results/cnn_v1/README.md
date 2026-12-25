# CNN steganalysis, earlier measurement (parameter set v1)

These files are the CNN steganalysis runs of the first evaluation sweep (October 2026,
parameter set `bdlop-open-128-v1`, registered envelope 7 589 B), made with
`benchmark/latticezk_cnn_steganalysis.py` on an NVIDIA GeForce RTX 3060 Laptop GPU
(torch 2.11.0+cu128).

They are kept for comparison only. The current runs, on v3 clips, are in `../cnn_v3/`. The
adaptive B1 runs (`adaptive_cnn_*.json`) were not repeated for v3.

The carriers, their order and the embedding code did not change between v1 and v3. The envelope
grew from 7 589 B to 8 741 B (+15 %), so v3 changes about 15 % more carriers.

Files:

| File | Carrier | Split | Note |
|---|---|---|---|
| `cnn_magnitude_{loco,paired}[_seed2].json` | magnitude-LSB | leave-one-clip-out / paired | real strength |
| `cnn_t1_spread_{loco,paired}[_seed2].json` | T1 sign, spread | leave-one-clip-out / paired | real strength |
| `*_margin_a2.json` | as above | paired | change amplified 2x (stress test, not real strength) |
| `adaptive_cnn_*.json` | adaptive B1 | leave-one-clip-out / paired | 600 frame pairs |

`P_E` = 0.5 means the detector is guessing; 0 means perfect detection.
