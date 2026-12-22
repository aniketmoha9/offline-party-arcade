"""Dobble (Spot It!) engine using a true PG(2, 7) projective plane (57 cards, 8 symbols/card)."""

from __future__ import annotations

import random
import time
from typing import Any

from games import register_engine


def generate_dobble_deck(order: int = 7) -> list[list[int]]:
    """Generate a projective plane deck of n^2 + n + 1 cards with n + 1 symbols per card."""
    cards: list[list[int]] = []
    # Card 0: [0, 1, ..., n]
    cards.append(list(range(order + 1)))

    # Next n cards: [0] + [n+1 + i*n + j]
    for i in range(order):
        card = [0] + [order + 1 + i * order + j for j in range(order)]
        cards.append(card)

    # Remaining n^2 cards
    for i in range(order):
        for j in range(order):
            card = [i + 1] + [
                order + 1 + k * order + ((j + i * k) % order) for k in range(order)
            ]
            cards.append(card)

    return cards


def _build_card_layout(symbols: list[int], seed: int | None = None) -> list[dict[str, Any]]:
    """Assign randomized positions, scales, and rotations on a circular card."""
    rng = random.Random(seed)
    syms = symbols[:]
    rng.shuffle(syms)
    # 1 center-ish slot + 7 ring slots for 8 symbols
    slots = [(50, 50)]
    base_angle = rng.uniform(0, 360)
    for idx in range(len(syms) - 1):
        ang_deg = base_angle + idx * (360 / (len(syms) - 1)) + rng.uniform(-10, 10)
        rad = ang_deg * 3.14159265 / 180.0
        dist = rng.uniform(27, 31)
        import math

        x = round(50 + dist * math.cos(rad), 1)
        y = round(50 + dist * math.sin(rad), 1)
        slots.append((x, y))

    rng.shuffle(slots)
    items = []
    for sym, (x, y) in zip(syms, slots):
        items.append(
            {
                "sym": sym,
                "x": x,
                "y": y,
                "rot": rng.randint(-35, 35),
                "scale": round(rng.uniform(0.84, 1.18), 2),
            }
        )
    return items


class DobbleEngine:
    id = "dobble"
    name = "Dobble (Spot It!)"
    min_players = 2
    max_players = 6

    def default_settings(self) -> dict[str, Any]:
        return {
            "deck_size": 30,     # 20, 30, or 56 (plus player starting cards)
            "penalty_sec": 1.5,  # Wrong-tap freeze duration
        }

    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]:
        if len(players) < 2:
            raise ValueError("Dobble requires at least 2 players")
        raw_deck = generate_dobble_deck(7)
        random.shuffle(raw_deck)

        limit = int(settings.get("deck_size", 30))
        needed = min(len(raw_deck), max(len(players) + 5, limit))
        deck = raw_deck[:needed]

        player_cards: dict[str, list[dict[str, Any]]] = {}
        for p in players:
            card_syms = deck.pop()
            player_cards[p["id"]] = _build_card_layout(card_syms)

        center_syms = deck.pop()
        center_card = _build_card_layout(center_syms)

        return {
            "players": [{"id": p["id"], "name": p["name"]} for p in players],
            "scores": {p["id"]: 0 for p in players},
            "player_cards": player_cards,
            "center_card": center_card,
            "deck": deck,
            "cooldowns": {},  # player_id -> unix timestamp
            "penalty_sec": float(settings.get("penalty_sec", 1.5)),
            "round_num": 1,
            "last_claim": None,
            "winner": None,
            "settings": dict(settings),
        }

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            new_state = self.create_state(state["players"], state["settings"])
            return new_state, [{"type": "toast", "message": "New Dobble deck dealt!"}]

        if atype != "spot":
            raise ValueError(f"Unknown action: {atype}")

        if state["winner"] is not None:
            raise ValueError("Game is already over")

        if player_id not in state["player_cards"]:
            raise ValueError("Player is not in this game")

        now = time.time()
        until = state["cooldowns"].get(player_id, 0.0)
        if now < until:
            raise ValueError(f"Frozen for {until - now:.1f}s after a miss!")

        sym = int(action.get("sym", -1))
        p_syms = {item["sym"] for item in state["player_cards"][player_id]}
        c_syms = {item["sym"] for item in state["center_card"]}

        if sym in p_syms and sym in c_syms:
            # Valid match! Player takes center card as their new card
            scores = dict(state["scores"])
            scores[player_id] = scores.get(player_id, 0) + 1
            player_cards = dict(state["player_cards"])
            player_cards[player_id] = _build_card_layout([item["sym"] for item in state["center_card"]])

            deck = [c[:] for c in state["deck"]]
            winner = None
            center_card = state["center_card"]
            events: list[dict[str, Any]] = []
            pname = next((p["name"] for p in state["players"] if p["id"] == player_id), "Player")

            if deck:
                next_syms = deck.pop()
                center_card = _build_card_layout(next_syms)
            else:
                top_score = max(scores.values())
                winners = [p["name"] for p in state["players"] if scores[p["id"]] == top_score]
                winner = ", ".join(winners)
                events.append({"type": "toast", "message": f"🏆 {winner} wins Dobble!"})

            new_state = {
                **state,
                "scores": scores,
                "player_cards": player_cards,
                "center_card": center_card,
                "deck": deck,
                "cooldowns": {},
                "round_num": state["round_num"] + 1,
                "last_claim": {"player_id": player_id, "name": pname, "sym": sym},
                "winner": winner,
            }
            return new_state, events

        # Miss -> apply brief freeze penalty
        cooldowns = dict(state["cooldowns"])
        cooldowns[player_id] = now + state["penalty_sec"]
        new_state = {**state, "cooldowns": cooldowns}
        return new_state, [{"type": "miss", "player_id": player_id, "sym": sym}]

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        now = time.time()
        return {
            "game_id": self.id,
            "players": state["players"],
            "scores": state["scores"],
            "center_card": state["center_card"],
            "your_card": state["player_cards"].get(viewer_id),
            "player_cards": state["player_cards"],
            "cards_left": len(state["deck"]),
            "round_num": state["round_num"],
            "last_claim": state["last_claim"],
            "winner": state["winner"],
            "cooldown_ms": max(0, int((state["cooldowns"].get(viewer_id, 0.0) - now) * 1000)),
        }


register_engine("dobble", DobbleEngine())
