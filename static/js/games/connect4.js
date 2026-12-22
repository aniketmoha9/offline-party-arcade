/**
 * Connect 4 — Local Engine + UI
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  function findWin(board, rows, cols, n, slot) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c] !== slot) continue;
        for (const [dr, dc] of dirs) {
          const cells = [];
          let ok = true;
          for (let k = 0; k < n; k++) {
            const rr = r + k * dr;
            const cc = c + k * dc;
            if (rr < 0 || rr >= rows || cc < 0 || cc >= cols || board[rr][cc] !== slot) {
              ok = false;
              break;
            }
            cells.push([rr, cc]);
          }
          if (ok) return cells;
        }
      }
    }
    return [];
  }

  function pickBotColumn(state) {
    const { board, rows, cols, connect_n } = state;
    const botSlot = 1;
    const humanSlot = 0;
    const validCols = [];
    for (let c = 0; c < cols; c++) {
      if (board[0][c] === null) validCols.push(c);
    }
    if (!validCols.length) return 0;

    const dropSim = (c, slot) => {
      const copy = board.map((r) => r.slice());
      for (let r = rows - 1; r >= 0; r--) {
        if (copy[r][c] === null) {
          copy[r][c] = slot;
          return { copy, r };
        }
      }
      return null;
    };

    // 1. Win immediately
    for (const c of validCols) {
      const sim = dropSim(c, botSlot);
      if (sim && findWin(sim.copy, rows, cols, connect_n, botSlot).length) return c;
    }
    // 2. Block immediate human win
    for (const c of validCols) {
      const sim = dropSim(c, humanSlot);
      if (sim && findWin(sim.copy, rows, cols, connect_n, humanSlot).length) return c;
    }
    // 3. Prefer center columns that don't give away an immediate win above
    const center = (cols - 1) / 2;
    const ranked = validCols.slice().sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    for (const c of ranked) {
      const sim = dropSim(c, botSlot);
      if (!sim) continue;
      if (sim.r > 0) {
        sim.copy[sim.r - 1][c] = humanSlot;
        if (findWin(sim.copy, rows, cols, connect_n, humanSlot).length) continue;
      }
      return c;
    }
    return ranked[0];
  }

  const localEngine = {
    defaultSettings() {
      return { board_size: "7x6", connect_n: 4, vs_bot: false };
    },
    createState(players, settings) {
      const size = settings.board_size === "8x7" ? [7, 8] : [6, 7];
      const rows = size[0];
      const cols = size[1];
      const connect_n = Number(settings.connect_n) === 5 ? 5 : 4;
      const vsBot = Boolean(settings.vs_bot);
      const p0 = players[0] || { id: "local_1", name: "Player 1" };
      const p1 = vsBot ? { id: "bot_1", name: "Smart Bot" } : (players[1] || { id: "local_2", name: "Player 2" });
      const seats = [
        { id: p0.id, name: p0.name, slot: 0 },
        { id: p1.id, name: p1.name, slot: 1, is_bot: vsBot },
      ];
      return {
        rows,
        cols,
        connect_n,
        vs_bot: vsBot,
        board: Array.from({ length: rows }, () => Array(cols).fill(null)),
        players: seats,
        spectators: [],
        turn_idx: 0,
        starter_idx: 0,
        winner: null,
        win_cells: [],
        last_move: null,
        scores: { [p0.id]: 0, [p1.id]: 0 },
      };
    },
    getActiveViewerId(state) {
      return state.players[state.turn_idx].id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        const nextStarter = 1 - state.starter_idx;
        const nextState = {
          ...state,
          board: Array.from({ length: state.rows }, () => Array(state.cols).fill(null)),
          turn_idx: nextStarter,
          starter_idx: nextStarter,
          winner: null,
          win_cells: [],
          last_move: null,
        };
        if (nextState.vs_bot && nextState.players[nextState.turn_idx].is_bot) {
          const botCol = pickBotColumn(nextState);
          return this.applyAction(nextState, nextState.players[nextState.turn_idx].id, { type: "drop", col: botCol });
        }
        return { state: nextState, events: [] };
      }

      if (action.type !== "drop") throw new Error("Unknown action");
      if (state.winner !== null) throw new Error("Game already finished");

      const active = state.players[state.turn_idx];
      if (playerId !== active.id) throw new Error("Not your turn");

      const col = Number(action.col);
      const board = state.board.map((r) => r.slice());
      let dropRow = -1;
      for (let r = state.rows - 1; r >= 0; r--) {
        if (board[r][col] === null) {
          dropRow = r;
          break;
        }
      }
      if (dropRow < 0) throw new Error("Column is full");

      board[dropRow][col] = active.slot;
      const winCells = findWin(board, state.rows, state.cols, state.connect_n, active.slot);
      const scores = { ...state.scores };
      let winner = null;
      const events = [];

      if (winCells.length) {
        winner = active.slot;
        scores[active.id] = (scores[active.id] || 0) + 1;
        events.push({ type: "toast", message: `${active.name} wins!` });
      } else if (board[0].every((cell) => cell !== null)) {
        winner = "draw";
        events.push({ type: "toast", message: "Draw!" });
      }

      let nextState = {
        ...state,
        board,
        turn_idx: winner !== null ? state.turn_idx : 1 - state.turn_idx,
        winner,
        win_cells: winCells,
        last_move: [dropRow, col],
        scores,
      };

      if (winner === null && nextState.vs_bot && nextState.players[nextState.turn_idx].is_bot) {
        const botCol = pickBotColumn(nextState);
        return this.applyAction(nextState, nextState.players[nextState.turn_idx].id, { type: "drop", col: botCol });
      }

      return { state: nextState, events };
    },
    getPublicView(state) {
      return state;
    },
  };

  window.LocalEngines.connect4 = localEngine;

  window.GameUIs.connect4 = {
    id: "connect4",
    name: "Connect 4",
    emoji: "🔴",
    minPlayers: 2,
    maxPlayers: 6,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Be the first player to connect <strong>4 discs in a row</strong> (or <strong>5</strong> if enabled) horizontally, vertically, or diagonally.</p>
      <h4>How to Play</h4>
      <ol>
        <li>Players alternate turns (🔴 vs 🟡).</li>
        <li>Tap any column arrow (or cell) to drop your disc to the lowest open slot in that column.</li>
        <li>Block your opponent's lines while setting up two winning threats at once!</li>
        <li>Tap <strong>Play Again</strong> after a win or draw to swap who goes first.</li>
      </ol>
      <div class="rules-tip"><strong>Tip:</strong> In <em>Pass &amp; Play</em>, switch Opponent to <strong>Solo vs Smart Bot</strong> to practice alone.</div>`,

    renderSettings(container, settings, isHost, mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      const botHtml = mode === "pass_and_play"
        ? `<div class="setting-item">
            <label>Opponent</label>
            <select id="c4-bot" ${disabled}>
              <option value="false" ${!settings.vs_bot ? "selected" : ""}>2 Human Players</option>
              <option value="true" ${settings.vs_bot ? "selected" : ""}>Solo vs Smart Bot</option>
            </select>
          </div>`
        : "";

      container.innerHTML = `
        <div class="setting-item">
          <label>Board Size</label>
          <select id="c4-size" ${disabled}>
            <option value="7x6" ${settings.board_size === "7x6" ? "selected" : ""}>Classic (7 × 6)</option>
            <option value="8x7" ${settings.board_size === "8x7" ? "selected" : ""}>Big Board (8 × 7)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Win Length</label>
          <select id="c4-len" ${disabled}>
            <option value="4" ${Number(settings.connect_n) !== 5 ? "selected" : ""}>Connect 4</option>
            <option value="5" ${Number(settings.connect_n) === 5 ? "selected" : ""}>Connect 5</option>
          </select>
        </div>
        ${botHtml}
      `;

      if (!isHost) return;
      container.querySelector("#c4-size").onchange = (e) => onChange({ board_size: e.target.value });
      container.querySelector("#c4-len").onchange = (e) => onChange({ connect_n: Number(e.target.value) });
      const botEl = container.querySelector("#c4-bot");
      if (botEl) {
        botEl.onchange = (e) => onChange({ vs_bot: e.target.value === "true" });
      }
    },

    renderGame(root, view, ctx) {
      const p0 = view.players[0];
      const p1 = view.players[1];
      const active = view.players[view.turn_idx];
      const canAct = view.winner === null && (ctx.isLocal || ctx.viewerId === active.id);
      const winSet = new Set((view.win_cells || []).map(([r, c]) => `${r},${c}`));
      const lastKey = view.last_move ? `${view.last_move[0]},${view.last_move[1]}` : null;

      if (view.winner !== null && view.winner !== "draw") {
        window.PartyFX?.play("win");
      } else if (lastKey) {
        window.PartyFX?.play("drop");
      }

      let statusText = "";
      if (view.winner === "draw") {
        statusText = "It's a Draw!";
      } else if (view.winner !== null) {
        const w = view.players[view.winner];
        statusText = `🏆 ${w.name} Wins!`;
      } else {
        const turnChip = view.turn_idx === 0 ? "🔴" : "🟡";
        statusText = `${turnChip} ${active.name}'s Turn`;
      }

      const turnBadge = view.winner === null
        ? `<span class="turn-pill ${canAct ? "your-turn" : "waiting"}">${canAct ? "YOUR TURN" : "WAITING"}</span>`
        : "";

      root.innerHTML = `
        <div class="game-header-bar">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong>${esc(statusText)}</strong>
            ${turnBadge}
            <span class="hint-text" style="margin:0;">Goal: Connect ${view.connect_n}</span>
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <span class="score-pill">🔴 ${esc(p0.name)}: <strong>${view.scores[p0.id] || 0}</strong></span>
            <span class="score-pill">🟡 ${esc(p1.name)}: <strong>${view.scores[p1.id] || 0}</strong></span>
            ${view.winner !== null && (ctx.isLocal || ctx.isHost)
              ? `<button id="c4-rematch" class="btn btn-primary btn-sm">Play Again</button>`
              : ""}
            ${ctx.isHost ? `<button id="c4-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="c4-wrap">
          <div class="c4-board-shell">
            <div class="c4-col-buttons" style="grid-template-columns: repeat(${view.cols}, minmax(0, 1fr));">
              ${Array.from({ length: view.cols }, (_, c) => {
                const full = view.board[0][c] !== null;
                return `<button class="c4-drop-btn" data-col="${c}" ${!canAct || full ? "disabled" : ""}>▼</button>`;
              }).join("")}
            </div>
            <div class="c4-grid" style="grid-template-columns: repeat(${view.cols}, minmax(0, 1fr));">
              ${view.board.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r},${c}`;
                  const isWin = winSet.has(key);
                  const cls = [
                    "c4-cell",
                    cell === 0 ? "p0" : cell === 1 ? "p1" : "",
                    key === lastKey ? "last-drop" : "",
                    isWin ? "win-cell" : "",
                    winSet.size > 0 && cell !== null && !isWin ? "dimmed" : "",
                  ].filter(Boolean).join(" ");
                  return `<div class="${cls}" data-col="${c}"></div>`;
                }).join("")
              ).join("")}
            </div>
          </div>
        </div>
      `;

      const handleDrop = (col) => {
        if (!canAct || view.board[0][col] !== null) return;
        ctx.sendAction({ type: "drop", col });
      };

      root.querySelectorAll("[data-col]").forEach((el) => {
        el.onclick = () => handleDrop(Number(el.dataset.col));
      });

      const rematchBtn = root.querySelector("#c4-rematch");
      if (rematchBtn) rematchBtn.onclick = () => ctx.sendAction({ type: "rematch" });
      const lobbyBtn = root.querySelector("#c4-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
    },
  };
})();
