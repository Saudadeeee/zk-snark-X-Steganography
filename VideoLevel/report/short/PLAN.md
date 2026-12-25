# Short project report: plan

A condensed version of `report/` for the supervisor, who asked for a project
report of about 20 pages. Started 2026-12-22. The long report stays as it is
and is cited as the companion technical report.

## Targets

- Body (Chapter 1 to the end of Chapter 6): 20 to 30 pages, aim 26. Cover,
  abstract, contents, lists and references do not count.
- Same cover, `report` class and preamble as the long report; English.
- Every academic idea and every architectural element of the long report keeps
  a place, either in the text or as a pointer to the companion report or the
  repository. The table at the end of this file maps each long-report item to
  its fate.

## HUST template (2026-12-23)

The report follows the school's graduation project template in
`report/TrueThesisTemplate/BuiVanAnh_Abstract.tex`, which replaces the earlier
`report/GraduationThesisTemplate/` class. The template is a plain `article`
file, so `preamble-hust.tex` copies its settings (13 pt Times, A4 with margins
left 3 / right 2 / top 2 / bottom 2.5 cm, line spacing 1.2, indent 1 cm, the
heading sizes, captions numbered by chapter, list entries prefixed with
Figure/Table) and adds the packages, colours, notation and TikZ styles of the
long report. Two departures are deliberate: `secnumdepth` is 3, not 4, so the
run-in `\paragraph` heads stay unnumbered, and every label is English,
including the cover and the declaration, because the whole report is in
English.

Structure follows the template: the framed cover and the inner cover with a
"Reviewer" row (`\coverpage`), preface, declaration, contents, then in
roman numbering the abbreviations, the lists and the abstract in Vietnamese and
English, then five numbered chapters (`\chapterEN`, sections are
`\subsection`), an unnumbered Conclusion (general conclusion, future work, data
and code availability) and the references (IEEEtran). The task and evaluation
forms of the earlier template are gone, since the new template has none. The
logo is `Images/logoBk.png` from the template. The body runs from page 1 to the
Conclusion on page 32, with the references on page 33.

The cover gives "HANOI UNIVERSITY OF SCIENCE AND TECHNOLOGY / SCHOOL OF
ELECTRICAL AND ELECTRONIC ENGINEERING", "BACHELOR'S GRADUATION PROJECT", the
student, the student ID, the programme (Smart Embedded Systems and IoT) and
the supervisor. The abstract has a Vietnamese and an English part, as the
template requires, under English headings.
One placeholder in square brackets remains for the student: the class in the
declaration. The acknowledgements follow the preface on their own page.

## Build layout

- Directory `report/short/`: `main.tex`, `chapters/`, `frontmatter/abstract.tex`,
  this plan. Build artifacts are ignored by `report/.gitignore` (patterns
  without a slash also match here).
- `main.tex` inputs `../preamble`, `../generated/numbers`, the cover
  `../frontmatter/cover`, and sets `\graphicspath{{../figures/}}`. Tables read
  `../generated/tables/*.tex`. Bibliography: `../../docs/proofs/references`.
- Numbers: only the macros of `report/tools/make_numbers.py` and the generated
  tables. No new hand-typed result. The few hand-typed numbers the long report
  already has (0.24 to 0.32 changes per bit, 1 100 vs 138 frames, 4.5 to 5 dB,
  1.5 to 18 minutes, 68 times) are checked against their result files before
  reuse, or dropped.
- One new figure: `fig_steganalysis_v3.pdf`, the FLD bars of Fig. 9.3 without
  the CNN v1 bars, added to `report/tools/make_figures.py`.
- Build: wait until no latexmk/pdflatex runs (the editor auto-builds), then
  `pdflatex`, `bibtex`, `pdflatex` twice. Done means 0 errors, 0 undefined
  references, 0 overfull boxes.

## Writing style (the supervisor's method, skill `journal-revision`)

1. **Scope, not confession.** State what is guaranteed and where it stops. Keep
   every limitation, but in scope wording, and put each caveat in the body
   section it limits. One "Scope of the results" section replaces the
   limitations table.
2. **Stated assumptions near the start.** Concerns that the work cannot settle
   become assumptions in Section 1.2, each with a sentence on the threat they
   leave.
3. **Formal security argument.** Numbered assumptions (A1) to (A7), then a
   Claim and an Argument for each main property. Cite the exact property and
   the paper that proves it, and show that this setup meets that paper's
   condition (for example q = 2^30 - 35 is 5 mod 8 and the challenge
   differences have infinity norm 2, below sqrt(q/2), which is the condition
   of Lyubashevsky and Seiler 2018). Label ROM statements as concerning the
   idealised model.
