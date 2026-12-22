/**
 * Mafia — Moderator-Free Social Deduction Local Engine + UI
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  function assignRoles(n, settings) {
    const cfg = settings.mafia_count || "auto";
    let mafiaN = cfg === "auto"
      ? (n <= 5 ? 1 : n <= 8 ? 2 : 3)
      : Math.max(1, Math.min(Math.floor(n / 2) - 1 || 1, Number(cfg)));
    const roles = Array(mafiaN).fill("mafia");
    if (settings.enable_detective !== false && roles.length < n) roles.push("detective");
    if (settings.enable_doctor !== false && roles.length < n) roles.push("doctor");
    while (roles.length < n) roles.push("villager");
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    return roles;
  }

  function checkWinner(players) {
    const aliveMafia = players.filter((p) => p.alive && p.role === "mafia").length;
    const aliveTown = players.filter((p) => p.alive && p.role !== "mafia").length;
    if (aliveMafia === 0) return "town";
    if (aliveMafia >= aliveTown) return "mafia";
    return null;
  }

  const localEngine = {
    defaultSettings() {
      return {
        mafia_count: "auto",
        enable_doctor: true,
        enable_detective: true,
        reveal_role_on_death: true,
      };
    },
    createState(players, settings) {
      if (players.length < 4) throw new Error("Mafia requires at least 4 players");
      const roles = assignRoles(players.length, settings);
      const roster = players.map((p, idx) => ({
        id: p.id,
        name: p.name,
        role: roles[idx],
        alive: true,
      }));
      return {
        players: roster,
        phase: "night",
        round_num: 1,
        night_actions: {},
        day_votes: {},
        detective_reports: {},
        log: ["🌙 Night 1 begins. Pass the device so everyone secretly takes their night turn."],
        winner: null,
        reveal_role_on_death: settings.reveal_role_on_death !== false,
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      const alive = state.players.filter((p) => p.alive);
      if (state.phase === "night") {
        const next = alive.find((p) => !(p.id in state.night_actions));
        return next ? next.id : alive[0]?.id;
      }
      if (state.phase === "day") {
        const next = alive.find((p) => !(p.id in state.day_votes));
        return next ? next.id : alive[0]?.id;
      }
      return state.players[0]?.id;
    },
    applyAction(state, playerId, action) {
      if (action.type === "rematch") {
        return { state: this.createState(state.players, state.settings), events: [] };
      }
      if (state.phase === "ended") throw new Error("Game is over");
      const actor = state.players.find((p) => p.id === playerId);
      if (!actor || !actor.alive) throw new Error("Only alive players can act");

      if (state.phase === "night" && action.type === "night_action") {
        if (playerId in state.night_actions) throw new Error("Already acted tonight");
        const detective_reports = { ...state.detective_reports };
        let targetId = action.target_id || null;

        if (["mafia", "doctor", "detective"].includes(actor.role)) {
          const target = state.players.find((p) => p.id === targetId && p.alive);
          if (!target) throw new Error("Pick an alive target");
          if (actor.role === "mafia" && target.role === "mafia") throw new Error("Cannot target fellow Mafia");
          if (actor.role === "detective") {
            if (target.id === actor.id) throw new Error("Cannot investigate yourself");
            const res = target.role === "mafia" ? "Mafia" : "Innocent";
            detective_reports[playerId] = [
              ...(detective_reports[playerId] || []),
              { round: state.round_num, target_id: target.id, target_name: target.name, result: res },
            ];
          }
        } else {
          targetId = null;
        }

        const night_actions = { ...state.night_actions, [playerId]: { target_id: targetId } };
        let next = { ...state, night_actions, detective_reports };
        const alive = next.players.filter((p) => p.alive);
        const events = [];

        if (alive.every((p) => p.id in night_actions)) {
          const players = next.players.map((p) => ({ ...p }));
          const log = next.log.slice();
          const mafiaTargets = [];
          let doctorSave = null;
          players.forEach((p) => {
            if (!p.alive) return;
            const t = night_actions[p.id]?.target_id;
            if (p.role === "mafia" && t) mafiaTargets.push(t);
            if (p.role === "doctor" && t) doctorSave = t;
          });

          let victimId = null;
          if (mafiaTargets.length) {
            const counts = {};
            mafiaTargets.forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
            const maxC = Math.max(...Object.values(counts));
            const top = Object.keys(counts).filter((id) => counts[id] === maxC);
            victimId = top[Math.floor(Math.random() * top.length)];
          }

          if (victimId && victimId === doctorSave) {
            log.push(`☀️ Day ${next.round_num}: Nobody died last night — someone was saved!`);
          } else if (victimId) {
            const v = players.find((p) => p.id === victimId);
            if (v) {
              v.alive = false;
              const rTxt = next.reveal_role_on_death ? ` (${v.role})` : "";
              log.push(`☀️ Day ${next.round_num}: ${v.name}${rTxt} was eliminated in the night.`);
            }
          } else {
            log.push(`☀️ Day ${next.round_num}: A quiet night — nobody died.`);
          }

          const winner = checkWinner(players);
          if (winner) {
            log.push(winner === "town" ? "🏆 Town wins!" : "🕵️ Mafia wins!");
            next = { ...next, players, phase: "ended", winner, night_actions: {}, log };
          } else {
            next = { ...next, players, phase: "day", night_actions: {}, day_votes: {}, log };
          }
          events.push({ type: "toast", message: log[log.length - 1] });
        }
        return { state: next, events };
      }

      if (state.phase === "day" && action.type === "day_vote") {
        if (playerId in state.day_votes) throw new Error("Already voted");
        const targetId = action.target_id || "skip";
        if (targetId !== "skip") {
          const t = state.players.find((p) => p.id === targetId && p.alive);
          if (!t) throw new Error("Invalid vote target");
        }

        const day_votes = { ...state.day_votes, [playerId]: targetId };
        let next = { ...state, day_votes };
        const alive = next.players.filter((p) => p.alive);
        const events = [];

        if (alive.every((p) => p.id in day_votes)) {
          const players = next.players.map((p) => ({ ...p }));
          const log = next.log.slice();
          const counts = {};
          let skipVotes = 0;
          Object.values(day_votes).forEach((v) => {
            if (v === "skip") skipVotes++;
            else counts[v] = (counts[v] || 0) + 1;
          });
          let eliminated = null;
          const entries = Object.entries(counts);
          if (entries.length) {
            const maxV = Math.max(...entries.map(([, c]) => c));
            const leaders = entries.filter(([, c]) => c === maxV).map(([id]) => id);
            if (leaders.length === 1 && maxV > skipVotes) {
              eliminated = players.find((p) => p.id === leaders[0]);
            }
          }
          if (eliminated) {
            eliminated.alive = false;
            const rTxt = next.reveal_role_on_death ? ` (${eliminated.role})` : "";
            log.push(`⚖️ Town voted out ${eliminated.name}${rTxt}.`);
          } else {
            log.push("⚖️ No consensus — nobody was voted out today.");
          }

          const winner = checkWinner(players);
          if (winner) {
            log.push(winner === "town" ? "🏆 Town wins!" : "🕵️ Mafia wins!");
            next = { ...next, players, phase: "ended", winner, day_votes: {}, log };
          } else {
            const nextRound = next.round_num + 1;
            log.push(`🌙 Night ${nextRound} begins.`);
            next = { ...next, players, phase: "night", round_num: nextRound, night_actions: {}, day_votes: {}, log };
          }
          events.push({ type: "toast", message: log[log.length - 1] });
        }
        return { state: next, events };
      }

      throw new Error("Invalid Mafia action");
    },
    getPublicView(state, viewerId) {
      const viewer = state.players.find((p) => p.id === viewerId);
      const isEnded = state.phase === "ended";
      const aliveCount = state.players.filter((p) => p.alive).length;
      return {
        game_id: "mafia",
        phase: state.phase,
        round_num: state.round_num,
        players: state.players.map((p) => ({
          id: p.id,
          name: p.name,
          alive: p.alive,
          role: isEnded || (!p.alive && state.reveal_role_on_death) || p.id === viewerId ? p.role : null,
          has_acted: state.phase === "night" ? p.id in state.night_actions : p.id in state.day_votes,
        })),
        your_role: viewer ? viewer.role : null,
        your_alive: viewer ? viewer.alive : false,
        mafia_allies: viewer && viewer.role === "mafia"
          ? state.players.filter((p) => p.role === "mafia" && p.id !== viewerId).map((p) => p.name)
          : [],
        detective_reports: viewer && viewer.role === "detective" ? (state.detective_reports[viewerId] || []) : [],
        acted_count: state.phase === "night" ? Object.keys(state.night_actions).length : Object.keys(state.day_votes).length,
        alive_count: aliveCount,
        your_acted: state.phase === "night" ? viewerId in state.night_actions : viewerId in state.day_votes,
        log: state.log,
        winner: state.winner,
      };
    },
  };

  window.LocalEngines.mafia = localEngine;

  const ROLE_INFO = {
    mafia: { icon: "🔪", title: "Mafia", desc: "Eliminate Town players each night without getting voted out." },
    detective: { icon: "🔍", title: "Detective", desc: "Investigate one player each night to learn if they are Mafia or Innocent." },
    doctor: { icon: "🩺", title: "Doctor", desc: "Protect one player each night from being eliminated by the Mafia." },
    villager: { icon: "🏡", title: "Villager", desc: "Discuss during the Day and vote out the Mafia!" },
  };

  let selectedTargetId = null;

  window.GameUIs.mafia = {
    id: "mafia",
    name: "Mafia",
    emoji: "🕵️",
    minPlayers: 4,
    maxPlayers: 12,
    rulesHtml: `
      <h4>Goal</h4>
      <p><strong>Town</strong> must identify and vote out all Mafia members. <strong>Mafia</strong> wins when they equal or outnumber the remaining Town players.</p>
      <h4>How to Play (No Moderator Needed!)</h4>
      <ol>
        <li><strong>Night Phase:</strong> Every alive player takes a private turn (behind a privacy curtain in Pass &amp; Play, or on their own phone in LAN/Online):
          <ul>
            <li>🔪 <strong>Mafia:</strong> Pick a player to eliminate.</li>
            <li>🩺 <strong>Doctor:</strong> Pick a player to save from elimination.</li>
            <li>🔍 <strong>Detective:</strong> Investigate someone to learn if they are Mafia or Innocent.</li>
            <li>🏡 <strong>Villager:</strong> Tap Continue so nobody can tell who has a special role!</li>
          </ul>
        </li>
        <li><strong>Day Phase:</strong> See who survived the night, debate face-to-face or in voice chat, and cast a secret vote to eliminate a suspect (or Skip).</li>
      </ol>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Mafia Count</label>
          <select id="maf-count" ${disabled}>
            <option value="auto" ${settings.mafia_count === "auto" ? "selected" : ""}>Auto (Balanced)</option>
            <option value="1" ${String(settings.mafia_count) === "1" ? "selected" : ""}>1 Mafia</option>
            <option value="2" ${String(settings.mafia_count) === "2" ? "selected" : ""}>2 Mafia</option>
            <option value="3" ${String(settings.mafia_count) === "3" ? "selected" : ""}>3 Mafia</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Special Roles</label>
          <select id="maf-roles" ${disabled}>
            <option value="both" ${settings.enable_doctor && settings.enable_detective ? "selected" : ""}>Doctor + Detective</option>
            <option value="doc" ${settings.enable_doctor && !settings.enable_detective ? "selected" : ""}>Doctor Only</option>
            <option value="det" ${!settings.enable_doctor && settings.enable_detective ? "selected" : ""}>Detective Only</option>
            <option value="none" ${!settings.enable_doctor && !settings.enable_detective ? "selected" : ""}>Basic (Villagers vs Mafia)</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#maf-count").onchange = (e) => onChange({ mafia_count: e.target.value });
      container.querySelector("#maf-roles").onchange = (e) => {
        const v = e.target.value;
        onChange({
          enable_doctor: v === "both" || v === "doc",
          enable_detective: v === "both" || v === "det",
        });
      };
    },

    renderGame(root, view, ctx) {
      const viewer = view.players.find((p) => p.id === ctx.viewerId) || view.players[0];

      if (ctx.isLocal && view.phase !== "ended") {
        const pKey = `maf_${view.phase}_${view.round_num}_${ctx.viewerId}_${view.acted_count}`;
        const blocked = window.PartyUI.requirePrivacyCurtain(
          pKey,
          viewer.name,
          view.phase === "night"
            ? "Tap Reveal to view your secret role and take your Night turn."
            : "Tap Reveal to cast your secret Day vote."
        );
        if (blocked) {
          root.innerHTML = "";
          return;
        }
      }

      const roleMeta = ROLE_INFO[view.your_role] || ROLE_INFO.villager;
      const phaseTitle =
        view.phase === "ended"
          ? view.winner === "town"
            ? "🏆 Town Wins!"
            : "🕵️ Mafia Wins!"
          : view.phase === "night"
          ? `🌙 Night ${view.round_num}`
          : `☀️ Day ${view.round_num} — Discussion & Vote`;

      const canAct = view.phase !== "ended" && view.your_alive && !view.your_acted;
      const needsTarget =
        canAct && (view.phase === "day" || ["mafia", "doctor", "detective"].includes(view.your_role));

      if (!canAct) selectedTargetId = null;

      const latestReport = view.detective_reports && view.detective_reports.length
        ? view.detective_reports[view.detective_reports.length - 1]
        : null;

      const playerCardsHtml = view.players
        .map((p) => {
          const isMe = p.id === ctx.viewerId;
          const isSelectable =
            needsTarget &&
            p.alive &&
            !(view.phase === "night" && view.your_role === "detective" && isMe) &&
            !(view.phase === "night" && view.your_role === "mafia" && p.role === "mafia");

          const cls = [
            "mafia-player-tile",
            !p.alive ? "dead" : "",
            selectedTargetId === p.id ? "selected" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <div class="${cls}" ${isSelectable ? `data-target="${esc(p.id)}" style="cursor:pointer;"` : ""}>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${esc(p.name)}${isMe ? " (You)" : ""}</strong>
                <span>${p.alive ? (p.has_acted ? "✅" : "⏳") : "💀"}</span>
              </div>
              <div class="hint-text" style="margin:0;">
                ${p.role ? `${ROLE_INFO[p.role]?.icon || ""} ${p.role.toUpperCase()}` : p.alive ? "Alive" : "Eliminated"}
              </div>
            </div>
          `;
        })
        .join("");

      let actionPanelHtml = "";
      if (view.phase === "ended") {
        actionPanelHtml = `<p><strong>Game Over!</strong> All roles are now revealed.</p>`;
      } else if (!view.your_alive) {
        actionPanelHtml = `<p class="hint-text">💀 You have been eliminated. Watch the rest of the round unfold!</p>`;
      } else if (view.your_acted) {
        actionPanelHtml = `<p class="hint-text">✅ Action submitted (${view.acted_count}/${view.alive_count} alive players ready).</p>`;
      } else if (view.phase === "night") {
        if (view.your_role === "villager") {
          actionPanelHtml = `
            <p class="hint-text">You are a Villager. Tap below to finish your Night turn.</p>
            <button id="maf-submit" class="btn btn-primary">Sleep / Continue</button>
          `;
        } else {
          const prompt =
            view.your_role === "mafia"
              ? "Select a player to eliminate tonight:"
              : view.your_role === "doctor"
              ? "Select a player to protect tonight:"
              : "Select a player to investigate tonight:";
          actionPanelHtml = `
            <p class="hint-text">${prompt}</p>
            <button id="maf-submit" class="btn btn-primary" ${!selectedTargetId ? "disabled" : ""}>Confirm Night Choice</button>
          `;
        }
      } else {
        actionPanelHtml = `
          <p class="hint-text">Discuss who seems suspicious, then select a player to vote out (or skip):</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button id="maf-submit" class="btn btn-danger" ${!selectedTargetId ? "disabled" : ""}>Vote Selected</button>
            <button id="maf-skip" class="btn btn-secondary">Skip Vote</button>
          </div>
        `;
      }

      root.innerHTML = `
        <div class="game-header-bar">
          <div>
            <strong>${esc(phaseTitle)}</strong>
            <span class="hint-text" style="margin-left:10px;">Progress: ${view.acted_count}/${view.alive_count}</span>
          </div>
          <div style="display:flex; gap:8px;">
            ${view.phase === "ended" && (ctx.isLocal || ctx.isHost) ? `<button id="maf-rematch" class="btn btn-primary btn-sm">Play Again</button>` : ""}
            ${ctx.isHost ? `<button id="maf-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="mafia-layout">
          <section class="card">
            <div class="role-banner role-${esc(view.your_role || "villager")}">
              <div style="display:flex; align-items:center; gap:10px;">
                <span style="font-size:1.7rem;">${roleMeta.icon}</span>
                <div>
                  <strong>Your Secret Role: ${esc(roleMeta.title)}</strong>
                  <div class="hint-text" style="margin:2px 0 0;">${esc(roleMeta.desc)}</div>
                </div>
              </div>
              ${view.mafia_allies && view.mafia_allies.length
                ? `<div class="hint-text" style="margin-top:8px;">🤝 Fellow Mafia: <strong>${esc(view.mafia_allies.join(", "))}</strong></div>`
                : ""}
              ${latestReport
                ? `<div class="hint-text" style="margin-top:8px;">🔍 Detective Intel (Night ${latestReport.round}): <strong>${esc(latestReport.target_name)}</strong> is <strong>${esc(latestReport.result)}</strong></div>`
                : ""}
            </div>

            <div style="margin-bottom:14px;">${actionPanelHtml}</div>

            <h3 style="margin:0 0 10px;">Players</h3>
            <div class="mafia-players-grid">${playerCardsHtml}</div>
          </section>

          <aside class="card">
            <h3 style="margin-top:0;">Town Chronicle</h3>
            <div class="log-feed">
              ${view.log.slice().reverse().map((line) => `<div class="log-entry">${esc(line)}</div>`).join("")}
            </div>
          </aside>
        </div>
      `;

      root.querySelectorAll("[data-target]").forEach((tile) => {
        tile.onclick = () => {
          selectedTargetId = selectedTargetId === tile.dataset.target ? null : tile.dataset.target;
          this.renderGame(root, view, ctx);
        };
      });

      const submitBtn = root.querySelector("#maf-submit");
      if (submitBtn) {
        submitBtn.onclick = () => {
          const t = selectedTargetId;
          selectedTargetId = null;
          if (view.phase === "night") {
            ctx.sendAction({ type: "night_action", target_id: t });
          } else {
            ctx.sendAction({ type: "day_vote", target_id: t });
          }
        };
      }

      const skipBtn = root.querySelector("#maf-skip");
      if (skipBtn) {
        skipBtn.onclick = () => {
          selectedTargetId = null;
          ctx.sendAction({ type: "day_vote", target_id: "skip" });
        };
      }

      const rematchBtn = root.querySelector("#maf-rematch");
      if (rematchBtn) rematchBtn.onclick = () => ctx.sendAction({ type: "rematch" });
      const lobbyBtn = root.querySelector("#maf-lobby");
      if (lobbyBtn) lobbyBtn.onclick = () => ctx.backToLobby();
    },
  };
})();
