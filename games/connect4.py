"""Connect 4 (and Connect 5) engine for Party Arcade."""

from __future__ import annotations

from typing import Any

from games import register_engine


class Connect4Engine:
    id = "connect4"
    name = "Connect 4"
    min_players = 2
    max_players = 6  # First 2 play; extra room members can spectate or rotate

    def default_settings(self) -> dict[str, Any]:
        return {
            "board_size": "7x6",  # "7x6" or "8x7"
            "connect_n": 4,       # 4 or 5
        }

    def _dims(self, settings: dict[str, Any]) -> tuple[int, int, int]:
        size = settings.get("board_size", "7x6")
        cols, rows = (8, 7) if size == "8x7" else (7, 6)
        connect_n = 5 if int(settings.get("connect_n", 4)) == 5 else 4
        return rows, cols, connect_n

    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]:
        if len(players) < 2:
            raise ValueError("Connect 4 requires at least 2 players")
        rows, cols, connect_n = self._dims(settings)
        seats = players[:2]
        return {
            "rows": rows,
            "cols": cols,
            "connect_n": connect_n,
            "board": [[None for _ in range(cols)] for _ in range(rows)],
            "players": [{"id": p["id"], "name": p["name"], "slot": i} for i, p in enumerate(seats)],
            "spectators": [{"id": p["id"], "name": p["name"]} for p in players[2:]],
            "turn_idx": 0,
            "starter_idx": 0,
            "winner": None,       # None, slot (0/1), or "draw"
            "win_cells": [],      # list of [r, c]
            "last_move": None,    # [r, c]
            "scores": {p["id"]: 0 for p in seats},
            "settings": dict(settings),
        }

    def _find_win(self, board: list[list[int | None]], rows: int, cols: int, n: int, slot: int) -> list[list[int]]:
        directions = ((0, 1), (1, 0), (1, 1), (1, -1))
        for r in range(rows):
            for c in range(cols):
                if board[r][c] != slot:
                    continue
                for dr, dc in directions:
                    cells = [[r + k * dr, c + k * dc] for k in range(n)]
                    if all(
                        0 <= rr < rows and 0 <= cc < cols and board[rr][cc] == slot
                        for rr, cc in cells
                    ):
                        return cells
        return []

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            rows, cols, connect_n = state["rows"], state["cols"], state["connect_n"]
            next_starter = 1 - state["starter_idx"]
            state = {
                **state,
                "board": [[None for _ in range(cols)] for _ in range(rows)],
                "turn_idx": next_starter,
                "starter_idx": next_starter,
                "winner": None,
                "win_cells": [],
                "last_move": None,
            }
            return state, [{"type": "toast", "message": "New round started!"}]

        if atype != "drop":
            raise ValueError(f"Unknown action: {atype}")

        if state["winner"] is not None:
            raise ValueError("Round is already over")

        active = state["players"][state["turn_idx"]]
        if player_id != active["id"]:
            raise ValueError("Not your turn")

        col = int(action.get("col", -1))
        if col < 0 or col >= state["cols"]:
            raise ValueError("Invalid column")

        board = [row[:] for row in state["board"]]
        drop_row = None
        for r in range(state["rows"] - 1, -1, -1):
            if board[r][col] is None:
                drop_row = r
                break

        if drop_row is None:
            raise ValueError("Column is full")

        slot = active["slot"]
        board[drop_row][col] = slot
        win_cells = self._find_win(board, state["rows"], state["cols"], state["connect_n"], slot)
        scores = dict(state["scores"])
        winner: int | str | None = None
        events: list[dict[str, Any]] = []

        if win_cells:
            winner = slot
            scores[active["id"]] = scores.get(active["id"], 0) + 1
            events.append({"type": "toast", "message": f"{active['name']} wins!"})
        elif all(board[0][c] is not None for c in range(state["cols"])):
            winner = "draw"
            events.append({"type": "toast", "message": "It's a draw!"})

        next_turn = state["turn_idx"] if winner is not None else 1 - state["turn_idx"]
        new_state = {
            **state,
            "board": board,
            "turn_idx": next_turn,
            "winner": winner,
            "win_cells": win_cells,
            "last_move": [drop_row, col],
            "scores": scores,
        }
        return new_state, events

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "game_id": self.id,
            "rows": state["rows"],
            "cols": state["cols"],
            "connect_n": state["connect_n"],
            "board": state["board"],
            "players": state["players"],
            "spectators": state["spectators"],
            "turn_idx": state["turn_idx"],
            "winner": state["winner"],
            "win_cells": state["win_cells"],
            "last_move": state["last_move"],
            "scores": state["scores"],
        }


register_engine("connect4", Connect4Engine())
