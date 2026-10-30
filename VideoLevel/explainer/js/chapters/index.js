// Chapter list: order, titles and grouping in the sidebar. Each `file` exports a default
// object { render(root, ctx) } (see main.js).

export const PARTS = [
  { title: "Overview", chapters: [0] },
  { title: "I. Video as bits", chapters: [1, 2, 3] },
  { title: "II. Post-quantum basics", chapters: [4, 5, 6, 7] },
  { title: "III. The lattice proof", chapters: [8, 9, 10, 11] },
  { title: "IV. Binding to the video", chapters: [12, 13, 14, 15] },
  { title: "V. Results and limits", chapters: [16, 17, 18, 19, 20] },
  { title: "VI. Benchmark and testing", chapters: [21, 22] },
];

export const CHAPTERS = [
  { n: 0, slug: "big-picture", title: "The big picture", file: "ch00_overview.js" },
  { n: 1, slug: "h264", title: "From pixels to H.264", file: "ch01_h264.js" },
  { n: 2, slug: "carriers", title: "Carriers: where the bits hide", file: "ch02_carriers.js" },
  { n: 3, slug: "sync", title: "Blind sync and chunks", file: "ch03_sync.js" },
  { n: 4, slug: "why-pq", title: "Why post-quantum", file: "ch04_why_pq.js" },
  { n: 5, slug: "lattices", title: "Lattices", file: "ch05_lattices.js" },
  { n: 6, slug: "rings", title: "Polynomial rings", file: "ch06_rings.js" },
  { n: 7, slug: "sis-lwe", title: "SIS and LWE: the hard problems", file: "ch07_sis_lwe.js" },
  { n: 8, slug: "zkp", title: "Zero-knowledge proofs", file: "ch08_zkp.js" },
  { n: 9, slug: "bdlop", title: "The BDLOP commitment", file: "ch09_bdlop.js" },
  { n: 10, slug: "opening-proof", title: "Opening proof with aborts", file: "ch10_opening_proof.js" },
  { n: 11, slug: "parameters", title: "Parameters and security", file: "ch11_parameters.js" },
  { n: 12, slug: "statement", title: "The statement", file: "ch12_statement.js" },
  { n: 13, slug: "registry", title: "Registry, envelopes and ML-DSA", file: "ch13_registry.js" },
  { n: 14, slug: "sessions", title: "Sessions and replay", file: "ch14_sessions.js" },
  { n: 15, slug: "embed-verify", title: "Embed and verify, end to end", file: "ch15_embed_verify.js" },
  { n: 16, slug: "results", title: "Measured results", file: "ch16_results.js" },
  { n: 17, slug: "limits", title: "Attacks and limits", file: "ch17_limits.js" },
  { n: 18, slug: "groth16", title: "Groth16 vs lattice", file: "ch18_groth16.js" },
  { n: 19, slug: "reading", title: "Further reading", file: "ch19_reading.js" },
  { n: 20, slug: "glossary", title: "Glossary", file: "ch20_glossary.js" },
  { n: 21, slug: "benchmark", title: "Benchmark in plain numbers", file: "ch21_benchmark.js" },
  { n: 22, slug: "testing", title: "How it is tested", file: "ch22_testing.js" },
];
