/**
 * Connect (Contact) — Spoken & Digital Word-Guessing Game (Local Engine + UI)
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  const CURATED_WORDS = [
    "LANTERN", "PYRAMID", "COMPASS", "VOLCANO", "DOLPHIN", "UMBRELLA", "PENGUIN",
    "GALAXY", "ANCHOR", "CRYSTAL", "PHANTOM", "ECLIPSE", "TREASURE", "WHISPER",
    "BLANKET", "OCTOPUS", "THUNDER", "JOURNAL", "DIAMOND", "BALLOON", "CABINET",
    "FEATHER", "ORCHARD", "RAINBOW", "SPARROW", "CAPTAIN", "MUSEUM", "HARMONY",
    "MYSTERY", "TORNADO", "GLACIER", "CARNIVAL", "CACTUS", "MAGNET", "PANTHER",
    "SOLDIER", "JOURNEY", "KEYHOLE", "PARADE", "MIRAGE", "ORBIT", "SHADOW",
    "FORTUNE", "SAFARI", "PUMPKIN", "CANDLE", "GARDEN", "CASTLE", "BRIDGE",
    "ROCKET", "DRAGON", "SILENCE", "FOREST", "ISLAND", "SILVER", "PLANET",
  ];

  function cleanWord(raw) {
    const w = String(raw || "").replace(/[^A-Za-z]/g, "").toUpperCase();
    if (!/^[A-Z]{3,20}$/.test(w)) {
      throw new Error("Word must be 3 to 20 letters (A-Z only)");
    }
    return w;
  }

  const localEngine = {
    defaultSettings() {
      return { countdown_sec: 5, max_blocks_to_win: 0 };
    },
    createState(players, settings, wordmasterIdx = 0) {
      if (players.length < 3) throw new Error("Connect (Contact) requires at least 3 players");
      const wmIdx = wordmasterIdx % players.length;
      const wm = players[wmIdx];
      const scores = {};
      players.forEach((p) => { scores[p.id] = 0; });
      return {
        players: players.map((p) => ({ id: p.id, name: p.name })),
        wordmaster_idx: wmIdx,
        wordmaster_id: wm.id,
        phase: "setup",
        secret_word: null,
        revealed_count: 1,
        active_clue: null,
        clues_solved: 0,
        blocks_count: 0,
        used_direct_guesses: [],
        direct_guesses_used: 0,
        max_direct_guesses: 2,
        max_blocks_to_win: Number(settings.max_blocks_to_win || 0),
        countdown_sec: Number(settings.countdown_sec || 5),
        timer_ends_at: null,
        timer_started_by: null,
        timer_seq: 0,
        scores,
        log: [`🎤 ${wm.name} is the Wordmaster. Waiting for a secret word...`],
        winner: null,
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      if (state.phase === "setup") return state.wordmaster_id;
      return state.wordmaster_id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        const nextWm = (state.wordmaster_idx + 1) % state.players.length;
        const nextState = this.createState(state.players, state.settings, nextWm);
        nextState.scores = { ...state.scores };
        const wmName = nextState.players[nextWm].name;
        return { state: nextState, events: [{ type: "toast", message: `New round! ${wmName} is Wordmaster.` }] };
      }
      if (state.phase === "ended") throw new Error("Round already ended");

      if (state.phase === "setup") {
        if (playerId !== state.wordmaster_id) throw new Error("Only Wordmaster sets the word");
        const word =
          action.type === "random_word"
            ? CURATED_WORDS[Math.floor(Math.random() * CURATED_WORDS.length)]
            : cleanWord(action.word);
        const log = [...state.log, `🔤 Wordmaster locked in a secret word starting with '${word[0]}'!`];
        return {
          state: { ...state, phase: "playing", secret_word: word, revealed_count: 1, log },
          events: [{ type: "toast", message: `Secret word starts with '${word[0]}'!` }],
        };
      }

      const secret = state.secret_word;
      const log = state.log.slice();

      if (action.type === "start_timer") {
        const actor = state.players.find((p) => p.id === playerId);
        return {
          state: {
            ...state,
            timer_ends_at: Date.now() + state.countdown_sec * 1000,
            timer_started_by: actor ? actor.name : "Player",
            timer_seq: (state.timer_seq || 0) + 1,
          },
          events: [],
        };
      }

      if (action.type === "wm_reveal_letter") {
        const nextCount = state.revealed_count + 1;
        if (nextCount >= secret.length) {
          log.push(`🏆 All letters revealed! The word was ${secret} — Guessers win!`);
          return {
            state: { ...state, revealed_count: secret.length, phase: "ended", winner: "guessers", timer_ends_at: null, log },
            events: [{ type: "toast", message: `🏆 Word revealed: ${secret}!` }],
          };
        }
        const prefix = secret.slice(0, nextCount);
        log.push(`⚡ Contact succeeded! Prefix is now ${prefix}`);
        return {
          state: { ...state, revealed_count: nextCount, clues_solved: state.clues_solved + 1, timer_ends_at: null, log },
          events: [{ type: "toast", message: `Next letter revealed: ${prefix}` }],
        };
      }

      if (action.type === "wm_mark_block") {
        const blocks_count = state.blocks_count + 1;
        log.push(`🛑 Wordmaster broke the contact! (${blocks_count} blocked)`);
        if (state.max_blocks_to_win > 0 && blocks_count >= state.max_blocks_to_win) {
          const scores = { ...state.scores, [state.wordmaster_id]: (state.scores[state.wordmaster_id] || 0) + 2 };
          log.push(`🛡️ Wordmaster blocked ${blocks_count} clues and wins! Word was ${secret}.`);
          return {
            state: { ...state, blocks_count, phase: "ended", winner: "wordmaster", timer_ends_at: null, scores, log },
            events: [{ type: "toast", message: "🛡️ Wordmaster wins!" }],
          };
        }
        return {
          state: { ...state, blocks_count, timer_ends_at: null, log },
          events: [{ type: "toast", message: "Contact broken!" }],
        };
      }

      if (action.type === "wm_mark_solved" || action.type === "guess_secret") {
        let used = state.direct_guesses_used || 0;
        const limit = state.max_direct_guesses || 2;
        if (action.type === "guess_secret") {
          if (used >= limit) throw new Error("No direct guesses left this round — use clues & Connect!");
          const g = cleanWord(action.word);
          const prevGuesses = state.used_direct_guesses || [];
          if (prevGuesses.includes(g)) throw new Error(`'${g}' was already guessed this round`);
          used += 1;
          const nextGuesses = [...prevGuesses, g];
          if (g !== secret) {
            const left = limit - used;
            log.push(`❓ Guessed '${g}' — not the secret word (${left}/${limit} direct guesses left).`);
            return {
              state: { ...state, direct_guesses_used: used, used_direct_guesses: nextGuesses, log },
              events: [{ type: "toast", message: `Wrong! ${left} direct guess${left === 1 ? "" : "es"} left.` }],
            };
          }
        }
        log.push(`🏆 Guessers solved the secret word: ${secret}!`);
        return {
          state: { ...state, direct_guesses_used: used, revealed_count: secret.length, phase: "ended", winner: "guessers", timer_ends_at: null, log },
          events: [{ type: "toast", message: `🏆 Solved: ${secret}!` }],
        };
      }

      throw new Error("Unsupported action in Pass & Play");
    },
    getPublicView(state, viewerId) {
      const isWm = viewerId === state.wordmaster_id;
      const isEnded = state.phase === "ended";
      const secret = state.secret_word;
      return {
        game_id: "contact",
        players: state.players,
        wordmaster_id: state.wordmaster_id,
        is_wordmaster: isWm,
        phase: state.phase,
        prefix: secret ? secret.slice(0, state.revealed_count) : "",
        word_length: secret && (isWm || isEnded) ? secret.length : null,
        secret_word: isWm || isEnded ? secret : null,
        revealed_count: state.revealed_count,
        active_clue: state.active_clue,
        clues_solved: state.clues_solved,
        blocks_count: state.blocks_count,
        direct_guesses_used: state.direct_guesses_used || 0,
        max_direct_guesses: state.max_direct_guesses || 2,
        max_blocks_to_win: state.max_blocks_to_win,
        countdown_sec: state.countdown_sec,
        timer_active: Boolean(state.timer_ends_at),
        timer_remaining_ms: state.timer_ends_at ? Math.max(0, state.timer_ends_at - Date.now()) : 0,
        timer_started_by: state.timer_started_by,
        timer_seq: state.timer_seq || 0,
        scores: state.scores,
        log: state.log,
        winner: state.winner,
      };
    },
  };

  window.LocalEngines.contact = localEngine;

  let countdownTimer = null;
  let countdownTargetMs = 0;
  let lastSeenTimerSeq = 0;
  let timerDoneText = "";
  let localWordVisible = false;

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    countdownTargetMs = 0;
    timerDoneText = "";
  }

  window.GameUIs.contact = {
    id: "contact",
    name: "Connect (Contact)",
    emoji: "🗣️",
    minPlayers: 3,
    maxPlayers: 12,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Guessers work together to uncover the Wordmaster's secret word one letter at a time before running out of ideas.</p>
      <h4>How to Play</h4>
      <ol>
        <li><strong>Wordmaster picks a word:</strong> Only the <strong>1st letter</strong> is shown (word length stays hidden!).</li>
        <li><strong>Give a clue:</strong> A Guesser thinks of <em>any</em> word starting with the revealed letters (e.g. <code>LEMON</code>) and gives a clue (e.g. <em>"Yellow sour fruit"</em>).</li>
        <li><strong>Make Contact:</strong> Another Guesser who knows the clue word says/taps <strong>CONNECT!</strong> Both Guessers try to match that word after the countdown.</li>
        <li><strong>Break Contact:</strong> The Wordmaster races to guess the clue word first (<em>"Is it LEMON?"</em>) to block it!</li>
        <li><strong>Reveal Next Letter &amp; Direct Guesses:</strong> If Guessers match before being blocked, the Wordmaster reveals the next letter (<code>L A ...</code>). Guessers also share <strong>2 direct guesses per round</strong> overall to try solving the full word!</li>
      </ol>
      <div class="rules-tip"><strong>Tip:</strong> In <em>Pass &amp; Play</em>, play out loud using the built-in 3-2-1 timer. In <em>LAN / Online</em>, use the digital Clue &amp; Connect boxes!</div>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Connect Countdown Timer</label>
          <select id="con-timer" ${disabled}>
            <option value="3" ${Number(settings.countdown_sec) === 3 ? "selected" : ""}>3 Seconds (Fast)</option>
            <option value="5" ${Number(settings.countdown_sec) === 5 ? "selected" : ""}>5 Seconds (Standard)</option>
            <option value="8" ${Number(settings.countdown_sec) === 8 ? "selected" : ""}>8 Seconds (Relaxed)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Wordmaster Win Condition</label>
          <select id="con-blocks" ${disabled}>
            <option value="0" ${Number(settings.max_blocks_to_win) === 0 ? "selected" : ""}>Play Until Solved</option>
            <option value="3" ${Number(settings.max_blocks_to_win) === 3 ? "selected" : ""}>Wordmaster Wins at 3 Blocks</option>
            <option value="5" ${Number(settings.max_blocks_to_win) === 5 ? "selected" : ""}>Wordmaster Wins at 5 Blocks</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#con-timer").onchange = (e) => onChange({ countdown_sec: Number(e.target.value) });
      container.querySelector("#con-blocks").onchange = (e) => onChange({ max_blocks_to_win: Number(e.target.value) });
    },

    renderGame(root, view, ctx) {
      const wm = view.players.find((p) => p.id === view.wordmaster_id) || view.players[0];

      if (ctx.isLocal && view.phase === "setup") {
        localWordVisible = false;
        const pKey = `contact_setup_${wm.id}_${view.log.length}`;
        const blocked = window.PartyUI.requirePrivacyCurtain(
          pKey,
          wm.name,
          "Wordmaster: enter or pick a secret word without anyone seeing!"
        );
        if (blocked) {
          root.innerHTML = "";
          return;
        }
      }

      const tilesHtml = view.phase === "ended" && view.secret_word
        ? Array.from(view.secret_word, (ch) => `<div class="contact-tile revealed">${esc(ch)}</div>`).join("")
        : view.prefix
        ? Array.from(view.prefix, (ch) => `<div class="contact-tile revealed">${esc(ch)}</div>`).join("") +
          `<div class="contact-tile">...</div>`
        : "";

      const statusText =
        view.phase === "ended"
          ? view.winner === "guessers"
            ? `🏆 Guessers Win! Word: ${view.secret_word}`
            : `🛡️ Wordmaster ${wm.name} Wins! Word: ${view.secret_word}`
          : view.phase === "setup"
          ? `🎤 ${wm.name} is picking a secret word...`
          : `🔤 Wordmaster: ${wm.name} • Prefix: ${view.prefix}`;

      let mainPanel = "";

      if (view.phase === "setup") {
        if (ctx.isLocal || view.is_wordmaster) {
          mainPanel = `
            <section class="card">
              <h3 style="margin-top:0;">Choose Your Secret Word (${esc(wm.name)})</h3>
              <p class="hint-text">Pick a 3–20 letter word (letters A–Z). Only the first letter will be shown to Guessers.</p>
              <div style="display:flex; gap:10px; flex-wrap:wrap; margin:12px 0;">
                <input id="con-secret-input" type="text" maxlength="20" placeholder="e.g. LANTERN" style="max-width:260px; text-transform:uppercase; font-weight:800;" />
                <button id="con-set-word" class="btn btn-primary">Lock In Word</button>
                <button id="con-random-word" class="btn btn-secondary">Pick Random Word</button>
              </div>
            </section>
          `;
        } else {
          mainPanel = `
            <section class="card">
              <h3 style="margin-top:0;">Waiting for Wordmaster</h3>
              <p class="hint-text">${esc(wm.name)} is choosing a secret word...</p>
            </section>
          `;
        }
      } else if (view.phase === "playing") {
        const spokenControls = (ctx.isLocal || view.is_wordmaster)
          ? `
            <div class="contact-wm-box">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <strong>Wordmaster Controls (${esc(wm.name)})</strong>
                ${ctx.isLocal
                  ? `<button id="con-toggle-peek" class="btn btn-ghost btn-sm">${localWordVisible ? "Hide Secret Word" : "👁️ Peek Word"}</button>`
                  : `<span class="badge badge-accent">Word: ${esc(view.secret_word)}</span>`}
              </div>
              ${ctx.isLocal && localWordVisible
                ? `<div class="role-banner" style="margin-bottom:10px;">Secret Word: <strong style="letter-spacing:0.12em;">${esc(view.secret_word)}</strong></div>`
                : ""}
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="con-wm-reveal" class="btn btn-primary btn-sm">+ Reveal Next Letter</button>
                <button id="con-wm-block" class="btn btn-secondary btn-sm">🛑 Broke Contact (${view.blocks_count}${view.max_blocks_to_win ? "/" + view.max_blocks_to_win : ""})</button>
                <button id="con-wm-solved" class="btn btn-success btn-sm">🏆 Guessers Solved It!</button>
              </div>
            </div>
          `
          : "";

        if (view.timer_active && view.timer_seq !== lastSeenTimerSeq) {
          lastSeenTimerSeq = view.timer_seq;
          clearCountdown();
          if (view.timer_remaining_ms > 0) {
            countdownTargetMs = Date.now() + view.timer_remaining_ms;
            window.PartyFX?.play("tap");
          } else {
            timerDoneText = "TIME! SAY IT!";
          }
        } else if (!view.timer_active) {
          clearCountdown();
        }

        const remSec = countdownTargetMs > Date.now() ? Math.ceil((countdownTargetMs - Date.now()) / 1000) : 0;
        const timerText = remSec > 0
          ? `${view.timer_started_by ? `${view.timer_started_by}: ` : ""}${remSec}s`
          : timerDoneText;

        const countdownBox = `
          <div class="contact-countdown-box">
            <button id="con-start-timer" class="btn btn-secondary">⏱️ Start ${view.countdown_sec}s "3-2-1 CONNECT!" Timer</button>
            <span id="con-timer-display" class="contact-timer-num">${esc(timerText)}</span>
          </div>
        `;

        let digitalPanel = "";
        if (!ctx.isLocal) {
          if (view.active_clue) {
            const isGiver = view.active_clue.giver_id === ctx.viewerId;
            digitalPanel = `
              <div class="role-banner" style="margin-top:14px;">
                <div><strong>Active Clue by ${esc(view.active_clue.giver_name)}:</strong> "${esc(view.active_clue.clue)}"</div>
                ${view.is_wordmaster
                  ? `<div class="join-row" style="margin-top:10px;">
                       <input id="con-break-input" type="text" placeholder="Guess clue word to Break Contact..." />
                       <button id="con-break-btn" class="btn btn-danger btn-sm">Break Contact</button>
                     </div>`
                  : !isGiver
                  ? `<div class="join-row" style="margin-top:10px;">
                       <input id="con-connect-input" type="text" placeholder="Match word starting with ${esc(view.prefix)}..." />
                       <button id="con-connect-btn" class="btn btn-primary btn-sm">CONNECT!</button>
                     </div>`
                  : `<p class="hint-text">Waiting for another Guesser to Connect (or Wordmaster to break)...</p>`}
              </div>
            `;
          } else if (!view.is_wordmaster) {
            digitalPanel = `
              <div class="role-banner" style="margin-top:14px;">
                <strong>Post a Digital Clue</strong>
                <div style="display:grid; grid-template-columns: 1.4fr 1fr auto; gap:8px; margin-top:8px;">
                  <input id="con-clue-text" type="text" maxlength="120" placeholder="Clue (e.g. Yellow sour fruit)" />
                  <input id="con-clue-word" type="text" maxlength="20" placeholder="Word (${esc(view.prefix)}...)" />
                  <button id="con-post-clue" class="btn btn-primary btn-sm">Send Clue</button>
                </div>
              </div>
            `;
          }
        }

        const directLeft = Math.max(0, (view.max_direct_guesses || 2) - (view.direct_guesses_used || 0));
        const directGuessHtml = (ctx.isLocal || !view.is_wordmaster)
          ? `
            <div style="margin-top:14px;">
              <div class="hint-text" style="margin:0 0 6px;">Direct Secret Word Guesses Left (Team Total): <strong>${directLeft}/${view.max_direct_guesses || 2}</strong></div>
              <div class="join-row">
                <input id="con-direct-input" type="text" maxlength="20" placeholder="${directLeft > 0 ? "Guess the full secret word..." : "No direct guesses left — use clues!"}" ${directLeft <= 0 ? "disabled" : ""} />
                <button id="con-direct-btn" class="btn btn-success btn-sm" ${directLeft <= 0 ? "disabled" : ""}>Guess Secret Word</button>
              </div>
            </div>
          `
          : "";

        mainPanel = `
          <section class="card">
            <div class="contact-tiles">${tilesHtml}</div>
            ${countdownBox}
            ${spokenControls}
            ${digitalPanel}
            ${directGuessHtml}
          </section>
        `;
      } else {
        mainPanel = `
          <section class="card">
            <div class="contact-tiles">${tilesHtml}</div>
            <p style="text-align:center; font-size:1.1rem;">
              Secret word was <strong>${esc(view.secret_word)}</strong>!
              (${view.clues_solved} contacts • ${view.blocks_count} blocks)
            </p>
          </section>
        `;
      }

      const scoreboard = view.players
        .map((p) => {
          const roleTag = p.id === view.wordmaster_id ? " 🎤" : "";
          return `<span class="score-pill">${esc(p.name)}${roleTag}: <strong>${view.scores[p.id] || 0}</strong></span>`;
        })
        .join("");

      root.innerHTML = `
        <div class="game-header-bar">
          <div>
            <strong>${esc(statusText)}</strong>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${view.phase === "ended" && (ctx.isLocal || ctx.isHost) ? `<button id="con-rematch" class="btn btn-primary btn-sm">Next Round (Rotate Wordmaster)</button>` : ""}
            ${ctx.isHost ? `<button id="con-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="dobble-scoreboard" style="margin-bottom:14px;">${scoreboard}</div>

        <div class="mafia-layout">
          ${mainPanel}
          <aside class="card">
            <h3 style="margin-top:0;">Round Log</h3>
            <div class="log-feed">
              ${view.log.slice().reverse().map((line) => `<div class="log-entry">${esc(line)}</div>`).join("")}
            </div>
          </aside>
        </div>
      `;

      // Wire events
      const setBtn = root.querySelector("#con-set-word");
      if (setBtn) {
        setBtn.onclick = () => {
          const val = root.querySelector("#con-secret-input").value;
          ctx.sendAction({ type: "set_word", word: val }, wm.id);
        };
      }
      const randBtn = root.querySelector("#con-random-word");
      if (randBtn) {
        randBtn.onclick = () => ctx.sendAction({ type: "random_word" }, wm.id);
      }

      const peekBtn = root.querySelector("#con-toggle-peek");
      if (peekBtn) {
        peekBtn.onclick = () => {
          localWordVisible = !localWordVisible;
          this.renderGame(root, view, ctx);
        };
      }

      const revBtn = root.querySelector("#con-wm-reveal");
      if (revBtn) revBtn.onclick = () => { clearCountdown(); ctx.sendAction({ type: "wm_reveal_letter" }, wm.id); };

      const blkBtn = root.querySelector("#con-wm-block");
      if (blkBtn) blkBtn.onclick = () => { clearCountdown(); ctx.sendAction({ type: "wm_mark_block" }, wm.id); };

      const solBtn = root.querySelector("#con-wm-solved");
      if (solBtn) solBtn.onclick = () => { clearCountdown(); ctx.sendAction({ type: "wm_mark_solved" }, wm.id); };

      if (countdownTargetMs > Date.now()) {
        if (countdownTimer) clearInterval(countdownTimer);
        countdownTimer = setInterval(() => {
          const d = root.querySelector("#con-timer-display");
          if (!d) {
            clearCountdown();
            return;
          }
          const leftMs = countdownTargetMs - Date.now();
          if (leftMs <= 0) {
            clearInterval(countdownTimer);
            countdownTimer = null;
            countdownTargetMs = 0;
            timerDoneText = "TIME! SAY IT!";
            d.textContent = timerDoneText;
            window.PartyFX?.play("match");
          } else {
            const secs = Math.ceil(leftMs / 1000);
            d.textContent = `${view.timer_started_by ? `${view.timer_started_by}: ` : ""}${secs}s`;
          }
        }, 200);
      }

      const timerBtn = root.querySelector("#con-start-timer");
      if (timerBtn) {
        timerBtn.onclick = () => {
          ctx.sendAction({ type: "start_timer" }, wm.id);
        };
      }

      const postClueBtn = root.querySelector("#con-post-clue");
      if (postClueBtn) {
        postClueBtn.onclick = () => {
          const clue = root.querySelector("#con-clue-text").value;
          const intended_word = root.querySelector("#con-clue-word").value;
          ctx.sendAction({ type: "give_clue", clue, intended_word });
        };
      }

      const connectBtn = root.querySelector("#con-connect-btn");
      if (connectBtn) {
        connectBtn.onclick = () => {
          const word = root.querySelector("#con-connect-input").value;
          ctx.sendAction({ type: "connect_clue", word });
        };
      }

      const breakBtn = root.querySelector("#con-break-btn");
      if (breakBtn) {
        breakBtn.onclick = () => {
          const word = root.querySelector("#con-break-input").value;
          ctx.sendAction({ type: "break_clue", word });
        };
      }

      const directBtn = root.querySelector("#con-direct-btn");
      if (directBtn) {
        directBtn.onclick = () => {
          const word = root.querySelector("#con-direct-input").value;
          const guesserId = ctx.isLocal
            ? (view.players.find((p) => p.id !== wm.id)?.id || wm.id)
            : ctx.viewerId;
          ctx.sendAction({ type: "guess_secret", word }, guesserId);
        };
      }

      const rematchBtn = root.querySelector("#con-rematch");
      if (rematchBtn) rematchBtn.onclick = () => { clearCountdown(); ctx.sendAction({ type: "rematch" }); };
      const lobbyBtn = root.querySelector("#con-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => { clearCountdown(); ctx.backToLobby(); };
    },
  };
})();
