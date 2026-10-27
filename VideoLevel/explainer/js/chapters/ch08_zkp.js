// Chapter 8: zero-knowledge proofs: the cave, cheat probability, sigma protocols, Fiat-Shamir.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, slider, buttons } from "../lib/ui.js";
import * as L from "../lib/lattice.js";

export default {
  async render(root) {
    root.append(
      ...chapterHeader(8, "Zero-knowledge proofs",
        withTerms("A [[zkp|zero-knowledge proof]] convinces someone that a statement is true without showing why. Here the statement is: <em>I know the secret opening of this commitment, and I bind this proof to this video and session</em>.")),
      idea("Idea in one sentence", "The prover answers a random challenge it could only answer by knowing the secret, and the answer is masked so it reveals nothing about the secret."),
      html(withTerms(`<h2>Three properties</h2>
      <ul>
        <li><b>[[completeness|Completeness]]</b>: an honest prover always passes.</li>
        <li><b>[[soundness|Soundness]]</b>: a cheater passes only with tiny probability.</li>
        <li><b>[[zero-knowledge|Zero-knowledge]]</b>: the verifier learns nothing it could not have produced alone.</li>
      </ul>
      <h2>The cave</h2>
      <p>A ring-shaped cave has a locked door in the middle. Peggy says she knows the password. She enters by path A or B while Victor waits outside. Victor shouts "come out by A" or "by B". With the password she always can. Without it she guessed the right side with probability 1/2. After k rounds a cheater survives with probability 2<sup>−k</sup>, and Victor never hears the password.</p>`)),
    );

    let rounds = 1, cheater = true, log = [];
    const out = el("div");
    const draw = () => {
      const passed = log.filter((x) => x).length;
      out.replaceChildren(html(`<p class="small">Rounds played: <b>${log.length}</b>, passed: <b>${passed}</b>.
        ${cheater ? `A cheater survives all ${log.length || "k"} rounds with probability 2<sup>−${log.length || "k"}</sup> = ${log.length ? (2 ** -log.length).toExponential(2) : "…"}.` : "An honest prover passes every round."}
        ${cheater && log.length && passed < log.length ? "<b>Caught.</b>" : ""}</p>
        <p class="mono small">${log.map((x) => (x ? "✓" : "✗")).join(" ")}</p>`));
    };
    root.append(widget(el("span", {}, "Play the cave ", badge("model")),
      el("div", { class: "controls" },
        buttons([{ value: true, label: "Prover does not know the password" }, { value: false, label: "Prover knows it" }], cheater, (v) => { cheater = v; log = []; draw(); }),
        slider({ label: "Rounds per click ", min: 1, max: 20, value: rounds, onInput: (v) => { rounds = v; } }),
        el("button", { class: "btn primary", type: "button", onclick: () => {
          for (let i = 0; i < rounds; i++) log.push(cheater ? Math.random() < 0.5 : true);
          log = log.slice(-60); draw();
        } }, "Play"),
        el("button", { class: "btn", type: "button", onclick: () => { log = []; draw(); } }, "Reset")),
      out));
    draw();

    const bits = L.PRODUCTION.challengeSpaceBits;
    root.append(
      html(withTerms(`<h2>One big challenge instead of many rounds</h2>
      <p>The lattice proof uses one [[challenge]] drawn from a huge set: a polynomial with exactly 60 coefficients equal to ±1 and the rest 0. There are C(256, 60) · 2<sup>60</sup> ≈ 2<sup>${bits.toFixed(0)}</sup> of them. Guessing it is like winning ${bits.toFixed(0)} cave rounds in a row.</p>
      <p>The shape is a [[sigma protocol]] of three moves:</p>
      <ol><li><b>Commit:</b> the prover sends w = B<sub>1</sub>·y for a random mask y.</li>
      <li><b>Challenge:</b> the verifier picks c.</li>
      <li><b>Response:</b> the prover sends z = y + c·r, where r is its secret.</li></ol>
      <h2>Fiat–Shamir: no conversation needed</h2>
      <p>A video cannot talk back. The [[fiat-shamir|Fiat–Shamir transform]] replaces the verifier by a hash: c = Hash(statement, commitment, w). The prover cannot pick w after seeing c, because c depends on w. The proof becomes one message (c's seed and z) that anyone can check. Security is proven when the hash is modelled as a [[random oracle]].</p>`)),
      callout("note", withTerms("Strictly, the lattice proof is an <em>argument of knowledge</em>: from two answers to two different challenges one can extract a short opening. It proves knowledge of a [[relaxed opening]] (chapter 10), which is the standard guarantee for lattice proofs.")),
      codeRef([
        { file: "src/lattice_zk/opening_proof.py", line: 53, what: "<code>_challenge_seed</code>: the Fiat–Shamir hash" },
        { file: "src/lattice_zk/sampling.py", line: 69, what: "<code>challenge_poly</code>: 60 coefficients ±1 from a SHAKE-256 stream" },
      ]),
      takeaway("A zero-knowledge proof answers a random challenge that only the secret holder can answer, with a masked response. Fiat–Shamir turns the challenge into a hash, so the proof fits in a file."),
    );
  },
};
