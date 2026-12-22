/**
 * Transport & Session Manager for Party Arcade.
 * Supports:
 *   - pass_and_play (100% client-side offline)
 *   - lan (WebSocket to local server + QR/IP sharing)
 *   - online (WebSocket to hosted server or custom URL)
 */
(function () {
  const STORAGE_KEY = "party_arcade_player_id";
  const NAME_KEY = "party_arcade_player_name";

  function getOrCreatePlayerId() {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = "p_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  }

  window.LocalEngines = window.LocalEngines || {};
  window.GameUIs = window.GameUIs || {};

  const net = {
    mode: "pass_and_play", // 'pass_and_play' | 'lan' | 'online'
    playerId: getOrCreatePlayerId(),
    ws: null,
    serverUrl: "",
    room: null, // { code, host_id, game_id, settings, players, in_game }
    you: null,  // { id, name }
    gameView: null,
    localState: null,
    localPlayers: [],
    localGameId: "connect4",
    localSettings: {},
    onUpdate: null,
    onError: null,
    onEvents: null,

    getSavedName() {
      return localStorage.getItem(NAME_KEY) || "";
    },

    saveName(name) {
      if (name && name.trim()) {
        localStorage.setItem(NAME_KEY, name.trim().slice(0, 20));
      }
    },

    buildWsUrl(customHttpOrWsUrl) {
      const raw = (customHttpOrWsUrl || "").trim();
      if (!raw) {
        const proto = location.protocol === "https:" ? "wss:" : "ws:";
        return `${proto}//${location.host}/ws`;
      }
      if (raw.startsWith("ws://") || raw.startsWith("wss://")) {
        return raw.endsWith("/ws") ? raw : `${raw.replace(/\/$/, "")}/ws`;
      }
      const normalized = raw.startsWith("http") ? raw : `https://${raw}`;
      const u = new URL(normalized);
      const wsProto = u.protocol === "https:" ? "wss:" : "ws:";
      return `${wsProto}//${u.host}/ws`;
    },

    buildHttpBase(customUrl) {
      const raw = (customUrl || "").trim();
      if (!raw) return location.origin;
      if (raw.startsWith("ws://")) return "http://" + raw.slice(5).replace(/\/ws$/, "");
      if (raw.startsWith("wss://")) return "https://" + raw.slice(6).replace(/\/ws$/, "");
      return raw.replace(/\/$/, "");
    },

    disconnectWs() {
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
        this.ws = null;
      }
      this.room = null;
      this.gameView = null;
    },

    connectAndSend(payload) {
      const wsUrl = this.buildWsUrl(this.mode === "online" ? this.serverUrl : "");
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(payload));
        return;
      }
      this.disconnectWs();
      let opened = false;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        opened = true;
        ws.send(JSON.stringify(payload));
      };

      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch (_) { return; }
        if (msg.type === "error") {
          this.onError && this.onError(msg.message || "Unknown server error");
          return;
        }
        if (msg.type === "left_room") {
          this.room = null;
          this.gameView = null;
          this.onUpdate && this.onUpdate({ left: true });
          return;
        }
        if (msg.type === "room_state") {
          this.room = msg.room;
          this.you = msg.you;
          this.gameView = msg.game;
          if (msg.events && msg.events.length && this.onEvents) {
            this.onEvents(msg.events);
          }
          this.onUpdate && this.onUpdate({ room: this.room, game: this.gameView, you: this.you });
        }
      };

      ws.onerror = () => {
        if (!opened) {
          this.onError && this.onError("Could not connect to multiplayer server. Is start.sh / server.py running?");
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
      };
    },

    createRoom(name, gameId) {
      this.saveName(name);
      this.connectAndSend({
        type: "create_room",
        name: name || "Host",
        game_id: gameId,
        player_id: this.playerId,
      });
    },

    joinRoom(code, name) {
      this.saveName(name);
      this.connectAndSend({
        type: "join_room",
        code: (code || "").trim().toUpperCase(),
        name: name || "Player",
        player_id: this.playerId,
      });
    },

    leaveRoom() {
      if (this.mode === "pass_and_play") {
        this.localState = null;
        this.onUpdate && this.onUpdate({ left: true });
        return;
      }
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "leave_room" }));
      } else {
        this.disconnectWs();
        this.onUpdate && this.onUpdate({ left: true });
      }
    },

    selectGame(gameId) {
      if (this.mode === "pass_and_play") {
        this.localGameId = gameId;
        const engine = window.LocalEngines[gameId];
        this.localSettings = engine ? engine.defaultSettings() : {};
        this.localState = null;
        this.ensureLocalPlayers(gameId);
        this.onUpdate && this.onUpdate({});
        return;
      }
      this.connectAndSend({ type: "select_game", game_id: gameId });
    },

    updateSettings(settings) {
      if (this.mode === "pass_and_play") {
        this.localSettings = { ...this.localSettings, ...settings };
        this.onUpdate && this.onUpdate({});
        return;
      }
      this.connectAndSend({ type: "update_settings", settings });
    },

    ensureLocalPlayers(gameId) {
      const ui = window.GameUIs[gameId];
      const minP = ui ? ui.minPlayers : 2;
      const maxP = ui ? ui.maxPlayers : 4;
      if (!this.localPlayers.length) {
        const count = Math.max(minP, gameId === "mafia" ? 5 : (gameId === "contact" || gameId === "imposter") ? 3 : gameId === "wordle" ? 1 : 2);
        this.localPlayers = Array.from({ length: count }, (_, i) => ({
          id: `local_${i + 1}`,
          name: `Player ${i + 1}`,
        }));
      } else if (this.localPlayers.length < minP) {
        while (this.localPlayers.length < minP) {
          const idx = this.localPlayers.length + 1;
          this.localPlayers.push({ id: `local_${idx}`, name: `Player ${idx}` });
        }
      } else if (this.localPlayers.length > maxP) {
        this.localPlayers = this.localPlayers.slice(0, maxP);
      }
    },

    startGame() {
      if (this.mode === "pass_and_play") {
        const engine = window.LocalEngines[this.localGameId];
        if (!engine) {
          this.onError && this.onError("Local engine missing for " + this.localGameId);
          return;
        }
        try {
          this.localState = engine.createState(this.localPlayers, this.localSettings);
          this.onUpdate && this.onUpdate({});
        } catch (err) {
          this.onError && this.onError(err.message || String(err));
        }
        return;
      }
      this.connectAndSend({ type: "start_game" });
    },

    backToLobby() {
      if (this.mode === "pass_and_play") {
        this.localState = null;
        this.onUpdate && this.onUpdate({});
        return;
      }
      this.connectAndSend({ type: "back_to_lobby" });
    },

    sendAction(action, playerIdOverride = null) {
      if (this.mode === "pass_and_play") {
        const engine = window.LocalEngines[this.localGameId];
        if (!engine || !this.localState) return;
        try {
          const actorId = playerIdOverride || this.getLocalViewerId();
          const result = engine.applyAction(this.localState, actorId, action);
          this.localState = result.state;
          if (result.events && result.events.length && this.onEvents) {
            this.onEvents(result.events);
          }
          this.onUpdate && this.onUpdate({});
        } catch (err) {
          this.onError && this.onError(err.message || String(err));
        }
        return;
      }
      this.connectAndSend({ type: "game_action", action });
    },

    getLocalViewerId() {
      if (!this.localState) return this.localPlayers[0]?.id || "local_1";
      const engine = window.LocalEngines[this.localGameId];
      if (engine && engine.getActiveViewerId) {
        return engine.getActiveViewerId(this.localState);
      }
      return this.localPlayers[0]?.id || "local_1";
    },
  };

  window.PartyNet = net;
})();
