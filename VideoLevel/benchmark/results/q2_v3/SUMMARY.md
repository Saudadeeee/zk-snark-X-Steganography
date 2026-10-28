# Lattice-ZK evaluation summary (generated)

## End-to-end runs

| Case | Mode | Envelope (B) | Carriers | Verified | Replay rej. | Tamper rej. | PSNR mod. (dB) | Worst (dB) | Frames mod. | SSIM | Embed (s) | Verify (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| city4cif_q18_reg | registered | 8741 | 70224 | yes | -- | -- | 46.55 | 40.93 | 100/600 | 0.99997 | 231 | 212 |
| city4cif_q22_reg | registered | 8741 | 70520 | yes | yes | yes | 45.98 | 39.39 | 200/600 | 0.99994 | 577 | 274 |
| city_cif_q22_reg_t1 | registered | 8741 | 70224 | yes | -- | -- | 43.46 | 39.80 | 100/300 | 0.99928 | 146 | 129 |
| coastguard3000f_q22_inband_link | in-band | 16421 | 135512 | yes | yes | yes | 44.96 | 32.23 | 1399/3000 | 0.99990 | 1157 | 552 |
| coastguard3000f_q22_reg | registered | 8741 | 72000 | yes | -- | -- | 44.45 | 35.33 | 700/3000 | 0.99995 | 587 | 278 |
| coastguard_cif_q22_reg | registered | 8741 | 70816 | yes | -- | -- | 41.11 | 34.48 | 300/300 | 0.99952 | 257 | 120 |
| coastguard_cif_q22_reg_t1 | registered | 8741 | 70224 | yes | -- | -- | 40.16 | 34.51 | 100/300 | 0.99860 | 152 | 136 |
| coastguard_cif_q22_reg_t1_spread | registered | 8741 | 70816 | yes | -- | -- | 44.65 | 37.12 | 300/300 | 0.99764 | 528 | 388 |
| container_cif_q18_inband | in-band | 16421 | 132256 | yes | -- | -- | 45.09 | 36.53 | 300/300 | 0.99978 | 280 | 120 |
| container_cif_q18_reg | registered | 8741 | 70520 | yes | -- | -- | 46.16 | 37.22 | 200/300 | 0.99987 | 176 | 82 |
| container_cif_q22_inband | in-band | 16421 | 132256 | yes | yes | yes | 39.10 | 29.27 | 300/300 | 0.99939 | 212 | 93 |
| container_cif_q22_reg | registered | 8741 | 70816 | yes | yes | yes | 43.99 | 35.53 | 300/300 | 0.99975 | 228 | 98 |
| container_cif_q22_reg_t1 | registered | 8741 | 70224 | yes | -- | -- | 41.67 | 38.39 | 100/300 | 0.99835 | 121 | 103 |
| container_cif_q22_reg_t1_spread | registered | 8741 | 70816 | yes | -- | -- | 46.53 | 40.73 | 300/300 | 0.99819 | 420 | 305 |
| container_cif_q22_reg_t1v2_spread | registered | 8741 | 70816 | yes | -- | -- | 46.48 | 41.51 | 300/300 | 0.99821 | 426 | 306 |
| crew4cif_q18_reg | registered | 8741 | 71112 | yes | -- | -- | 47.48 | 33.97 | 400/600 | 0.99988 | 865 | 420 |
| deadline_cif_q22_reg | registered | 8741 | 72000 | yes | -- | -- | 44.34 | 33.07 | 700/1000 | 0.99981 | 469 | 227 |
| hall_cif_q22_reg | registered | 8741 | 70816 | yes | -- | -- | 40.87 | 33.90 | 300/300 | 0.99901 | 156 | 70 |
| hall_cif_q22_reg_t1_spread | registered | 8741 | 70816 | yes | -- | -- | 46.73 | 41.31 | 300/300 | 0.99721 | 357 | 252 |
| hall_monitor_cif_q22_reg_t1 | registered | 8741 | 70224 | yes | -- | -- | 41.81 | 36.40 | 100/300 | 0.99757 | 101 | 84 |
| harbour4cif_q22_inband | in-band | 16421 | 132256 | yes | -- | -- | 40.42 | 32.51 | 300/600 | 0.99985 | 860 | 412 |
| harbour4cif_q22_reg | registered | 8741 | 70520 | yes | -- | -- | 41.84 | 31.46 | 200/600 | 0.99992 | 563 | 269 |
| soccer4cif_q22_reg_s2 | registered | 8741 | 70520 | yes | -- | -- | 43.93 | 36.54 | 200/600 | 0.99990 | 493 | 237 |

## Carrier capacity

| Video | Frames | Min bits/100 fr. | Mean bits/100 fr. | Total bits | Registered fits | In-band fits |
|---|---|---|---|---|---|---|
| city_4cif_q18_g1.h264 | 600 | 208761 | 248063 | 744190 | yes | yes |
| city_4cif_q22_g1.h264 | 600 | 68084 | 82265 | 246794 | yes | yes |
| city_cif_q22_g1.h264 | 300 | 537034 | 537034 | 537034 | yes | yes |
| city_cif_q22_g1.h264 | 300 | 21697 | 23836 | 71508 | no | no |
| coastguard_cif_q22_g1.h264 | 300 | 549737 | 549737 | 549737 | yes | yes |
| container_cif_q22_g1.h264 | 300 | 467583 | 467583 | 467583 | yes | yes |
| crew_4cif_q18_g1.h264 | 600 | 19605 | 34710 | 208259 | yes | yes |
| hall_monitor_cif_q22_g1.h264 | 300 | 468519 | 468519 | 468519 | yes | yes |
| harbour_4cif_q22_g1.h264 | 600 | 48816 | 49976 | 199905 | yes | yes |
| harbour_4cif_q22_g1.h264 | 600 | 48816 | 49357 | 148072 | yes | yes |
| soccer_4cif_q22_g1.h264 | 600 | 38552 | 43264 | 86529 | yes | no |

## Targeted classical steganalysis

| Case | PoV P(embed) cover | PoV P(embed) stego | Magnitude hist. p | T1 sign p | SPA cover | SPA stego |
|---|---|---|---|---|---|---|
| city4cif_q18_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.41693 | 0.41697 |
| city4cif_q22_reg | 0.000 | 0.000 | 0.998 | 1.000 | 0.39448 | 0.39460 |
| city_cif_q22_reg_t1 | 0.000 | 0.000 | 1.000 | 0.123 | 0.40765 | 0.40870 |
| coastguard3000f_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.40661 | 0.40673 |
| coastguard_cif_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.40661 | 0.40678 |
| coastguard_cif_q22_reg_t1 | 0.000 | 0.000 | 1.000 | 0.204 | 0.40661 | 0.40711 |
| coastguard_cif_q22_reg_t1_spread | 0.000 | 0.000 | 1.000 | 0.571 | 0.40661 | 0.40686 |
| container_cif_q18_inband | 0.000 | 0.000 | 1.000 | 1.000 | 0.33144 | 0.33172 |
| container_cif_q18_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.33144 | 0.33160 |
| container_cif_q22_inband | 0.000 | 0.000 | 1.000 | 1.000 | 0.27711 | 0.27746 |
| container_cif_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.27711 | 0.27728 |
| container_cif_q22_reg_t1 | 0.000 | 0.000 | 1.000 | 0.015 | 0.27711 | 0.27799 |
| container_cif_q22_reg_t1_spread | 0.000 | 0.000 | 1.000 | 0.159 | 0.27711 | 0.27755 |
| container_cif_q22_reg_t1v2_spread | 0.000 | 0.000 | 1.000 | 0.143 | 0.27711 | 0.27753 |
| crew4cif_q18_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.31194 | 0.31196 |
| deadline_cif_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.28793 | 0.28823 |
| hall_cif_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.25033 | 0.25122 |
| hall_cif_q22_reg_t1_spread | 0.000 | 0.000 | 1.000 | 0.260 | 0.25033 | 0.25211 |
| hall_monitor_cif_q22_reg_t1 | 0.000 | 0.000 | 1.000 | 0.020 | 0.25033 | 0.25442 |
| harbour4cif_q22_inband | 0.000 | 0.000 | 1.000 | 1.000 | 0.42423 | 0.42435 |
| harbour4cif_q22_reg | 0.000 | 0.000 | 1.000 | 1.000 | 0.42423 | 0.42426 |
| soccer4cif_q22_reg_s2 | 0.000 | 0.000 | 0.998 | 1.000 | 0.30408 | 0.30415 |

## Learned steganalysis (1200 frame pairs, clips: coastguard, container, deadline, hall_monitor)

| Protocol | Features / detector | P_E | AUC |
|---|---|---|---|
| paired_half_split | coefficient/logistic | 0.423 | 0.603 |
| paired_half_split | coefficient/fld_ensemble | 0.412 | 0.623 |
| paired_half_split | pixel/logistic | 0.403 | 0.629 |
| paired_half_split | pixel/fld_ensemble | 0.397 | 0.646 |
| paired_half_split | combined/logistic | 0.388 | 0.637 |
| paired_half_split | combined/fld_ensemble | 0.362 | 0.683 |
| leave_one_clip_out | coefficient/logistic | 0.448 | 0.559 |
| leave_one_clip_out | coefficient/fld_ensemble | 0.426 | 0.590 |
| leave_one_clip_out | pixel/logistic | 0.453 | 0.544 |
| leave_one_clip_out | pixel/fld_ensemble | 0.438 | 0.555 |
| leave_one_clip_out | combined/logistic | 0.447 | 0.555 |
| leave_one_clip_out | combined/fld_ensemble | 0.424 | 0.587 |

## Baselines

| Scheme | PQ | ZK | In-video bytes | Prove (ms) | Verify (ms) | Setup |
|---|---|---|---|---|---|---|
| BDLOP (this work, registered) | yes | yes | 8741 | 98 | 18.4 | transparent |
| BDLOP (this work, in-band) | yes | yes | 16421 | 98 | 18.4 | transparent |
| Groth16 (BN128) | no | yes | -- | -- | -- | trusted, per circuit |
| ML-DSA-44 (signature) | yes | no | 2420 | 5.8 | 0.10 | none |
| ISW21 (recorded) | broken KS assumption | stat. 2^-40 | 23907 | 328 | 0.6 | trusted, designated verifier |
