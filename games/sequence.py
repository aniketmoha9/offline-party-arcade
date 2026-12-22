"""Sequence board game engine for Party Arcade (2, 3, or 4 players / 2v2 teams)."""

from __future__ import annotations

import random
from typing import Any

from games import register_engine

BOARD_LAYOUT: list[list[str]] = [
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
]

SUITS = ("S", "H", "D", "C")
RANKS = ("2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A")
TWO_EYED_JACKS = {"JD", "JC"}  # Wild: place anywhere empty
ONE_EYED_JACKS = {"JH", "JS"}  # Remove: remove opponent non-locked chip


def build_two_decks() -> list[str]:
    deck = [f"{r}{s}" for _ in range(2) for s in SUITS for r in RANKS]
    random.shuffle(deck)
    return deck


def find_team_sequences(chips: list[list[int | None]], team: int) -> tuple[list[list[tuple[int, int]]], set[tuple[int, int]]]:
    """Find valid non-overlapping (at most 1 shared cell) 5-in-a-row sequences for a team."""
    candidate_lines: list[list[tuple[int, int]]] = []
    directions = ((0, 1), (1, 0), (1, 1), (1, -1))

    for r in range(10):
        for c in range(10):
            for dr, dc in directions:
                coords = [(r + k * dr, c + k * dc) for k in range(5)]
                if not all(0 <= rr < 10 and 0 <= cc < 10 for rr, cc in coords):
                    continue
                if all(
                    BOARD_LAYOUT[rr][cc] == "FREE" or chips[rr][cc] == team
                    for rr, cc in coords
                ):
                    candidate_lines.append(coords)

    chosen: list[list[tuple[int, int]]] = []
    for line in candidate_lines:
        line_set = set(line)
        if all(len(line_set & set(existing)) <= 1 for existing in chosen):
            chosen.append(line)

    locked_cells: set[tuple[int, int]] = set()
    for line in chosen:
        for rr, cc in line:
            if BOARD_LAYOUT[rr][cc] != "FREE":
                locked_cells.add((rr, cc))

    return chosen, locked_cells


def is_dead_card(card: str, chips: list[list[int | None]]) -> bool:
    if card in TWO_EYED_JACKS or card in ONE_EYED_JACKS:
        return False
    for r in range(10):
        for c in range(10):
            if BOARD_LAYOUT[r][c] == card and chips[r][c] is None:
                return False
    return True