4. **Narrow scope instead of defending a thin result.** Binary and range
   proofs (sketched security argument), the CNN v1 run and the HD v2 run are
   not needed by the main claim, so they leave the body. The boundary is
   stated once.
5. **Credit.** "Our X builds on the same idea as Y" where an idea came from
   earlier work (C2PA for binding to a content hash, Ma et al. for limiting
   intra drift, STC for adaptive embedding, Baum et al. and Lyubashevsky for
   the proof). For the closest prior work, name the one property it lacks.
   Comparison tables carry the note that values from different works are not
   directly comparable.
6. **Academic sentences.** Join related short sentences with which, since, so
   that, whereas, while. No colons or semicolons as joints. One claim per
   sentence where a number is stated.
7. **Abstract and conclusion** state measured results and the scope only.
8. **End matter**: Data and Code Availability, Declaration.

Wording changes to apply (long report to short report):

| Long report | Short report |
|---|---|
| Chapter "Discussion and Limitations", Table 10.1 | Section "Scope of the results", two paragraphs ("These guarantees apply within a defined scope. ...") |
| Section "Steganalysis" | "Steganalysis evaluation" |
| Table 4.1 column "Not established" | "Outside the statement" |
| "The price is fragility ... and a fixed statement." | "The main mode binds every bit of the stream, so it suits channels that deliver the file unchanged, and Section 5.6 covers channels that re-encode." |
| "The price of a transparent, post-quantum zero-knowledge proof is size" | "Section 5.8 quantifies the size of this property relative to a signature and a pairing-based proof." |
| "The texture cost model did not beat uniform cost." | "The texture cost gave no measurable benefit over the uniform cost." |
| "Hiding is conditional" row | Scope sentence: the steganalysis results describe parties without the synchronisation key and the detectors tested. |
| "Nobody other than the author has checked it." | "The protocol and proofs have not yet been reviewed externally." |
| "Known discrepancies" section, Table 6.5 | One sentence in Section 5.1: eleven items found, eight fixed with a negative test each, three informational items open. |
| "The survey covers the cited work only; it does not show that nothing similar exists." | "Among the surveyed methods, only this work ..." |

## Outline and page budget

### Chapter 1. Introduction (2.5 pages)

- 1.1 Problem. One paragraph and Fig. 1.1 (problem in one picture, reused).
  Table 1.1 merges the requirements table with the example deployment:
  Requirement | Mechanism | Step of the example | Section. The example
  becomes three sentences.
- 1.2 Assumptions and threat. One paragraph: honest issuer and verifier,
  durable one-use session store; the threat is a classical adversary who
  forges a proof without an opening, transplants it to another video, edits
  the video or replays it, while controlling the channel and knowing the
  synchronisation key.
- 1.3 Contributions. Four items, each with its section:
  (1) lattice ZK proof carried inside H.264 pictures, verified from the stego video alone,
  envelope sizes; (2) binding to content and context and the two-pass
  embedding; (3) parameters, cross-checked estimates and classical-ROM
  security arguments; (4) implementation with CABAC, GOP > 1, adaptive and
  robust variants, and its evaluation (counts as macros).
- 1.4 Organisation. Two sentences, plus the scope sentence: "The contribution
  lies in ..., and general statements about the payload and robustness of the
  main mode to re-encoding are outside the scope of this report."

### Chapter 2. Background and Related Work (4 pages)

- 2.1 H.264 intra coding. Fig. 2.1 (stream to CAVLC fields). CAVLC vs CABAC in
  two sentences. Steganographic security: Cachin's epsilon-security as an
  equation, P_E as the empirical proxy, square-root law in one sentence.
- 2.2 Lattices, BDLOP and ML-DSA. Ring, M-SIS and M-LWE equations, core-SVP
  cost in one sentence. The concrete BDLOP form (Eq. 6.1 of the long report)
  goes here directly, so Chapter 4 does not repeat it. Hiding and binding in
  one sentence each, citing Baum et al. ML-DSA-65 in two sentences.
- 2.3 Zero knowledge and Fiat-Shamir with aborts. The three properties in one
  sentence (Table 2.1 dropped). Fiat-Shamir challenge equation. Fig. 2.2
  (rejection sampling, reused).
- 2.4 Related work. Table 3.1 kept, caption adds the not-comparable note.
  Four short paragraphs with credit wording and, for each line of work, the
  property it lacks. Position statement in one sentence.

### Chapter 3. System Model and Design (6.5 pages)

