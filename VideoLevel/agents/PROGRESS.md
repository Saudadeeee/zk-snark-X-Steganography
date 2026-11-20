# Progress

Update this file when a step finishes. Times are local (UTC+7).

## Done

- Code review of the proof path (`opening_proof.py`, `bdlop.py`, `video_pipeline.py`): Fiat–Shamir hashes
  parameter_id, statement, commitment and w; rejection bound enforced; verify recomputes w and compares with
  `hmac.compare_digest`. No shortcut found.
- Independent lattice-estimator cross-check for v3 (`research/bdlop_params/lattice_estimator_crosscheck_v3.json`,
  `CROSSCHECK.md`). Weakest: M-LWE dual-hybrid 164.85 classical / 150.31 quantum bits.
- Reference numbers checked against primary sources (Dilithium and Kyber round-3, FIPS 204, C2PA 2.3/2.4,
  RFC 9964, RFC 10073, FAEST round 3, Video Seal 256 bits).
- Attack suite (`benchmark/latticezk_attack_suite.py`): 45/45 as expected, bit flips 27/27 rejected.
  Result in `benchmark/results/v3/attack_suite.json` (2026-11-19 23:55).
- Exporter (`explainer/tools/export_data.py`): v3 only, `crosscheck_v3`, `attack_suite`, `groth16`
  (re-run), `cnn_v1`, reduced `prior_groth16` (recorded Intel numbers, labelled as such), consistency check.
- Explainer: Vietnamese default, report route `#report`, `report.js` written.
- Groth16 re-run driver `benchmark/latticezk_groth16_rerun.py`; smoke run on this host (Ryzen 5 5625U):
  Groth16 prove 882 ms, verify 443 ms, about 4.3 cores busy, 129 B proof; PLONK prove 7.7 s. GPU present
  (RTX 3050) but unused by snarkjs.
- Chapters made data-driven (2026-11-20 00:40): ch00, ch02, ch08, ch11, ch16, ch17, ch18, ch21, ch23 and
  `report.js` now read timings, VMAF, PSNR, sizes and security bits from `results.js`. No hard-coded
  i7-12700H / 98 ms / 18 ms numbers remain.
- Page checks with dev data: every chapter and the report load cleanly (`check_pages.mjs`, vi), checked in
  batches. A full single run can show `Failed to fetch dynamically imported module` while the sweep loads the
  CPU; this is the loopback flake the checker already retries, not a page error.
  `node explainer/tests/run_tests.mjs`: all checks passed.

- Cleanup and unification (2026-11-20 01:00), legacy untouched: deleted `benchmark/results/q2/`, dated top-level
  result JSONs, `latticezk_q2_cases*.json`, old rerun ops scripts, `WORK_CHECKLIST.md`,
  `docs/LATTICE_ZK_BDLOP_PLAN.md`. Non-reproducible sets moved to `benchmark/results/cnn_v1/` and
  `benchmark/results/hd_v2/`, each with a README. ARTIFACT.md rewritten for v3; `scripts/data_manifest.json`
  pins the v3 cover hashes (city_4cif_q18 fixed, crew_4cif_q18 added); `scripts/repro.py all` mirrors the v3 ops
  scripts; README, CLAUDE.md, handoff 04/07/08, ROADMAP, review README/CHECKLIST, CNN/GOP/carrier docs,
  explainer README, requirements headers and the security appendix point at v3 or say where the old file went.
  Dated records (SECURITY_REVIEW, UPDATE_PATCH) keep their paths with a note.
- Waiter (background) starts `scripts/ops/run_v3_extras.sh` when `progress.txt` says ALL DONE: Groth16 re-run,
  GOP, adaptive carriers, adaptive chunks, unit tests (JUnit), `repro.py small --security-checks`, system E2E of
  every mode, summary report. Output in `tmp/v3_extras.out` and `tmp/v3/logs/extra_*.log`.
- v3 sweep finished 06:27 (2026-11-20): 23/23 run cases verify ok (`verify_reason: ok`), city CIF magnitude
  skipped (envelope does not fit); replay and 1-bit tamper rejected in all 12 checked cases. Quality vs cover:
  average PSNR 41.1-56.0 dB, modified frames 39.4-47.9 dB, worst frame 31.3-42.0 dB, SSIM >= 0.997,
  VMAF mean 95.2-99.99 (min frame 89.1), size change 0-4 B. `benchmark/results/q2_v3/` deleted after the check.
- Extras (`scripts/ops/run_v3_extras.sh`): Groth16 re-run (prove 767 ms, verify 393 ms; PLONK prove 6.93 s),
  GOP (TOY params, coastguard; `reg_gop8` is the real v3 GOP>1 run), adaptive sim and E2E (9/9 verify ok),
  adaptive chunk E2E and 4CIF plan, unit tests 483 passed / 2 skipped + 5 script suites, repro_small ok.
  GOP cases moved from the missing `foreman_cif_300f.y4m` to coastguard; deadline cover encoded with
  `prepare_data.sh --only`; adaptive runs use 300-frame cuts and `--chunk-bytes 3000`.
- System E2E (`benchmark/results/v3/system_e2e_check.json`): 8/8 modes verify from the video alone and reject
  replay and 1-bit tamper. `inband_range32` (63 094 B, 3 000 frames) hit the old 60-minute timeout while sharing
  the CPU, then ran alone in 41 minutes (embed 898 s, verify 387 s); timeout raised to 7200 s.
- CABAC and robust tests by hand: 92 passed, 30 skipped, every skip for the missing `foreman_cif_300f.y4m`.
- Frames exported (`explainer/img/frames/`): container frame 38 (33.69 dB), coastguard T1 frame 63 (36.15 dB),
  harbour 4CIF frame 36 (34.82 dB). Real export written to `explainer/data/results.js` (24 cases, 8 tables,
  includes `system_e2e`). Report has a system-mode table (`systemTable()` in `report.js`).
- Page checks on the real export (11:40-11:55): `run_tests.mjs` passed; `check_pages.mjs` report in vi, en and
  CLICK=1 (vi, en) clean; chapters 0-23 in vi clean in batches (ch06 needed one rerun for the known loopback
  flake). `check_pages.mjs` takes `PORT=` because Windows sometimes refuses an ephemeral IPv4 listen (EACCES).
- Docs updated to v3: README status, ARTIFACT section 7, handoff 05 (section 0 system E2E table, section 6),
  `docs/GOP_HD_SUPPORT.md`, `docs/CARRIERS_VA_CHUNKING.md`, review README test counts (line ranges still refer
  to 18c5123, as the doc says), ALTERNATIVES timings, TALKING_POINTS.

## In progress

- Nothing running. Results, docs and explainer committed in c572bd8 (2026-11-20 12:00).

## Open points for the meeting (2026-11-20 15:00)

- GOP E2E section 6 uses TOY parameters; only `reg_gop8` is a real v3 GOP>1 run.
- CNN steganalysis numbers are v1 (`benchmark/results/cnn_v1/`, need a GPU to re-run).
- `high-frequency` adaptive cost was simulated only, not measured end to end.
- `foreman_cif_300f.y4m` is not reproducible from the manifest; 30 CABAC/robust tests skip on it.
