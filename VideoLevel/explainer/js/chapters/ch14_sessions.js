// Chapter 14: one-use session challenges (issue, consume, replay, expiry) and offline epoch beacons.

import { el, html, chapterHeader, idea, takeaway, callout, widget, badge, codeRef, withTerms, dataTable, shortHex } from "../lib/ui.js";
import { toHex } from "../lib/hash.js";
import * as L from "../lib/lattice.js";

const TTL = 300;

export default {
  async render(root) {
    root.append(
      ...chapterHeader(14, "Sessions: stopping replay",
        withTerms("A valid stego video could be copied and shown again. To stop that [[replay]], the verifier first issues a fresh random [[session challenge]]. The holder embeds a proof for that challenge, and the verifier accepts it once.")),
      idea("Idea in one sentence", "The verifier picks a random 32-byte number, the proof must include it, and the number is crossed off the list the moment it is used."),
    );

    // ------------------------------------------- simulated store
    let clock = 0;
    const store = new Map(); // hex -> {issued, used}
    let video = null; // the session the "video" was made for
    const log = [];
    const out = el("div");
    const draw = () => {
      const rows = [...store.entries()].map(([hex, s]) => {
        const age = clock - s.issued;
        const state = s.used ? "consumed" : age > TTL ? "expired" : "live";
        return [el("span", { class: "mono" }, shortHex(hex, 6)), `${age} s`, state];
      });
      out.replaceChildren(
        html(`<p class="small">Clock: <b>${clock} s</b>. TTL ${TTL} s. Video made for: <span class="mono">${video ? shortHex(video, 6) : "none yet"}</span></p>`),
        rows.length ? dataTable(["Challenge", "Age", "State"], rows, { hl: (r) => r[2] === "live" }) : el("p", { class: "small muted" }, "No challenges yet."),
        el("div", {}, ...log.slice(-5).map(([ok, msg]) => el("div", { class: `callout ${ok ? "good" : "bad"}` }, msg))));
    };
    const say = (ok, msg) => { log.push([ok, msg]); draw(); };
    const issue = () => { const hex = toHex(L.randomBytes(32)); store.set(hex, { issued: clock, used: false }); say(true, "Verifier issued a new challenge."); };
    const embed = () => {
      const live = [...store.entries()].reverse().find(([, s]) => !s.used && clock - s.issued <= TTL);
      if (!live) return say(false, "Holder: no live challenge to embed. Ask the verifier first.");
      video = live[0]; say(true, "Holder embedded a proof bound to the newest live challenge.");
    };
    const verify = () => {
      if (!video) return say(false, "No video to verify.");
      const s = store.get(video);
      if (!s) return say(false, "Rejected: unknown challenge (not issued by this verifier).");
      if (s.used) return say(false, "Rejected: challenge already consumed. This is a replay.");
      if (clock - s.issued > TTL) return say(false, "Rejected: challenge expired.");
      s.used = true; say(true, "Accepted, and the challenge is consumed in the same database transaction.");
    };
    const btn = (label, fn, primary) => el("button", { class: `btn${primary ? " primary" : ""}`, type: "button", onclick: fn }, label);
    root.append(widget(el("span", {}, "Session store ", badge("model")),
      el("div", { class: "controls" },
        btn("1. Verifier: issue", issue, true), btn("2. Holder: embed", embed), btn("3. Verifier: verify", verify),
        btn("Wait 2 minutes", () => { clock += 120; draw(); }),
        btn("Reset", () => { clock = 0; store.clear(); video = null; log.length = 0; draw(); })),
      out,
      el("p", { class: "small muted" }, "Try: issue, embed, verify (accepted), verify again (replay). Or issue, embed, wait three times, verify (expired).")));
    draw();

    root.append(
      html(withTerms(`<h2>The real store</h2>
      <p><code>SessionChallengeStore</code> keeps challenges in SQLite. Verification first checks the challenge is live, then runs the proof check, then marks the challenge used in one atomic update. Two workers that verify the same video at once cannot both succeed. All workers of one verifier must share the same database file.</p>
      <p>The challenge is also bound to the verifier's pins, so a challenge issued for one relation cannot be spent on another.</p>
      <h2>When the verifier is offline: [[epoch beacon|epoch beacons]]</h2>
      <p>Sometimes the holder cannot talk to the verifier before recording. Then the issuer publishes one ML-DSA-signed random nonce per time window (an epoch). The holder embeds the current nonce; the verifier checks the signature and the window, and an <code>OfflineReplayLedger</code> remembers which videos it has already seen. This is weaker: anyone can reuse the same epoch nonce during its window, so it proves "made in this window", not "made for me now".</p>`)),
      callout("warn", withTerms("Stateless mode (<code>expected_session</code> instead of a store) checks the challenge but does not record it, so it gives <b>no replay protection</b>. It exists for tests and one-shot checks.")),
      codeRef([
        { file: "src/registry/zkp_sessions.py", line: 42, what: "<code>SessionChallengeStore</code>: <code>issue</code> (line 119), <code>verify_and_consume</code> (line 207)" },
        { file: "src/registry/zkp_session_http.py", what: "small HTTP front end for issuing challenges" },
        { file: "src/registry/epoch_challenges.py", line: 80, what: "<code>EpochChallenge</code>; <code>OfflineReplayLedger</code> (line 192)" },
        { file: "src/lattice_zk/video_pipeline.py", line: 332, what: "<code>session_binding</code>: ties a challenge to the pins" },
      ]),
      takeaway("A one-use 32-byte challenge, valid for 5 minutes and consumed atomically, makes every accepted video fresh. Offline epoch beacons are a weaker fallback."),
    );
  },
};