- 3.1 Roles and flow. Fig. 4.1, one paragraph.
- 3.2 What an accepted video establishes. Relation equation (Eq. 4.1) and
  Table 4.1 with columns "Established" and "Outside the statement".
- 3.3 Adversary. Table 4.2 (attack, check, claim in Chapter 4). The trust
  assumptions list moves to Chapter 4 as (A1) to (A7).
- 3.4 Modes and channels. One table merging Tables 4.3, 4.4 and 4.5: commitment
  location, envelope size, what the mode adds, freshness options, channels it
  suits. Stateless mode and `allow_replay=True` in one sentence.
- 3.5 Why a proof and not a signature. Table 4.6 without the binary/range row;
  one paragraph saying when the baselines suffice and when the proof is
  needed (disclosure without the opening, linkage).
- 3.6 Pipelines. Figs. 5.1 and 5.2 as one figure with parts (a) embedding and
  (b) verification.
- 3.7 Statement and identifiers. Eq. 5.1 and Table 5.1; identifier equation in
  one line with the rule that ids never hash module paths (KATs pin the bytes).
- 3.8 Envelope and two-pass embedding. Figs. 5.3 and 5.4. The canonical
  chunking rule stated as a design rule (carrier bits are the unique encoding
  of the envelope).
- 3.9 Carriers and synchronisation. Fig. 5.5; magnitude and T1 contracts in one
  sentence each; keyed geometry-aware ordering; who holds the key, shortened.
- 3.10 Canonical video digest. Digest equations and one paragraph.
- 3.11 Registry, sessions and verification. One paragraph on the signed
  registry, atomic consume and epoch beacons (Fig. 5.6 dropped). Table 5.2
  (checks in order, `ValueError` vs `valid=False`).

### Chapter 4. Security Analysis (4.5 pages)

- 4.1 Parameters. Fig. 6.1 (opening proof), Table 6.1 (parameters, generated)
  and Table 6.2 (attack costs, generated). Derived quantities (|C|, p_acc,
  eta, beta) inline; Table 6.3 dropped.
- 4.2 Assumptions (A1) to (A7): M-SIS at beta = 8 kappa B; M-LWE with S_1
  secrets; random oracles (classical ROM, idealised); ML-DSA-65 EUF-CMA;
  collision resistance of SHA-256 and SHA3-256; honest issuer and verifier
  with a linearizable, durable session store; static holder corruption with
  disclosed commitments excluded.
- 4.3 Claim 1, knowledge soundness bound to the statement, with Eq. 6.3.
  Argument: simulation of honest proofs (the rejected-query issue of Barbosa
  et al. and Devevey et al. is covered by the min-entropy eta of w); forking
  lemma of Bellare and Neven; invertibility of challenge differences with the
  Lyubashevsky-Seiler condition checked for these parameters; binding by
  M-SIS as in Baum et al. Square-root loss stated with its value, as a
  statement about the idealised model.
- 4.4 Claim 2, video integrity, and Claim 3, replay resistance, each with a
  short Argument; what integrity does not cover, in one scope sentence.
- 4.5 Other properties. One table: property, bound, assumptions, where the full
  proof is (companion report, Appendix A). Covers zero knowledge, binding,
  hiding, registered-mode authenticity and linkage. Replaces Table 6.4 and
  the remaining theorem statements.
- 4.6 Quantum adversaries. One paragraph in scope wording.

### Chapter 5. Implementation and Evaluation (7 pages)

- 5.1 Implementation. One paragraph (lines of code, from-scratch ring and
  entropy coders, ML-DSA from `pqcrypto`), Fig. 8.1 (package layering), Table
  8.2 shortened to five rows, testing in two sentences with the test macros,
  and the specification-code comparison in one sentence.
- 5.2 Setup. Table 9.1.
- 5.3 Capacity and end-to-end verification. Fig. 9.1 and Table 9.2.
- 5.4 Quality and cost. Fig. 9.2 and Table 9.3.
- 5.5 Steganalysis evaluation. Table 9.4 (classical), Table 9.5 (all learned
  experiments) and the new Fig. 9.3 without CNN v1. Table 9.6 dropped.
- 5.6 Variants. Table 7.1 with a result column: CABAC (canonical form, both
  envelopes in one 300-frame High clip), GOP > 1 (frames needed, the GOP 8
  system mode), adaptive STC carriers (changes per bit, P_E), robust mode
  (re-encodings accepted, edits rejected, PSNR). CABAC canonical form in three
  sentences, since it is an architectural choice.
