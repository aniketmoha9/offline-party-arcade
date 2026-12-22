"""Monopoly-style board game engine for Party Arcade (2-6 players)."""

from __future__ import annotations

import random
from typing import Any

from games import register_engine

TOKENS = ["🚗", "🎩", "🐶", "🚀", "⛵", "💎"]
PLAYER_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4"]

# 40-space standard board
BOARD: list[dict[str, Any]] = [
    {"idx": 0, "name": "GO", "type": "go"},
    {"idx": 1, "name": "Mediterranean Ave", "type": "prop", "group": "brown", "price": 60, "house_cost": 50, "rent": [2, 10, 30, 90, 160, 250]},
    {"idx": 2, "name": "Community Chest", "type": "chest"},
    {"idx": 3, "name": "Baltic Ave", "type": "prop", "group": "brown", "price": 60, "house_cost": 50, "rent": [4, 20, 60, 180, 320, 450]},
    {"idx": 4, "name": "Income Tax", "type": "tax", "amount": 200},
    {"idx": 5, "name": "Reading Railroad", "type": "railroad", "group": "railroad", "price": 200},
    {"idx": 6, "name": "Oriental Ave", "type": "prop", "group": "lightblue", "price": 100, "house_cost": 50, "rent": [6, 30, 90, 270, 400, 550]},
    {"idx": 7, "name": "Chance", "type": "chance"},
    {"idx": 8, "name": "Vermont Ave", "type": "prop", "group": "lightblue", "price": 100, "house_cost": 50, "rent": [6, 30, 90, 270, 400, 550]},
    {"idx": 9, "name": "Connecticut Ave", "type": "prop", "group": "lightblue", "price": 120, "house_cost": 50, "rent": [8, 40, 100, 300, 450, 600]},
    {"idx": 10, "name": "Jail / Visiting", "type": "jail"},
    {"idx": 11, "name": "St. Charles Place", "type": "prop", "group": "pink", "price": 140, "house_cost": 100, "rent": [10, 50, 150, 450, 625, 750]},
    {"idx": 12, "name": "Electric Company", "type": "utility", "group": "utility", "price": 150},
    {"idx": 13, "name": "States Ave", "type": "prop", "group": "pink", "price": 140, "house_cost": 100, "rent": [10, 50, 150, 450, 625, 750]},
    {"idx": 14, "name": "Virginia Ave", "type": "prop", "group": "pink", "price": 160, "house_cost": 100, "rent": [12, 60, 180, 500, 700, 900]},
    {"idx": 15, "name": "Pennsylvania RR", "type": "railroad", "group": "railroad", "price": 200},
    {"idx": 16, "name": "St. James Place", "type": "prop", "group": "orange", "price": 180, "house_cost": 100, "rent": [14, 70, 200, 550, 750, 950]},
    {"idx": 17, "name": "Community Chest", "type": "chest"},
    {"idx": 18, "name": "Tennessee Ave", "type": "prop", "group": "orange", "price": 180, "house_cost": 100, "rent": [14, 70, 200, 550, 750, 950]},
    {"idx": 19, "name": "New York Ave", "type": "prop", "group": "orange", "price": 200, "house_cost": 100, "rent": [16, 80, 220, 600, 800, 1000]},
    {"idx": 20, "name": "Free Parking", "type": "parking"},
    {"idx": 21, "name": "Kentucky Ave", "type": "prop", "group": "red", "price": 220, "house_cost": 150, "rent": [18, 90, 250, 700, 875, 1050]},
    {"idx": 22, "name": "Chance", "type": "chance"},
    {"idx": 23, "name": "Indiana Ave", "type": "prop", "group": "red", "price": 220, "house_cost": 150, "rent": [18, 90, 250, 700, 875, 1050]},
    {"idx": 24, "name": "Illinois Ave", "type": "prop", "group": "red", "price": 240, "house_cost": 150, "rent": [20, 100, 300, 750, 925, 1100]},
    {"idx": 25, "name": "B. & O. Railroad", "type": "railroad", "group": "railroad", "price": 200},
    {"idx": 26, "name": "Atlantic Ave", "type": "prop", "group": "yellow", "price": 260, "house_cost": 150, "rent": [22, 110, 330, 800, 975, 1150]},
    {"idx": 27, "name": "Ventnor Ave", "type": "prop", "group": "yellow", "price": 260, "house_cost": 150, "rent": [22, 110, 330, 800, 975, 1150]},
    {"idx": 28, "name": "Water Works", "type": "utility", "group": "utility", "price": 150},
    {"idx": 29, "name": "Marvin Gardens", "type": "prop", "group": "yellow", "price": 280, "house_cost": 150, "rent": [24, 120, 360, 850, 1025, 1200]},
    {"idx": 30, "name": "Go To Jail", "type": "gotojail"},
    {"idx": 31, "name": "Pacific Ave", "type": "prop", "group": "green", "price": 300, "house_cost": 200, "rent": [26, 130, 390, 900, 1100, 1275]},
    {"idx": 32, "name": "North Carolina Ave", "type": "prop", "group": "green", "price": 300, "house_cost": 200, "rent": [26, 130, 390, 900, 1100, 1275]},
    {"idx": 33, "name": "Community Chest", "type": "chest"},
    {"idx": 34, "name": "Pennsylvania Ave", "type": "prop", "group": "green", "price": 320, "house_cost": 200, "rent": [28, 150, 450, 1000, 1200, 1400]},
    {"idx": 35, "name": "Short Line RR", "type": "railroad", "group": "railroad", "price": 200},
    {"idx": 36, "name": "Chance", "type": "chance"},
    {"idx": 37, "name": "Park Place", "type": "prop", "group": "darkblue", "price": 350, "house_cost": 200, "rent": [35, 175, 500, 1100, 1300, 1500]},
    {"idx": 38, "name": "Luxury Tax", "type": "tax", "amount": 100},
    {"idx": 39, "name": "Boardwalk", "type": "prop", "group": "darkblue", "price": 400, "house_cost": 200, "rent": [50, 200, 600, 1400, 1700, 2000]},
]