class SequenceEngine:
    id = "sequence"
    name = "Sequence"
    min_players = 2
    max_players = 4

    def default_settings(self) -> dict[str, Any]:
        return {
            "target_sequences": 2,  # 1 or 2
        }

    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]:
        count = len(players)
        if count < 2 or count > 4:
            raise ValueError("Sequence supports 2, 3, or 4 players")

        # 4 players -> 2 teams (alternating seats: 0, 1, 0, 1)
        if count == 4:
            team_map = [0, 1, 0, 1]
            hand_size = 6
            team_names = ["Red Team", "Blue Team"]
        elif count == 3:
            team_map = [0, 1, 2]
            hand_size = 6
            team_names = [players[0]["name"], players[1]["name"], players[2]["name"]]
        else:
            team_map = [0, 1]
            hand_size = 7
            team_names = [players[0]["name"], players[1]["name"]]

        target_seq = int(settings.get("target_sequences", 1 if count == 3 else 2))
        target_seq = max(1, min(2, target_seq))

        deck = build_two_decks()
        hands: dict[str, list[str]] = {}
        seated_players = []
        for idx, p in enumerate(players):
            hands[p["id"]] = [deck.pop() for _ in range(hand_size)]
            seated_players.append(
                {
                    "id": p["id"],
                    "name": p["name"],
                    "team": team_map[idx],
                    "seat": idx,
                }
            )

        return {
            "board": BOARD_LAYOUT,
            "chips": [[None for _ in range(10)] for _ in range(10)],
            "players": seated_players,
            "team_names": team_names,
            "hands": hands,
            "deck": deck,
            "discard": [],
            "turn_idx": 0,
            "target_sequences": target_seq,
            "team_sequences": {t: 0 for t in range(len(team_names))},
            "locked_cells": [],
            "dead_replaced_this_turn": False,
            "last_move": None,
            "winner_team": None,
            "settings": dict(settings),
        }

    def _draw_card(self, deck: list[str], discard: list[str]) -> str | None:
        if not deck and discard:
            deck.extend(discard)
            discard.clear()
            random.shuffle(deck)
        return deck.pop() if deck else None

    def _recompute_sequences(self, chips: list[list[int | None]], num_teams: int) -> tuple[dict[int, int], list[list[int]]]:
        team_counts: dict[int, int] = {}
        all_locked: set[tuple[int, int]] = set()
        for t in range(num_teams):
            lines, locked = find_team_sequences(chips, t)
            team_counts[t] = len(lines)
            all_locked |= locked
        return team_counts, [[r, c] for (r, c) in sorted(all_locked)]

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            new_state = self.create_state(state["players"], state["settings"])
            return new_state, [{"type": "toast", "message": "New Sequence game started!"}]

        if state["winner_team"] is not None:
            raise ValueError("Game is already over")

        active = state["players"][state["turn_idx"]]
        if player_id != active["id"]:
            raise ValueError("Not your turn")

        hand = list(state["hands"][player_id])
        deck = list(state["deck"])
        discard = list(state["discard"])
        chips = [row[:] for row in state["chips"]]

        if atype == "discard_dead":
            if state["dead_replaced_this_turn"]:
                raise ValueError("You can only replace one dead card per turn")
            card_idx = int(action.get("card_idx", -1))
            if card_idx < 0 or card_idx >= len(hand):
                raise ValueError("Invalid card")
            card = hand[card_idx]
            if not is_dead_card(card, chips):
                raise ValueError("That card still has an open space on the board")
            discard.append(hand.pop(card_idx))
            drawn = self._draw_card(deck, discard)
            if drawn:
                hand.insert(card_idx, drawn)
            hands = dict(state["hands"])
            hands[player_id] = hand
            return (
                {
                    **state,
                    "hands": hands,
                    "deck": deck,
                    "discard": discard,
                    "dead_replaced_this_turn": True,
                },
                [{"type": "toast", "message": f"{active['name']} replaced a dead card"}],
            )

        if atype != "play_card":
            raise ValueError(f"Unknown action: {atype}")

        card_idx = int(action.get("card_idx", -1))
        r = int(action.get("row", -1))
        c = int(action.get("col", -1))
        if card_idx < 0 or card_idx >= len(hand):
            raise ValueError("Invalid card selection")
        if not (0 <= r < 10 and 0 <= c < 10):
            raise ValueError("Invalid board space")
        if BOARD_LAYOUT[r][c] == "FREE":
            raise ValueError("Corner spaces are already FREE wilds")

        card = hand[card_idx]
        team = active["team"]
        locked_set = {(rr, cc) for rr, cc in state["locked_cells"]}

        if card in TWO_EYED_JACKS:
            if chips[r][c] is not None:
                raise ValueError("Two-Eyed Jack must be played on an empty space")
            chips[r][c] = team
        elif card in ONE_EYED_JACKS:
            if chips[r][c] is None:
                raise ValueError("One-Eyed Jack must target an opponent's chip")
            if chips[r][c] == team:
                raise ValueError("Cannot remove your own team's chip")
            if (r, c) in locked_set:
                raise ValueError("Cannot remove a chip inside a completed Sequence")
            chips[r][c] = None
        else:
            if BOARD_LAYOUT[r][c] != card:
                raise ValueError("Card does not match that board space")
            if chips[r][c] is not None:
                raise ValueError("That space is already occupied")
            chips[r][c] = team

        discard.append(hand.pop(card_idx))
        drawn = self._draw_card(deck, discard)
        if drawn:
            hand.append(drawn)

        hands = dict(state["hands"])
        hands[player_id] = hand

        team_counts, locked_cells = self._recompute_sequences(chips, len(state["team_names"]))
        winner_team = None
        events: list[dict[str, Any]] = []
        if team_counts[team] >= state["target_sequences"]:
            winner_team = team
            events.append({"type": "toast", "message": f"🏆 {state['team_names'][team]} wins Sequence!"})

        next_turn = state["turn_idx"] if winner_team is not None else (state["turn_idx"] + 1) % len(state["players"])
        return (
            {
                **state,
                "chips": chips,
                "hands": hands,
                "deck": deck,
                "discard": discard,
                "turn_idx": next_turn,
                "team_sequences": team_counts,
                "locked_cells": locked_cells,
                "dead_replaced_this_turn": False,
                "last_move": {"row": r, "col": c, "card": card, "by": active["name"]},
                "winner_team": winner_team,
            },
            events,
        )

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "game_id": self.id,
            "board": state["board"],
            "chips": state["chips"],
            "players": state["players"],
            "team_names": state["team_names"],
            "your_hand": state["hands"].get(viewer_id, []),
            "turn_idx": state["turn_idx"],
            "target_sequences": state["target_sequences"],
            "team_sequences": state["team_sequences"],
            "locked_cells": state["locked_cells"],
            "deck_count": len(state["deck"]),
            "dead_replaced_this_turn": state["dead_replaced_this_turn"],
            "last_move": state["last_move"],
            "winner_team": state["winner_team"],
        }


register_engine("sequence", SequenceEngine())
