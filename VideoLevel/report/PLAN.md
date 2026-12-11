# Project report: plan

Thesis-style report of this project, in English, LaTeX. Started 2026-12-11.

Cover: Hanoi University of Science and Technology, School of Electrical and
Electronic Engineering. Student Đặng Nhật Minh (20224444). Supervisor Dr. Tạ
Thị Kim Huệ. Template: neutral `report` class for now; the university template
can replace `preamble.tex` and `frontmatter/cover.tex` later.

## Rules

1. **Figures, equations and tables first.** Lecturers prefer them to prose. For
   every section, ask whether a diagram, an equation or a table can carry the
   content; keep text to what connects them. No page target: complete, concise,
   easy to read.
2. **Every claim has its evidence**: a table, a figure, a test or a source file
   (`\src{...}`). `docs/review/CLAIMS.md` is the claims ledger.
3. **No hand-typed result numbers.** `tools/make_numbers.py` reads
   `benchmark/results/v3/`, `research/bdlop_params/` and `src/lattice_zk/params.py`
   and writes `generated/numbers.tex` (macros) and `generated/tables/*.tex`.
   Re-run it after a benchmark re-run.
4. **Limitations next to the claim they limit** (ROM only, no QROM; CNN numbers
   are v1; T1 detectability; no external review; fragile to re-encoding),
   and collected once in the discussion chapter.
5. **Background only as deep as later chapters need.** One term per concept;
   the abbreviation list is the glossary.
6. **Full proofs in the appendix**, translated from `docs/proofs/` (Vietnamese).
   The main text keeps theorem statements and proof ideas.

## Outline (figures/tables per chapter)

| # | Chapter | Main visual content |
|---|---|---|
| 1 | Introduction | Fig: the problem in one picture (issuer, holder, stego video, verifier). Contribution list, each item pointing to a chapter |
| 2 | Background | Fig: H.264 4x4 block, zig-zag, CAVLC fields and the carrier bits. Eq: R_q, M-SIS, M-LWE, BDLOP commit/open. Fig: Fiat-Shamir with aborts as a protocol diagram |
| 3 | Related work | Table: property matrix (post-quantum, zero-knowledge, in-picture, verify from video alone, proof size) for C2PA, Video Seal, PhotoProof, ZK-IMG, VerITAS, VIMz, LNP22, LaBRADOR, Groth16 baseline, this work |
| 4 | System and threat model | Fig: roles and message flow. Table: adversary capabilities vs. what the verifier checks. Table: in-band vs. registered mode |
| 5 | Design | Fig: embed pipeline. Fig: verify pipeline. Fig: envelope and chunk byte layout (ZKLB/ZKLR, ZKBC). Eq: statement and id hashing. Fig: placeholder-then-proof two-pass embed |
| 6 | Parameters and security | Table: parameter set v3. Table: estimator results (core-SVP, MATZOV). Theorem statements with proof ideas. Table: discrepancies D1-D11 and status |
| 7 | Extensions | Small figure or table each: CABAC, GOP > 1 policy, adaptive carriers/STC, binary and range proofs, robust mode |
| 8 | Implementation and testing | Fig: module layering. Table: hardening measures vs. threat. Table: test groups and counts |
| 9 | Evaluation | Table: setup. Fig: capacity. Fig: quality (PSNR/SSIM, worst frame). Table: sizes and timings. Table: steganalysis (classical, FLD v3, CNN v1 labelled). Table: attack suite. Table: system modes 8/8. Table: comparison with Groth16 |
| 10 | Discussion and limitations | Table: limitation, consequence, mitigation/next step |
| 11 | Conclusion | Short |
| A | Security proofs | Translated from `docs/proofs/security*.tex` |
| B | Binary and range proofs | Translated from `docs/proofs/binary_proof.tex` |
| C | Parameters and KAT | Derivation, estimator commands, KAT |
| D | Reproducibility | Table: figure/table to driver and result file (from `ARTIFACT.md`) |
| E | Command-line usage | Issuer/holder/verifier commands |

## Steps

1. Skeleton: layout, cover, preamble, bibliography, `make_numbers.py`, v3
   figures; compiles. (done 2026-12-11)
2. Core: chapters 5, 4, 6. (done 2026-12-11)
3. Results: chapter 9, then 7 and 8. (done 2026-12-11)
4. Context: chapters 2 and 3. (done 2026-12-11)
5. Appendices A and B (translation of the proofs), C, D, E. (done 2026-12-11)
6. Chapters 1, 10, 11 and the abstract. (done 2026-12-11)
7. Checks: short captions, glossary, plan boxes off; no undefined reference,
   citation or overfull box; hand-typed numbers in the chapters checked
   against the result files. (done 2026-12-11) Open: an outside reading, for
   example with the `academic-paper-reviewer` skill, and the university
   template when it is chosen.

## Build

```bash
cd report
python tools/make_numbers.py      # from VideoLevel/.venv312 or any Python 3.12 with the project deps
python tools/make_figures.py      # matplotlib figures in figures/
latexmk -pdf main.tex
```

pdfLaTeX with T5 font encoding (vntex) for the Vietnamese names on the cover.
`main.pdf` is a build output and is not committed.
