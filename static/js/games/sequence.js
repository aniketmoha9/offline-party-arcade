/**
 * Sequence — 10x10 Board Game Local Engine + UI
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  const BOARD_LAYOUT = [
    ["FREE", "2S", "3S", "4S", "5S", "6S", "7S", "8S", "9S", "FREE"],
    ["6C", "5C", "4C", "3C", "2C", "AH", "KH", "QH", "10H", "10S"],
    ["7C", "AS", "2D", "3D", "4D", "5D", "6D", "7D", "9H", "QS"],
    ["8C", "KS", "6C", "5C", "4C", "3C", "2C", "8D", "8H", "KS"],
    ["9C", "QS", "7C", "6H", "5H", "4H", "AH", "9D", "7H", "AS"],
    ["10C", "10S", "8C", "7H", "2H", "3H", "KH", "10D", "6H", "2D"],
    ["QC", "9S", "9C", "8H", "9H", "10H", "QH", "QD", "5H", "3D"],
    ["KC", "8S", "10C", "QC", "KC", "AC", "AD", "KD", "4H", "4D"],
    ["AC", "7S", "6S", "5S", "4S", "3S", "2S", "2H", "3H", "5D"],
    ["FREE", "AD", "KD", "QD", "10D", "9D", "8D", "7D", "6D", "FREE"],
  ];

  const SUITS = ["S", "H", "D", "C"];
  const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const TWO_EYED = new Set(["JD", "JC"]);
  const ONE_EYED = new Set(["JH", "JS"]);

  function buildTwoDecks() {
    const deck = [];
    for (let d = 0; d < 2; d++) {
      for (const s of SUITS) {
        for (const r of RANKS) deck.push(`${r}${s}`);
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function findTeamSequences(chips, team) {
    const candidates = [];
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        for (const [dr, dc] of dirs) {
          const coords = [];
          let ok = true;
          for (let k = 0; k < 5; k++) {
            const rr = r + k * dr;
            const cc = c + k * dc;
            if (rr < 0 || rr >= 10 || cc < 0 || cc >= 10) {
              ok = false;
              break;
            }
            if (BOARD_LAYOUT[rr][cc] !== "FREE" && chips[rr][cc] !== team) {
              ok = false;
              break;
            }
            coords.push([rr, cc]);
          }
          if (ok) candidates.push(coords);
        }
      }
    }
    const chosen = [];
    for (const line of candidates) {
      const lineSet = new Set(line.map(([r, c]) => `${r},${c}`));
      const valid = chosen.every((existing) => {
        let overlap = 0;
        for (const [er, ec] of existing) {
          if (lineSet.has(`${er},${ec}`)) overlap++;
        }
        return overlap <= 1;
      });
      if (valid) chosen.push(line);
    }
    const locked = [];
    const seen = new Set();
    for (const line of chosen) {
      for (const [r, c] of line) {
        if (BOARD_LAYOUT[r][c] !== "FREE" && !seen.has(`${r},${c}`)) {
          seen.add(`${r},${c}`);
          locked.push([r, c]);
        }
      }
    }
    return { count: chosen.length, locked };
  }

  function isDeadCard(card, chips) {
    if (TWO_EYED.has(card) || ONE_EYED.has(card)) return false;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (BOARD_LAYOUT[r][c] === card && chips[r][c] === null) return false;
      }
    }
    return true;
  }

  function formatCard(code) {
    if (code === "FREE") return { rank: "★", suit: "", isRed: false };
    const suitCode = code.slice(-1);
    const rank = code.slice(0, -1);
    const suitMap = { S: "♠", H: "♥", D: "♦", C: "♣" };
    return {
      rank,
      suit: suitMap[suitCode] || suitCode,
      isRed: suitCode === "H" || suitCode === "D",
    };
  }

  const localEngine = {
    defaultSettings() {
      return { target_sequences: 2 };
    },
    createState(players, settings) {
      const count = players.length;
      if (count < 2 || count > 4) throw new Error("Sequence supports 2 to 4 players");
      const teamMap = count === 4 ? [0, 1, 0, 1] : count === 3 ? [0, 1, 2] : [0, 1];
      const handSize = count === 2 ? 7 : 6;
      const team_names =
        count === 4
          ? ["Red Team", "Blue Team"]
          : players.map((p) => p.name);
      const target_sequences = Math.max(1, Math.min(2, Number(settings.target_sequences || (count === 3 ? 1 : 2))));
      const deck = buildTwoDecks();
      const hands = {};
      const seated = players.map((p, idx) => {
        hands[p.id] = Array.from({ length: handSize }, () => deck.pop());
        return { id: p.id, name: p.name, team: teamMap[idx], seat: idx };
      });
      const team_sequences = {};
      team_names.forEach((_, i) => { team_sequences[i] = 0; });

      return {
        board: BOARD_LAYOUT,
        chips: Array.from({ length: 10 }, () => Array(10).fill(null)),
        players: seated,
        team_names,
        hands,
        deck,
        discard: [],
        turn_idx: 0,
        target_sequences,
        team_sequences,
        locked_cells: [],
        dead_replaced_this_turn: false,
        last_move: null,
        winner_team: null,
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      return state.players[state.turn_idx].id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        return { state: this.createState(state.players, state.settings), events: [] };
      }
      if (state.winner_team !== null) throw new Error("Game is over");
      const active = state.players[state.turn_idx];
      if (playerId !== active.id) throw new Error("Not your turn");

      const hand = state.hands[playerId].slice();
      const deck = state.deck.slice();
      const discard = state.discard.slice();
      const chips = state.chips.map((r) => r.slice());

      const draw = () => {
        if (!deck.length && discard.length) {
          deck.push(...discard.splice(0));
          for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
          }
        }
        return deck.length ? deck.pop() : null;
      };

      if (action.type === "discard_dead") {
        if (state.dead_replaced_this_turn) throw new Error("Already replaced a dead card this turn");
        const idx = Number(action.card_idx);
        const card = hand[idx];
        if (!card || !isDeadCard(card, chips)) throw new Error("Card is not dead");
        discard.push(hand.splice(idx, 1)[0]);
        const drawn = draw();
        if (drawn) hand.splice(idx, 0, drawn);
        return {
          state: {
            ...state,
            hands: { ...state.hands, [playerId]: hand },
            deck,
            discard,
            dead_replaced_this_turn: true,
          },
          events: [{ type: "toast", message: `${active.name} swapped a dead card` }],
        };
      }

      if (action.type !== "play_card") throw new Error("Unknown action");
      const cardIdx = Number(action.card_idx);
      const r = Number(action.row);
      const c = Number(action.col);
      const card = hand[cardIdx];
      if (!card) throw new Error("Invalid card");
      if (BOARD_LAYOUT[r][c] === "FREE") throw new Error("Corners are FREE");

      const team = active.team;
      const lockedSet = new Set(state.locked_cells.map(([rr, cc]) => `${rr},${cc}`));

      if (TWO_EYED.has(card)) {
        if (chips[r][c] !== null) throw new Error("Space already occupied");
        chips[r][c] = team;
      } else if (ONE_EYED.has(card)) {
        if (chips[r][c] === null || chips[r][c] === team) throw new Error("Pick an opponent's chip");
        if (lockedSet.has(`${r},${c}`)) throw new Error("Cannot remove a locked sequence chip");
        chips[r][c] = null;
      } else {
        if (BOARD_LAYOUT[r][c] !== card) throw new Error("Card does not match space");
        if (chips[r][c] !== null) throw new Error("Space already occupied");
        chips[r][c] = team;
      }

      discard.push(hand.splice(cardIdx, 1)[0]);
      const drawn = draw();
      if (drawn) hand.push(drawn);

      const team_sequences = {};
      const locked_cells = [];
      const seenLock = new Set();
      state.team_names.forEach((_, t) => {
        const res = findTeamSequences(chips, t);
        team_sequences[t] = res.count;
        res.locked.forEach(([lr, lc]) => {
          if (!seenLock.has(`${lr},${lc}`)) {
            seenLock.add(`${lr},${lc}`);
            locked_cells.push([lr, lc]);
          }
        });
      });

      let winner_team = null;
      const events = [];
      if (team_sequences[team] >= state.target_sequences) {
        winner_team = team;
        events.push({ type: "toast", message: `🏆 ${state.team_names[team]} wins Sequence!` });
      }

      return {
        state: {
          ...state,
          chips,
          hands: { ...state.hands, [playerId]: hand },
          deck,
          discard,
          turn_idx: winner_team !== null ? state.turn_idx : (state.turn_idx + 1) % state.players.length,
          team_sequences,
          locked_cells,
          dead_replaced_this_turn: false,
          last_move: { row: r, col: c, card, by: active.name },
          winner_team,
        },
        events,
      };
    },
    getPublicView(state, viewerId) {
      return {
        game_id: "sequence",
        board: state.board,
        chips: state.chips,
        players: state.players,
        team_names: state.team_names,
        your_hand: state.hands[viewerId] || [],
        turn_idx: state.turn_idx,
        target_sequences: state.target_sequences,
        team_sequences: state.team_sequences,
        locked_cells: state.locked_cells,
        deck_count: state.deck.length,
        dead_replaced_this_turn: state.dead_replaced_this_turn,
        last_move: state.last_move,
        winner_team: state.winner_team,
      };
    },
  };

  window.LocalEngines.sequence = localEngine;

  let selectedCardIdx = null;

  window.GameUIs.sequence = {
    id: "sequence",
    name: "Sequence",
    emoji: "🃏",
    minPlayers: 2,
    maxPlayers: 4,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Complete <strong>2 sequences of 5 chips in a row</strong> (horizontally, vertically, or diagonally) to win (or 1 sequence in Quick mode).</p>
      <h4>How to Play</h4>
      <ol>
        <li>Tap a card in your hand—valid matching spaces on the 10×10 board glow <strong>green</strong>.</li>
        <li>Tap a glowing space to place your chip and automatically draw a replacement card.</li>
        <li><strong>★ FREE Corners:</strong> Count as a wild chip for every team!</li>
        <li><strong>Two-Eyed Jacks (J♦, J♣):</strong> <em>Wild!</em> Place your chip on any empty space.</li>
        <li><strong>One-Eyed Jacks (J♥, J♠):</strong> <em>Remove!</em> Tap a glowing <strong>red</strong> opponent chip to remove it (chips already locked in a completed Sequence cannot be removed).</li>
        <li><strong>Dead Card:</strong> If both matching board spaces are taken, tap <strong>Swap Dead Card</strong> once per turn.</li>
      </ol>
      <div class="rules-tip"><strong>4 Players:</strong> Played as 2v2 Teams (Red vs Blue).</div>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Sequences Needed to Win</label>
          <select id="seq-target" ${disabled}>
            <option value="1" ${Number(settings.target_sequences) === 1 ? "selected" : ""}>1 Sequence (Quick)</option>
            <option value="2" ${Number(settings.target_sequences) !== 1 ? "selected" : ""}>2 Sequences (Standard)</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#seq-target").onchange = (e) => onChange({ target_sequences: Number(e.target.value) });
    },

    renderGame(root, view, ctx) {
      const active = view.players[view.turn_idx];

      if (ctx.isLocal && view.winner_team === null) {
        const privacyKey = `seq_${active.id}_${view.turn_idx}_${view.deck_count}_${view.last_move ? view.last_move.row + "," + view.last_move.col : "start"}`;
        const blocked = window.PartyUI.requirePrivacyCurtain(
          privacyKey,
          active.name,
          "Tap Reveal to see your private hand and play your turn."
        );
        if (blocked) {
          root.innerHTML = "";
          return;
        }
      }

      const isMyTurn = view.winner_team === null && (ctx.isLocal || ctx.viewerId === active.id);
      const hand = view.your_hand || [];
      if (selectedCardIdx !== null && selectedCardIdx >= hand.length) selectedCardIdx = null;
      const selectedCard = isMyTurn && selectedCardIdx !== null ? hand[selectedCardIdx] : null;
      const myTeam = (ctx.isLocal ? active.team : view.players.find((p) => p.id === ctx.viewerId)?.team) ?? 0;
      const lockedSet = new Set((view.locked_cells || []).map(([r, c]) => `${r},${c}`));

      const teamBadges = view.team_names
        .map((tname, idx) => {
          const colorDot = idx === 0 ? "🔴" : idx === 1 ? "🔵" : "🟢";
          return `<span class="score-pill">${colorDot} ${esc(tname)}: <strong>${view.team_sequences[idx] || 0}/${view.target_sequences}</strong></span>`;
        })
        .join("");

      const statusText =
        view.winner_team !== null
          ? `🏆 ${view.team_names[view.winner_team]} Wins!`
          : `${active.team === 0 ? "🔴" : active.team === 1 ? "🔵" : "🟢"} ${active.name}'s Turn`;

      const boardHtml = view.board
        .map((row, r) =>
          row
            .map((code, c) => {
              const f = formatCard(code);
              const chip = view.chips[r][c];
              const isLocked = lockedSet.has(`${r},${c}`);
              let playable = false;
              let removable = false;

              if (selectedCard && code !== "FREE") {
                if (TWO_EYED.has(selectedCard) && chip === null) playable = true;
                else if (ONE_EYED.has(selectedCard) && chip !== null && chip !== myTeam && !isLocked) removable = true;
                else if (code === selectedCard && chip === null) playable = true;
              }

              const isLast = view.last_move && view.last_move.row === r && view.last_move.col === c;
              const cls = [
                "seq-cell",
                code === "FREE" ? "corner" : f.isRed ? "suit-red" : "suit-black",
                playable ? "playable" : "",
                removable ? "removable" : "",
                isLast ? "last-move" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return `
                <div class="${cls}" data-r="${r}" data-c="${c}">
                  <span>${code === "FREE" ? "★ FREE" : `${f.rank}${f.suit}`}</span>
                  ${chip !== null ? `<div class="seq-chip team-${chip} ${isLocked ? "locked" : ""}"></div>` : ""}
                </div>
              `;
            })
            .join("")
        )
        .join("");

      const handHtml = hand
        .map((code, idx) => {
          const f = formatCard(code);
          const dead = isDeadCard(code, view.chips);
          const jackTag = TWO_EYED.has(code) ? "WILD" : ONE_EYED.has(code) ? "REMOVE" : "";
          const cls = [
            "seq-card-btn",
            f.isRed ? "suit-red" : "",
            selectedCardIdx === idx ? "selected" : "",
            dead ? "dead-card" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return `
            <button class="${cls}" data-card-idx="${idx}" ${!isMyTurn ? "disabled" : ""}>
              <span style="font-size:1.15rem;">${f.rank}</span>
              <span style="font-size:1.1rem;">${f.suit}</span>
              ${jackTag ? `<span class="seq-jack-tag">${jackTag}</span>` : ""}
              ${dead ? `<span class="seq-jack-tag" style="background:#fecaca;color:#991b1b;">DEAD</span>` : ""}
            </button>
          `;
        })
        .join("");

      const canSwapDead =
        isMyTurn &&
        selectedCard &&
        !view.dead_replaced_this_turn &&
        isDeadCard(selectedCard, view.chips);

      root.innerHTML = `
        <div class="game-header-bar">
          <div>
            <strong>${esc(statusText)}</strong>
            <span class="hint-text" style="margin-left:10px;">Deck: ${view.deck_count}</span>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${teamBadges}
            ${view.winner_team !== null && (ctx.isLocal || ctx.isHost) ? `<button id="seq-rematch" class="btn btn-primary btn-sm">Play Again</button>` : ""}
            ${ctx.isHost ? `<button id="seq-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="seq-layout">
          <div class="seq-board-scroll">
            <div class="seq-board">${boardHtml}</div>
          </div>

          <aside class="card">
            <h3 style="margin-top:0;">${isMyTurn ? "Your Hand (Pick a Card)" : "Your Hand (Wait for Turn)"}</h3>
            <div class="seq-hand">${handHtml}</div>
            <div style="margin-top:12px; display:flex; flex-direction:column; gap:8px;">
              ${canSwapDead ? `<button id="seq-swap-dead" class="btn btn-secondary btn-sm">Swap Dead Card</button>` : ""}
              <p class="hint-text">
                ${selectedCard
                  ? TWO_EYED.has(selectedCard)
                    ? "Two-Eyed Jack: tap any empty green-lit space!"
                    : ONE_EYED.has(selectedCard)
                    ? "One-Eyed Jack: tap a red-lit opponent chip to remove!"
                    : "Tap a glowing green space on the board to place your chip."
                  : "Tap a card in your hand to see valid board moves."}
              </p>
              ${view.last_move ? `<p class="hint-text">Last move: ${esc(view.last_move.by)} played ${esc(view.last_move.card)}</p>` : ""}
            </div>
          </aside>
        </div>
      `;

      root.querySelectorAll("[data-card-idx]").forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.cardIdx);
          selectedCardIdx = selectedCardIdx === idx ? null : idx;
          this.renderGame(root, view, ctx);
        };
      });

      root.querySelectorAll(".seq-cell.playable, .seq-cell.removable").forEach((cell) => {
        cell.onclick = () => {
          if (selectedCardIdx === null || !isMyTurn) return;
          const row = Number(cell.dataset.r);
          const col = Number(cell.dataset.c);
          const idx = selectedCardIdx;
          selectedCardIdx = null;
          ctx.sendAction({ type: "play_card", card_idx: idx, row, col });
        };
      });

      const swapBtn = root.querySelector("#seq-swap-dead");
      if (swapBtn) {
        swapBtn.onclick = () => {
          const idx = selectedCardIdx;
          selectedCardIdx = null;
          ctx.sendAction({ type: "discard_dead", card_idx: idx });
        };
      }

      const rematchBtn = root.querySelector("#seq-rematch");
      if (rematchBtn) rematchBtn.onclick = () => ctx.sendAction({ type: "rematch" });
      const lobbyBtn = root.querySelector("#seq-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
    },
  };
})();
