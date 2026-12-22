"""Moderator-free Mafia social deduction engine for Party Arcade (4-12 players)."""

from __future__ import annotations

import random
from collections import Counter
from typing import Any

from games import register_engine


def assign_roles(player_count: int, settings: dict[str, Any]) -> list[str]:
    cfg_mafia = settings.get("mafia_count", "auto")
    if cfg_mafia == "auto":
        mafia_n = 1 if player_count <= 5 else (2 if player_count <= 8 else 3)
    else:
        mafia_n = max(1, min(player_count // 2 - 1 or 1, int(cfg_mafia)))

    roles = ["mafia"] * mafia_n
    if settings.get("enable_detective", True) and len(roles) < player_count:
        roles.append("detective")
    if settings.get("enable_doctor", True) and len(roles) < player_count:
        roles.append("doctor")
    while len(roles) < player_count:
        roles.append("villager")
    random.shuffle(roles)
    return roles


class MafiaEngine:
    id = "mafia"
    name = "Mafia"
    min_players = 4
    max_players = 12

    def default_settings(self) -> dict[str, Any]:
        return {
            "mafia_count": "auto",
            "enable_doctor": True,
            "enable_detective": True,
            "reveal_role_on_death": True,
        }

    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]:
        if len(players) < 4:
            raise ValueError("Mafia requires at least 4 players")
        roles = assign_roles(len(players), settings)
        roster = []
        for p, role in zip(players, roles):
            roster.append(
                {
                    "id": p["id"],
                    "name": p["name"],
                    "role": role,
                    "alive": True,
                }
            )
        return {
            "players": roster,
            "phase": "night",  # "night" | "day" | "ended"
            "round_num": 1,
            "night_actions": {},  # player_id -> {"target_id": str | None}
            "day_votes": {},      # player_id -> target_id | "skip"
            "detective_reports": {},  # player_id -> list of reports
            "log": ["🌙 Night 1 begins. Everyone secretly takes their night turn."],
            "winner": None,  # "town" | "mafia"
            "reveal_role_on_death": bool(settings.get("reveal_role_on_death", True)),
            "settings": dict(settings),
        }

    def _alive_players(self, state: dict[str, Any]) -> list[dict[str, Any]]:
        return [p for p in state["players"] if p["alive"]]

    def _find_player(self, state: dict[str, Any], pid: str) -> dict[str, Any] | None:
        for p in state["players"]:
            if p["id"] == pid:
                return p
        return None

    def _check_winner(self, players: list[dict[str, Any]]) -> str | None:
        alive_mafia = sum(1 for p in players if p["alive"] and p["role"] == "mafia")
        alive_town = sum(1 for p in players if p["alive"] and p["role"] != "mafia")
        if alive_mafia == 0:
            return "town"
        if alive_mafia >= alive_town:
            return "mafia"
        return None

    def _resolve_night(self, state: dict[str, Any]) -> dict[str, Any]:
        players = [dict(p) for p in state["players"]]
        actions = state["night_actions"]
        log = list(state["log"])

        # Mafia kill votes
        mafia_targets: list[str] = []
        doctor_save: str | None = None
        for p in players:
            if not p["alive"]:
                continue
            act = actions.get(p["id"], {})
            tgt = act.get("target_id")
            if p["role"] == "mafia" and tgt:
                mafia_targets.append(tgt)
            elif p["role"] == "doctor" and tgt:
                doctor_save = tgt

        victim_id: str | None = None
        if mafia_targets:
            counts = Counter(mafia_targets)
            top_count = max(counts.values())
            top_candidates = [tid for tid, cnt in counts.items() if cnt == top_count]
            victim_id = random.choice(top_candidates)

        if victim_id and victim_id == doctor_save:
            log.append(f"☀️ Day {state['round_num']}: Nobody died last night — someone was saved!")
        elif victim_id:
            victim = next((p for p in players if p["id"] == victim_id), None)
            if victim:
                victim["alive"] = False
                role_txt = f" ({victim['role'].title()})" if state["reveal_role_on_death"] else ""
                log.append(f"☀️ Day {state['round_num']}: {victim['name']}{role_txt} was eliminated in the night.")
        else:
            log.append(f"☀️ Day {state['round_num']}: A quiet night — nobody was eliminated.")

        winner = self._check_winner(players)
        if winner:
            msg = "🏆 Town wins! All Mafia eliminated." if winner == "town" else "🕵️ Mafia wins! They outnumber the Town."
            log.append(msg)
            return {
                **state,
                "players": players,
                "phase": "ended",
                "winner": winner,
                "night_actions": {},
                "log": log,
            }

        return {
            **state,
            "players": players,
            "phase": "day",
            "night_actions": {},
            "day_votes": {},
            "log": log,
        }

    def _resolve_day(self, state: dict[str, Any]) -> dict[str, Any]:
        players = [dict(p) for p in state["players"]]
        votes = state["day_votes"]
        log = list(state["log"])

        counts = Counter(votes.values())
        skip_votes = counts.pop("skip", 0)
        eliminated: dict[str, Any] | None = None

        if counts:
            max_v = max(counts.values())
            leaders = [pid for pid, cnt in counts.items() if cnt == max_v]
            if len(leaders) == 1 and max_v > skip_votes:
                eliminated = next((p for p in players if p["id"] == leaders[0]), None)

        if eliminated:
            eliminated["alive"] = False
            role_txt = f" ({eliminated['role'].title()})" if state["reveal_role_on_death"] else ""
            log.append(f"⚖️ Town voted out {eliminated['name']}{role_txt}.")
        else:
            log.append("⚖️ No consensus — nobody was voted out today.")

        winner = self._check_winner(players)
        if winner:
            msg = "🏆 Town wins! All Mafia eliminated." if winner == "town" else "🕵️ Mafia wins! They outnumber the Town."
            log.append(msg)
            return {
                **state,
                "players": players,
                "phase": "ended",
                "winner": winner,
                "day_votes": {},
                "log": log,
            }

        next_round = state["round_num"] + 1
        log.append(f"🌙 Night {next_round} begins.")
        return {
            **state,
            "players": players,
            "phase": "night",
            "round_num": next_round,
            "night_actions": {},
            "day_votes": {},
            "log": log,
        }

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            new_state = self.create_state(state["players"], state["settings"])
            return new_state, [{"type": "toast", "message": "New Mafia game started!"}]

        if state["phase"] == "ended":
            raise ValueError("Game is already over")

        actor = self._find_player(state, player_id)
        if not actor or not actor["alive"]:
            raise ValueError("Only alive players can act")

        if state["phase"] == "night" and atype == "night_action":
            if player_id in state["night_actions"]:
                raise ValueError("You already submitted your night action")

            target_id = action.get("target_id")
            detective_reports = {k: list(v) for k, v in state["detective_reports"].items()}
            events: list[dict[str, Any]] = []

            if actor["role"] in ("mafia", "doctor", "detective"):
                if not target_id:
                    raise ValueError("Select a target player")
                target = self._find_player(state, target_id)
                if not target or not target["alive"]:
                    raise ValueError("Invalid target")
                if actor["role"] == "mafia" and target["role"] == "mafia":
                    raise ValueError("Mafia cannot target fellow Mafia")
                if actor["role"] == "detective":
                    if target_id == player_id:
                        raise ValueError("Cannot investigate yourself")
                    result = "Mafia" if target["role"] == "mafia" else "Innocent"
                    detective_reports.setdefault(player_id, []).append(
                        {"round": state["round_num"], "target_id": target_id, "target_name": target["name"], "result": result}
                    )
            else:
                target_id = None

            night_actions = dict(state["night_actions"])
            night_actions[player_id] = {"target_id": target_id}
            next_state = {**state, "night_actions": night_actions, "detective_reports": detective_reports}

            alive_ids = {p["id"] for p in self._alive_players(next_state)}
            if alive_ids.issubset(night_actions.keys()):
                next_state = self._resolve_night(next_state)
                events.append({"type": "toast", "message": next_state["log"][-1]})
            return next_state, events

        if state["phase"] == "day" and atype == "day_vote":
            if player_id in state["day_votes"]:
                raise ValueError("You already voted today")
            target_id = action.get("target_id", "skip")
            if target_id != "skip":
                target = self._find_player(state, target_id)
                if not target or not target["alive"]:
                    raise ValueError("Invalid vote target")

            day_votes = dict(state["day_votes"])
            day_votes[player_id] = target_id
            next_state = {**state, "day_votes": day_votes}
            events = []

            alive_ids = {p["id"] for p in self._alive_players(next_state)}
            if alive_ids.issubset(day_votes.keys()):
                next_state = self._resolve_day(next_state)
                events.append({"type": "toast", "message": next_state["log"][-1]})
            return next_state, events

        raise ValueError(f"Invalid action '{atype}' during phase '{state['phase']}'")

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        viewer = self._find_player(state, viewer_id)
        is_ended = state["phase"] == "ended"

        public_players = []
        for p in state["players"]:
            reveal = is_ended or (not p["alive"] and state["reveal_role_on_death"]) or (p["id"] == viewer_id)
            public_players.append(
                {
                    "id": p["id"],
                    "name": p["name"],
                    "alive": p["alive"],
                    "role": p["role"] if reveal else None,
                    "has_acted": p["id"] in state["night_actions"] if state["phase"] == "night" else p["id"] in state["day_votes"],
                }
            )

        mafia_allies = []
        if viewer and viewer["role"] == "mafia":
            mafia_allies = [p["name"] for p in state["players"] if p["role"] == "mafia" and p["id"] != viewer_id]

        return {
            "game_id": self.id,
            "phase": state["phase"],
            "round_num": state["round_num"],
            "players": public_players,
            "your_role": viewer["role"] if viewer else None,
            "your_alive": viewer["alive"] if viewer else False,
            "mafia_allies": mafia_allies,
            "detective_reports": state["detective_reports"].get(viewer_id, []) if viewer and viewer["role"] == "detective" else [],
            "acted_count": len(state["night_actions"]) if state["phase"] == "night" else len(state["day_votes"]),
            "alive_count": len(self._alive_players(state)),
            "your_acted": (viewer_id in state["night_actions"]) if state["phase"] == "night" else (viewer_id in state["day_votes"]),
            "log": state["log"],
            "winner": state["winner"],
        }


register_engine("mafia", MafiaEngine())
