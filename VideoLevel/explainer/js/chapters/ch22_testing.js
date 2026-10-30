// Chapter 22: how the system is tested: the test levels, the unit-test workflow of
// scripts/repro.py, the inventory of test files and the results of the last run.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, buttons, dataTable, flow, stat, fmtInt } from "../lib/ui.js";
import data from "../../data/results.js";

const tests = data.unit_tests;
const run = tests.last_run;
const v3cases = data.v3.lay_metrics.cases;

// Script-style suites print [PASS]/[FAIL] and are not in the JUnit file. Counts from
// the same run (tmp/unit_tests.log, 2026-10-30).
const SCRIPT_RESULTS = {
  "test_lattice_pq_stack.py": [6, 6],
  "test_zkp_registry.py": [7, 7],
  "legacy/test_video_zkp_contract.py": [10, 10],
  "legacy/test_video_zkp_context_relation.py": [5, 5],
  "legacy/test_lattice_zkp.py": [9, 9],
};

const THEMES = [
  { key: "math", label: "Lattice maths and the proof", match: /ring|bdlop|equality|kat|numeric_margins|linkage/ },
  { key: "binding", label: "Binding the proof to the video", match: /video_proof|video_pipeline|latticezk_cli|hardening/ },
  { key: "sessions", label: "Sessions and replay", match: /session/ },
  { key: "signing", label: "Signatures and registry", match: /pq_stack|registry|legacy\// },
  { key: "limits", label: "Safety limits and fuzzing", match: /tool_limits/ },
  { key: "eval", label: "Benchmark tooling", match: /ml_steganalysis|q2_sweep/ },
  { key: "carriers", label: "Hiding place: carriers, sync, chunks", match: /./ },
];
const themeOf = (file) => THEMES.find((t) => t.match.test(file));

// Levels of testing, from the smallest piece to the whole system.
function levels() {
  const checked = v3cases.filter((c) => c.replay_rejected !== null);
  const pytestFiles = tests.files.filter((f) => f.group !== "SCRIPT_SUITES").length;
  const scriptChecks = Object.values(SCRIPT_RESULTS).reduce((a, [p]) => a + p, 0);
  return [
    { title: "1. Syntax check", what: "Every Python file of the main code compiles.", size: "97 files", when: "every unit run", result: "0 errors", kind: "real" },
    { title: "2. Unit tests (pytest)", what: "Each module alone: ring arithmetic, commitment, proof, statement, envelope, carriers, chunking, sessions. Most build tiny videos with ffmpeg on the fly.", size: `${pytestFiles} files, ${fmtInt(run.tests)} tests`, when: "every unit run and CI", result: `${run.tests - run.failures - run.errors - run.skipped} passed, ${run.skipped} skipped, ${run.failures + run.errors} failed`, kind: "real" },
    { title: "3. Script suites", what: "Older contract checks for the ML-DSA signer, the signed registry and the frozen legacy interfaces.", size: `${Object.keys(SCRIPT_RESULTS).length} files, ${scriptChecks} checks`, when: "every unit run and CI", result: `${scriptChecks} passed`, kind: "real" },
    { title: "4. Known-answer tests", what: "Fixed inputs must give byte-identical commitments, proofs and ids (research/bdlop_params/kat_v1–v3.json). Catches any silent change of the wire format. The browser copy of the lattice code in this site is checked against the same files.", size: "3 parameter sets", when: "inside step 2; site: node explainer/tests/run_tests.mjs", result: "pass", kind: "real" },
    { title: "5. Fuzzing", what: "Random and broken H.264 input thrown at the parsers and the full verifier. The only allowed outcome is a clean rejection, never a crash or a hang.", size: "CAVLC 123 cases, CABAC 124 cases", when: "verifier fuzz in step 2; CABAC by hand", result: "no unexpected exception", kind: "real" },
    { title: "6. End-to-end runs", what: "Real Xiph clips: embed, then verify from the stego video alone; then show the same proof twice (replay) and flip one bit of the file (tamper).", size: `${v3cases.length} runs, attacks on ${checked.length}`, when: "evaluation sweep (hours)", result: `${v3cases.length}/${v3cases.length} verified; replay and tamper ${checked.filter((c) => c.replay_rejected && c.tamper_rejected).length}/${checked.length} rejected`, kind: "real" },
    { title: "7. Detector tests", what: "Classical and learned steganalysis try to tell stego from clean frames (chapter 21, section 6).", size: "22 videos; 12 detector set-ups", when: "evaluation sweep", result: "only unspread T1 flagged", kind: "real" },
    { title: "8. Robust mode", what: "Re-encode with x264, x265 and CABAC, or edit the video, and check accept or reject.", size: `${data.robust.length} runs × ${Object.keys(data.robust[0].cases).length} cases`, when: "by hand", result: "edits all caught; CRF 28 removes the mark", kind: "real" },
  ];
}

const STEPS = [
  { title: "Syntax check", text: "<code>py_compile</code> on 97 files", detail: "scripts/repro.py compiles every file under src/lattice_zk, src/transport, src/registry, src/core, src/bitstream, research/bdlop_params, benchmark and scripts. A syntax error anywhere stops the run here." },
  { title: "pytest", text: "29 files, one process", detail: "The files in the lists LATTICE_ZK_PYTEST and TOUCHED_MODULE_PYTEST of scripts/repro.py, run together. Tests that need the gitignored Xiph videos are marked needs_data and skip on a clean checkout. With --junit-xml the results go to a file; that file feeds this page." },
  { title: "Script suites", text: "5 files, each its own process", detail: "Each prints [PASS]/[FAIL]/[SKIP] per check and exits 0 (pass), 1 (fail) or 2 (a check was skipped, counted as OK)." },
  { title: "Summary", text: "one line per step", detail: "repro.py prints OK or FAIL per step and RESULT: PASS only if every step passed. The exit code is 0 or 1, which is what CI looks at." },
];

export default {
  async render(root) {
    root.append(
      ...chapterHeader(22, "How it is tested",
        "Tests at eight levels, from \"does this file compile\" to \"does a detector notice the change in a real video\". This chapter lists them, shows the workflow that runs the quick ones, and gives the results of the last run."),
      idea("Idea in one sentence", "Small tests pin every piece of maths and every byte of the format; end-to-end runs then attack the finished video, and each attack must be rejected."),
      el("div", { class: "grid3" },
        stat("Last unit run", `${run.tests - run.failures - run.errors - run.skipped} / ${run.tests} passed`, `${run.skipped} skipped, ${run.failures + run.errors} failed; ${run.timestamp.slice(0, 10)}`),
        stat("Run time", `${Math.round(run.seconds / 60)} min`, "pytest part, one laptop"),
        stat("End-to-end", `${v3cases.length} / ${v3cases.length} verified`, "real videos, v3 parameters")),
    );

    const lv = levels();
    root.append(html(`<h2 id="ch-22-levels">The eight levels</h2>`),
      widget(el("span", {}, "Test levels ", badge("real")),
        dataTable(["Level", "What it checks", "Size", "When it runs", "Last result"], lv.map((l) => [l.title, l.what, l.size, l.when, l.result])),
        el("p", { class: "small muted" }, "Levels 1–3 are the unit run below (about 10 minutes). Levels 6–8 need the Xiph videos and hours of compute; their numbers are in chapter 21.")));

    let active = 0;
    const detail = el("div");
    const chain = el("div");
    const draw = () => {
      chain.replaceChildren(flow(STEPS.map((s, i) => ({ title: s.title, text: s.text, state: i === active ? "on" : "pass", onclick: () => { active = i; draw(); } }))));
      detail.replaceChildren(el("p", {}, STEPS[active].detail));
    };
    root.append(html(`<h2 id="ch-22-workflow">The unit-test workflow</h2>
      <p>One command runs levels 1–3. CI runs the same command on every push (GitHub Actions, Ubuntu, Python 3.12).</p>`),
      el("pre", { class: "cmd" }, "python scripts/repro.py unit-tests --junit-xml benchmark/results/q2_v3/unit_tests.junit.xml"),
      widget("Click a step", chain, detail));
    draw();

    let theme = "all";
    const table = el("div");
    const drawTable = () => {
      const rows = tests.files.filter((f) => theme === "all" || themeOf(f.file).key === theme).map((f) => {
        const name = f.file.split("/").pop();
        let result;
        if (f.group === "SCRIPT_SUITES") {
          const [passed, total] = SCRIPT_RESULTS[f.file] || [];
          result = passed === undefined ? "—" : el("span", { class: passed === total ? "ok-cell" : "bad-cell" }, `${passed} / ${total} passed`);
        } else {
          const r = run.per_file[name];
          if (!r) result = "not run";
          else {
            const bad = r.failed + r.error;
            result = el("span", { class: bad ? "bad-cell" : "ok-cell", title: (r.messages || []).join("\n") },
              `${r.passed} passed${r.skipped ? `, ${r.skipped} skipped` : ""}${bad ? `, ${bad} failed` : ""}`);
          }
        }
        return [el("code", {}, f.file), f.about || "—", themeOf(f.file).label, result];
      });
      table.replaceChildren(dataTable(["File (src/runtest/)", "What it tests", "Area", "Last run"], rows),
        el("p", { class: "small muted" }, `${rows.length} files. Hover a result to see skip reasons.`));
    };
    root.append(html(`<h2 id="ch-22-inventory">Every test file</h2>`),
      widget(el("span", {}, "Test inventory ", badge("real")),
        el("div", { class: "controls" }, buttons([{ value: "all", label: "All" }, ...THEMES.map((t) => ({ value: t.key, label: t.label }))], theme, (x) => { theme = x; drawTable(); })),
        table));
    drawTable();

    const skips = Object.entries(run.per_file).flatMap(([file, r]) => (r.messages || []).map((m) => [file, m]));
    root.append(html(`<h2 id="ch-22-results">Results of the last run</h2>`),
      widget(el("span", {}, `Run of ${run.timestamp.slice(0, 16).replace("T", " ")} `, badge("real")),
        el("div", { class: "grid3" },
          stat("pytest", `${fmtInt(run.tests)} tests`, `${run.seconds} s`),
          stat("Failed", String(run.failures + run.errors), run.failures + run.errors ? "see the table above" : "none"),
          stat("Skipped", String(run.skipped), "reasons below")),
        skips.length ? dataTable(["File", "Skip reason"], skips) : null,
        el("p", { class: "small muted" }, "Skips are expected: one test checks POSIX file permissions and cannot apply on Windows (Windows uses access-control lists, tested separately); one needs a Xiph video that is not in the repository.")));

    root.append(html(withTerms(`<h2 id="ch-22-attacks">What the end-to-end attacks prove</h2>
      <ul>
        <li><b>[[replay|Replay]]:</b> the verifier accepts a video, then sees the same video again with the same session. The one-use [[session challenge]] is already consumed, so the second check must fail. It did on every run checked.</li>
        <li><b>1-bit tamper:</b> one bit in the middle of the stego file is flipped. The video digest or the extracted proof changes, so the proof no longer matches. Rejected on every run checked.</li>
        <li><b>Verifier mistakes vs bad videos:</b> a wrong key or a missing setting raises an error (the operator must fix it); anything wrong with the video only gives "invalid" with a reason. Tests check both sides of that split.</li>
      </ul>`)),
      callout("warn", "What tests cannot show: that the maths is secure. Tests show the code does what the specification says. Security rests on the proofs in <code>docs/proofs/</code> and on the hardness of the lattice problems, and the code has not had an outside audit."));

    root.append(html(`<h2 id="ch-22-run">Run them yourself</h2>
      <p>From <code>VideoLevel/</code>, with Python 3.12 and ffmpeg 8 on the path:</p>`),
      el("pre", { class: "cmd" }, [
        "# levels 1-3 (about 10 minutes, no data needed)",
        "sh scripts/run_unit_tests.sh            # or: powershell -File scripts\\run_unit_tests.ps1",
        "",
        "# one file, or one test",
        "python -m pytest -q src/runtest/test_latticezk_bdlop.py",
        "",
        "# browser lattice code against the known-answer files",
        "node explainer/tests/run_tests.mjs",
        "",
        "# one real end-to-end run with replay and tamper checks (10-15 minutes)",
        "sh scripts/prepare_data.sh && sh scripts/reproduce_small.sh",
      ].join("\n")),
      codeRef([
        { file: "scripts/repro.py", what: "the unit-test workflow and the lists of test files" },
        { file: "src/runtest/conftest.py", what: "<code>needs_data</code> marker: skip when a video is missing" },
        { file: "research/bdlop_params/kat_v3.json", what: "known-answer vectors of the production parameter set" },
        { file: "src/runtest/test_video_tool_limits.py", what: "resource limits and the verifier fuzz" },
        { file: "benchmark/latticezk_video_e2e.py", what: "end-to-end runs with the replay and tamper attacks" },
        { file: "../.github/workflows/videolevel-latticezk.yml", what: "CI job" },
      ]),
      takeaway(`${fmtInt(run.tests)} unit tests and ${Object.values(SCRIPT_RESULTS).reduce((a, [p]) => a + p, 0)} script checks pass on the last run, with 2 expected skips. Every end-to-end run verified, and every replay and tamper attempt was rejected.`),
    );
  },
};
