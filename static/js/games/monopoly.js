/**
 * Monopoly — 40-Space Board, Houses/Hotels, Mortgages, Trades (Local Engine + UI)
 */
(function () {
  const esc = (s) => window.PartyUI.escapeHtml(s);

  const TOKENS = ["🚗", "🎩", "🐶", "🚀", "⛵", "💎"];
  const PLAYER_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4"];

  const BOARD = [
    { idx: 0, name: "GO", type: "go" },
    { idx: 1, name: "Mediterranean Ave", type: "prop", group: "brown", price: 60, house_cost: 50, rent: [2, 10, 30, 90, 160, 250] },
    { idx: 2, name: "Community Chest", type: "chest" },
    { idx: 3, name: "Baltic Ave", type: "prop", group: "brown", price: 60, house_cost: 50, rent: [4, 20, 60, 180, 320, 450] },
    { idx: 4, name: "Income Tax", type: "tax", amount: 200 },
    { idx: 5, name: "Reading RR", type: "railroad", group: "railroad", price: 200 },
    { idx: 6, name: "Oriental Ave", type: "prop", group: "lightblue", price: 100, house_cost: 50, rent: [6, 30, 90, 270, 400, 550] },
    { idx: 7, name: "Chance", type: "chance" },
    { idx: 8, name: "Vermont Ave", type: "prop", group: "lightblue", price: 100, house_cost: 50, rent: [6, 30, 90, 270, 400, 550] },
    { idx: 9, name: "Connecticut Ave", type: "prop", group: "lightblue", price: 120, house_cost: 50, rent: [8, 40, 100, 300, 450, 600] },
    { idx: 10, name: "Jail / Visiting", type: "jail" },
    { idx: 11, name: "St. Charles Place", type: "prop", group: "pink", price: 140, house_cost: 100, rent: [10, 50, 150, 450, 625, 750] },
    { idx: 12, name: "Electric Co.", type: "utility", group: "utility", price: 150 },
    { idx: 13, name: "States Ave", type: "prop", group: "pink", price: 140, house_cost: 100, rent: [10, 50, 150, 450, 625, 750] },
    { idx: 14, name: "Virginia Ave", type: "prop", group: "pink", price: 160, house_cost: 100, rent: [12, 60, 180, 500, 700, 900] },
    { idx: 15, name: "Pennsylvania RR", type: "railroad", group: "railroad", price: 200 },
    { idx: 16, name: "St. James Place", type: "prop", group: "orange", price: 180, house_cost: 100, rent: [14, 70, 200, 550, 750, 950] },
    { idx: 17, name: "Community Chest", type: "chest" },
    { idx: 18, name: "Tennessee Ave", type: "prop", group: "orange", price: 180, house_cost: 100, rent: [14, 70, 200, 550, 750, 950] },
    { idx: 19, name: "New York Ave", type: "prop", group: "orange", price: 200, house_cost: 100, rent: [16, 80, 220, 600, 800, 1000] },
    { idx: 20, name: "Free Parking", type: "parking" },
    { idx: 21, name: "Kentucky Ave", type: "prop", group: "red", price: 220, house_cost: 150, rent: [18, 90, 250, 700, 875, 1050] },
    { idx: 22, name: "Chance", type: "chance" },
    { idx: 23, name: "Indiana Ave", type: "prop", group: "red", price: 220, house_cost: 150, rent: [18, 90, 250, 700, 875, 1050] },
    { idx: 24, name: "Illinois Ave", type: "prop", group: "red", price: 240, house_cost: 150, rent: [20, 100, 300, 750, 925, 1100] },
    { idx: 25, name: "B. & O. RR", type: "railroad", group: "railroad", price: 200 },
    { idx: 26, name: "Atlantic Ave", type: "prop", group: "yellow", price: 260, house_cost: 150, rent: [22, 110, 330, 800, 975, 1150] },
    { idx: 27, name: "Ventnor Ave", type: "prop", group: "yellow", price: 260, house_cost: 150, rent: [22, 110, 330, 800, 975, 1150] },
    { idx: 28, name: "Water Works", type: "utility", group: "utility", price: 150 },
    { idx: 29, name: "Marvin Gardens", type: "prop", group: "yellow", price: 280, house_cost: 150, rent: [24, 120, 360, 850, 1025, 1200] },
    { idx: 30, name: "Go To Jail", type: "gotojail" },
    { idx: 31, name: "Pacific Ave", type: "prop", group: "green", price: 300, house_cost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
    { idx: 32, name: "N. Carolina Ave", type: "prop", group: "green", price: 300, house_cost: 200, rent: [26, 130, 390, 900, 1100, 1275] },
    { idx: 33, name: "Community Chest", type: "chest" },
    { idx: 34, name: "Pennsylvania Ave", type: "prop", group: "green", price: 320, house_cost: 200, rent: [28, 150, 450, 1000, 1200, 1400] },
    { idx: 35, name: "Short Line RR", type: "railroad", group: "railroad", price: 200 },
    { idx: 36, name: "Chance", type: "chance" },
    { idx: 37, name: "Park Place", type: "prop", group: "darkblue", price: 350, house_cost: 200, rent: [35, 175, 500, 1100, 1300, 1500] },
    { idx: 38, name: "Luxury Tax", type: "tax", amount: 100 },
    { idx: 39, name: "Boardwalk", type: "prop", group: "darkblue", price: 400, house_cost: 200, rent: [50, 200, 600, 1400, 1700, 2000] },
  ];

  const GROUP_COLORS = {
    brown: "#92400e",
    lightblue: "#38bdf8",
    pink: "#ec4899",
    orange: "#f97316",
    red: "#ef4444",
    yellow: "#eab308",
    green: "#16a34a",
    darkblue: "#1d4ed8",
    railroad: "#475569",
    utility: "#0d9488",
  };

  const COLOR_GROUPS = {};
  BOARD.forEach((t) => {
    if (t.type === "prop") {
      COLOR_GROUPS[t.group] = COLOR_GROUPS[t.group] || [];
      COLOR_GROUPS[t.group].push(t.idx);
    }
  });

  const CHANCE_CARDS = [
    { text: "Advance to GO (Collect $200)", op: "move", target: 0, collect_go: true },
    { text: "Advance to Illinois Ave", op: "move", target: 24, collect_go: true },
    { text: "Advance to St. Charles Place", op: "move", target: 11, collect_go: true },
    { text: "Take a trip to Reading RR", op: "move", target: 5, collect_go: true },
    { text: "Advance to Boardwalk", op: "move", target: 39, collect_go: false },
    { text: "Bank pays you dividend of $50", op: "cash", amount: 50 },
    { text: "Building loan matures — Collect $150", op: "cash", amount: 150 },
    { text: "Speeding fine — Pay $15", op: "cash", amount: -15 },
    { text: "Go Back 3 Spaces", op: "back", steps: 3 },
    { text: "Go directly to Jail!", op: "jail" },
    { text: "Get Out of Jail Free Card!", op: "jail_card" },
    { text: "General repairs: $25/house, $100/hotel", op: "repairs", house: 25, hotel: 100 },
  ];

  const CHEST_CARDS = [
    { text: "Advance to GO (Collect $200)", op: "move", target: 0, collect_go: true },
    { text: "Bank error in your favor — Collect $200", op: "cash", amount: 200 },
    { text: "Doctor's fee — Pay $50", op: "cash", amount: -50 },
    { text: "Sale of stock — Collect $50", op: "cash", amount: 50 },
    { text: "Income tax refund — Collect $20", op: "cash", amount: 20 },
    { text: "Life insurance matures — Collect $100", op: "cash", amount: 100 },
    { text: "Hospital fees — Pay $100", op: "cash", amount: -100 },
    { text: "Holiday fund matures — Collect $100", op: "cash", amount: 100 },
    { text: "You inherit $100", op: "cash", amount: 100 },
    { text: "Go to Jail!", op: "jail" },
    { text: "Get Out of Jail Free Card!", op: "jail_card" },
    { text: "Street repairs: $40/house, $115/hotel", op: "repairs", house: 40, hotel: 115 },
  ];

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function ownsFullGroup(props, ownerId, group) {
    const idxs = COLOR_GROUPS[group] || [];
    return idxs.length > 0 && idxs.every((i) => props[i].owner === ownerId && !props[i].mortgaged);
  }

  function calcRent(props, tileIdx, diceTotal) {
    const tile = BOARD[tileIdx];
    const ps = props[tileIdx];
    if (!ps || !ps.owner || ps.mortgaged) return 0;
    if (tile.type === "prop") {
      if (ps.houses === 0 && ownsFullGroup(props, ps.owner, tile.group)) return tile.rent[0] * 2;
      return tile.rent[ps.houses];
    }
    if (tile.type === "railroad") {
      const n = [5, 15, 25, 35].filter((i) => props[i].owner === ps.owner && !props[i].mortgaged).length;
      return 25 * Math.pow(2, Math.max(0, n - 1));
    }
    if (tile.type === "utility") {
      const n = [12, 28].filter((i) => props[i].owner === ps.owner && !props[i].mortgaged).length;
      return (n >= 2 ? 10 : 4) * Math.max(2, diceTotal);
    }
    return 0;
  }

  const localEngine = {
    defaultSettings() {
      return { starting_cash: 1500, free_parking_jackpot: false, fast_start: false };
    },
    createState(players, settings) {
      if (players.length < 2) throw new Error("Monopoly requires at least 2 players");
      const cash = Number(settings.starting_cash || 1500);
      const props = {};
      const buyable = [];
      BOARD.forEach((t) => {
        if (["prop", "railroad", "utility"].includes(t.type)) {
          props[t.idx] = { owner: null, houses: 0, mortgaged: false };
          buyable.push(t.idx);
        }
      });
      const roster = players.slice(0, 6).map((p, idx) => ({
        id: p.id,
        name: p.name,
        token: TOKENS[idx % TOKENS.length],
        color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
        pos: 0,
        cash,
        in_jail: false,
        jail_turns: 0,
        jail_cards: 0,
        bankrupt: false,
      }));
      const log = [`🎩 Monopoly started! Everyone begins on GO with $${cash}.`];
      if (settings.fast_start) {
        const pool = shuffle(buyable);
        roster.forEach((p) => {
          const dealt = [];
          for (let k = 0; k < 2 && pool.length; k++) {
            const ti = pool.pop();
            props[ti].owner = p.id;
            dealt.push(BOARD[ti].name);
          }
          log.push(`⚡ Fast Start: ${p.name} received ${dealt.join(", ")}.`);
        });
      }
      return {
        board: BOARD,
        players: roster,
        props,
        turn_idx: 0,
        phase: "await_roll",
        last_dice: null,
        doubles_count: 0,
        pending_buy_idx: null,
        debt_creditor_id: null,
        free_parking_pot: 0,
        free_parking_jackpot: Boolean(settings.free_parking_jackpot),
        chance_deck: shuffle(CHANCE_CARDS.map((_, i) => i)),
        chest_deck: shuffle(CHEST_CARDS.map((_, i) => i)),
        pending_trade: null,
        winner_id: null,
        log,
        settings: { ...settings },
      };
    },
    getActiveViewerId(state) {
      if (state.pending_trade) return state.pending_trade.to_id;
      return state.players[state.turn_idx].id;
    },
    applyAction(state, playerId, action) {
      const cloneProps = () => {
        const out = {};
        Object.keys(state.props).forEach((k) => { out[k] = { ...state.props[k] }; });
        return out;
      };
      const resolveLanding = (st, players, props, player, diceTotal, isDoubles) => {
        const pos = player.pos;
        const tile = BOARD[pos];
        const log = st.log.slice();
        let pot = st.free_parking_pot;

        if (["prop", "railroad", "utility"].includes(tile.type)) {
          const ps = props[pos];
          if (!ps.owner) {
            return { ...st, players, props, phase: "await_buy", pending_buy_idx: pos, free_parking_pot: pot, log };
          }
          if (ps.owner !== player.id && !ps.mortgaged) {
            const rent = calcRent(props, pos, diceTotal);
            const owner = players.find((p) => p.id === ps.owner);
            player.cash -= rent;
            if (owner) owner.cash += rent;
            log.push(`💸 ${player.name} paid $${rent} rent to ${owner ? owner.name : "owner"} for ${tile.name}.`);
            if (player.cash < 0) {
              return { ...st, players, props, phase: "debt", debt_creditor_id: ps.owner, free_parking_pot: pot, log };
            }
          }
        } else if (tile.type === "tax") {
          player.cash -= tile.amount;
          if (st.free_parking_jackpot) pot += tile.amount;
          log.push(`🏛️ ${player.name} paid $${tile.amount} ${tile.name}.`);
          if (player.cash < 0) {
            return { ...st, players, props, phase: "debt", debt_creditor_id: null, free_parking_pot: pot, log };
          }
        } else if (tile.type === "parking" && st.free_parking_jackpot && pot > 0) {
          player.cash += pot;
          log.push(`🅿️ ${player.name} collected $${pot} from Free Parking!`);
          pot = 0;
        } else if (tile.type === "gotojail") {
          player.pos = 10;
          player.in_jail = true;
          player.jail_turns = 0;
          log.push(`🚔 ${player.name} sent to Jail!`);
          return { ...st, players, props, phase: "turn_end", doubles_count: 0, free_parking_pot: pot, log };
        } else if (tile.type === "chance" || tile.type === "chest") {
          const isChance = tile.type === "chance";
          const deckKey = isChance ? "chance_deck" : "chest_deck";
          const cards = isChance ? CHANCE_CARDS : CHEST_CARDS;
          const deck = st[deckKey].slice();
          const ci = deck.shift();
          deck.push(ci);
          const card = cards[ci];
          log.push(`🃏 ${isChance ? "Chance" : "Community Chest"}: ${card.text}`);
          const nextSt = { ...st, [deckKey]: deck, free_parking_pot: pot, log };
          if (card.op === "cash") {
            player.cash += card.amount;
            if (card.amount < 0 && nextSt.free_parking_jackpot) nextSt.free_parking_pot += -card.amount;
            if (player.cash < 0) return { ...nextSt, players, props, phase: "debt", debt_creditor_id: null };
          } else if (card.op === "jail") {
            player.pos = 10;
            player.in_jail = true;
            player.jail_turns = 0;
            return { ...nextSt, players, props, phase: "turn_end", doubles_count: 0 };
          } else if (card.op === "jail_card") {
            player.jail_cards += 1;
          } else if (card.op === "repairs") {
            let h = 0, ht = 0;
            Object.values(props).forEach((v) => {
              if (v.owner === player.id) {
                if (v.houses === 5) ht++;
                else h += v.houses;
              }
            });
            const bill = h * card.house + ht * card.hotel;
            if (bill > 0) {
              player.cash -= bill;
              log.push(`🔧 ${player.name} paid $${bill} repairs.`);
              if (player.cash < 0) return { ...nextSt, players, props, phase: "debt", debt_creditor_id: null, log };
            }
          } else if (card.op === "move") {
            if ((card.collect_go && card.target < player.pos) || card.target === 0) {
              player.cash += 200;
              log.push(`💵 ${player.name} collected $200 at GO!`);
            }
            player.pos = card.target;
            return resolveLanding({ ...nextSt, log }, players, props, player, diceTotal, isDoubles);
          } else if (card.op === "back") {
            player.pos = (player.pos - card.steps + 40) % 40;
            return resolveLanding(nextSt, players, props, player, diceTotal, isDoubles);
          }
          return { ...nextSt, players, props, phase: isDoubles && !player.in_jail ? "await_roll" : "turn_end" };
        }

        return {
          ...st,
          players,
          props,
          phase: isDoubles && !player.in_jail ? "await_roll" : "turn_end",
          free_parking_pot: pot,
          log,
        };
      };

      const atype = action.type;
      if (atype === "rematch") {
        return { state: this.createState(state.players, state.settings), events: [] };
      }
      if (state.phase === "ended") throw new Error("Game is over");

      if (atype === "respond_trade") {
        const tr = state.pending_trade;
        if (!tr) throw new Error("No trade pending");
        const log = state.log.slice();
        if (!action.accept) {
          log.push("❌ Trade declined.");
          return { state: { ...state, pending_trade: null, log }, events: [] };
        }
        const players = state.players.map((p) => ({ ...p }));
        const props = cloneProps();
        const sender = players.find((p) => p.id === tr.from_id);
        const recip = players.find((p) => p.id === tr.to_id);
        if (sender.cash < tr.offer_cash || recip.cash < tr.request_cash) throw new Error("Insufficient cash");
        sender.cash += tr.request_cash - tr.offer_cash;
        recip.cash += tr.offer_cash - tr.request_cash;
        tr.offer_props.forEach((ti) => { props[ti].owner = recip.id; });
        tr.request_props.forEach((ti) => { props[ti].owner = sender.id; });
        log.push(`🤝 ${sender.name} and ${recip.name} traded!`);
        return { state: { ...state, players, props, pending_trade: null, log }, events: [{ type: "toast", message: "Trade accepted!" }] };
      }

      const active = state.players[state.turn_idx];
      if (playerId !== active.id) throw new Error("Not your turn");

      const players = state.players.map((p) => ({ ...p }));
      const player = players[state.turn_idx];
      const props = cloneProps();
      const log = state.log.slice();

      if (atype === "pay_bail") {
        if (!player.in_jail || state.phase !== "await_roll") throw new Error("Cannot pay bail now");
        if (player.cash < 50) throw new Error("Need $50");
        player.cash -= 50;
        player.in_jail = false;
        player.jail_turns = 0;
        log.push(`🔓 ${player.name} paid $50 bail.`);
        return { state: { ...state, players, log }, events: [] };
      }
      if (atype === "use_jail_card") {
        if (!player.in_jail || player.jail_cards <= 0) throw new Error("No Jail card");
        player.jail_cards -= 1;
        player.in_jail = false;
        player.jail_turns = 0;
        log.push(`🃏 ${player.name} used Get Out of Jail Free!`);
        return { state: { ...state, players, log }, events: [] };
      }
      if (atype === "roll_dice") {
        if (state.phase !== "await_roll") throw new Error("Cannot roll now");
        const d1 = 1 + Math.floor(Math.random() * 6);
        const d2 = 1 + Math.floor(Math.random() * 6);
        const total = d1 + d2;
        let isDoubles = d1 === d2;
        let doublesCount = state.doubles_count;

        if (player.in_jail) {
          if (isDoubles) {
            player.in_jail = false;
            player.jail_turns = 0;
            isDoubles = false;
            log.push(`🎲 ${player.name} rolled doubles (${d1}+${d2}) and escaped Jail!`);
          } else {
            player.jail_turns += 1;
            if (player.jail_turns >= 3) {
              player.cash -= 50;
              player.in_jail = false;
              player.jail_turns = 0;
              log.push(`🎲 ${player.name} rolled ${d1}+${d2} (3rd try), paid $50, and moved.`);
              if (player.cash < 0) {
                return { state: { ...state, players, last_dice: [d1, d2], phase: "debt", debt_creditor_id: null, log }, events: [] };
              }
            } else {
              log.push(`🎲 ${player.name} rolled ${d1}+${d2} — stays in Jail (${player.jail_turns}/3).`);
              return { state: { ...state, players, last_dice: [d1, d2], phase: "turn_end", log }, events: [] };
            }
          }
        } else {
          doublesCount = isDoubles ? doublesCount + 1 : 0;
          if (isDoubles && doublesCount >= 3) {
            player.pos = 10;
            player.in_jail = true;
            player.jail_turns = 0;
            log.push(`🚔 ${player.name} rolled 3 doubles — sent to Jail!`);
            return { state: { ...state, players, last_dice: [d1, d2], doubles_count: 0, phase: "turn_end", log }, events: [] };
          }
        }

        const oldPos = player.pos;
        const newPos = (oldPos + total) % 40;
        if (newPos < oldPos) {
          player.cash += 200;
          log.push(`🎲 ${player.name} rolled ${d1}+${d2}=${total}, passed GO (+$200), landed on ${BOARD[newPos].name}.`);
        } else {
          log.push(`🎲 ${player.name} rolled ${d1}+${d2}=${total} → ${BOARD[newPos].name}.`);
        }
        player.pos = newPos;
        const nextSt = resolveLanding({ ...state, doubles_count: doublesCount, last_dice: [d1, d2], log }, players, props, player, total, isDoubles);
        return { state: nextSt, events: [] };
      }
      if (atype === "buy_property") {
        const ti = state.pending_buy_idx;
        const tile = BOARD[ti];
        if (player.cash < tile.price) throw new Error("Not enough cash");
        player.cash -= tile.price;
        props[ti].owner = player.id;
        log.push(`🏠 ${player.name} bought ${tile.name} ($${tile.price}).`);
        return {
          state: { ...state, players, props, pending_buy_idx: null, phase: state.doubles_count > 0 && !player.in_jail ? "await_roll" : "turn_end", log },
          events: [{ type: "toast", message: `${player.name} bought ${tile.name}!` }],
        };
      }
      if (atype === "skip_buy") {
        const ti = state.pending_buy_idx;
        log.push(`⏭️ ${player.name} passed on ${BOARD[ti].name}.`);
        return {
          state: { ...state, pending_buy_idx: null, phase: state.doubles_count > 0 && !player.in_jail ? "await_roll" : "turn_end", log },
          events: [],
        };
      }
      if (atype === "build_house") {
        const ti = Number(action.tile_idx);
        const tile = BOARD[ti];
        const ps = props[ti];
        if (!tile || tile.type !== "prop" || ps.owner !== player.id) throw new Error("Invalid property");
        if (!ownsFullGroup(props, player.id, tile.group)) throw new Error("Need full unmortgaged color group");
        if (ps.houses >= 5) throw new Error("Already has a Hotel");
        const minH = Math.min(...COLOR_GROUPS[tile.group].map((i) => props[i].houses));
        if (ps.houses > minH) throw new Error("Build evenly across color group");
        if (player.cash < tile.house_cost) throw new Error(`Need $${tile.house_cost}`);
        player.cash -= tile.house_cost;
        ps.houses += 1;
        log.push(`🔨 ${player.name} built on ${tile.name} (-$${tile.house_cost}).`);
        return { state: { ...state, players, props, log }, events: [] };
      }
      if (atype === "sell_house") {
        const ti = Number(action.tile_idx);
        const tile = BOARD[ti];
        const ps = props[ti];
        if (!ps || ps.owner !== player.id || ps.houses <= 0) throw new Error("No buildings to sell");
        const maxH = Math.max(...COLOR_GROUPS[tile.group].map((i) => props[i].houses));
        if (ps.houses < maxH) throw new Error("Sell evenly from highest first");
        const refund = Math.floor(tile.house_cost / 2);
        ps.houses -= 1;
        player.cash += refund;
        log.push(`💵 ${player.name} sold building on ${tile.name} (+$${refund}).`);
        return { state: { ...state, players, props, phase: state.phase === "debt" && player.cash >= 0 ? "turn_end" : state.phase, log }, events: [] };
      }
      if (atype === "mortgage") {
        const ti = Number(action.tile_idx);
        const tile = BOARD[ti];
        const ps = props[ti];
        if (!ps || ps.owner !== player.id || ps.mortgaged) throw new Error("Cannot mortgage");
        if (tile.type === "prop" && COLOR_GROUPS[tile.group].some((i) => props[i].houses > 0)) {
          throw new Error("Sell all houses in group first");
        }
        const val = Math.floor(tile.price / 2);
        ps.mortgaged = true;
        player.cash += val;
        log.push(`🏦 ${player.name} mortgaged ${tile.name} (+$${val}).`);
        return { state: { ...state, players, props, phase: state.phase === "debt" && player.cash >= 0 ? "turn_end" : state.phase, log }, events: [] };
      }
      if (atype === "unmortgage") {
        const ti = Number(action.tile_idx);
        const tile = BOARD[ti];
        const ps = props[ti];
        if (!ps || ps.owner !== player.id || !ps.mortgaged) throw new Error("Not mortgaged");
        const cost = Math.floor((tile.price / 2) * 1.1);
        if (player.cash < cost) throw new Error(`Need $${cost}`);
        player.cash -= cost;
        ps.mortgaged = false;
        log.push(`🏦 ${player.name} unmortgaged ${tile.name} (-$${cost}).`);
        return { state: { ...state, players, props, log }, events: [] };
      }
      if (atype === "propose_trade") {
        const recip = players.find((p) => p.id === action.to_id && !p.bankrupt);
        if (!recip || recip.id === player.id) throw new Error("Invalid recipient");
        const trade = {
          from_id: player.id,
          from_name: player.name,
          to_id: recip.id,
          to_name: recip.name,
          offer_cash: Math.max(0, Number(action.offer_cash || 0)),
          request_cash: Math.max(0, Number(action.request_cash || 0)),
          offer_props: (action.offer_props || []).map(Number),
          request_props: (action.request_props || []).map(Number),
        };
        log.push(`📜 ${player.name} offered a trade to ${recip.name}.`);
        return { state: { ...state, pending_trade: trade, log }, events: [] };
      }
      if (atype === "declare_bankruptcy") {
        if (state.phase !== "debt") throw new Error("Not in debt");
        const cred = state.debt_creditor_id;
        Object.keys(props).forEach((k) => {
          if (props[k].owner === player.id) {
            props[k].houses = 0;
            if (cred) props[k].owner = cred;
            else {
              props[k].owner = null;
              props[k].mortgaged = false;
            }
          }
        });
        player.cash = 0;
        player.bankrupt = true;
        log.push(`💥 ${player.name} went bankrupt!`);
        const solvent = players.filter((p) => !p.bankrupt);
        if (solvent.length === 1) {
          log.push(`🏆 ${solvent[0].name} wins Monopoly!`);
          return { state: { ...state, players, props, phase: "ended", winner_id: solvent[0].id, log }, events: [] };
        }
        let nextIdx = state.turn_idx;
        for (let k = 0; k < players.length; k++) {
          nextIdx = (nextIdx + 1) % players.length;
          if (!players[nextIdx].bankrupt) break;
        }
        return { state: { ...state, players, props, turn_idx: nextIdx, phase: "await_roll", doubles_count: 0, debt_creditor_id: null, log }, events: [] };
      }
      if (atype === "end_turn") {
        if (state.phase !== "turn_end") throw new Error("Finish action first");
        let nextIdx = state.turn_idx;
        for (let k = 0; k < players.length; k++) {
          nextIdx = (nextIdx + 1) % players.length;
          if (!players[nextIdx].bankrupt) break;
        }
        return { state: { ...state, turn_idx: nextIdx, phase: "await_roll", doubles_count: 0, pending_trade: null }, events: [] };
      }
      throw new Error("Unknown Monopoly action");
    },
    getPublicView(state) {
      return { ...state, game_id: "monopoly", log: state.log.slice(-24) };
    },
  };

  window.LocalEngines.monopoly = localEngine;

  function gridPosForTile(idx) {
    if (idx <= 10) return { row: 11, col: 11 - idx };
    if (idx <= 20) return { row: 11 - (idx - 10), col: 1 };
    if (idx <= 30) return { row: 1, col: 1 + (idx - 20) };
    return { row: 1 + (idx - 30), col: 11 };
  }

  const DIE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  let inspectedTileIdx = 0;
  let showTradeBox = false;
  let lastDiceKey = "";

  window.GameUIs.monopoly = {
    id: "monopoly",
    name: "Monopoly",
    emoji: "🎩",
    minPlayers: 2,
    maxPlayers: 6,
    rulesHtml: `
      <h4>Goal</h4>
      <p>Build monopolies, collect rent, and bankrupt your opponents until you are the last player standing.</p>
      <h4>How to Play</h4>
      <ol>
        <li>Tap <strong>Roll Dice</strong> to move around the 40-space board. Passing or landing on <strong>GO</strong> pays <strong>$200</strong>.</li>
        <li><strong>Buying &amp; Rent:</strong> Landing on an unowned street, railroad, or utility lets you <strong>Buy</strong> or <strong>Pass</strong>. Landing on someone else's property pays them rent.</li>
        <li><strong>Houses &amp; Hotels:</strong> Own all properties of the same color to double base rent and build Houses/Hotels evenly from your Properties panel.</li>
        <li><strong>Jail &amp; Doubles:</strong> Rolling doubles gives another roll (3 doubles in a row sends you to Jail). Escape Jail by rolling doubles, paying $50 bail, or using a Jail Free card.</li>
        <li><strong>Mortgages &amp; Trades:</strong> Use your Properties panel to mortgage/unmortgage or send a <strong>Trade</strong> offer during your turn!</li>
      </ol>
      <div class="rules-tip"><strong>Tip:</strong> Turn on <strong>Fast Start</strong> in settings to start with 2 random properties each for quicker games!</div>`,

    renderSettings(container, settings, isHost, _mode, onChange) {
      const disabled = isHost ? "" : "disabled";
      container.innerHTML = `
        <div class="setting-item">
          <label>Starting Cash</label>
          <select id="mon-cash" ${disabled}>
            <option value="1500" ${Number(settings.starting_cash || 1500) === 1500 ? "selected" : ""}>$1,500 (Classic)</option>
            <option value="2000" ${Number(settings.starting_cash) === 2000 ? "selected" : ""}>$2,000 (Fast)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Fast Start (Deal 2 Properties Each)</label>
          <select id="mon-fast" ${disabled}>
            <option value="false" ${!settings.fast_start ? "selected" : ""}>Classic Empty Board</option>
            <option value="true" ${settings.fast_start ? "selected" : ""}>Fast Start (2 Props Each)</option>
          </select>
        </div>
        <div class="setting-item">
          <label>Free Parking Jackpot</label>
          <select id="mon-fp" ${disabled}>
            <option value="false" ${!settings.free_parking_jackpot ? "selected" : ""}>Off (Classic)</option>
            <option value="true" ${settings.free_parking_jackpot ? "selected" : ""}>On (Taxes go to Pot)</option>
          </select>
        </div>
      `;
      if (!isHost) return;
      container.querySelector("#mon-cash").onchange = (e) => onChange({ starting_cash: Number(e.target.value) });
      container.querySelector("#mon-fast").onchange = (e) => onChange({ fast_start: e.target.value === "true" });
      container.querySelector("#mon-fp").onchange = (e) => onChange({ free_parking_jackpot: e.target.value === "true" });
    },

    renderGame(root, view, ctx) {
      const active = view.players[view.turn_idx];
      const viewerId = ctx.isLocal ? active.id : ctx.viewerId;
      const viewer = view.players.find((p) => p.id === viewerId) || active;
      const isMyTurn = view.phase !== "ended" && (ctx.isLocal || ctx.viewerId === active.id);
      const diceStr = view.last_dice ? `🎲 ${view.last_dice[0]} + ${view.last_dice[1]} = ${view.last_dice[0] + view.last_dice[1]}` : "Ready to roll";
      const curDiceKey = view.last_dice ? `${view.turn_idx}:${view.last_dice[0]},${view.last_dice[1]}:${view.log.length}` : "";
      if (view.phase === "ended") {
        window.PartyFX?.play("win");
      } else if (curDiceKey && curDiceKey !== lastDiceKey) {
        window.PartyFX?.play("dice");
      }
      lastDiceKey = curDiceKey;

      const diceVisualHtml = view.last_dice
        ? `<div class="mon-dice-pair"><span class="mon-die">${DIE_FACES[view.last_dice[0]] || view.last_dice[0]}</span><span class="mon-die">${DIE_FACES[view.last_dice[1]] || view.last_dice[1]}</span></div>`
        : "";

      const tilesHtml = view.board
        .map((tile) => {
          const { row, col } = gridPosForTile(tile.idx);
          const pstate = view.props[String(tile.idx)] || view.props[tile.idx];
          const owner = pstate && pstate.owner ? view.players.find((p) => p.id === pstate.owner) : null;
          const colorBar = tile.group ? GROUP_COLORS[tile.group] : null;
          const tokensHere = view.players.filter((p) => !p.bankrupt && p.pos === tile.idx);
          const housesTxt = pstate && pstate.houses > 0 ? (pstate.houses === 5 ? "🏨" : "🏠".repeat(pstate.houses)) : "";
          const shortName = tile.name
            .replace("Mediterranean", "Mediterran.")
            .replace("Pennsylvania", "Penn.")
            .replace("Connecticut", "Conn.")
            .replace(" Avenue", "")
            .replace(" Ave", "")
            .replace(" Railroad", " RR")
            .replace("Community Chest", "Chest");

          return `
            <div
              class="mon-tile ${inspectedTileIdx === tile.idx ? "selected" : ""} ${pstate?.mortgaged ? "mortgaged" : ""}"
              data-tile="${tile.idx}"
              style="grid-row:${row}; grid-column:${col};"
              title="${esc(tile.name)}"
            >
              ${colorBar ? `<div class="mon-bar" style="background:${colorBar};"></div>` : ""}
              <div class="mon-name">${esc(shortName)}</div>
              ${tile.price ? `<div class="mon-price">$${tile.price}</div>` : ""}
              ${housesTxt ? `<div class="mon-houses">${housesTxt}</div>` : ""}
              ${owner ? `<span class="mon-owner-dot" style="background:${owner.color};" title="Owned by ${esc(owner.name)}"></span>` : ""}
              ${tokensHere.length ? `<div class="mon-tokens">${tokensHere.map((p) => `<span title="${esc(p.name)}">${p.token}</span>`).join("")}</div>` : ""}
            </div>
          `;
        })
        .join("");

      let turnButtons = "";
      if (view.phase === "ended") {
        const w = view.players.find((p) => p.id === view.winner_id);
        turnButtons = `<div class="role-banner"><strong>🏆 ${esc(w ? w.name : "Winner")} Wins Monopoly!</strong></div>`;
      } else if (isMyTurn) {
        if (view.phase === "await_roll") {
          turnButtons = `
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="mon-roll" class="btn btn-primary">🎲 Roll Dice${active.in_jail ? " (Try Doubles)" : ""}</button>
              ${active.in_jail && active.cash >= 50 ? `<button id="mon-bail" class="btn btn-secondary btn-sm">Pay $50 Bail</button>` : ""}
              ${active.in_jail && active.jail_cards > 0 ? `<button id="mon-jcard" class="btn btn-secondary btn-sm">Use Jail Card</button>` : ""}
            </div>
          `;
        } else if (view.phase === "await_buy") {
          const buyTile = view.board[view.pending_buy_idx];
          turnButtons = `
            <p style="margin:0 0 8px;"><strong>${esc(buyTile.name)}</strong> is unowned ($${buyTile.price})</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="mon-buy" class="btn btn-success" ${active.cash < buyTile.price ? "disabled" : ""}>Buy $${buyTile.price}</button>
              <button id="mon-skip" class="btn btn-secondary">Pass</button>
            </div>
          `;
        } else if (view.phase === "debt") {
          turnButtons = `
            <p style="margin:0 0 8px; color:#fca5a5;"><strong>In Debt ($${active.cash})!</strong> Sell houses or mortgage properties below to reach $0+, or declare bankruptcy.</p>
            <button id="mon-bankrupt" class="btn btn-danger btn-sm">Declare Bankruptcy</button>
          `;
        } else if (view.phase === "turn_end") {
          turnButtons = `<button id="mon-end" class="btn btn-primary">End Turn →</button>`;
        }
      } else {
        turnButtons = `<p class="hint-text">Waiting for ${esc(active.name)}...</p>`;
      }

      // Pending trade banner
      const tr = view.pending_trade;
      const tradeBanner = tr && (ctx.isLocal || ctx.viewerId === tr.to_id)
        ? `<div class="role-banner" style="margin-top:10px;">
             <strong>📜 Trade from ${esc(tr.from_name)} to ${esc(tr.to_name)}</strong>
             <p class="hint-text" style="margin:4px 0 8px;">
               Offers: $${tr.offer_cash}${tr.offer_props.length ? " + " + tr.offer_props.map((i) => view.board[i].name).join(", ") : ""}
               <br/>Requests: $${tr.request_cash}${tr.request_props.length ? " + " + tr.request_props.map((i) => view.board[i].name).join(", ") : ""}
             </p>
             <div style="display:flex; gap:8px;">
               <button id="mon-tr-acc" class="btn btn-success btn-sm">Accept</button>
               <button id="mon-tr-dec" class="btn btn-danger btn-sm">Decline</button>
             </div>
           </div>`
        : "";

      // Inspected tile details
      const insp = view.board[inspectedTileIdx] || view.board[0];
      const inspPs = view.props[String(insp.idx)] || view.props[insp.idx];
      const inspOwner = inspPs && inspPs.owner ? view.players.find((p) => p.id === inspPs.owner) : null;

      // Viewer's owned properties for quick build/mortgage
      const myOwned = view.board.filter((t) => {
        const ps = view.props[String(t.idx)] || view.props[t.idx];
        return ps && ps.owner === viewer.id;
      });

      const myPropsHtml = myOwned.length
        ? myOwned
            .map((t) => {
              const ps = view.props[String(t.idx)] || view.props[t.idx];
              const canBuild = isMyTurn && t.type === "prop" && !ps.mortgaged && ps.houses < 5 && ownsFullGroup(view.props, viewer.id, t.group);
              const canSellH = isMyTurn && t.type === "prop" && ps.houses > 0;
              const canMort = isMyTurn && !ps.mortgaged && ps.houses === 0;
              const canUnmort = isMyTurn && ps.mortgaged;
              return `
                <div class="mon-prop-row">
                  <div>
                    <span class="mon-swatch" style="background:${GROUP_COLORS[t.group] || "#64748b"};"></span>
                    <strong>${esc(t.name)}</strong>
                    ${ps.mortgaged ? `<span class="badge badge-muted">MORT</span>` : ""}
                    ${ps.houses > 0 ? `<span>${ps.houses === 5 ? "🏨" : "🏠".repeat(ps.houses)}</span>` : ""}
                  </div>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    ${canBuild ? `<button class="btn btn-success btn-sm" data-build="${t.idx}">+🏠 $${t.house_cost}</button>` : ""}
                    ${canSellH ? `<button class="btn btn-secondary btn-sm" data-sellh="${t.idx}">-🏠 +$${Math.floor(t.house_cost / 2)}</button>` : ""}
                    ${canMort ? `<button class="btn btn-ghost btn-sm" data-mort="${t.idx}">Mort +$${Math.floor(t.price / 2)}</button>` : ""}
                    ${canUnmort ? `<button class="btn btn-secondary btn-sm" data-unmort="${t.idx}">Unmort $${Math.floor((t.price / 2) * 1.1)}</button>` : ""}
                  </div>
                </div>
              `;
            })
            .join("")
        : `<p class="hint-text">You don't own any properties yet.</p>`;

      const otherPlayers = view.players.filter((p) => !p.bankrupt && p.id !== viewer.id);
      const tradeFormHtml = showTradeBox && isMyTurn && otherPlayers.length
        ? `<div class="role-banner" style="margin-top:10px;">
             <strong>New Trade Offer</strong>
             <div style="display:grid; gap:6px; margin-top:8px;">
               <select id="mon-tr-to">
                 ${otherPlayers.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} ($${p.cash})</option>`).join("")}
               </select>
               <div style="display:flex; gap:6px;">
                 <input id="mon-tr-ocash" type="number" min="0" value="0" placeholder="Offer $" />
                 <input id="mon-tr-rcash" type="number" min="0" value="0" placeholder="Ask $" />
               </div>
               <select id="mon-tr-oprop">
                 <option value="">(Optional) Offer property...</option>
                 ${myOwned.filter((t) => !(view.props[String(t.idx)] || view.props[t.idx]).houses).map((t) => `<option value="${t.idx}">${esc(t.name)}</option>`).join("")}
               </select>
               <select id="mon-tr-rprop">
                 <option value="">(Optional) Request property...</option>
                 ${view.board.filter((t) => {
                   const ps = view.props[String(t.idx)] || view.props[t.idx];
                   return ps && ps.owner && ps.owner !== viewer.id && !ps.houses;
                 }).map((t) => `<option value="${t.idx}">${esc(t.name)}</option>`).join("")}
               </select>
               <button id="mon-tr-send" class="btn btn-primary btn-sm">Send Trade Offer</button>
             </div>
           </div>`
        : "";

      const playersBar = view.players
        .map((p, idx) => {
          const isTurn = idx === view.turn_idx && view.phase !== "ended";
          return `
            <span class="score-pill" style="${isTurn ? `border-color:${p.color}; box-shadow:0 0 0 1px ${p.color};` : ""} ${p.bankrupt ? "opacity:0.45;text-decoration:line-through;" : ""}">
              <span>${p.token}</span>
              <strong>${esc(p.name)}</strong>: $${p.cash}${p.in_jail ? " 🚔" : ""}
            </span>
          `;
        })
        .join("");

      const turnBadge = view.phase !== "ended"
        ? `<span class="turn-pill ${isMyTurn ? "your-turn" : "waiting"}">${isMyTurn ? "YOUR TURN" : "WAITING"}</span>`
        : "";

      root.innerHTML = `
        <div class="game-header-bar">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong>${active.token} ${esc(active.name)}'s Turn</strong>
            ${turnBadge}
            <span class="hint-text" style="margin:0;">${esc(diceStr)}</span>
            ${view.free_parking_jackpot ? `<span class="badge badge-accent">Pot: $${view.free_parking_pot}</span>` : ""}
          </div>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            ${view.phase === "ended" && (ctx.isLocal || ctx.isHost) ? `<button id="mon-rematch" class="btn btn-primary btn-sm">Play Again</button>` : ""}
            ${ctx.isHost ? `<button id="mon-lobby" class="btn btn-ghost btn-sm">Lobby</button>` : ""}
          </div>
        </div>

        <div class="dobble-scoreboard" style="margin-bottom:10px;">${playersBar}</div>

        <!-- Mobile Thumb-Zone Action Card (shown on phones/tablets without scrolling inside the board) -->
        <div class="card mon-mobile-bar">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>${diceVisualHtml || `<span class="hint-text" style="margin:0;">${esc(diceStr)}</span>`}</div>
            <div style="flex:1; min-width:180px;">${turnButtons}</div>
          </div>
          ${tradeBanner}
        </div>

        <div class="mon-layout">
          <div class="mon-board-scroll">
            <div class="mon-board">
              ${tilesHtml}
              <div class="mon-center">
                <div style="font-size:1.2rem; font-weight:900; margin-bottom:6px; letter-spacing:0.08em;">MONOPOLY</div>
                ${diceVisualHtml}
                ${turnButtons}
                ${tradeBanner}
                <div class="mon-inspector">
                  <strong>${esc(insp.name)}</strong>
                  ${insp.price ? ` — $${insp.price}${inspOwner ? ` (Owner: ${esc(inspOwner.name)})` : " (Unowned)"}` : ""}
                  ${insp.rent ? `<div class="hint-text" style="margin:2px 0 0;">Rent: $${insp.rent.join(" / $")} • House: $${insp.house_cost}</div>` : ""}
                </div>
              </div>
            </div>
          </div>

          <aside class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <h3 style="margin:0;">${esc(viewer.name)}'s Properties ($${viewer.cash})</h3>
              ${isMyTurn && otherPlayers.length ? `<button id="mon-toggle-trade" class="btn btn-ghost btn-sm">${showTradeBox ? "Close Trade" : "Trade"}</button>` : ""}
            </div>
            ${tradeFormHtml}
            <div class="mon-props-list">${myPropsHtml}</div>
            <h3 style="margin:14px 0 8px;">Recent Events</h3>
            <div class="log-feed" style="max-height:190px;">
              ${view.log.slice().reverse().map((l) => `<div class="log-entry">${esc(l)}</div>`).join("")}
            </div>
          </aside>
        </div>
      `;

      // Bind board tile inspection
      root.querySelectorAll("[data-tile]").forEach((el) => {
        el.onclick = () => {
          inspectedTileIdx = Number(el.dataset.tile);
          this.renderGame(root, view, ctx);
        };
      });

      const bindAll = (sel, fn) => { root.querySelectorAll(sel).forEach((el) => { el.onclick = fn; }); };
      bindAll("#mon-roll", () => ctx.sendAction({ type: "roll_dice" }, active.id));
      bindAll("#mon-bail", () => ctx.sendAction({ type: "pay_bail" }, active.id));
      bindAll("#mon-jcard", () => ctx.sendAction({ type: "use_jail_card" }, active.id));
      bindAll("#mon-buy", () => ctx.sendAction({ type: "buy_property" }, active.id));
      bindAll("#mon-skip", () => ctx.sendAction({ type: "skip_buy" }, active.id));
      bindAll("#mon-end", () => ctx.sendAction({ type: "end_turn" }, active.id));
      bindAll("#mon-bankrupt", () => ctx.sendAction({ type: "declare_bankruptcy" }, active.id));
      bindAll("#mon-tr-acc", () => ctx.sendAction({ type: "respond_trade", accept: true }, tr?.to_id));
      bindAll("#mon-tr-dec", () => ctx.sendAction({ type: "respond_trade", accept: false }, tr?.to_id));
      bindAll("#mon-rematch", () => ctx.sendAction({ type: "rematch" }));
      bindAll("#mon-lobby", () => ctx.backToLobby());
      bindAll("#mon-toggle-trade", () => { showTradeBox = !showTradeBox; this.renderGame(root, view, ctx); });
      const bind = bindAll;

      bind("#mon-tr-send", () => {
        const to_id = root.querySelector("#mon-tr-to").value;
        const offer_cash = Number(root.querySelector("#mon-tr-ocash").value || 0);
        const request_cash = Number(root.querySelector("#mon-tr-rcash").value || 0);
        const op = root.querySelector("#mon-tr-oprop").value;
        const rp = root.querySelector("#mon-tr-rprop").value;
        showTradeBox = false;
        ctx.sendAction({
          type: "propose_trade",
          to_id,
          offer_cash,
          request_cash,
          offer_props: op ? [Number(op)] : [],
          request_props: rp ? [Number(rp)] : [],
        }, active.id);
      });

      root.querySelectorAll("[data-build]").forEach((b) => { b.onclick = () => ctx.sendAction({ type: "build_house", tile_idx: Number(b.dataset.build) }, active.id); });
      root.querySelectorAll("[data-sellh]").forEach((b) => { b.onclick = () => ctx.sendAction({ type: "sell_house", tile_idx: Number(b.dataset.sellh) }, active.id); });
      root.querySelectorAll("[data-mort]").forEach((b) => { b.onclick = () => ctx.sendAction({ type: "mortgage", tile_idx: Number(b.dataset.mort) }, active.id); });
      root.querySelectorAll("[data-unmort]").forEach((b) => { b.onclick = () => ctx.sendAction({ type: "unmortgage", tile_idx: Number(b.dataset.unmort) }, active.id); });
    },
  };
})();
