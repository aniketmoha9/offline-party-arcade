/**
 * Wordle — Solo, Pass-and-Play Co-op/Setter, & Multi-Device Race (Local Engine + UI)
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  const WORDLE_WORDS = [
    "ABOUT", "ABOVE", "ACTOR", "ADMIT", "ADOPT", "ADULT", "AFTER", "AGAIN", "AGENT", "AGREE",
    "AHEAD", "ALARM", "ALBUM", "ALERT", "ALIEN", "ALIVE", "ALONE", "ALONG", "ALTER", "AMONG",
    "ANGEL", "ANGER", "ANGLE", "ANGRY", "APPLE", "APPLY", "ARENA", "ARGUE", "ARISE", "ARRAY",
    "ASIDE", "ASSET", "AUDIO", "AUDIT", "AVOID", "AWARD", "AWARE", "BADGE", "BAKER", "BASIC",
    "BEACH", "BEGIN", "BEING", "BELOW", "BENCH", "BIRTH", "BLACK", "BLAME", "BLANK", "BLAST",
    "BLEND", "BLESS", "BLIND", "BLOCK", "BLOOD", "BOARD", "BOOST", "BOUND", "BRAIN", "BRAND",
    "BREAD", "BREAK", "BRICK", "BRIEF", "BRING", "BROAD", "BROWN", "BUILD", "CANDY", "CARRY",
    "CATCH", "CAUSE", "CHAIN", "CHAIR", "CHART", "CHASE", "CHEAP", "CHECK", "CHEST", "CHIEF",
    "CHILD", "CLAIM", "CLASS", "CLEAN", "CLEAR", "CLICK", "CLOCK", "CLOSE", "CLOUD", "COACH",
    "COAST", "COUNT", "COURT", "COVER", "CRAFT", "CRASH", "CREAM", "CRIME", "CROSS", "CROWD",
    "CROWN", "CURVE", "CYCLE", "DAILY", "DANCE", "DEALT", "DEATH", "DELAY", "DEPTH", "DOUBT",
    "DOZEN", "DRAFT", "DRAMA", "DRAWN", "DREAM", "DRESS", "DRINK", "DRIVE", "EAGER", "EARLY",
    "EARTH", "EIGHT", "ELITE", "EMPTY", "ENEMY", "ENJOY", "ENTER", "EQUAL", "ERROR", "EVENT",
    "EVERY", "EXACT", "EXIST", "EXTRA", "FAITH", "FALSE", "FAULT", "FIBER", "FIELD", "FIFTH",
    "FIGHT", "FINAL", "FIRST", "FIXED", "FLAME", "FLASH", "FLEET", "FLOOR", "FLUID", "FOCUS",
    "FORCE", "FORTH", "FORTY", "FORUM", "FOUND", "FRAME", "FRESH", "FRONT", "FRUIT", "FUNNY",
    "GIANT", "GIVEN", "GLASS", "GLOBE", "GRACE", "GRADE", "GRAND", "GRANT", "GRASS", "GREAT",
    "GREEN", "GROUP", "GROWN", "GUARD", "GUESS", "GUEST", "GUIDE", "HAPPY", "HEART", "HEAVY",
    "HORSE", "HOTEL", "HOUSE", "HUMAN", "IDEAL", "IMAGE", "INDEX", "INNER", "INPUT", "ISSUE",
    "JOINT", "JUDGE", "KNOWN", "LABEL", "LARGE", "LASER", "LATER", "LAUGH", "LAYER", "LEARN",
    "LEASE", "LEAST", "LEAVE", "LEGAL", "LEVEL", "LEMON", "LIGHT", "LIMIT", "LOCAL", "LOGIC",
    "LOOSE", "LOWER", "LUCKY", "LUNCH", "MAGIC", "MAJOR", "MAKER", "MARCH", "MATCH", "MAYBE",
    "MAYOR", "MEDIA", "METAL", "MINOR", "MODEL", "MONEY", "MONTH", "MORAL", "MOTOR", "MOUNT",
    "MOUSE", "MOUTH", "MOVIE", "MUSIC", "NEVER", "NIGHT", "NOISE", "NORTH", "NOVEL", "NURSE",
    "OCCUR", "OCEAN", "OFFER", "ORDER", "OTHER", "PAINT", "PANEL", "PAPER", "PARTY", "PEACE",
    "PHASE", "PHONE", "PHOTO", "PIECE", "PILOT", "PITCH", "PLACE", "PLAIN", "PLANE", "PLANT",
    "PLATE", "POINT", "POUND", "POWER", "PRESS", "PRICE", "PRIDE", "PRIME", "PRINT", "PRIOR",
    "PRIZE", "PROOF", "PROUD", "PROVE", "QUEEN", "QUICK", "QUIET", "QUITE", "RADIO", "RAISE",
    "RANGE", "RAPID", "RATIO", "REACH", "REACT", "READY", "REFER", "RIGHT", "RIVAL", "RIVER",
    "ROBOT", "ROUND", "ROUTE", "ROYAL", "SCALE", "SCENE", "SCOPE", "SCORE", "SENSE", "SERVE",
    "SEVEN", "SHAPE", "SHARE", "SHARP", "SHEET", "SHELF", "SHELL", "SHIFT", "SHIRT", "SHOCK",
    "SHOOT", "SHORT", "SIGHT", "SINCE", "SKILL", "SLEEP", "SLIDE", "SMALL", "SMART", "SMILE",
    "SMOKE", "SOLID", "SOLVE", "SOUND", "SOUTH", "SPACE", "SPARE", "SPEAK", "SPEED", "SPEND",
    "SPLIT", "SPORT", "STAFF", "STAGE", "STAKE", "STAND", "START", "STATE", "STEAM", "STEEL",
    "STICK", "STILL", "STOCK", "STONE", "STORE", "STORM", "STORY", "STRIP", "STUDY", "STYLE",
    "SUGAR", "SUITE", "SUPER", "SWEET", "TABLE", "TASTE", "TEACH", "THANK", "THEME", "THERE",
    "THICK", "THING", "THINK", "THIRD", "THREE", "THROW", "TIGHT", "TIRED", "TITLE", "TODAY",
    "TOPIC", "TOTAL", "TOUCH", "TOUGH", "TOWER", "TRACK", "TRADE", "TRAIN", "TREAT", "TREND",
    "TRIAL", "TRUCK", "TRULY", "TRUST", "TRUTH", "TWICE", "UNDER", "UNION", "UNITY", "UNTIL",
    "UPPER", "URBAN", "USUAL", "VALID", "VALUE", "VIDEO", "VIRUS", "VISIT", "VITAL", "VOICE",
    "WASTE", "WATCH", "WATER", "WHEEL", "WHERE", "WHICH", "WHILE", "WHITE", "WHOLE", "WORLD",
    "WORRY", "WORTH", "WOULD", "WRITE", "WRONG", "YIELD", "YOUNG", "YOUTH"
  ];

  function cleanWord5(raw) {
    const w = String(raw || "").replace(/[^A-Za-z]/g, "").toUpperCase();
    if (!/^[A-Z]{5}$/.test(w)) throw new Error("Word must be exactly 5 letters (A-Z)");
    return w;
  }

  function evaluateGuess(secret, guess) {
    const res = ["absent", "absent", "absent", "absent", "absent"];
    const rem = {};
    for (let i = 0; i < 5; i++) {
      rem[secret[i]] = (rem[secret[i]] || 0) + 1;
    }
    for (let i = 0; i < 5; i++) {
      if (guess[i] === secret[i]) {
        res[i] = "correct";
        rem[guess[i]] -= 1;
      }
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] === "correct") continue;
      const ch = guess[i];
      if (rem[ch] > 0) {
        res[i] = "present";
        rem[ch] -= 1;
      }
    }
    return res;
  }

  const localEngine = {
    defaultSettings() {
      return { word_source: "random", race_mode: "fewest_guesses", max_guesses: 6 };
    },
    createState(players, settings, setterIdx = 0) {
      const word_source = settings.word_source === "custom" && players.length >= 2 ? "custom" : "random";
      const max_guesses = Math.max(4, Math.min(8, Number(settings.max_guesses || 6)));
      const sIdx = setterIdx % players.length;
      const setter_id = word_source === "custom" ? players[sIdx].id : null;
      const secret_word = word_source === "random"
        ? WORDLE_WORDS[Math.floor(Math.random() * WORDLE_WORDS.length)]
        : null;
      const scores = {};
      players.forEach((p) => { scores[p.id] = 0; });

      return {
        players: players.map((p) => ({ id: p.id, name: p.name })),
        setter_idx: sIdx,
        setter_id,
        word_source,
        max_guesses,
        phase: secret_word ? "playing" : "setup",
        secret_word,
        shared_board: { guesses: [], solved: false, failed: false },
        turn_idx: setter_id ? (sIdx + 1) % players.length : 0,
        scores,
        winner_ids: [],
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      if (state.phase === "setup" && state.setter_id) return state.setter_id;
      return state.players[state.turn_idx]?.id || state.players[0].id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        const nextSetter = (state.setter_idx + 1) % state.players.length;
        const next = this.createState(state.players, state.settings, nextSetter);
        next.scores = { ...state.scores };
        return { state: next, events: [{ type: "toast", message: "New Wordle round!" }] };
      }
      if (state.phase === "ended") throw new Error("Round already ended");

      if (state.phase === "setup") {
        if (playerId !== state.setter_id) throw new Error("Waiting for Word Setter");
        const word = action.type === "random_word"
          ? WORDLE_WORDS[Math.floor(Math.random() * WORDLE_WORDS.length)]
          : cleanWord5(action.word);
        return {
          state: { ...state, phase: "playing", secret_word: word },
          events: [{ type: "toast", message: "Secret 5-letter word locked in!" }],
        };
      }

      if (action.type !== "guess") throw new Error("Unknown action");
      const guess = cleanWord5(action.word);
      const marks = evaluateGuess(state.secret_word, guess);
      const guesses = [...state.shared_board.guesses, { word: guess, marks }];
      const solved = guess === state.secret_word;
      const failed = !solved && guesses.length >= state.max_guesses;
      const active = state.players[state.turn_idx];
      const scores = { ...state.scores };
      let winner_ids = [];
      const events = [];

      if (solved) {
        if (active) scores[active.id] = (scores[active.id] || 0) + 1;
        winner_ids = active ? [active.id] : [];
        events.push({ type: "toast", message: `🏆 Solved ${state.secret_word} in ${guesses.length}!` });
      } else if (failed) {
        if (state.setter_id) {
          scores[state.setter_id] = (scores[state.setter_id] || 0) + 1;
          winner_ids = [state.setter_id];
        }
        events.push({ type: "toast", message: `Word was ${state.secret_word}!` });
      }

      const guessers = state.players.filter((p) => p.id !== state.setter_id);
      let nextTurn = state.turn_idx;
      if (!solved && !failed && guessers.length > 0) {
        const curPos = guessers.findIndex((p) => p.id === active?.id);
        const nextGuesser = guessers[(curPos + 1) % guessers.length];
        nextTurn = state.players.findIndex((p) => p.id === nextGuesser.id);
      }

      return {
        state: {
          ...state,
          shared_board: { guesses, solved, failed },
          phase: solved || failed ? "ended" : "playing",
          turn_idx: nextTurn,
          scores,
          winner_ids,
        },
        events,
      };
    },
    getPublicView(state) {
      const isEnded = state.phase === "ended";
      return {
        game_id: "wordle",
        players: state.players,
        setter_id: state.setter_id,
        is_setter: false,
        word_source: state.word_source,
        race_mode: "shared",
        max_guesses: state.max_guesses,
        phase: state.phase,
        turn_idx: state.turn_idx,
        your_board: state.shared_board,
        progress: [],
        scores: state.scores,
        winner_ids: state.winner_ids,
        secret_word: isEnded ? state.secret_word : null,
      };
    },
  };

  window.LocalEngines.wordle = localEngine;

  const KEY_ROWS = [
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
    ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
  ];

  let draftWord = "";
  let keyHandlerBound = null;
  let lastGuessCount = 0;

  function computeKeyStates(guesses) {
    const rank = { absent: 1, present: 2, correct: 3 };
    const map = {};
    (guesses || []).forEach((g) => {
      for (let i = 0; i < 5; i++) {
        const ch = g.word[i];
        const st = g.marks[i];
        if (!map[ch] || rank[st] > rank[map[ch]]) {
          map[ch] = st;
        }
      }
    });
    return map;
  }

  window.GameUIs.wordle = {
    id: "wordle",
    name: "Wordle",
    emoji: "🟩",
    minPlayers: 1,
    maxPlayers: 8,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Guess the secret <strong>5-letter word</strong> within 6 tries (or 5–7 tries if configured).</p>
      <h4>How to Play</h4>
      <ol>
        <li>Type any 5-letter word using the on-screen or physical keyboard and press <strong>ENTER</strong>.</li>
        <li>Tile colors reveal how close you are:
          <ul>
            <li><span style="color:#22c55e;font-weight:700;">Green</span>: Right letter in the exact right spot.</li>
            <li><span style="color:#eab308;font-weight:700;">Yellow</span>: Letter is in the word, but in a different spot.</li>
            <li><span style="color:#94a3b8;font-weight:700;">Gray</span>: Letter is not in the word.</li>
          </ul>
        </li>
        <li><strong>LAN / Online Race:</strong> Everyone gets the same word on their own phone—opponents only see your color squares, never your letters!</li>
        <li><strong>Custom Word Mode:</strong> One player sets the secret 5-letter word for everyone else to crack.</li>
      </ol>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Word Source</label>
          <select id="wrd-source" ${disabled}>
            <option value="random" ${settings.word_source !== "custom" ? "selected" : ""}>Random 5-Letter Word</option>
            <option value="custom" ${settings.word_source === "custom" ? "selected" : ""}>Custom Word (1 Player Sets)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Race Scoring (Multi-Device)</label>
          <select id="wrd-race" ${disabled}>
            <option value="fewest_guesses" ${settings.race_mode !== "first_solve" ? "selected" : ""}>Fewest Guesses Wins</option>
            <option value="first_solve" ${settings.race_mode === "first_solve" ? "selected" : ""}>First to Solve Wins</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Max Guesses</label>
          <select id="wrd-max" ${disabled}>
            <option value="5" ${Number(settings.max_guesses) === 5 ? "selected" : ""}>5 Guesses (Hard)</option>
            <option value="6" ${Number(settings.max_guesses || 6) === 6 ? "selected" : ""}>6 Guesses (Classic)</option>
            <option value="7" ${Number(settings.max_guesses) === 7 ? "selected" : ""}>7 Guesses (Relaxed)</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#wrd-source").onchange = (e) => onChange({ word_source: e.target.value });
      container.querySelector("#wrd-race").onchange = (e) => onChange({ race_mode: e.target.value });
      container.querySelector("#wrd-max").onchange = (e) => onChange({ max_guesses: Number(e.target.value) });
    },

    renderGame(root, view, ctx) {
      if (keyHandlerBound) {
        window.removeEventListener("keydown", keyHandlerBound);
        keyHandlerBound = null;
      }

      const setter = view.players.find((p) => p.id === view.setter_id);
      if (ctx.isLocal && view.phase === "setup" && setter) {
        const pKey = `wordle_setup_${setter.id}_${view.players.length}`;
        const blocked = window.PartyUI.requirePrivacyCurtain(
          pKey,
          setter.name,
          "Word Setter: enter a secret 5-letter word without anyone seeing!"
        );
        if (blocked) {
          root.innerHTML = "";
          return;
        }
      }

      const activePlayer = ctx.isLocal && view.turn_idx !== undefined ? view.players[view.turn_idx] : null;
      const myBoard = view.your_board;
      const canType =
        view.phase === "playing" &&
        myBoard &&
        !myBoard.solved &&
        !myBoard.failed &&
        !view.is_setter;

      if (!canType) draftWord = "";

      let statusText = "";
      if (view.phase === "setup") {
        statusText = `✍️ ${setter ? setter.name : "Setter"} is picking a 5-letter word...`;
      } else if (view.phase === "ended") {
        const winNames = (view.winner_ids || [])
          .map((id) => view.players.find((p) => p.id === id)?.name)
          .filter(Boolean);
        statusText = winNames.length
          ? `🏆 ${winNames.join(", ")} Won! Word: ${view.secret_word}`
          : `Word was ${view.secret_word}`;
      } else if (view.is_setter) {
        statusText = `👀 Watching Guessers solve your word (${view.secret_word})`;
      } else if (ctx.isLocal && activePlayer && view.players.length > 1) {
        statusText = `🟩 ${activePlayer.name}'s Turn (${myBoard.guesses.length}/${view.max_guesses})`;
      } else {
        statusText = `🟩 Guess the 5-letter word (${myBoard ? myBoard.guesses.length : 0}/${view.max_guesses})`;
      }

      const scoresHtml = view.players
        .map((p) => `<span class="score-pill">${esc(p.name)}: <strong>${view.scores[p.id] || 0}</strong></span>`)
        .join("");

      if (view.phase === "setup") {
        root.innerHTML = `
          <div class="game-header-bar">
            <strong>${esc(statusText)}</strong>
            ${ctx.isHost ? `<button id="wrd-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
          <section class="card" style="max-width:480px; margin:0 auto;">
            ${ctx.isLocal || view.is_setter
              ? `<h3 style="margin-top:0;">Pick a 5-Letter Secret Word</h3>
                 <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
                   <input id="wrd-secret-in" type="text" maxlength="5" placeholder="e.g. CRANE" style="max-width:180px; text-transform:uppercase; font-weight:800; letter-spacing:0.15em;" />
                   <button id="wrd-set-btn" class="btn btn-primary">Lock Word</button>
                   <button id="wrd-rand-btn" class="btn btn-secondary">Random</button>
                 </div>`
              : `<p class="hint-text">Waiting for ${esc(setter ? setter.name : "Setter")} to lock in a 5-letter word...</p>`}
          </section>
        `;
        const setBtn = root.querySelector("#wrd-set-btn");
        if (setBtn) {
          setBtn.onclick = () => {
            const val = root.querySelector("#wrd-secret-in").value;
            ctx.sendAction({ type: "set_word", word: val }, setter?.id);
          };
        }
        const randBtn = root.querySelector("#wrd-rand-btn");
        if (randBtn) randBtn.onclick = () => ctx.sendAction({ type: "random_word" }, setter?.id);
        const lobbyBtn = root.querySelector("#wrd-lobby");
        if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
        return;
      }

      // Build main 6x5 grid for viewer (or first board if setter)
      const guesses = myBoard ? myBoard.guesses : [];
      const justSubmitted = guesses.length > lastGuessCount;
      if (view.phase === "ended" && view.winner_ids?.length) {
        window.PartyFX?.play("win");
      } else if (justSubmitted) {
        window.PartyFX?.play("flip");
      }
      lastGuessCount = guesses.length;

      const rowsHtml = Array.from({ length: view.max_guesses }, (_, r) => {
        const g = guesses[r];
        const isCurrent = !g && r === guesses.length && canType;
        const animateRow = justSubmitted && r === guesses.length - 1;
        const cells = Array.from({ length: 5 }, (_, c) => {
          const ch = g ? g.word[c] : isCurrent ? (draftWord[c] || "") : "";
          const mark = g ? g.marks[c] : ch ? "filled" : "";
          const revCls = animateRow ? "reveal" : "";
          const delayStyle = animateRow ? `style="animation-delay:${c * 85}ms;"` : "";
          return `<div class="wordle-cell ${mark} ${revCls}" ${delayStyle}>${esc(ch)}</div>`;
        }).join("");
        return `<div class="wordle-row">${cells}</div>`;
      }).join("");

      const keyMap = computeKeyStates(guesses);
      const keyboardHtml = canType
        ? `<div class="wordle-kb">
            ${KEY_ROWS.map(
              (row) =>
                `<div class="wordle-kb-row">
                  ${row
                    .map((k) => {
                      const stateCls = keyMap[k] || "";
                      const wideCls = k === "ENTER" || k === "⌫" ? "wide" : "";
                      return `<button class="wordle-key ${stateCls} ${wideCls}" data-key="${k}">${k}</button>`;
                    })
                    .join("")}
                </div>`
            ).join("")}
          </div>`
        : "";

      const raceHtml = view.progress && view.progress.length > 1
        ? `<aside class="card">
            <h3 style="margin-top:0;">Live Race</h3>
            <div class="wordle-race-list">
              ${view.progress
                .map((pr) => {
                  const badge = pr.is_setter
                    ? "Setter"
                    : pr.solved
                    ? `🟩 ${pr.guesses_used}/${view.max_guesses}`
                    : pr.failed
                    ? `❌ X/${view.max_guesses}`
                    : `${pr.guesses_used}/${view.max_guesses}`;
                  const miniRows = (pr.grid || [])
                    .map(
                      (rowMarks) =>
                        `<div class="wordle-mini-row">${rowMarks
                          .map((m) => `<span class="wordle-mini-cell ${m}"></span>`)
                          .join("")}</div>`
                    )
                    .join("");
                  return `
                    <div class="wordle-race-item">
                      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <strong>${esc(pr.name)}${pr.id === ctx.viewerId ? " (You)" : ""}</strong>
                        <span class="hint-text" style="margin:0;">${badge}</span>
                      </div>
                      <div class="wordle-mini-grid">${miniRows || `<span class="hint-text">No guesses yet</span>`}</div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </aside>`
        : "";

      root.innerHTML = `
        <div class="game-header-bar">
          <div><strong>${esc(statusText)}</strong></div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${scoresHtml}
            ${view.phase === "ended" && (ctx.isLocal || ctx.isHost) ? `<button id="wrd-rematch" class="btn btn-primary btn-sm">Play Again</button>` : ""}
            ${ctx.isHost ? `<button id="wrd-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="${raceHtml ? "mafia-layout" : ""}">
          <section class="wordle-board-wrap">
            ${!view.is_setter ? `<div class="wordle-grid">${rowsHtml}</div>` : `<div class="card"><p>Watching players solve <strong>${esc(view.secret_word)}</strong>!</p></div>`}
            ${keyboardHtml}
          </section>
          ${raceHtml}
        </div>
      `;

      const submitGuess = () => {
        if (draftWord.length !== 5) {
          window.PartyFX?.play("error");
          const curRow = root.querySelectorAll(".wordle-row")[guesses.length];
          if (curRow) {
            curRow.classList.remove("shake");
            void curRow.offsetWidth;
            curRow.classList.add("shake");
          }
          window.PartyUI.showToast("Enter 5 letters", true);
          return;
        }
        const word = draftWord;
        draftWord = "";
        ctx.sendAction({ type: "guess", word }, activePlayer?.id);
      };

      const handleInput = (key) => {
        if (!canType) return;
        if (key === "ENTER") {
          submitGuess();
        } else if (key === "⌫" || key === "BACKSPACE") {
          if (draftWord.length > 0) {
            window.PartyFX?.play("tap");
            draftWord = draftWord.slice(0, -1);
            this.renderGame(root, view, ctx);
          }
        } else if (/^[A-Z]$/.test(key) && draftWord.length < 5) {
          window.PartyFX?.play("tap");
          draftWord += key;
          this.renderGame(root, view, ctx);
        }
      };

      root.querySelectorAll(".wordle-key").forEach((btn) => {
        btn.onclick = () => handleInput(btn.dataset.key);
      });

      if (canType) {
        keyHandlerBound = (e) => {
          if (!root.closest("#view-game:not(.hidden)")) return;
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
          const k = e.key.toUpperCase();
          if (k === "ENTER" || k === "BACKSPACE" || /^[A-Z]$/.test(k)) {
            e.preventDefault();
            handleInput(k);
          }
        };
        window.addEventListener("keydown", keyHandlerBound);
      }

      const rematchBtn = root.querySelector("#wrd-rematch");
      if (rematchBtn) rematchBtn.onclick = () => ctx.sendAction({ type: "rematch" });
      const lobbyBtn = root.querySelector("#wrd-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
    },
  };
})();
