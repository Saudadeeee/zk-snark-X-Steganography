# Work checklist

Tracker for the three work packages requested on 2026-10-27:

1. **Explainer website** for the lattice / post-quantum system (modelled on the
   Groth16 project's `StegoZKP_Video/VideoLevel/explainer`).
2. **Verification**: run the test suites, look for errors and unsafe techniques.
3. **Alternatives research**: compare the design with other post-quantum ZK
   and video-provenance options.

Legend: `[-]` skipped (reason given) · `[ ]` open · `[~]` in progress · `[x]` done · `[!]` blocked / needs a decision.

---

## 1. Explainer website (`explainer/`)

### 1A. Study and decisions
- [x] Study the prior explainer: shell (`index.html`, `js/main.js`), helpers (`js/lib/ui.js`),
      chapter modules, glossary, tests (`tests/check_pages.mjs`, `tests/run_tests.mjs`), data export.
- [x] Keep the same architecture: plain HTML/CSS/ES modules, no build step, no CDN, hash router,
      sidebar parts, light/dark theme, glossary tooltips, data-source badges, per-chapter
      "idea in one sentence", widget, "where this lives in the code", takeaway.
- [x] Language: English, short sentences, beginner level; deeper material goes to the
      "Further reading" chapter.
- [x] `site/` and `webdemo/` are deleted in the working tree; the new site replaces them.
      Lattice math is re-implemented as ES modules that match `src/lattice_zk/` bit for bit.

### 1B. Browser crypto library (`explainer/js/lib/`)
- [x] `hash.js` (not `keccak.js`): SHA-256, SHA3-256 and SHAKE-256 (parameter ids, key derivation, Fiat–Shamir).
- [x] `lattice.js`: port of `params.py`, `ring.py`, `sampling.py`, `bdlop.py`, `codec.py`,
      `opening_proof.py` (prove + verify), using exact integer arithmetic.
- [x] Cross-check against `research/bdlop_params/kat_v3.json`: parameter id, key digest,
      commitment digest, opening-proof digest and attempt count for all three vectors.

### 1C. Data export (`explainer/tools/export_data.py`)
- [x] Export parameter sets, security estimates, sizes, timings (`crypto_bench_v3.json`).
- [x] Export end-to-end, capacity and steganalysis results from `benchmark/results/q2/`.
- [-] Export one real statement + envelope layout. Skipped: chapter 12 builds a sample statement in the
      browser with the real v3 parameter id and stand-in hashes; chapter 13 derives the envelope layout from v3 sizes.

### 1D. Site shell
- [x] `index.html`, `css/style.css`, `js/main.js`, `js/lib/ui.js`; data is the ES module `data/results.js` (no `data.js` loader).
- [x] `js/chapters/index.js` (parts and chapters), `js/glossary.js`.

### 1E. Chapters
- [x] 0 The big picture
- [x] Part I — Video as bits: 1 From pixels to H.264 · 2 Carriers · 3 Blind sync and chunks
- [x] Part II — Post-quantum basics: 4 Why post-quantum · 5 Lattices · 6 Polynomial rings · 7 SIS and LWE
- [x] Part III — The lattice proof: 8 Zero-knowledge proofs · 9 BDLOP commitment · 10 Opening proof with aborts · 11 Parameters and security
- [x] Part IV — Binding to the video: 12 The statement · 13 Registry and ML-DSA · 14 Sessions and replay · 15 Embed and verify
- [x] Part V — Results and limits: 16 Results · 17 Attacks and limits · 18 Groth16 vs lattice · 19 Further reading · 20 Glossary

### 1F. Verification of the site
- [x] `node explainer/tests/run_tests.mjs` (browser library vs KATs and exported vectors).
- [x] `node explainer/tests/check_pages.mjs` (every chapter, light + dark, `CLICK=1`).
- [x] Read-through for accuracy against `docs/LATTICE_ZK_BDLOP_SPEC.md` and `params.py`.
- [x] `explainer/README.md`: how to serve, chapter list, badges, tests, data export.

---

## 2. Verification and test run

### 2A. Environment
- [x] Python 3.12 venv `.venv312` from `requirements.lock` (via `uv`).
- [x] `ffmpeg` / `ffprobe` with libx264 on `PATH`: user installed ffmpeg 9.0.2 (winget `Gyan.FFmpeg`) on 2026-10-28.
      Covers encoded with it are byte-identical to the reference hashes.
- [x] Data: akiyo, coastguard, container, football Y4M downloaded and hash-checked; four `*_cif_q22_g1.h264` covers encoded.
- [-] Foreman 300-frame cover: no download URL in `scripts/data_manifest.json`; a rebuild has the right size but a
      different hash. Used only as a temporary stand-in for one test run, then removed.
- [x] `.github/workflows/videolevel-latticezk.yml`: missing on disk because the git skip-worktree flag is set.
      Reviewed from `git show HEAD:` (not run): apt ffmpeg 6.1, actions pinned by tag, pip without hashes.

### 2B. Test runs
- [x] `repro.py unit-tests` (no ffmpeg, 2026-10-27): PASS, exit 0. About 25 ffmpeg tests and 1 POSIX-permission test skipped.
- [x] `repro.py unit-tests` (ffmpeg 9.0.2, 2026-10-28): PASS. 439 passed, 2 skipped (POSIX bits, Foreman blind-sync).
- [x] KATs (`test_latticezk_kat.py`) for TOY, v1, v2, v3: pass (inside the unit-test run).
- [x] CABAC (`test_cabac_*`) and robust (`test_robust_*`) tests by hand: 84 passed, 38 skipped (ffmpeg or local data).
- [x] `repro.py` fixed for v3: `PRODUCTION_PARAMETER_NAME = "bdlop-open-128-v3"`, small chunk 8 800 B (t1) / 4 400 B (magnitude).
- [x] `repro.py small --security-checks` (T1, container 100 frames): PASS. Envelope 8 741 B, replay and tamper rejected.
- [x] `repro.py small --security-checks --carrier magnitude` (200 frames): PASS.
- [x] Extra v3 E2E: STC (`--carrier adaptive`) registered, 200 frames: PASS. In-band `ZKLB` magnitude, 300 frames: PASS.
- [x] `requirements.lock` regenerated with hashes from `requirements.in` (`uv pip compile --generate-hashes`);
      CI installs with `--require-hashes` (R4). Clean hashed install passed KAT, BDLOP and ML-DSA tests.
- [x] ffmpeg/ffprobe version check at embed and verify (`require_supported_video_tools`, floor major 6) (R3).
- [x] `repro.py unit-tests` after both changes (2026-10-28): PASS. 446 passed, 2 skipped.
- [x] `scripts/ops/rerun_v3_eval.sh` and `benchmark/latticezk_q2_cases_v3.json`: targeted v3 re-run
      (23 sweep cases, in-band linkage, ML evaluation, baselines) into `benchmark/results/q2_v3`.
      v2 scripts marked superseded.
- [x] Targeted v3 re-run (CIF, then 4CIF main rows), 6.5 h. Density, CNN, GOP and HD runs left out.
      23 of 24 runs verified; replay and tamper rejected on the 4 checked cases. City CIF magnitude
      skipped (7 956 B capacity < 8 741 B envelope). T1 one-segment now detectable on Container too
      (min p 0.015). ML P_E 0.39-0.42, prove 98 ms, verify 18 ms. See `benchmark/results/q2_v3/README.md`.
- [x] `rerun_v3_eval.sh`: also fetch the Crew source (`crew_4cif_q22_g1.h264` in `--only`);
      the first run needed a manual download.
- [-] Regenerate the paper tables: the manuscript was removed (2026-10-28). The security
      sections moved to `docs/proofs/` (builds as `proofs.tex`, 26 pages).
- [x] `latticezk_q2_report --results DIR` writes `SUMMARY.md` and `report/` into DIR;
      v3 summary generated in `benchmark/results/q2_v3/`.
- [x] Fuzz of the CAVLC analysis: 123 mutated clips, only `RuntimeError` (becomes `valid=False`).
- [x] CABAC + robust + blind-sync integration with ffmpeg and a stand-in Foreman: 126 passed, 0 skipped.
- [x] Fuzz of the CABAC analysis: 124 cases, 19 parsed, 105 `ValueError`, no other exception type.
- [x] `SECURITY_REVIEW.md` updated with the 2026-10-28 results (R3, R4, R5, next steps).
- [x] R3 limits: `src/core/video_tools.py` runs ffmpeg/ffprobe with a 600 s timeout, an 8 GiB memory cap
      (`RLIMIT_AS` / Windows Job Object), bounded output and `-protocol_whitelist file -f h264`; file size,
      frame count and frame size capped. All configurable via `ZKSTEGO_VIDEO_*`. OS sandbox still open.
- [x] Fuzz of the full `verify_video_proof` path (real ffmpeg segmentation, TOY registered stego):
      `src/runtest/test_video_tool_limits.py`, 4 cases in CI; a 100-case run passed
      (all `valid=False` with a reason, no exception, 1 032 s).
- [x] R6: `SessionChallengeStore(max_live_sessions=10_000)` raises `SessionLimitExceeded`; HTTP issuer answers 429.
- [x] R7: `src/core/private_files.py` creates secret files on Windows with a protected owner-only DACL.
- [x] R8: CLI sync key must be exactly 64 hex characters; docs say 32 bytes.
- [x] R10: `src/runtest/test_latticezk_numeric_margins.py` checks the float64 term limit (4 194 560,
      widest set 15 104), challenge space and soundness for every registered parameter set.
- [x] R11: sidecar receipts, ML-KEM wrapper and SIS prototype moved to `src/legacy/lattice_receipts.py`;
      `src/registry/lattice_pq.py` holds only `LatticeSigner`.
- [x] R1: `cli verify` in-band writes a stderr warning; the report has `prover_authenticated`.
- [x] R2: stateless `expected_session` verify needs `allow_replay=True`, else `ValueError`
      (`verify_video_proof`, `verify_robust_proof`); the offline path sets it itself.

### 2C. Error and unsafe-technique review
- [x] Randomness: `os.urandom` / `secrets` everywhere secret material is drawn; no `random`.
- [x] Rejection sampling: no modulo bias; abort loop bounds; mask reuse (hedged mask key).
- [x] Fiat–Shamir transcript: everything public is hashed (parameter id, statement, commitment, w).
- [x] Constant-time behaviour (Python reference is not constant time: document the risk).
- [x] Verifier input validation: canonical decoding, length checks, `hmac.compare_digest`.
- [x] Session store: atomic one-use consume, replay window, SQLite concurrency.
- [x] Registry: ML-DSA signature checks, epoch floor, pin resolution.
- [x] Sync key handling (`ZKSTEGO_LATTICEZK_SYNC_KEY_HEX`): source, length checks, logging.
- [x] Parsers: H.264 / CAVLC / CABAC bounds checks on untrusted video.
- [x] Dependency check: `pqcrypto` ML-DSA binding version, `cryptography`, known CVEs.
- [x] Version drift: `repro.py` still names v2; docs still name v2.
- [x] Findings written to `docs/review/SECURITY_REVIEW.md` (R1-R14, severity and file:line).

---

## 3. Alternatives research

- [x] Post-quantum ZK alternatives to BDLOP + opening proof: LNP22 / LaBRADOR, Lantern, SLAP,
      lattice-based SNARKs (Greyhound, LaBRADOR), hash-based (STARKs, Ligero, Aurora, Brakedown),
      MPC-in-the-head (Picnic-style, Limbo), code-based ZK.
- [x] Comparison table: proof size, prove / verify time, setup, assumptions, PQ status, maturity.
- [x] Classical baselines: Groth16 (prior project), PLONK, Bulletproofs, plain ML-DSA signature.
- [x] Provenance alternatives: C2PA content credentials, robust / fragile watermarking, perceptual hashing.
- [x] Steganography alternatives: other H.264 / HEVC carriers (motion vectors, intra modes), STC coding.
- [x] Write `docs/review/ALTERNATIVES.md` with sources.
      Done: `docs/review/ALTERNATIVES.md` (2026-10-27). Lantern not found as a separate scheme;
      code-based ZK not covered. Figures marked "reported" or "unverified" need checking before
      quoting in the paper.
