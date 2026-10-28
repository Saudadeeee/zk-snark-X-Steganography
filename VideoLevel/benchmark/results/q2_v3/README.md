# Targeted v3 re-run (2026-10-28)

Results of `scripts/ops/rerun_v3_eval.sh` under the production parameter set
`bdlop-open-128-v3`: registered envelope 8 741 B, in-band 16 421 B. The
published tables in `benchmark/results/q2` use v1 (7 589 B). This directory is
kept separate so the two never mix in `latticezk_q2_report`, which reads `q2`
only.

Cases: `benchmark/latticezk_q2_cases_v3.json`, plus the in-band linkage run, the
learned-steganalysis evaluation and the baselines. Run on Windows 11, ffmpeg
9.0.2, `ZKSTEGO_ANALYSIS_WORKERS=2`, one case at a time. Wall time 6.5 h
(sweep 340 min, in-band linkage 47 min).

All covers matched the reference hashes in `scripts/data_manifest.json`,
except `city_4cif_q18_g1.h264`, which has no reference hash. The `capacity_*`
files are copies of the v1 scans. Capacity does not depend on the parameter
set, and the covers are byte-identical.

## Outcome

- 23 of 24 E2E runs embedded and verified from the stego video alone.
- `city_cif_q22_reg` is skipped. City CIF holds at most 3 x 2 675 B with
  magnitude-LSB carriers in 300 frames. That is 7 956 B after the chunk
  headers, which is less than the v3 envelope. The sweep's exit code 1 comes
  from this skip only.
- Replay and one-bit tamper were checked on the four cases with
  `security_checks`: `container_cif_q22_reg`, `container_cif_q22_inband`,
  `city4cif_q22_reg` and `coastguard3000f_q22_inband_link`. All four rejected
  both.
- Chunk sizes changed from v1 for `hall_cif_q22_reg` (2 600 to 3 000 B),
  `hall_cif_q22_reg_t1_spread` (2 600 to 3 000 B) and
  `container_cif_q22_inband` (5 000 to 5 500 B). Several cases now use one more
  100-frame segment than in v1.

## v1 against v3, per case

PSNR is the luma PSNR over the modified frames, in dB. "Steg min p" is the
smallest p-value of the classical tests in `steg_<case>.json`. The tests
compare against the exact cover, so p < 0.05 means detectable.

| Case | v1 seg | v3 seg | v1 PSNR | v3 PSNR | v1 steg min p | v3 steg min p |
|---|---|---|---|---|---|---|
| city4cif_q18_reg | 1 | 1 | 47.67 | 46.55 | 1 | 1 |
| city4cif_q22_reg | 1 | 2 | 43.66 | 45.98 | 0.998 | 0.998 |
| city_cif_q22_reg_t1 | 1 | 1 | 44.09 | 43.46 | 0.119 | 0.123 |
| coastguard3000f_q22_inband_link | 12 | 14 | 45.10 | 44.96 | -- | -- |
| coastguard3000f_q22_reg | 7 | 7 | 45.26 | 44.45 | 1 | 1 |
| coastguard_cif_q22_reg | 2 | 3 | 39.97 | 41.11 | 1 | 1 |
| coastguard_cif_q22_reg_t1 | 1 | 1 | 41.01 | 40.16 | 0.176 | 0.204 |
| coastguard_cif_q22_reg_t1_spread | 2 | 3 | 43.28 | 44.65 | 0.805 | 0.571 |
| container_cif_q18_inband | 2 | 3 | 44.12 | 45.09 | 1 | 1 |
| container_cif_q18_reg | 1 | 2 | 43.94 | 46.16 | 1 | 1 |
| container_cif_q22_inband | 3 | 3 | 40.26 | 39.10 | 1 | 1 |
| container_cif_q22_reg | 2 | 3 | 42.07 | 43.99 | 1 | 1 |
| container_cif_q22_reg_t1 | 1 | 1 | 42.34 | 41.67 | 0.0606 | **0.0147** |
| container_cif_q22_reg_t1_spread | 2 | 3 | 45.69 | 46.53 | 0.283 | 0.159 |
| container_cif_q22_reg_t1v2_spread | 2 | 3 | 45.20 | 46.48 | 0.139 | 0.143 |
| crew4cif_q18_reg | 4 | 4 | 48.81 | 47.48 | 1 | 1 |
| deadline_cif_q22_reg | 7 | 7 | 44.99 | 44.34 | 1 | 1 |
| hall_cif_q22_reg | 3 | 3 | 41.48 | 40.87 | 1 | 1 |
| hall_cif_q22_reg_t1_spread | 3 | 3 | 47.25 | 46.73 | 0.419 | 0.26 |
| hall_monitor_cif_q22_reg_t1 | 1 | 1 | 42.25 | 41.81 | **0.0011** | **3.68e-05** |
| harbour4cif_q22_inband | 3 | 3 | 41.16 | 40.42 | 1 | 1 |
| harbour4cif_q22_reg | 2 | 2 | 42.83 | 41.84 | 1 | 1 |
| soccer4cif_q22_reg_s2 | 2 | 2 | 44.64 | 43.93 | 0.997 | 0.998 |

Observations:

- Magnitude-LSB carriers stay undetected by the classical tests (p >= 0.99)
  on every clip, as in v1.
- T1 sign carriers packed into one segment (`*_reg_t1`) are detectable on
  Hall Monitor (as in v1) and now also on Container (p = 0.015). The larger
  envelope raises the per-frame density. The `_t1_spread` cases, at the
  magnitude chunk size, stay above 0.05.
- Where v3 uses one more segment than v1, the PSNR of the modified frames
  rises, because each frame carries less.

## Learned steganalysis (`ml_eval.json`)

Paired half split over Coastguard, Container, Deadline and Hall Monitor (1 200
frame pairs; v1 also had City, 1 300 pairs). The detector error P_E is
0.39-0.42 for the coefficient, pixel and combined features, about the same as
v1's 0.39-0.42. The clip sets differ, so the numbers are not directly
comparable.

## Baselines (`baselines_v3.json`)

BDLOP v3 median prove time 98 ms, verify 18 ms. In-video bytes are 8 741
(registered) and 16 421 (in-band).

## Not re-run

These are left out: the 4CIF density variants (`_d50`, `_d25`), the City 4CIF
QP 28 and Crew QP 22 cases (skipped for capacity in v1), the adaptive-chunk
Soccer case, CNN steganalysis, GOP > 1, HD, and the capacity scans.
