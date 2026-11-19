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

## In progress

- v3 sweep (`scripts/ops/run_v3_eval.sh`, started 2026-11-19 23:20, ETA about 08:00). Progress:
  `tmp/v3/logs/sweep.log`, output `benchmark/results/v3/`. At 01:00: container, coastguard, hall, deadline,
  coastguard3000f, container in-band done; container q18 running.

## To do (after sweep and extras)

1. Check every v3 report (valid, security checks, envelope sizes), then delete `benchmark/results/q2_v3/`.
2. Fill ARTIFACT.md section 7 and README status (unit counts, system E2E); refresh the test counts in
   `docs/review/README.md` (still quotes commit 18c5123); GOP tables in `docs/GOP_HD_SUPPORT.md`;
   rewrite `docs/handoff/05_ket_qua.md` with v3 numbers.
3. `docs/review/ALTERNATIVES.md`: structure done (v3 paths, section 1.3 core-SVP table next to ML-KEM/ML-DSA,
   Hachi, FAEST, C2PA 2.3/2.4, RFC 9964/10073, Video Seal, Groth16 row). Still to fill from v3 results:
   BDLOP prove/verify (line "about 220 ms / 50 ms"), ML-DSA 44/65 timings, "about 50 ms" verify, Groth16 times.
4. `explainer/tools/export_frames.py` written and checked (container frame 38, 33.69 dB = report).
   Run it on the final cases (magnitude CIF, T1, 4CIF) after the sweep; commit PNGs and manifest.
5. Real export; replace the dev `explainer/data/results.js` (never commit the dev export).
6. Page checks on the real export: `run_tests.mjs`, `check_pages.mjs` (vi, en, CLICK=1), in batches.
7. CABAC and robust tests by hand.
8. Commit results (force-add `benchmark/results/v3/*`). Talking points drafted in `docs/TALKING_POINTS_vi.md`;
   fill the ⟨v3⟩ placeholders (case count, VMAF, unit count, Groth16 prove).
