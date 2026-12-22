/**
 * Main App Controller for Party Arcade.
 */
(function () {
  const net = window.PartyNet;

  const els = {
    viewHub: document.getElementById("view-hub"),
    viewLobby: document.getElementById("view-lobby"),
    viewGame: document.getElementById("view-game"),
    gameRoot: document.getElementById("game-root"),
    modeBadge: document.getElementById("mode-badge"),
    roomBadge: document.getElementById("room-badge"),
    btnHome: document.getElementById("btn-home"),
    btnSound: document.getElementById("btn-sound"),
    btnQr: document.getElementById("btn-qr"),
    btnRules: document.getElementById("btn-rules"),
    btnLeave: document.getElementById("btn-leave"),
    multiConnectPanel: document.getElementById("multi-connect-panel"),
    inputPlayerName: document.getElementById("input-player-name"),
    inputServerUrl: document.getElementById("input-server-url"),
    onlineUrlWrap: document.getElementById("online-url-wrap"),
    inputRoomCode: document.getElementById("input-room-code"),
    btnJoinRoom: document.getElementById("btn-join-room"),
    lanHint: document.getElementById("lan-hint"),
    onlineHint: document.getElementById("online-hint"),
    lobbyLayout: document.querySelector(".lobby-layout"),
    lobbyGameEmoji: document.getElementById("lobby-game-emoji"),
    lobbyGameTitle: document.getElementById("lobby-game-title"),
    lobbyRoomBox: document.getElementById("lobby-room-box"),
    lobbyRoomCode: document.getElementById("lobby-room-code"),
    lobbyGameSwitcher: document.getElementById("lobby-game-switcher"),
    lobbySettings: document.getElementById("lobby-settings"),
    lobbyRulesContent: document.getElementById("lobby-rules-content"),
    lobbyPlayerCount: document.getElementById("lobby-player-count"),
    lobbyPlayersList: document.getElementById("lobby-players-list"),
    btnAddLocalPlayer: document.getElementById("btn-add-local-player"),
    btnStartGame: document.getElementById("btn-start-game"),
    lobbyWaitMsg: document.getElementById("lobby-wait-msg"),
    lobbyShareCard: document.getElementById("lobby-share-card"),
    qrSvgBox: document.getElementById("qr-svg-box"),
    shareUrlText: document.getElementById("share-url-text"),
    btnCopyUrl: document.getElementById("btn-copy-url"),
    privacyCurtain: document.getElementById("privacy-curtain"),
    privacyPlayerName: document.getElementById("privacy-player-name"),
    privacySubtitle: document.getElementById("privacy-subtitle"),
    btnPrivacyReveal: document.getElementById("btn-privacy-reveal"),
    infoModal: document.getElementById("info-modal"),
    infoModalTitle: document.getElementById("info-modal-title"),
    infoModalBody: document.getElementById("info-modal-body"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    toastContainer: document.getElementById("toast-container"),
  };

  let activeView = "hub"; // 'hub' | 'lobby' | 'game'
  let lastPrivacyKey = null;
  let privacyUnlockedKey = null;
  let cachedShareData = null;

  function showToast(msg, isError = false) {
    els.toastContainer.innerHTML = "";
    const div = document.createElement("div");
    div.className = "toast" + (isError ? " error" : "");
    div.textContent = msg;
    els.toastContainer.appendChild(div);
    setTimeout(() => {
      if (div.parentNode) div.remove();
    }, isError ? 3200 : 1800);
  }

  function openModal(title, html) {
    els.infoModalTitle.textContent = title;
    els.infoModalBody.innerHTML = html;
    els.infoModal.classList.remove("hidden");
  }

  function closeModal() {
    els.infoModal.classList.add("hidden");
  }

  window.PartyUI = {
    showToast,
    openModal,
    closeModal,
    escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },
    requirePrivacyCurtain(key, playerName, subtitle, onReveal) {
      if (privacyUnlockedKey === key) {
        els.privacyCurtain.classList.add("hidden");
        onReveal && onReveal();
        return false;
      }
      lastPrivacyKey = key;
      els.privacyPlayerName.textContent = playerName;
      els.privacySubtitle.textContent = subtitle || "Make sure nobody else is looking at the screen.";
      els.privacyCurtain.classList.remove("hidden");
      els.btnPrivacyReveal.onclick = () => {
        privacyUnlockedKey = key;
        els.privacyCurtain.classList.add("hidden");
        onReveal && onReveal();
        render();
      };
      return true;
    },
    resetPrivacy() {
      privacyUnlockedKey = null;
      lastPrivacyKey = null;
      els.privacyCurtain.classList.add("hidden");
    },
  };

  function setMode(mode) {
    net.mode = mode;
    document.querySelectorAll(".mode-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
    const isMulti = mode !== "pass_and_play";
    els.multiConnectPanel.classList.toggle("hidden", !isMulti);
    els.onlineUrlWrap.classList.toggle("hidden", mode !== "online");
    els.lanHint.classList.toggle("hidden", mode !== "lan");
    els.onlineHint.classList.toggle("hidden", mode !== "online");
    updateTopbar();
  }

  function updateTopbar() {
    const modeLabels = {
      pass_and_play: "📱 Pass & Play",
      lan: "📶 Offline LAN",
      online: "🌐 Online",
    };
    els.modeBadge.textContent = modeLabels[net.mode] || "";
    els.modeBadge.classList.toggle("hidden", activeView === "hub");

    const hasRoom = net.mode !== "pass_and_play" && net.room && net.room.code;
    els.roomBadge.textContent = hasRoom ? `ROOM ${net.room.code}` : "";
    els.roomBadge.classList.toggle("hidden", !hasRoom);
    els.btnQr.classList.toggle("hidden", !hasRoom);
    els.btnLeave.classList.toggle("hidden", activeView === "hub");
    els.btnRules.classList.toggle("hidden", activeView === "hub");
  }

  async function refreshShareInfo(roomCode) {
    if (net.mode === "pass_and_play" || !roomCode) return;
    try {
      const base = net.buildHttpBase(net.mode === "online" ? net.serverUrl : "");
      const portParam = location.port ? `&port=${encodeURIComponent(location.port)}` : "";
      const res = await fetch(`${base}/api/info?room=${encodeURIComponent(roomCode)}${portParam}`);
      if (!res.ok) return;
      const data = await res.json();
      let shareUrl = data.lan_url;
      if (net.mode === "online") {
        const origin = net.serverUrl ? net.buildHttpBase(net.serverUrl) : location.origin;
        shareUrl = `${origin}?room=${encodeURIComponent(roomCode)}`;
      }
      cachedShareData = { url: shareUrl, qrSvg: data.qr_svg };
      els.qrSvgBox.innerHTML = data.qr_svg;
      els.shareUrlText.textContent = shareUrl;
    } catch (_) {
      const origin = location.origin;
      const fallbackUrl = `${origin}?room=${encodeURIComponent(roomCode)}`;
      els.shareUrlText.textContent = fallbackUrl;
      els.qrSvgBox.innerHTML = "<p class='hint-text'>QR unavailable</p>";
    }
  }

  function renderLobby() {
    const isLocal = net.mode === "pass_and_play";
    const gameId = isLocal ? net.localGameId : net.room.game_id;
    const settings = isLocal ? net.localSettings : net.room.settings;
    const players = isLocal ? net.localPlayers : net.room.players;
    const isHost = isLocal || (net.you && net.room && net.you.id === net.room.host_id);
    const ui = window.GameUIs[gameId];

    els.lobbyGameEmoji.textContent = ui ? ui.emoji : "🎲";
    els.lobbyGameTitle.textContent = ui ? ui.name : gameId;

    if (isLocal) {
      els.lobbyRoomBox.classList.add("hidden");
      els.lobbyShareCard.classList.add("hidden");
      els.lobbyLayout.classList.add("single-col");
      els.lobbyGameSwitcher.classList.remove("hidden");
    } else {
      els.lobbyRoomBox.classList.remove("hidden");
      els.lobbyRoomCode.textContent = net.room.code;
      els.lobbyShareCard.classList.remove("hidden");
      els.lobbyLayout.classList.remove("single-col");
      els.lobbyGameSwitcher.classList.toggle("hidden", !isHost);
      refreshShareInfo(net.room.code);
    }

    document.querySelectorAll("[data-switch-game]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.switchGame === gameId);
    });

    // Settings & Inline Rules
    els.lobbySettings.innerHTML = "";
    if (ui && ui.renderSettings) {
      ui.renderSettings(els.lobbySettings, settings, isHost, net.mode, (patch) => {
        net.updateSettings(patch);
      });
    }
    if (els.lobbyRulesContent) {
      els.lobbyRulesContent.innerHTML = ui && ui.rulesHtml ? ui.rulesHtml : "";
    }

    // Players
    els.lobbyPlayerCount.textContent = String(players.length);
    els.lobbyPlayersList.innerHTML = "";
    const minP = ui ? ui.minPlayers : 2;
    const maxP = ui ? ui.maxPlayers : 8;
    els.btnAddLocalPlayer.classList.toggle("hidden", !isLocal || players.length >= maxP);

    players.forEach((p, idx) => {
      const li = document.createElement("li");
      li.className = "player-row";
      if (isLocal) {
        const input = document.createElement("input");
        input.type = "text";
        input.maxLength = 20;
        input.value = p.name;
        input.onchange = () => {
          p.name = input.value.trim() || `Player ${idx + 1}`;
        };
        const right = document.createElement("div");
        right.className = "player-meta";
        const tag = document.createElement("span");
        tag.className = "badge badge-muted";
        tag.textContent = `P${idx + 1}`;
        right.appendChild(tag);
        if (players.length > minP) {
          const rm = document.createElement("button");
          rm.className = "btn btn-danger-ghost btn-sm";
          rm.textContent = "Remove";
          rm.onclick = () => {
            net.localPlayers.splice(idx, 1);
            render();
          };
          right.appendChild(rm);
        }
        li.appendChild(input);
        li.appendChild(right);
      } else {
        const left = document.createElement("div");
        left.className = "player-meta";
        const dot = document.createElement("span");
        dot.className = "status-dot" + (p.connected ? "" : " offline");
        const nameEl = document.createElement("strong");
        nameEl.textContent = p.name + (net.you && p.id === net.you.id ? " (You)" : "");
        left.appendChild(dot);
        left.appendChild(nameEl);

        const right = document.createElement("div");
        right.className = "player-meta";
        if (p.is_host) {
          const hostBadge = document.createElement("span");
          hostBadge.className = "badge badge-accent";
          hostBadge.textContent = "HOST";
          right.appendChild(hostBadge);
        }
        li.appendChild(left);
        li.appendChild(right);
      }
      els.lobbyPlayersList.appendChild(li);
    });

    els.btnStartGame.classList.toggle("hidden", !isHost);
    els.lobbyWaitMsg.classList.toggle("hidden", isHost);
    els.btnStartGame.disabled = players.length < minP;
  }

  function renderGame() {
    const isLocal = net.mode === "pass_and_play";
    const gameId = isLocal ? net.localGameId : net.room.game_id;
    const engine = isLocal ? window.LocalEngines[gameId] : null;
    const view = isLocal ? engine.getPublicView(net.localState, net.getLocalViewerId()) : net.gameView;
    const ui = window.GameUIs[gameId];
    const isHost = isLocal || (net.you && net.room && net.you.id === net.room.host_id);

    if (!ui || !view) {
      els.gameRoot.innerHTML = "<div class='card'>Loading game...</div>";
      return;
    }
    ui.renderGame(els.gameRoot, view, {
      mode: net.mode,
      isLocal,
      isHost,
      viewerId: isLocal ? net.getLocalViewerId() : net.you?.id,
      sendAction: (action, actorOverride) => net.sendAction(action, actorOverride),
      restartGame: () => net.startGame(),
      backToLobby: () => net.backToLobby(),
    });
  }

  function render() {
    const isLocal = net.mode === "pass_and_play";
    const inRoom = isLocal ? activeView !== "hub" : Boolean(net.room);
    const inGame = isLocal ? Boolean(net.localState) : Boolean(net.room && net.room.in_game && net.gameView);

    if (!inRoom) {
      activeView = "hub";
    } else if (inGame) {
      activeView = "game";
    } else {
      activeView = "lobby";
      window.PartyUI.resetPrivacy();
    }

    els.viewHub.classList.toggle("hidden", activeView !== "hub");
    els.viewLobby.classList.toggle("hidden", activeView !== "lobby");
    els.viewGame.classList.toggle("hidden", activeView !== "game");
    updateTopbar();

    if (activeView === "lobby") renderLobby();
    if (activeView === "game") renderGame();
  }

  function syncSoundBtn() {
    if (!els.btnSound || !window.PartyFX) return;
    const muted = window.PartyFX.isMuted();
    els.btnSound.textContent = muted ? "🔇" : "🔊";
    els.btnSound.title = muted ? "Sound Muted (Tap to Enable)" : "Sound On (Tap to Mute)";
  }
  syncSoundBtn();
  if (els.btnSound) {
    els.btnSound.onclick = () => {
      window.PartyFX.toggleMute();
      syncSoundBtn();
    };
  }

  // Event Wiring
  document.querySelectorAll(".mode-tab").forEach((btn) => {
    btn.onclick = () => {
      if (activeView !== "hub") {
        net.leaveRoom();
      }
      setMode(btn.dataset.mode);
    };
  });

  document.querySelectorAll(".select-game-btn").forEach((btn) => {
    btn.onclick = () => {
      const gameId = btn.dataset.game;
      if (net.mode === "pass_and_play") {
        net.localPlayers = [];
        net.selectGame(gameId);
        activeView = "lobby";
        render();
      } else {
        const name = els.inputPlayerName.value.trim() || "Host";
        net.serverUrl = els.inputServerUrl.value.trim();
        net.createRoom(name, gameId);
      }
    };
  });

  els.btnJoinRoom.onclick = () => {
    const code = els.inputRoomCode.value.trim().toUpperCase();
    if (!code) {
      showToast("Enter a 4-letter room code first", true);
      return;
    }
    const name = els.inputPlayerName.value.trim() || "Player";
    net.serverUrl = els.inputServerUrl.value.trim();
    net.joinRoom(code, name);
  };

  document.querySelectorAll("[data-switch-game]").forEach((btn) => {
    btn.onclick = () => net.selectGame(btn.dataset.switchGame);
  });

  els.btnAddLocalPlayer.onclick = () => {
    const ui = window.GameUIs[net.localGameId];
    const maxP = ui ? ui.maxPlayers : 8;
    if (net.localPlayers.length < maxP) {
      const idx = net.localPlayers.length + 1;
      net.localPlayers.push({ id: `local_${idx}`, name: `Player ${idx}` });
      render();
    }
  };

  els.btnStartGame.onclick = () => net.startGame();

  els.btnLeave.onclick = () => {
    window.PartyUI.resetPrivacy();
    activeView = "hub";
    net.leaveRoom();
    render();
  };

  els.btnHome.onclick = () => {
    if (activeView !== "hub") {
      els.btnLeave.click();
    }
  };

  document.querySelectorAll(".how-to-play-btn").forEach((btn) => {
    btn.onclick = () => {
      const ui = window.GameUIs[btn.dataset.rulesGame];
      if (ui && ui.rulesHtml) {
        openModal(`${ui.emoji} ${ui.name} — How to Play`, `<div class="rules-guide">${ui.rulesHtml}</div>`);
      }
    };
  });

  els.btnRules.onclick = () => {
    const gameId = net.mode === "pass_and_play" ? net.localGameId : net.room?.game_id;
    const ui = window.GameUIs[gameId];
    if (ui && ui.rulesHtml) {
      openModal(`${ui.emoji} ${ui.name} — How to Play`, `<div class="rules-guide">${ui.rulesHtml}</div>`);
    }
  };

  els.btnQr.onclick = () => {
    if (!net.room) return;
    const url = cachedShareData?.url || `${location.origin}?room=${net.room.code}`;
    const qrHtml = cachedShareData?.qrSvg
      ? `<div class="qr-box">${cachedShareData.qrSvg}</div>`
      : "";
    openModal(
      `Share Room ${net.room.code}`,
      `<p class="hint-text">Other devices on the same Wi-Fi (or online) can scan or open:</p>
       ${qrHtml}
       <div class="share-url-box"><code>${window.PartyUI.escapeHtml(url)}</code></div>`
    );
  };

  els.btnCopyUrl.onclick = async () => {
    const text = els.shareUrlText.textContent;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Invite URL copied!");
    } catch (_) {
      showToast("Copy failed — select the URL manually", true);
    }
  };

  els.btnCloseModal.onclick = closeModal;
  els.infoModal.onclick = (e) => {
    if (e.target === els.infoModal) closeModal();
  };

  net.onUpdate = (info) => {
    if (info && info.left) {
      activeView = "hub";
    }
    render();
  };
  net.onError = (msg) => showToast(msg, true);
  net.onEvents = (events) => {
    events.forEach((ev) => {
      if (ev.type === "toast" && ev.message) showToast(ev.message);
    });
  };

  // Init saved name & check ?room=XXXX in URL (from QR scan)
  els.inputPlayerName.value = net.getSavedName();
  const params = new URLSearchParams(location.search);
  const urlRoom = params.get("room");
  if (urlRoom) {
    setMode("lan");
    els.inputRoomCode.value = urlRoom.toUpperCase();
  } else {
    setMode("pass_and_play");
  }
  render();
})();