- 5.7 Security tests. Table 9.7 (attack suite) and Table 9.8 (system modes).
- 5.8 Comparison. Table 9.9 and one paragraph.

### Chapter 6. Scope of the Results and Conclusion (1.5 pages)

- 6.1 Scope of the results. Paragraph on the guarantees: classical ROM and the
  square-root loss, no external review yet (open items D9, D11), in-band mode
  shows knowledge of an opening and not who embedded, the main mode needs the
  exact bytes, binary and range proofs outside this report. Paragraph on the
  measurements: one host, a limited set of public clips all-intra at fixed QP,
  hiding measured against parties without the key and the tested detectors,
  packed T1 carriers detected, pure Python and not constant time, no OS
  sandbox for ffmpeg.
- 6.2 Conclusion. Measured results, then three next steps (external review,
  QROM or tight analysis, constant-time native implementation).
- Data and Code Availability (unnumbered).
- Declaration (unnumbered).

Total: about 26 pages.

## Fate of every long-report item

| Long report | Short report |
|---|---|
| Ch1, Tab 1.1, 1.2 | 1.1, merged into one table |
| Tab 1.3 scope | 1.4 scope sentence and 6.1 |
| Ch2 | 2.1 to 2.3; Tab 2.1 as one sentence |
| Ch3, Tab 3.1 | 2.4 |
| Ch4, Fig 4.1, Tab 4.1, 4.2 | 3.1 to 3.3 |
| Tab 4.3, 4.4, 4.5 | 3.4, one table |
| Tab 4.6 | 3.5, without the binary/range row |
| Fig 5.1, 5.2 | 3.6, one figure |
| Tab 5.1, Figs 5.3, 5.4, 5.5, Tab 5.2 | 3.7 to 3.11 |
| Fig 5.6 trust objects | text in 3.11 |
| Ch6 Fig 6.1, Tab 6.1, 6.2 | 4.1 |
| Tab 6.3 derived quantities | inline in 4.1 |
| Tab 6.4 and theorems | 4.2 to 4.5 (Claims, assumptions, one table) |
| 6.4 quantum | 4.6 |
| 6.5 discrepancies, Tab 6.5 | one sentence in 5.1 |
| Ch7 Tab 7.1 | 5.6 with a result column |
| Tab 7.2 GOP, 7.3 adaptive, 7.5 robust, Fig 7.1 | results as macros in Tab 7.1; companion report for the tables |
| 7.4 binary and range proofs, Tab 7.4 | out of scope, stated in 1.4 and 6.1 |
| Ch8 Fig 8.1, Tab 8.2 | 5.1 |
| Tab 8.1 code size, Tab 8.3 tests | numbers in the text of 5.1 |
| Ch9 Tabs 9.1 to 9.5, 9.7 to 9.9, Figs 9.1, 9.2 | 5.2 to 5.8 |
| Fig 9.3 | new FLD-only version |
| Tab 9.6 detector detail | companion report |
| Ch10, Tab 10.1, threats to validity | 6.1 |
| Ch11 | 6.2 |
| App A proofs | companion report and `docs/proofs/` |
| App B binary and range | companion report |
| App C parameters and KATs | companion report; KAT file named in 3.7 |
| App D reproducibility | Data and Code Availability |
| App E command line | repository |

## Work order and commits

1. Plan and skeleton (`main.tex`, empty chapters, build works).
2. Chapters 1 and 2.
3. Chapter 3.
4. Chapter 4.
5. Chapter 5 and the FLD-only figure.
6. Chapter 6, abstract, end matter.
7. Style audit, page count, clean build.

## Checks before handing over

- Every number is a macro or a generated table, or was checked against its
  result file.
- Body between 20 and 30 pages.
- Abstract and conclusion state only measured results and the scope.
- No colon or semicolon used as a sentence joint; no "limitation", "price",
  "we do not claim" or "fails" in the body except in quoted terms.
- Every pointer to the companion report names its chapter or appendix.

## Decisions for the student

- Declaration: drafted as a standard student declaration. The student must
  confirm the wording. The faculty does not require a statement on the use of
  AI tools, so the declaration has none.
- Data and Code Availability names the GitHub repository. The student must
  confirm that it is public, or say what to write instead.

## Vietnamese version

`report/short-vi/` is the same report in Vietnamese, for reading side by side.
It has the same chapters, labels, figures, tables and number macros.

- Apply every wording change to both versions in the same edit.
- Numbers, tables and charts of the Vietnamese version come from
  `report/tools/make_vi.py`. Run it from `report/` after `make_numbers.py`.
  It stops with an error when a source label has no translation.