COLOR_GROUPS: dict[str, list[int]] = {}
for _tile in BOARD:
    if _tile["type"] == "prop":
        COLOR_GROUPS.setdefault(_tile["group"], []).append(_tile["idx"])

CHANCE_CARDS = [
    {"text": "Advance to GO (Collect $200)", "op": "move", "target": 0, "collect_go": True},
    {"text": "Advance to Illinois Ave", "op": "move", "target": 24, "collect_go": True},
    {"text": "Advance to St. Charles Place", "op": "move", "target": 11, "collect_go": True},
    {"text": "Take a trip to Reading Railroad", "op": "move", "target": 5, "collect_go": True},
    {"text": "Advance to Boardwalk", "op": "move", "target": 39, "collect_go": False},
    {"text": "Bank pays you dividend of $50", "op": "cash", "amount": 50},
    {"text": "Your building loan matures — Collect $150", "op": "cash", "amount": 150},
    {"text": "Speeding fine — Pay $15", "op": "cash", "amount": -15},
    {"text": "Go Back 3 Spaces", "op": "back", "steps": 3},
    {"text": "Go directly to Jail! Do not pass GO.", "op": "jail"},
    {"text": "Get Out of Jail Free Card!", "op": "jail_card"},
    {"text": "General repairs: Pay $25 per house, $100 per hotel", "op": "repairs", "house": 25, "hotel": 100},
]

CHEST_CARDS = [
    {"text": "Advance to GO (Collect $200)", "op": "move", "target": 0, "collect_go": True},
    {"text": "Bank error in your favor — Collect $200", "op": "cash", "amount": 200},
    {"text": "Doctor's fee — Pay $50", "op": "cash", "amount": -50},
    {"text": "From sale of stock you get $50", "op": "cash", "amount": 50},
    {"text": "Income tax refund — Collect $20", "op": "cash", "amount": 20},
    {"text": "Life insurance matures — Collect $100", "op": "cash", "amount": 100},
    {"text": "Hospital fees — Pay $100", "op": "cash", "amount": -100},
    {"text": "Holiday fund matures — Receive $100", "op": "cash", "amount": 100},
    {"text": "You inherit $100", "op": "cash", "amount": 100},
    {"text": "Go to Jail! Do not pass GO.", "op": "jail"},
    {"text": "Get Out of Jail Free Card!", "op": "jail_card"},
    {"text": "Street repairs: Pay $40 per house, $115 per hotel", "op": "repairs", "house": 40, "hotel": 115},
]


