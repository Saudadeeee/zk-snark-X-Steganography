# Post-Quantum Lattice Zero-Knowledge Video Steganography

Embed a **lattice zero-knowledge proof** directly inside an H.264 video and
verify it **from the stego video alone** — no sidecar, no SEI box, no access to
the cover. The proof is a BDLOP commitment with a Fiat–Shamir-with-aborts proof
of knowledge of its opening, bound to the carrier-normalized stream, a one-use
verifier session challenge and an ML-DSA-65-signed relation registry. It is
post-quantum (lattice M-SIS/M-LWE) and self-implemented from the published
protocol (Baum et al., SCN 2018); **unaudited**, a research prototype.

**Status (2026-12-11):** production parameter set `bdlop-open-128-v3`
(binding 172/156, hiding 164/150 bit core-SVP). Unit suite (58 pytest files,
including CABAC and robust mode) **1 228 passed / 123 skipped** with local data,
plus 14 script suites, all OK; full-system end-to-end check
(`benchmark/results/v3/system_e2e_check.json`): **8/8 modes** verify from the video
alone and reject replay + 1-bit tamper. Code: `src/lattice_zk/`, `src/transport/`, `src/registry/`.

**Runtime:** Python 3.12, `ffmpeg` 6 or newer with libx264 (results made with 8.x), packages in `requirements.lock`. No GPU or compiler. Memory: about 2 GiB for CIF and 7 GiB for 4CIF with 100-frame segments, 0.7 and 2.2 GiB with `--frames-per-segment 30`; measured in `benchmark/results/resource_v3/`. Full requirements and the Raspberry Pi 5 analysis: [`docs/YEU_CAU_HE_THONG.md`](docs/YEU_CAU_HE_THONG.md).

> A large **pre-lattice-ZK** subsystem (ML-DSA sidecar attestation, the
> SEC1–SEC10 benchmark suite, Groth16 circuits, near-blind manifest API) is kept
> under `src/legacy/`, `benchmark/legacy/`, `legacy/` **for traceability only**
> (see "Historical subsystem" at the end). It is not the current system.

## What to read to understand the system

In order, shortest path first:

1. [`docs/handoff/`](docs/handoff/README.md) — maintainer onboarding (Vietnamese):
   overview → architecture → theory → operations → results → limitations.
   Start here.
2. [`docs/LATTICE_ZK_BDLOP_SPEC.md`](docs/LATTICE_ZK_BDLOP_SPEC.md) — the
   authoritative protocol spec and security argument (parameters, envelope,
   statement, offline epochs).
3. Feature docs, as needed:
   [`docs/CARRIERS_VA_CHUNKING.md`](docs/CARRIERS_VA_CHUNKING.md) (carrier
   selection + ZKBC transport), [`docs/GOP_HD_SUPPORT.md`](docs/GOP_HD_SUPPORT.md)
   (GOP>1 / HD), [`docs/CABAC_SUPPORT.md`](docs/CABAC_SUPPORT.md) (H.264
   Main/High), [`docs/ROBUST_MODE.md`](docs/ROBUST_MODE.md) (semi-fragile
   survive-transcode mode), [`docs/PROOF_NHI_PHAN_VA_KHOANG.md`](docs/PROOF_NHI_PHAN_VA_KHOANG.md)
   (binary / payload-range proofs).
4. [`docs/proofs/`](docs/proofs/proofs.tex) — security model and proofs; the external
   cryptographer review package is [`docs/review/`](docs/review/README.md).
5. Decision records (optional):
   [`docs/LATTICE_BACKEND_SURVEY.md`](docs/LATTICE_BACKEND_SURVEY.md),
   [`docs/ROADMAP.md`](docs/ROADMAP.md), [`docs/review/ALTERNATIVES.md`](docs/review/ALTERNATIVES.md)
   (comparison with deployed and research alternatives).

[`explainer/`](explainer/README.md) is a static site (Vietnamese and English) that explains
the system for non-specialists and presents the v3 results as an acceptance report; it reads
its numbers from `benchmark/results/v3/` through `explainer/tools/export_data.py`.

## Quick start (current CLI)

The production interface is `python -m src.lattice_zk.cli` (role-separated:
issuer / holder / verifier). The verifier works from the stego video, the signed
registry, the issuer key, its session database and a shared hex sync key in
`ZKSTEGO_LATTICEZK_SYNC_KEY_HEX`.

```bash
python -m src.lattice_zk.cli --help                 # all subcommands
python -m src.lattice_zk.cli issuer-keygen  --public i.pub --private i.key
python -m src.lattice_zk.cli credential-new --payload-file dev.bin --public c.pub.json --private c.key.json
python -m src.lattice_zk.cli registry-sign  --issuer-private i.key --epoch 1 --credential c.pub.json --out r.json
# session-issue -> embed -> verify; see docs/handoff/04_van_hanh.md for the full flow.
```

`--codec-policy {v1,v2,cabac}` selects the digest/codec scope (`v2` default;
`cabac` for H.264 Main/High), `--gop-policy` handles GOP>1 streams,
`--adaptive-chunks` the capacity-adaptive transport, `--payload-range-bytes`
attaches a payload range proof, `--epoch-beacon` enables offline verification.
The semi-fragile robust mode has its own CLI, `python -m src.robust.cli`.

### Reproducing the evaluation

[`ARTIFACT.md`](ARTIFACT.md) lists the data (Xiph URLs + SHA-256), encoder
settings, scripts, run times and which result file each paper table comes from.
Each script has a `.sh` and a `.ps1` version:

```bash
sh scripts/run_unit_tests.sh      # lattice-ZK, transport, CABAC and robust tests, no data
sh scripts/prepare_data.sh        # verify/download Y4M sources, encode covers
sh scripts/reproduce_small.sh     # one registered E2E on a 100-frame cut (~10-15 min)
sh scripts/reproduce_all.sh       # full sweep and report generation (tens of hours)
```

CI (`.github/workflows/videolevel-latticezk.yml`) runs the unit-test script on
Ubuntu with Python 3.12.

---

## Historical subsystem

The earlier ML-DSA-sidecar system (SEC1–SEC10 benchmark suite, Groth16 circuits,
near-blind manifest API) is kept under `src/legacy/`, `benchmark/legacy/`,
`legacy/` and `docs/legacy/` for traceability only; it is not on the current code
path. Its former README section (commands, benchmark snapshot, project layout)
is in git history: `git show 79e1b60:VideoLevel/README.md`.
