# Carrier comparison: magnitude-LSB vs trailing-one sign (generated)

Paired clips: coastguard_cif_q22_reg, container_cif_q22_reg, hall_cif_q22_reg

| Case | Carrier | Verified | Capacity (kbit/100 fr.) | Segments | Frames mod. | PSNR mod. | Worst | SSIM | Embed (s) | Verify (s) | T1-sign p | Pos.-sign p | PoV stego | Mag. hist p |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| coastguard_cif_q22_reg | magnitude | yes | 31.4 | 3 | 300 | 41.18 | 32.82 | 0.99952 | 430 | 217 | 1.000 | 1.000 | 0.000 | 1.000 |
| coastguard_cif_q22_reg | t1 | yes | 549.7 | 1 | 100 | 40.19 | 36.16 | 0.99855 | 140 | 123 | 0.113 | 0.994 | 0.000 | 1.000 |
| coastguard_cif_q22_reg | t1-spread | yes | 549.7 | 3 | 300 | 44.75 | 38.70 | 0.99765 | 489 | 358 | 0.598 | 1.000 | 0.000 | 1.000 |
| container_cif_q22_reg | magnitude | yes | 47.9 | 3 | 300 | 44.09 | 33.69 | 0.99975 | 234 | 129 | 1.000 | 1.000 | 0.000 | 1.000 |
| container_cif_q22_reg | t1 | yes | 467.6 | 1 | 100 | 41.76 | 37.94 | 0.99835 | 131 | 106 | 0.004 | 0.047 | 0.000 | 1.000 |
| container_cif_q22_reg | t1-spread | yes | 467.6 | 3 | 300 | 46.42 | 40.41 | 0.99821 | 387 | 278 | 0.090 | 0.990 | 0.000 | 1.000 |
| hall_cif_q22_reg | magnitude | yes | 27.1 | 3 | 300 | 41.39 | 34.38 | 0.99903 | 179 | 81 | 1.000 | 1.000 | 0.000 | 1.000 |
| hall_cif_q22_reg | t1 | yes | 468.5 | 1 | 100 | 41.50 | 37.39 | 0.99756 | 96 | 78 | 0.013 | 0.000 | 0.000 | 1.000 |
| hall_cif_q22_reg | t1-spread | yes | 468.5 | 3 | 300 | 46.62 | 40.36 | 0.99716 | 329 | 231 | 0.524 | 0.996 | 0.000 | 1.000 |

## Learned steganalysis (P_E; 0.5 = chance)

| Carrier | Frame pairs | Coefficient LOCO | Combined LOCO | Pixel LOCO | Combined paired |
|---|---|---|---|---|---|
| magnitude | 900 | 0.415 | 0.413 | 0.437 | 0.350 |
| t1 | 300 | 0.442 | 0.188 | 0.208 | 0.120 |
| t1-spread | 900 | 0.473 | 0.345 | 0.365 | 0.274 |