def owns_full_group(props: dict[str, dict[str, Any]], owner_id: str, group: str) -> bool:
    idxs = COLOR_GROUPS.get(group, [])
    if not idxs:
        return False
    return all(props[str(i)]["owner"] == owner_id and not props[str(i)]["mortgaged"] for i in idxs)


def calculate_rent(
    props: dict[str, dict[str, Any]],
    tile_idx: int,
    dice_total: int,
) -> int:
    tile = BOARD[tile_idx]
    pstate = props[str(tile_idx)]
    owner = pstate["owner"]
    if not owner or pstate["mortgaged"]:
        return 0

    ttype = tile["type"]
    if ttype == "prop":
        houses = pstate["houses"]
        if houses == 0 and owns_full_group(props, owner, tile["group"]):
            return tile["rent"][0] * 2
        return tile["rent"][houses]
    if ttype == "railroad":
        owned_rr = sum(
            1
            for i in (5, 15, 25, 35)
            if props[str(i)]["owner"] == owner and not props[str(i)]["mortgaged"]
        )
        return 25 * (2 ** max(0, owned_rr - 1))
    if ttype == "utility":
        owned_u = sum(
            1
            for i in (12, 28)
            if props[str(i)]["owner"] == owner and not props[str(i)]["mortgaged"]
        )
        mult = 10 if owned_u >= 2 else 4
        return mult * max(2, dice_total)
    return 0


