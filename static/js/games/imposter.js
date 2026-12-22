/**
 * Imposter — Word-Bluffing Social Deduction (Local Engine + UI)
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  const IMPOSTER_WORDS = {
    "Food & Drink": [
      "PIZZA", "SUSHI", "TACOS", "ESPRESSO", "PANCAKES", "AVOCADO", "CROISSANT",
      "CHOCOLATE", "BIRYANI", "POPCORN", "CHEESECAKE", "NOODLES", "MANGO", "PRETZEL",
    ],
    "Places": [
      "AIRPORT", "HOSPITAL", "MUSEUM", "BEACH", "LIBRARY", "CASINO", "SUBWAY",
      "VOLCANO", "STADIUM", "CASTLE", "BAKERY", "DESERT", "AQUARIUM", "SPACE STATION",
    ],
    "Animals": [
      "PENGUIN", "OCTOPUS", "CHAMELEON", "KANGAROO", "DOLPHIN", "FLAMINGO", "CHEETAH",
      "HEDGEHOG", "ELEPHANT", "PEACOCK", "PLATYPUS", "OWL", "SHARK", "PANDA",
    ],
    "Everyday Objects": [
      "UMBRELLA", "COMPASS", "BACKPACK", "MIRROR", "HEADPHONES", "CANDLE", "SUITCASE",
      "TELESCOPE", "HAMMOCK", "TOASTER", "KEYCHAIN", "FLASHLIGHT", "CALENDAR", "ALARM CLOCK",
    ],
    "Jobs & Roles": [
      "ASTRONAUT", "DETECTIVE", "CHEF", "FIREFIGHTER", "ARCHITECT", "MAGICIAN", "PILOT",
      "SURGEON", "PHOTOGRAPHER", "LIFEGUARD", "JOURNALIST", "SCIENTIST", "BARISTA", "DJ",
    ],
    "Activities & Sports": [
      "KARAOKE", "ARCHERY", "SURFING", "CAMPING", "BOWLING", "CHESS", "MARATHON",
      "SNOWBOARDING", "YOGA", "PAINTBALL", "ESCAPE ROOM", "SKATEBOARDING", "DIVING", "HIKING",
    ],
    "Movies & Pop Culture": [
      "SUPERHERO", "VAMPIRE", "TIME TRAVEL", "PIRATE", "DINOSAUR", "WIZARD", "ZOMBIE",
      "NINJA", "ROBOT", "TREASURE HUNT", "HAUNTED HOUSE", "SPY", "ALIEN", "DRAGON",
    ],
  };

  function norm(txt) {
    return String(txt || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function pickWord(category) {
    const keys = Object.keys(IMPOSTER_WORDS);
    const cat = IMPOSTER_WORDS[category] ? category : keys[Math.floor(Math.random() * keys.length)];
    const list = IMPOSTER_WORDS[cat];
    return { cat, word: list[Math.floor(Math.random() * list.length)] };
  }

  const localEngine = {
    defaultSettings() {
      return {
        category: "random",
        imposter_count: "auto",
        show_category_to_imposter: true,
        allow_imposter_guess: true,
      };
    },
    createState(players, settings, roundNum = 1) {
      if (players.length < 3) throw new Error("Imposter requires at least 3 players");
      const cfg = settings.imposter_count || "auto";
      const impN = cfg === "auto"
        ? (players.length >= 7 ? 2 : 1)
        : Math.max(1, Math.min(Math.floor(players.length / 2) - 1 || 1, Number(cfg)));

      const shuffledIds = players.map((p) => p.id);
      for (let i = shuffledIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
      }
      const imposterSet = new Set(shuffledIds.slice(0, impN));
      const { cat, word } = pickWord(settings.category);
      const starter = players[Math.floor(Math.random() * players.length)];
      const scores = {};
      players.forEach((p) => { scores[p.id] = 0; });

      return {
        players: players.map((p) => ({
          id: p.id,
          name: p.name,
          is_imposter: imposterSet.has(p.id),
        })),
        round_num: roundNum,
        category: cat,
        secret_word: word,
        imposter_ids: Array.from(imposterSet),
        starter_id: starter.id,
        phase: "reveal", // Pass & Play starts with guided privacy reveal -> clues -> voting -> imposter_guess -> ended
        revealed_ids: [],
        clues: {},
        votes: {},
        accused_id: null,
        imposter_guessed_word: null,
        show_category_to_imposter: settings.show_category_to_imposter !== false,
        allow_imposter_guess: settings.allow_imposter_guess !== false,
        scores,
        winner: null,
        log: [`🎭 Round ${roundNum}: Category is '${cat}'. Pass the phone so everyone sees their role.`],
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      if (state.phase === "reveal") {
        const next = state.players.find((p) => !state.revealed_ids.includes(p.id));
        return next ? next.id : state.players[0].id;
      }
      if (state.phase === "voting") {
        const next = state.players.find((p) => !(p.id in state.votes));
        return next ? next.id : state.players[0].id;
      }
      if (state.phase === "imposter_guess") {
        return state.accused_id || state.players[0].id;
      }
      return state.players[0].id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        const next = this.createState(state.players, state.settings, state.round_num + 1);
        next.scores = { ...state.scores };
        return { state: next, events: [{ type: "toast", message: `Round ${next.round_num} started!` }] };
      }
      if (state.phase === "ended") throw new Error("Round ended");

      const award = (winner) => {
        const scores = { ...state.scores };
        state.players.forEach((p) => {
          if (winner === "crew" && !p.is_imposter) scores[p.id] = (scores[p.id] || 0) + 1;
          if (winner === "imposter" && p.is_imposter) scores[p.id] = (scores[p.id] || 0) + 2;
        });
        return scores;
      };

      if (state.phase === "reveal" && action.type === "ack_reveal") {
        const revealed_ids = state.revealed_ids.includes(playerId)
          ? state.revealed_ids
          : [...state.revealed_ids, playerId];
        const allSeen = revealed_ids.length >= state.players.length;
        const starterName = state.players.find((p) => p.id === state.starter_id)?.name || "Player 1";
        const log = allSeen
          ? [...state.log, `🗣️ Everyone checked their role! ${starterName} goes first — say 1-word clues out loud!`]
          : state.log;
        return {
          state: { ...state, revealed_ids, phase: allSeen ? "clues" : "reveal", log },
          events: [],
        };
      }

      if (state.phase === "clues" && action.type === "start_voting") {
        return {
          state: { ...state, phase: "voting", log: [...state.log, "🗳️ Secret voting started! Pass the phone to vote."] },
          events: [],
        };
      }

      if (state.phase === "voting" && action.type === "cast_vote") {
        if (!action.target_id || action.target_id === playerId) throw new Error("Pick another player");
        const votes = { ...state.votes, [playerId]: action.target_id };
        let next = { ...state, votes };
        if (Object.keys(votes).length >= state.players.length) {
          const counts = {};
          Object.values(votes).forEach((tid) => { counts[tid] = (counts[tid] || 0) + 1; });
          const maxV = Math.max(...Object.values(counts));
          const leaders = Object.keys(counts).filter((tid) => counts[tid] === maxV);
          const log = next.log.slice();
          if (leaders.length > 1) {
            log.push(`⚖️ Vote tied! Nobody was caught — Imposter wins! Word was ${state.secret_word}.`);
            return { state: { ...next, phase: "ended", winner: "imposter", scores: award("imposter"), log }, events: [] };
          }
          const accusedId = leaders[0];
          const accused = state.players.find((p) => p.id === accusedId);
          if (accused.is_imposter) {
            if (state.allow_imposter_guess) {
              log.push(`🚨 ${accused.name} was caught! Final chance to guess the word...`);
              return { state: { ...next, phase: "imposter_guess", accused_id: accusedId, log }, events: [] };
            }
            log.push(`🏆 ${accused.name} was the Imposter! Crew wins! Word was ${state.secret_word}.`);
            return { state: { ...next, phase: "ended", accused_id: accusedId, winner: "crew", scores: award("crew"), log }, events: [] };
          }
          log.push(`😱 ${accused.name} was INNOCENT! Imposter wins! Word was ${state.secret_word}.`);
          return { state: { ...next, phase: "ended", accused_id: accusedId, winner: "imposter", scores: award("imposter"), log }, events: [] };
        }
        return { state: next, events: [] };
      }

      if (state.phase === "imposter_guess" && action.type === "imposter_guess_word") {
        const guess = String(action.word || "").trim();
        if (!guess) throw new Error("Enter a word guess");
        const accused = state.players.find((p) => p.id === state.accused_id);
        const log = state.log.slice();
        if (norm(guess) === norm(state.secret_word)) {
          log.push(`🤯 ${accused.name} guessed '${state.secret_word}' and STOLE the win!`);
          return {
            state: { ...state, phase: "ended", winner: "imposter", imposter_guessed_word: guess, scores: award("imposter"), log },
            events: [{ type: "toast", message: "🤯 Imposter stole the win!" }],
          };
        }
        log.push(`🏆 ${accused.name} guessed '${guess}' — WRONG! Word was ${state.secret_word}. Crew wins!`);
        return {
          state: { ...state, phase: "ended", winner: "crew", imposter_guessed_word: guess, scores: award("crew"), log },
          events: [{ type: "toast", message: "🏆 Crew wins!" }],
        };
      }

      throw new Error("Invalid Imposter action");
    },
    getPublicView(state, viewerId) {
      const viewer = state.players.find((p) => p.id === viewerId);
      const isEnded = state.phase === "ended";
      const isImp = Boolean(viewer && viewer.is_imposter);
      const showCat = isEnded || !isImp || state.show_category_to_imposter;
      const showWord = isEnded || (viewer && !isImp);
      return {
        game_id: "imposter",
        round_num: state.round_num,
        phase: state.phase,
        players: state.players.map((p) => ({
          id: p.id,
          name: p.name,
          clue: state.clues[p.id] || null,
          has_voted: p.id in state.votes,
          voted_for: isEnded ? state.votes[p.id] : null,
          is_imposter: isEnded ? p.is_imposter : null,
        })),
        starter_id: state.starter_id,
        category: showCat ? state.category : "Hidden",
        secret_word: showWord ? state.secret_word : null,
        you_are_imposter: isImp,
        imposter_allies: isImp
          ? state.players.filter((p) => p.is_imposter && p.id !== viewerId).map((p) => p.name)
          : [],
        your_clue: state.clues[viewerId] || null,
        your_voted: viewerId in state.votes,
        votes_count: Object.keys(state.votes).length,
        clues_count: Object.keys(state.clues).length,
        accused_id: state.accused_id,
        imposter_guessed_word: state.imposter_guessed_word,
        scores: state.scores,
        winner: state.winner,
        log: state.log,
      };
    },
  };

  window.LocalEngines.imposter = localEngine;

  let selectedVoteId = null;
  let hideSecretOnPhone = false;

  window.GameUIs.imposter = {
    id: "imposter",
    name: "Imposter",
    emoji: "🎭",
    minPlayers: 3,
    maxPlayers: 12,
    rulesHtml: `
      <h4>Goal</h4>
      <p><strong>Crew</strong> must figure out who doesn't know the Secret Word. The <strong>Imposter</strong> must blend in without getting caught (or guess the word if caught!).</p>
      <h4>How to Play</h4>
      <ol>
        <li><strong>Secret Word:</strong> Everyone gets the same Category &amp; Secret Word — except the <strong>Imposter(s)</strong>, who only see the Category (or nothing in Hard Mode).</li>
        <li><strong>Clue Round:</strong> Going around the circle (spoken in Pass &amp; Play, or typed online), each player gives a 1-word clue that proves they know the word without making it too obvious!</li>
        <li><strong>Discussion &amp; Vote:</strong> Debate who sounded suspicious and cast your secret vote.</li>
        <li><strong>Final Guess Twist:</strong> If the Imposter is caught, they get <strong>1 final chance</strong> to guess the Secret Word from the clues they heard to steal the win!</li>
      </ol>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      const cats = ["random", ...Object.keys(IMPOSTER_WORDS)];
      container.innerHTML = `
        <div class="setting-item">
          <label>Word Category</label>
          <select id="imp-cat" ${disabled}>
            ${cats.map((c) => `<option value="${esc(c)}" ${settings.category === c ? "selected" : ""}>${c === "random" ? "Random Mix" : esc(c)}</option>`).join("")}
          </select>
        </div>
        <div class="setting-item">
          <label>Imposters</label>
          <select id="imp-cnt" ${disabled}>
            <option value="auto" ${settings.imposter_count === "auto" ? "selected" : ""}>Auto (1, or 2 for 7+)</option>
            <option value="1" ${String(settings.imposter_count) === "1" ? "selected" : ""}>1 Imposter</option>
            <option value="2" ${String(settings.imposter_count) === "2" ? "selected" : ""}>2 Imposters</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Imposter Hint</label>
          <select id="imp-hint" ${disabled}>
            <option value="true" ${settings.show_category_to_imposter !== false ? "selected" : ""}>Show Category</option>
            <option value="false" ${settings.show_category_to_imposter === false ? "selected" : ""}>No Category (Hard)</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#imp-cat").onchange = (e) => onChange({ category: e.target.value });
      container.querySelector("#imp-cnt").onchange = (e) => onChange({ imposter_count: e.target.value });
      container.querySelector("#imp-hint").onchange = (e) => onChange({ show_category_to_imposter: e.target.value === "true" });
    },

    renderGame(root, view, ctx) {
      const viewer = view.players.find((p) => p.id === ctx.viewerId) || view.players[0];

      if (ctx.isLocal && (view.phase === "reveal" || view.phase === "voting")) {
        const pKey = `imp_${view.round_num}_${view.phase}_${ctx.viewerId}_${view.votes_count}`;
        const blocked = window.PartyUI.requirePrivacyCurtain(
          pKey,
          viewer.name,
          view.phase === "reveal"
            ? "Tap Reveal to see if you have the Secret Word or are the Imposter."
            : "Tap Reveal to cast your secret Imposter vote."
        );
        if (blocked) {
          root.innerHTML = "";
          return;
        }
      }

      if (view.phase === "ended") {
        window.PartyFX?.play("win");
      }

      const starter = view.players.find((p) => p.id === view.starter_id);
      const accused = view.players.find((p) => p.id === view.accused_id);
      const isCrewOrEnded = !view.you_are_imposter || view.phase === "ended";

      const roleCard = !ctx.isLocal || view.phase === "reveal" || view.phase === "ended"
        ? `<div class="role-banner ${view.you_are_imposter ? "role-mafia" : "role-doctor"}">
             <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
               <div>
                 <div class="hint-text" style="margin:0;">Category: <strong>${esc(view.category)}</strong></div>
                 ${hideSecretOnPhone && !ctx.isLocal && view.phase !== "ended"
                   ? `<strong>🙈 Hidden (Tap Eye to Show)</strong>`
                   : isCrewOrEnded
                   ? `<div style="font-size:1.25rem; font-weight:900; margin-top:4px;">Word: ${esc(view.secret_word)}</div>`
                   : `<div style="font-size:1.2rem; font-weight:900; margin-top:4px; color:#fca5a5;">🕵️ YOU ARE THE IMPOSTER!</div>`}
                 ${view.imposter_allies?.length
                   ? `<div class="hint-text">Fellow Imposter: <strong>${esc(view.imposter_allies.join(", "))}</strong></div>`
                   : ""}
               </div>
               ${!ctx.isLocal && view.phase !== "ended"
                 ? `<button id="imp-toggle-eye" class="btn btn-ghost btn-sm">${hideSecretOnPhone ? "👁️ Show" : "🙈 Hide"}</button>`
                 : ""}
             </div>
           </div>`
        : "";

      let bodyHtml = "";
      if (view.phase === "reveal") {
        bodyHtml = `
          ${roleCard}
          <button id="imp-ack" class="btn btn-primary btn-lg btn-block">Got It — Next Player</button>
        `;
      } else if (view.phase === "clues") {
        if (ctx.isLocal) {
          bodyHtml = `
            <div class="role-banner">
              <strong>🗣️ Spoken Clue Round</strong>
              <p class="hint-text" style="margin:6px 0 0;">
                Category: <strong>${esc(view.category)}</strong><br/>
                <strong>${esc(starter ? starter.name : "Player 1")}</strong> starts! Go around the circle saying 1-word clues out loud.
              </p>
            </div>
            <button id="imp-go-vote" class="btn btn-primary btn-lg btn-block">Everyone Gave Clues → Start Secret Voting</button>
          `;
        } else {
          const clueList = view.players
            .map((p) => `<div class="player-row"><strong>${esc(p.name)}</strong><span>${p.clue ? `"${esc(p.clue)}"` : "⏳ Thinking..."}</span></div>`)
            .join("");
          bodyHtml = `
            ${roleCard}
            <p class="hint-text"><strong>${esc(starter ? starter.name : "")}</strong> starts! Type a subtle 1-word clue (or talk out loud &amp; skip to vote).</p>
            ${!view.your_clue
              ? `<div class="join-row" style="margin-bottom:12px;">
                   <input id="imp-clue-in" type="text" maxlength="40" placeholder="Enter your clue..." />
                   <button id="imp-send-clue" class="btn btn-primary">Send</button>
                 </div>`
              : `<p class="hint-text">✅ Your clue: "<strong>${esc(view.your_clue)}</strong>"</p>`}
            <div class="players-list">${clueList}</div>
            ${ctx.isHost ? `<button id="imp-go-vote" class="btn btn-secondary btn-sm">Skip to Voting →</button>` : ""}
          `;
        }
      } else if (view.phase === "voting") {
        if (view.your_voted && !ctx.isLocal) {
          bodyHtml = `${roleCard}<p class="hint-text">✅ Vote cast (${view.votes_count}/${view.players.length} ready).</p>`;
        } else {
          const tiles = view.players
            .filter((p) => p.id !== ctx.viewerId)
            .map((p) => `
              <div class="mafia-player-tile ${selectedVoteId === p.id ? "selected" : ""}" data-imp-vote="${esc(p.id)}" style="cursor:pointer;">
                <strong>${esc(p.name)}</strong>
                <span class="hint-text" style="margin:0;">${p.clue ? `Clue: "${esc(p.clue)}"` : "Tap to vote"}</span>
              </div>
            `)
            .join("");
          bodyHtml = `
            ${!ctx.isLocal ? roleCard : ""}
            <p class="hint-text">Vote for who you think is the <strong>Imposter</strong> (${view.votes_count}/${view.players.length}):</p>
            <div class="mafia-players-grid" style="margin-bottom:12px;">${tiles}</div>
            <button id="imp-cast-vote" class="btn btn-danger btn-block" ${!selectedVoteId ? "disabled" : ""}>Confirm Vote</button>
          `;
        }
      } else if (view.phase === "imposter_guess") {
        const canGuess = ctx.isLocal || ctx.viewerId === view.accused_id;
        bodyHtml = `
          <div class="role-banner role-mafia">
            <strong>🚨 ${esc(accused ? accused.name : "Imposter")} was caught!</strong>
            <p class="hint-text" style="margin:4px 0 0;">Category: <strong>${esc(view.category)}</strong> — 1 final chance to guess the Secret Word and steal the win!</p>
          </div>
          ${canGuess
            ? `<div class="join-row">
                 <input id="imp-final-in" type="text" maxlength="40" placeholder="Guess the secret word..." />
                 <button id="imp-final-btn" class="btn btn-primary">Final Guess</button>
               </div>`
            : `<p class="hint-text">Waiting for ${esc(accused ? accused.name : "the Imposter")} to guess...</p>`}
        `;
      } else {
        const imps = view.players.filter((p) => p.is_imposter).map((p) => p.name).join(", ");
        const breakdown = view.players
          .map((p) => {
            const tgt = view.players.find((x) => x.id === p.voted_for)?.name || "-";
            return `<div class="player-row"><strong>${esc(p.name)} ${p.is_imposter ? "🕵️" : ""}</strong><span class="hint-text" style="margin:0;">Voted: ${esc(tgt)}</span></div>`;
          })
          .join("");
        bodyHtml = `
          ${roleCard}
          <div class="role-banner">
            <strong>${view.winner === "crew" ? "🏆 Crew Wins!" : "🕵️ Imposter Wins!"}</strong>
            <p class="hint-text" style="margin:4px 0 0;">Imposter(s): <strong>${esc(imps)}</strong> • Secret Word: <strong>${esc(view.secret_word)}</strong></p>
          </div>
          <div class="players-list">${breakdown}</div>
        `;
      }

      const scoreboard = view.players
        .map((p) => `<span class="score-pill">${esc(p.name)}: <strong>${view.scores[p.id] || 0}</strong></span>`)
        .join("");

      const statusLine = view.phase === "ended"
        ? (view.winner === "crew" ? "🏆 Crew Caught the Imposter!" : "🕵️ Imposter Won the Round!")
        : `🎭 Round ${view.round_num} • ${view.phase.toUpperCase()}`;

      root.innerHTML = `
        <div class="game-header-bar">
          <div><strong>${esc(statusLine)}</strong></div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${view.phase === "ended" && (ctx.isLocal || ctx.isHost) ? `<button id="imp-rematch" class="btn btn-primary btn-sm">Next Round</button>` : ""}
            ${ctx.isHost ? `<button id="imp-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>
        <div class="dobble-scoreboard" style="margin-bottom:12px;">${scoreboard}</div>
        <div class="mafia-layout">
          <section class="card">${bodyHtml}</section>
          <aside class="card">
            <h3 style="margin-top:0;">Round Feed</h3>
            <div class="log-feed">
              ${view.log.slice().reverse().map((l) => `<div class="log-entry">${esc(l)}</div>`).join("")}
            </div>
          </aside>
        </div>
      `;

      const bind = (id, fn) => { const el = root.querySelector(id); if (el) el.onclick = fn; };
      bind("#imp-toggle-eye", () => { hideSecretOnPhone = !hideSecretOnPhone; this.renderGame(root, view, ctx); });
      bind("#imp-ack", () => { window.PartyFX?.play("flip"); ctx.sendAction({ type: "ack_reveal" }, viewer.id); });
      bind("#imp-go-vote", () => { window.PartyFX?.play("tap"); ctx.sendAction({ type: "start_voting" }, viewer.id); });
      bind("#imp-send-clue", () => {
        const clue = root.querySelector("#imp-clue-in").value;
        window.PartyFX?.play("tap");
        ctx.sendAction({ type: "submit_clue", clue });
      });
      root.querySelectorAll("[data-imp-vote]").forEach((tile) => {
        tile.onclick = () => {
          window.PartyFX?.play("tap");
          selectedVoteId = selectedVoteId === tile.dataset.impVote ? null : tile.dataset.impVote;
          this.renderGame(root, view, ctx);
        };
      });
      bind("#imp-cast-vote", () => {
        const tgt = selectedVoteId;
        selectedVoteId = null;
        window.PartyFX?.play("tap");
        ctx.sendAction({ type: "cast_vote", target_id: tgt }, viewer.id);
      });
      bind("#imp-final-btn", () => {
        const word = root.querySelector("#imp-final-in").value;
        ctx.sendAction({ type: "imposter_guess_word", word }, view.accused_id);
      });
      bind("#imp-rematch", () => ctx.sendAction({ type: "rematch" }));
      bind("#imp-lobby", () => ctx.backToLobby());
    },
  };
})();
