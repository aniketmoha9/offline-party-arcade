/**
 * Dobble (Spot It!) — 57-Card Projective Plane Local Engine + UI
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  // 57 distinct crisp symbols (high-contrast emoji/unicode + distinct accent colors)
  // Rendered inside SVG badges so every symbol looks clean and unmistakable on any OS.
  const SYMBOLS = [
    ["☀️", "#f59e0b"], ["🌙", "#6366f1"], ["⭐", "#eab308"], ["⚡", "#f97316"],
    ["🔥", "#ef4444"], ["❄️", "#06b6d4"], ["💧", "#3b82f6"], ["🍀", "#16a34a"],
    ["🍎", "#dc2626"], ["🍋", "#ca8a04"], ["🍇", "#9333ea"], ["🍉", "#10b981"],
    ["🍒", "#e11d48"], ["🥕", "#ea580c"], ["🍕", "#d97706"], ["🍩", "#db2777"],
    ["👑", "#eab308"], ["💎", "#0ea5e9"], ["🔑", "#b45309"], ["🔔", "#d97706"],
    ["⚓", "#1d4ed8"], ["🚀", "#7c3aed"], ["✈️", "#2563eb"], ["🚲", "#059669"],
    ["🚗", "#dc2626"], ["⛵", "#0284c7"], ["🎸", "#b91c1c"], ["🎯", "#dc2626"],
    ["🎲", "#334155"], ["🧩", "#0d9488"], ["🎨", "#db2777"], ["📷", "#374151"],
    ["⏰", "#dc2626"], ["💡", "#eab308"], ["🔒", "#475569"], ["❤️", "#e11d48"],
    ["♠️", "#0f172a"], ["♣️", "#14532d"], ["♦️", "#dc2626"], ["🎵", "#7c3aed"],
    ["🐱", "#ea580c"], ["🐶", "#92400e"], ["🐸", "#16a34a"], ["🐙", "#ec4899"],
    ["🦋", "#2563eb"], ["🐢", "#15803d"], ["🐝", "#ca8a04"], ["🦉", "#78350f"],
    ["👻", "#475569"], ["🤖", "#0284c7"], ["👽", "#16a34a"], ["🌵", "#15803d"],
    ["🍄", "#dc2626"], ["🌈", "#8b5cf6"], ["☂️", "#7c3aed"], ["⚽", "#0f172a"],
    ["🏆", "#d97706"],
  ];

  function generateDobbleDeck(order = 7) {
    const cards = [];
    cards.push(Array.from({ length: order + 1 }, (_, i) => i));
    for (let i = 0; i < order; i++) {
      const card = [0];
      for (let j = 0; j < order; j++) card.push(order + 1 + i * order + j);
      cards.push(card);
    }
    for (let i = 0; i < order; i++) {
      for (let j = 0; j < order; j++) {
        const card = [i + 1];
        for (let k = 0; k < order; k++) {
          card.push(order + 1 + k * order + ((j + i * k) % order));
        }
        cards.push(card);
      }
    }
    return cards;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildCardLayout(symbols) {
    const syms = shuffle(symbols);
    const slots = [{ x: 50, y: 50 }];
    const baseAngle = Math.random() * 360;
    for (let i = 0; i < syms.length - 1; i++) {
      const ang = ((baseAngle + i * (360 / (syms.length - 1)) + (Math.random() * 18 - 9)) * Math.PI) / 180;
      const dist = 27 + Math.random() * 4;
      slots.push({
        x: Math.round((50 + dist * Math.cos(ang)) * 10) / 10,
        y: Math.round((50 + dist * Math.sin(ang)) * 10) / 10,
      });
    }
    const shuffledSlots = shuffle(slots);
    return syms.map((sym, idx) => ({
      sym,
      x: shuffledSlots[idx].x,
      y: shuffledSlots[idx].y,
      rot: Math.floor(Math.random() * 70 - 35),
      scale: Math.round((0.84 + Math.random() * 0.34) * 100) / 100,
    }));
  }

  const localEngine = {
    defaultSettings() {
      return { deck_size: 30, penalty_sec: 1.5 };
    },
    createState(players, settings) {
      const raw = shuffle(generateDobbleDeck(7));
      const limit = Math.min(raw.length, Math.max(players.length + 5, Number(settings.deck_size || 30)));
      const deck = raw.slice(0, limit);
      const player_cards = {};
      const scores = {};
      players.forEach((p) => {
        player_cards[p.id] = buildCardLayout(deck.pop());
        scores[p.id] = 0;
      });
      const center_card = buildCardLayout(deck.pop());
      return {
        players: players.map((p) => ({ id: p.id, name: p.name })),
        scores,
        player_cards,
        center_card,
        deck,
        cooldowns: {},
        penalty_sec: Number(settings.penalty_sec || 1.5),
        round_num: 1,
        last_claim: null,
        winner: null,
        settings: { ...settings },
      };
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        return { state: this.createState(state.players, state.settings), events: [] };
      }
      if (action.type !== "spot") throw new Error("Unknown action");
      if (state.winner !== null) throw new Error("Game is over");

      const now = Date.now();
      const until = state.cooldowns[playerId] || 0;
      if (now < until) {
        throw new Error(`Frozen for ${((until - now) / 1000).toFixed(1)}s!`);
      }

      const sym = Number(action.sym);
      const pSyms = new Set(state.player_cards[playerId].map((it) => it.sym));
      const cSyms = new Set(state.center_card.map((it) => it.sym));

      if (pSyms.has(sym) && cSyms.has(sym)) {
        const scores = { ...state.scores, [playerId]: (state.scores[playerId] || 0) + 1 };
        const player_cards = {
          ...state.player_cards,
          [playerId]: buildCardLayout(state.center_card.map((it) => it.sym)),
        };
        const deck = state.deck.slice();
        let center_card = state.center_card;
        let winner = null;
        const pname = state.players.find((p) => p.id === playerId)?.name || "Player";
        const events = [];

        if (deck.length > 0) {
          center_card = buildCardLayout(deck.pop());
        } else {
          const top = Math.max(...Object.values(scores));
          const winners = state.players.filter((p) => scores[p.id] === top).map((p) => p.name);
          winner = winners.join(", ");
          events.push({ type: "toast", message: `🏆 ${winner} wins Dobble!` });
        }

        return {
          state: {
            ...state,
            scores,
            player_cards,
            center_card,
            deck,
            cooldowns: {},
            round_num: state.round_num + 1,
            last_claim: { player_id: playerId, name: pname, sym },
            winner,
          },
          events,
        };
      }

      const cooldowns = { ...state.cooldowns, [playerId]: now + state.penalty_sec * 1000 };
      return {
        state: { ...state, cooldowns },
        events: [{ type: "toast", message: `❌ Miss! Frozen ${state.penalty_sec}s` }],
      };
    },
    getPublicView(state, viewerId) {
      return {
        game_id: "dobble",
        players: state.players,
        scores: state.scores,
        center_card: state.center_card,
        your_card: state.player_cards[viewerId] || null,
        player_cards: state.player_cards,
        cards_left: state.deck.length,
        round_num: state.round_num,
        last_claim: state.last_claim,
        winner: state.winner,
        cooldown_ms: Math.max(0, (state.cooldowns[viewerId] || 0) - Date.now()),
      };
    },
  };

  window.LocalEngines.dobble = localEngine;

  let lastDobbleRound = 0;

  function renderDisc(cardItems, { isCenter = false, ownerId = null, disabled = false, frozen = false, popIn = false, label = "" }) {
    const btns = (cardItems || [])
      .map((item) => {
        const [glyph, color] = SYMBOLS[item.sym] || ["?", "#0f172a"];
        const sizePx = Math.round(30 * (item.scale || 1));
        return `
          <button
            class="dobble-sym-btn"
            data-sym="${item.sym}"
            ${ownerId ? `data-owner="${esc(ownerId)}"` : ""}
            ${disabled ? "disabled" : ""}
            style="left:${item.x}%; top:${item.y}%; width:${sizePx + 12}px; height:${sizePx + 12}px;"
            title="Spot symbol"
          >
            <span style="
              display:inline-block;
              font-size:${sizePx}px;
              line-height:1;
              transform:rotate(${item.rot}deg);
              filter:drop-shadow(0 2px 2px rgba(0,0,0,0.18));
              color:${color};
            ">${glyph}</span>
          </button>
        `;
      })
      .join("");

    return `
      <div class="dobble-card-wrap">
        ${label ? `<div class="dobble-card-label">${esc(label)}</div>` : ""}
        <div class="dobble-disc ${isCenter ? "center-disc" : ""} ${frozen ? "frozen" : ""} ${popIn ? "pop-in" : ""}">
          ${btns}
        </div>
      </div>
    `;
  }

  window.GameUIs.dobble = {
    id: "dobble",
    name: "Dobble (Spot It!)",
    emoji: "⚡",
    minPlayers: 2,
    maxPlayers: 6,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Spot the <strong>one matching symbol</strong> between your card and the Center Card faster than anyone else to score the most cards.</p>
      <h4>How to Play</h4>
      <ol>
        <li>Every two cards share <strong>exactly 1 symbol</strong> (sizes and rotations vary!).</li>
        <li><strong>Pass &amp; Play (1 Screen):</strong> Everyone gathers around the same screen and taps the matching symbol inside <strong>their own player card</strong>.</li>
        <li><strong>LAN / Online (Phones):</strong> Each player sees the Center Card and their personal card on their own phone—tap the match on your card first!</li>
        <li>Wrong taps freeze you briefly (1–2.5s). Most cards claimed when the deck runs out wins!</li>
      </ol>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Deck Length</label>
          <select id="dobble-size" ${disabled}>
            <option value="20" ${Number(settings.deck_size) === 20 ? "selected" : ""}>Quick (20 cards)</option>
            <option value="30" ${Number(settings.deck_size) === 30 ? "selected" : ""}>Standard (30 cards)</option>
            <option value="57" ${Number(settings.deck_size) === 57 ? "selected" : ""}>Full Deck (57 cards)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Wrong Tap Penalty</label>
          <select id="dobble-pen" ${disabled}>
            <option value="1" ${Number(settings.penalty_sec) === 1 ? "selected" : ""}>1.0s Freeze</option>
            <option value="1.5" ${Number(settings.penalty_sec) === 1.5 ? "selected" : ""}>1.5s Freeze</option>
            <option value="2.5" ${Number(settings.penalty_sec) === 2.5 ? "selected" : ""}>2.5s Freeze</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#dobble-size").onchange = (e) => onChange({ deck_size: Number(e.target.value) });
      container.querySelector("#dobble-pen").onchange = (e) => onChange({ penalty_sec: Number(e.target.value) });
    },

    renderGame(root, view, ctx) {
      const roundChanged = view.round_num !== lastDobbleRound;
      if (view.winner) {
        window.PartyFX?.play("win");
      } else if (roundChanged && view.round_num > 1) {
        window.PartyFX?.play("match");
      } else if ((view.cooldown_ms || 0) > 0) {
        window.PartyFX?.play("error");
      }
      lastDobbleRound = view.round_num;

      const scoresHtml = view.players
        .map((p) => {
          const isYou = !ctx.isLocal && p.id === ctx.viewerId;
          return `<span class="score-pill">${esc(p.name)}${isYou ? " (You)" : ""}: <strong>${view.scores[p.id] || 0}</strong></span>`;
        })
        .join("");

      const statusLine = view.winner
        ? `🏆 Winner: ${view.winner}!`
        : `${view.cards_left} left${view.last_claim ? ` • ⚡ ${view.last_claim.name} (+1)` : " • Tap matching symbol"}`;

      let arenaHtml = "";
      if (ctx.isLocal) {
        // Shared-screen Pass & Play: Center card + every player's personal zone
        const playerZones = view.players
          .map((p) =>
            renderDisc(view.player_cards[p.id], {
              isCenter: false,
              ownerId: p.id,
              disabled: Boolean(view.winner),
              label: `${p.name} (${view.scores[p.id] || 0})`,
            })
          )
          .join("");
        arenaHtml = `
          <div class="dobble-arena">
            ${renderDisc(view.center_card, { isCenter: true, disabled: true, popIn: roundChanged, label: "CENTER PILE" })}
          </div>
          <div class="dobble-local-grid">
            ${playerZones}
          </div>
        `;
      } else {
        // Multi-device LAN/Online: Center Card + Your Card
        const isFrozen = (view.cooldown_ms || 0) > 0;
        const cardLabel = isFrozen
          ? `❄️ FROZEN (${(view.cooldown_ms / 1000).toFixed(1)}s)`
          : "YOUR CARD (TAP MATCH)";
        arenaHtml = `
          <div class="dobble-arena">
            ${renderDisc(view.center_card, { isCenter: true, disabled: true, popIn: roundChanged, label: "CENTER CARD" })}
            ${renderDisc(view.your_card, {
              isCenter: false,
              ownerId: ctx.viewerId,
              disabled: Boolean(view.winner),
              frozen: isFrozen,
              label: cardLabel,
            })}
          </div>
        `;
      }

      root.innerHTML = `
        <div class="game-header-bar">
          <div>
            <strong>${esc(statusLine)}</strong>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            ${view.winner && (ctx.isLocal || ctx.isHost) ? `<button id="dob-rematch" class="btn btn-primary btn-sm">Play Again</button>` : ""}
            ${ctx.isHost ? `<button id="dob-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>
        <div class="dobble-stage">
          <div class="dobble-scoreboard">${scoresHtml}</div>
          ${arenaHtml}
        </div>
      `;

      root.querySelectorAll(".dobble-sym-btn[data-owner]").forEach((btn) => {
        btn.onclick = () => {
          if (view.winner) return;
          const sym = Number(btn.dataset.sym);
          const ownerId = btn.dataset.owner;
          ctx.sendAction({ type: "spot", sym }, ownerId);
        };
      });

      const rematchBtn = root.querySelector("#dob-rematch");
      if (rematchBtn) rematchBtn.onclick = () => ctx.sendAction({ type: "rematch" });
      const lobbyBtn = root.querySelector("#dob-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
    },
  };
})();