class MonopolyEngine:
    id = "monopoly"
    name = "Monopoly"
    min_players = 2
    max_players = 6

    def default_settings(self) -> dict[str, Any]:
        return {
            "starting_cash": 1500,
            "free_parking_jackpot": False,
            "fast_start": False,  # Deal 2 random properties to each player at start
        }

    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]:
        if len(players) < 2:
            raise ValueError("Monopoly requires at least 2 players")
        cash = int(settings.get("starting_cash", 1500))
        props: dict[str, dict[str, Any]] = {}
        buyable_indices = []
        for tile in BOARD:
            if tile["type"] in ("prop", "railroad", "utility"):
                props[str(tile["idx"])] = {"owner": None, "houses": 0, "mortgaged": False}
                buyable_indices.append(tile["idx"])

        roster = []
        for idx, p in enumerate(players[:6]):
            roster.append(
                {
                    "id": p["id"],
                    "name": p["name"],
                    "token": TOKENS[idx % len(TOKENS)],
                    "color": PLAYER_COLORS[idx % len(PLAYER_COLORS)],
                    "pos": 0,
                    "cash": cash,
                    "in_jail": False,
                    "jail_turns": 0,
                    "jail_cards": 0,
                    "bankrupt": False,
                }
            )

        log = [f"🎩 Monopoly started! Everyone begins on GO with ${cash}."]
        if settings.get("fast_start"):
            random.shuffle(buyable_indices)
            for p in roster:
                dealt = []
                for _ in range(2):
                    if buyable_indices:
                        ti = buyable_indices.pop()
                        props[str(ti)]["owner"] = p["id"]
                        dealt.append(BOARD[ti]["name"])
                log.append(f"⚡ Fast Start: {p['name']} received {', '.join(dealt)}.")

        chance_deck = list(range(len(CHANCE_CARDS)))
        chest_deck = list(range(len(CHEST_CARDS)))
        random.shuffle(chance_deck)
        random.shuffle(chest_deck)

        return {
            "board": BOARD,
            "players": roster,
            "props": props,
            "turn_idx": 0,
            "phase": "await_roll",  # "await_roll" | "await_buy" | "turn_end" | "debt" | "ended"
            "last_dice": None,
            "doubles_count": 0,
            "pending_buy_idx": None,
            "debt_creditor_id": None,  # None = Bank, or player_id
            "free_parking_pot": 0,
            "free_parking_jackpot": bool(settings.get("free_parking_jackpot", False)),
            "chance_deck": chance_deck,
            "chest_deck": chest_deck,
            "pending_trade": None,
            "winner_id": None,
            "log": log,
            "settings": dict(settings),
        }

    def _get_player(self, state: dict[str, Any], pid: str) -> dict[str, Any] | None:
        for p in state["players"]:
            if p["id"] == pid:
                return p
        return None

    def _advance_turn(self, state: dict[str, Any]) -> dict[str, Any]:
        n = len(state["players"])
        idx = state["turn_idx"]
        for _ in range(n):
            idx = (idx + 1) % n
            if not state["players"][idx]["bankrupt"]:
                break
        return {
            **state,
            "turn_idx": idx,
            "phase": "await_roll",
            "doubles_count": 0,
            "pending_buy_idx": None,
            "debt_creditor_id": None,
            "pending_trade": None,
        }

    def _check_winner(self, state: dict[str, Any]) -> dict[str, Any]:
        solvent = [p for p in state["players"] if not p["bankrupt"]]
        if len(solvent) == 1:
            winner = solvent[0]
            log = list(state["log"])
            log.append(f"🏆 {winner['name']} wins Monopoly!")
            return {**state, "phase": "ended", "winner_id": winner["id"], "log": log}
        return state

    def _resolve_landing(
        self,
        state: dict[str, Any],
        player: dict[str, Any],
        dice_total: int,
        is_doubles: bool,
    ) -> dict[str, Any]:
        pos = player["pos"]
        tile = BOARD[pos]
        ttype = tile["type"]
        log = list(state["log"])
        props = {k: dict(v) for k, v in state["props"].items()}
        pot = state["free_parking_pot"]

        if ttype in ("prop", "railroad", "utility"):
            pstate = props[str(pos)]
            if pstate["owner"] is None:
                return {
                    **state,
                    "phase": "await_buy",
                    "pending_buy_idx": pos,
                    "log": log,
                }
            if pstate["owner"] != player["id"] and not pstate["mortgaged"]:
                rent = calculate_rent(props, pos, dice_total)
                owner = self._get_player(state, pstate["owner"])
                player["cash"] -= rent
                if owner:
                    owner["cash"] += rent
                log.append(f"💸 {player['name']} paid ${rent} rent to {owner['name'] if owner else 'owner'} for {tile['name']}.")
                if player["cash"] < 0:
                    return {
                        **state,
                        "phase": "debt",
                        "debt_creditor_id": pstate["owner"],
                        "log": log,
                    }

        elif ttype == "tax":
            amt = tile["amount"]
            player["cash"] -= amt
            if state["free_parking_jackpot"]:
                pot += amt
            log.append(f"🏛️ {player['name']} paid ${amt} {tile['name']}.")
            if player["cash"] < 0:
                return {**state, "phase": "debt", "debt_creditor_id": None, "free_parking_pot": pot, "log": log}

        elif ttype == "parking" and state["free_parking_jackpot"] and pot > 0:
            player["cash"] += pot
            log.append(f"🅿️ {player['name']} collected ${pot} from Free Parking!")
            pot = 0

        elif ttype == "gotojail":
            player["pos"] = 10
            player["in_jail"] = True
            player["jail_turns"] = 0
            log.append(f"🚔 {player['name']} was sent straight to Jail!")
            return {**state, "phase": "turn_end", "doubles_count": 0, "free_parking_pot": pot, "log": log}

        elif ttype in ("chance", "chest"):
            is_chance = ttype == "chance"
            deck_key = "chance_deck" if is_chance else "chest_deck"
            cards = CHANCE_CARDS if is_chance else CHEST_CARDS
            deck = list(state[deck_key])
            if not deck:
                deck = list(range(len(cards)))
                random.shuffle(deck)
            card_idx = deck.pop(0)
            deck.append(card_idx)
            card = cards[card_idx]
            label = "Chance" if is_chance else "Community Chest"
            log.append(f"🃏 {label}: {card['text']}")
            state = {**state, deck_key: deck, "free_parking_pot": pot, "log": log}

            op = card["op"]
            if op == "cash":
                amt = card["amount"]
                player["cash"] += amt
                if amt < 0 and state["free_parking_jackpot"]:
                    state["free_parking_pot"] += -amt
                if player["cash"] < 0:
                    return {**state, "phase": "debt", "debt_creditor_id": None}
            elif op == "jail":
                player["pos"] = 10
                player["in_jail"] = True
                player["jail_turns"] = 0
                return {**state, "phase": "turn_end", "doubles_count": 0}
            elif op == "jail_card":
                player["jail_cards"] += 1
            elif op == "repairs":
                houses = sum(v["houses"] for v in props.values() if v["owner"] == player["id"] and v["houses"] < 5)
                hotels = sum(1 for v in props.values() if v["owner"] == player["id"] and v["houses"] == 5)
                bill = houses * card["house"] + hotels * card["hotel"]
                if bill > 0:
                    player["cash"] -= bill
                    log.append(f"🔧 {player['name']} paid ${bill} for repairs.")
                    if player["cash"] < 0:
                        return {**state, "phase": "debt", "debt_creditor_id": None, "log": log}
            elif op == "move":
                target = card["target"]
                if card.get("collect_go") and target <= player["pos"] and target != player["pos"]:
                    player["cash"] += 200
                    log.append(f"💵 {player['name']} passed GO (+$200)!")
                elif target == 0:
                    player["cash"] += 200
                    log.append(f"💵 {player['name']} landed on GO (+$200)!")
                player["pos"] = target
                return self._resolve_landing({**state, "log": log}, player, dice_total, is_doubles)
            elif op == "back":
                player["pos"] = (player["pos"] - card["steps"]) % 40
                return self._resolve_landing(state, player, dice_total, is_doubles)

            next_phase = "await_roll" if is_doubles and not player["in_jail"] else "turn_end"
            return {**state, "phase": next_phase}

        next_phase = "await_roll" if is_doubles and not player["in_jail"] else "turn_end"
        return {**state, "phase": next_phase, "free_parking_pot": pot, "log": log}

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            new_state = self.create_state(state["players"], state["settings"])
            return new_state, [{"type": "toast", "message": "New Monopoly game started!"}]

        if state["phase"] == "ended":
            raise ValueError("Game is already over")

        # Trade response can come from the recipient player even off-turn
        if atype == "respond_trade":
            trade = state.get("pending_trade")
            if not trade or trade["to_id"] != player_id:
                raise ValueError("No pending trade for you")
            if action.get("accept"):
                players = [dict(p) for p in state["players"]]
                props = {k: dict(v) for k, v in state["props"].items()}
                sender = next(p for p in players if p["id"] == trade["from_id"])
                recip = next(p for p in players if p["id"] == trade["to_id"])
                if sender["cash"] < trade["offer_cash"] or recip["cash"] < trade["request_cash"]:
                    raise ValueError("Insufficient cash for trade")
                for ti in trade["offer_props"]:
                    if props[str(ti)]["owner"] != sender["id"] or props[str(ti)]["houses"] > 0:
                        raise ValueError("Offered property invalid or has buildings")
                for ti in trade["request_props"]:
                    if props[str(ti)]["owner"] != recip["id"] or props[str(ti)]["houses"] > 0:
                        raise ValueError("Requested property invalid or has buildings")

                sender["cash"] += trade["request_cash"] - trade["offer_cash"]
                recip["cash"] += trade["offer_cash"] - trade["request_cash"]
                for ti in trade["offer_props"]:
                    props[str(ti)]["owner"] = recip["id"]
                for ti in trade["request_props"]:
                    props[str(ti)]["owner"] = sender["id"]

                log = list(state["log"])
                log.append(f"🤝 {sender['name']} and {recip['name']} completed a trade!")
                return {**state, "players": players, "props": props, "pending_trade": None, "log": log}, [
                    {"type": "toast", "message": "Trade accepted!"}
                ]
            log = list(state["log"])
            log.append("❌ Trade offer declined.")
            return {**state, "pending_trade": None, "log": log}, [{"type": "toast", "message": "Trade declined."}]

        active = state["players"][state["turn_idx"]]
        if player_id != active["id"]:
            raise ValueError("Not your turn")

        players = [dict(p) for p in state["players"]]
        player = players[state["turn_idx"]]
        props = {k: dict(v) for k, v in state["props"].items()}
        log = list(state["log"])

        if atype == "pay_bail":
            if not player["in_jail"] or state["phase"] != "await_roll":
                raise ValueError("Not in Jail awaiting roll")
            if player["cash"] < 50:
                raise ValueError("Need $50 to pay bail")
            player["cash"] -= 50
            player["in_jail"] = False
            player["jail_turns"] = 0
            log.append(f"🔓 {player['name']} paid $50 bail and left Jail.")
            return {**state, "players": players, "log": log}, [{"type": "toast", "message": f"{player['name']} left Jail!"}]

        if atype == "use_jail_card":
            if not player["in_jail"] or state["phase"] != "await_roll":
                raise ValueError("Not in Jail awaiting roll")
            if player["jail_cards"] <= 0:
                raise ValueError("No Get Out of Jail Free card")
            player["jail_cards"] -= 1
            player["in_jail"] = False
            player["jail_turns"] = 0
            log.append(f"🃏 {player['name']} used a Get Out of Jail Free card!")
            return {**state, "players": players, "log": log}, [{"type": "toast", "message": f"{player['name']} left Jail!"}]

        if atype == "roll_dice":
            if state["phase"] != "await_roll":
                raise ValueError("Cannot roll right now")
            d1, d2 = random.randint(1, 6), random.randint(1, 6)
            total = d1 + d2
            is_doubles = d1 == d2

            if player["in_jail"]:
                if is_doubles:
                    player["in_jail"] = False
                    player["jail_turns"] = 0
                    log.append(f"🎲 {player['name']} rolled doubles ({d1}+{d2}) and escaped Jail!")
                    is_doubles = False  # Monopoly rule: escaping via doubles ends extra roll
                else:
                    player["jail_turns"] += 1
                    if player["jail_turns"] >= 3:
                        player["cash"] -= 50
                        player["in_jail"] = False
                        player["jail_turns"] = 0
                        log.append(f"🎲 {player['name']} rolled {d1}+{d2} (3rd try), paid $50 bail, and moved.")
                        if player["cash"] < 0:
                            return {**state, "players": players, "last_dice": [d1, d2], "phase": "debt", "debt_creditor_id": None, "log": log}, []
                    else:
                        log.append(f"🎲 {player['name']} rolled {d1}+{d2} — stays in Jail ({player['jail_turns']}/3).")
                        return {**state, "players": players, "last_dice": [d1, d2], "phase": "turn_end", "log": log}, []
            else:
                doubles_count = state["doubles_count"] + 1 if is_doubles else 0
                if is_doubles and doubles_count >= 3:
                    player["pos"] = 10
                    player["in_jail"] = True
                    player["jail_turns"] = 0
                    log.append(f"🚔 {player['name']} rolled 3 doubles in a row ({d1}+{d2}) — straight to Jail!")
                    return {**state, "players": players, "last_dice": [d1, d2], "doubles_count": 0, "phase": "turn_end", "log": log}, []
                state = {**state, "doubles_count": doubles_count}

            old_pos = player["pos"]
            new_pos = (old_pos + total) % 40
            if new_pos < old_pos:
                player["cash"] += 200
                log.append(f"🎲 {player['name']} rolled {d1}+{d2}={total}, passed GO (+$200), landed on {BOARD[new_pos]['name']}.")
            else:
                log.append(f"🎲 {player['name']} rolled {d1}+{d2}={total} and landed on {BOARD[new_pos]['name']}.")
            player["pos"] = new_pos

            next_state = self._resolve_landing(
                {**state, "players": players, "last_dice": [d1, d2], "log": log},
                player,
                total,
                is_doubles,
            )
            return next_state, []

        if atype == "buy_property":
            if state["phase"] != "await_buy" or state["pending_buy_idx"] is None:
                raise ValueError("No property to buy")
            ti = state["pending_buy_idx"]
            tile = BOARD[ti]
            if player["cash"] < tile["price"]:
                raise ValueError("Insufficient cash")
            player["cash"] -= tile["price"]
            props[str(ti)]["owner"] = player["id"]
            log.append(f"🏠 {player['name']} bought {tile['name']} for ${tile['price']}.")
            next_phase = "await_roll" if state["doubles_count"] > 0 and not player["in_jail"] else "turn_end"
            return {
                **state,
                "players": players,
                "props": props,
                "phase": next_phase,
                "pending_buy_idx": None,
                "log": log,
            }, [{"type": "toast", "message": f"{player['name']} bought {tile['name']}!"}]

        if atype == "skip_buy":
            if state["phase"] != "await_buy":
                raise ValueError("Nothing to skip")
            ti = state["pending_buy_idx"]
            log.append(f"⏭️ {player['name']} passed on {BOARD[ti]['name']}.")
            next_phase = "await_roll" if state["doubles_count"] > 0 and not player["in_jail"] else "turn_end"
            return {**state, "phase": next_phase, "pending_buy_idx": None, "log": log}, []

        if atype == "build_house":
            ti = int(action.get("tile_idx", -1))
            if str(ti) not in props or BOARD[ti]["type"] != "prop":
                raise ValueError("Cannot build on that tile")
            tile = BOARD[ti]
            pstate = props[str(ti)]
            if pstate["owner"] != player["id"]:
                raise ValueError("You don't own that property")
            if not owns_full_group(props, player["id"], tile["group"]):
                raise ValueError("Own all unmortgaged properties in this color group first")
            if pstate["houses"] >= 5:
                raise ValueError("Already has a Hotel")
            group_idxs = COLOR_GROUPS[tile["group"]]
            min_h = min(props[str(i)]["houses"] for i in group_idxs)
            if pstate["houses"] > min_h:
                raise ValueError("Build evenly across properties in the color group")
            cost = tile["house_cost"]
            if player["cash"] < cost:
                raise ValueError(f"Need ${cost} to build")
            player["cash"] -= cost
            pstate["houses"] += 1
            label = "Hotel 🏨" if pstate["houses"] == 5 else f"House #{pstate['houses']} 🏠"
            log.append(f"🔨 {player['name']} built a {label} on {tile['name']} (-${cost}).")
            return {**state, "players": players, "props": props, "log": log}, []

        if atype == "sell_house":
            ti = int(action.get("tile_idx", -1))
            if str(ti) not in props or BOARD[ti]["type"] != "prop":
                raise ValueError("Invalid property")
            tile = BOARD[ti]
            pstate = props[str(ti)]
            if pstate["owner"] != player["id"] or pstate["houses"] <= 0:
                raise ValueError("No houses to sell here")
            group_idxs = COLOR_GROUPS[tile["group"]]
            max_h = max(props[str(i)]["houses"] for i in group_idxs)
            if pstate["houses"] < max_h:
                raise ValueError("Sell evenly from properties with the most houses first")
            refund = tile["house_cost"] // 2
            pstate["houses"] -= 1
            player["cash"] += refund
            log.append(f"💵 {player['name']} sold a building on {tile['name']} (+${refund}).")
            next_phase = "turn_end" if state["phase"] == "debt" and player["cash"] >= 0 else state["phase"]
            return {**state, "players": players, "props": props, "phase": next_phase, "log": log}, []

        if atype == "mortgage":
            ti = int(action.get("tile_idx", -1))
            if str(ti) not in props:
                raise ValueError("Invalid property")
            pstate = props[str(ti)]
            tile = BOARD[ti]
            if pstate["owner"] != player["id"]:
                raise ValueError("Not your property")
            if pstate["mortgaged"]:
                raise ValueError("Already mortgaged")
            if tile["type"] == "prop":
                if any(props[str(i)]["houses"] > 0 for i in COLOR_GROUPS[tile["group"]]):
                    raise ValueError("Sell all houses in this color group before mortgaging")
            val = tile["price"] // 2
            pstate["mortgaged"] = True
            player["cash"] += val
            log.append(f"🏦 {player['name']} mortgaged {tile['name']} (+${val}).")
            next_phase = "turn_end" if state["phase"] == "debt" and player["cash"] >= 0 else state["phase"]
            return {**state, "players": players, "props": props, "phase": next_phase, "log": log}, []

        if atype == "unmortgage":
            ti = int(action.get("tile_idx", -1))
            if str(ti) not in props:
                raise ValueError("Invalid property")
            pstate = props[str(ti)]
            tile = BOARD[ti]
            if pstate["owner"] != player["id"] or not pstate["mortgaged"]:
                raise ValueError("Property is not mortgaged by you")
            cost = int((tile["price"] // 2) * 1.1)
            if player["cash"] < cost:
                raise ValueError(f"Need ${cost} to unmortgage")
            player["cash"] -= cost
            pstate["mortgaged"] = False
            log.append(f"🏦 {player['name']} unmortgaged {tile['name']} (-${cost}).")
            return {**state, "players": players, "props": props, "log": log}, []

        if atype == "propose_trade":
            to_id = action.get("to_id")
            recip = next((p for p in players if p["id"] == to_id and not p["bankrupt"]), None)
            if not recip or recip["id"] == player["id"]:
                raise ValueError("Invalid trade recipient")
            offer_cash = max(0, int(action.get("offer_cash", 0)))
            request_cash = max(0, int(action.get("request_cash", 0)))
            offer_props = [int(i) for i in action.get("offer_props", [])]
            request_props = [int(i) for i in action.get("request_props", [])]
            if offer_cash > player["cash"] or request_cash > recip["cash"]:
                raise ValueError("Trade cash exceeds player balance")
            trade = {
                "from_id": player["id"],
                "from_name": player["name"],
                "to_id": recip["id"],
                "to_name": recip["name"],
                "offer_cash": offer_cash,
                "request_cash": request_cash,
                "offer_props": offer_props,
                "request_props": request_props,
            }
            log.append(f"📜 {player['name']} sent a trade offer to {recip['name']}.")
            return {**state, "pending_trade": trade, "log": log}, [{"type": "toast", "message": f"Trade sent to {recip['name']}"}]

        if atype == "declare_bankruptcy":
            if state["phase"] != "debt":
                raise ValueError("Only declare bankruptcy when in debt")
            creditor_id = state["debt_creditor_id"]
            for ti, pstate in props.items():
                if pstate["owner"] == player["id"]:
                    pstate["houses"] = 0
                    if creditor_id:
                        pstate["owner"] = creditor_id
                    else:
                        pstate["owner"] = None
                        pstate["mortgaged"] = False
            player["cash"] = 0
            player["bankrupt"] = True
            log.append(f"💥 {player['name']} declared bankruptcy!")
            next_state = self._check_winner({**state, "players": players, "props": props, "log": log})
            if next_state["phase"] != "ended":
                next_state = self._advance_turn(next_state)
            return next_state, [{"type": "toast", "message": f"{player['name']} is bankrupt!"}]

        if atype == "end_turn":
            if state["phase"] != "turn_end":
                raise ValueError("Finish your roll/action before ending turn")
            next_state = self._advance_turn({**state, "players": players, "props": props, "log": log})
            return next_state, []

        raise ValueError(f"Unknown Monopoly action: {atype}")

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "game_id": self.id,
            "board": state["board"],
            "players": state["players"],
            "props": state["props"],
            "turn_idx": state["turn_idx"],
            "phase": state["phase"],
            "last_dice": state["last_dice"],
            "doubles_count": state["doubles_count"],
            "pending_buy_idx": state["pending_buy_idx"],
            "free_parking_pot": state["free_parking_pot"],
            "free_parking_jackpot": state["free_parking_jackpot"],
            "pending_trade": state["pending_trade"],
            "winner_id": state["winner_id"],
            "log": state["log"][-24:],
        }


register_engine("monopoly", MonopolyEngine())
