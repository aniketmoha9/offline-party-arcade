"""Imposter word-bluffing social deduction engine for Party Arcade (3-12 players)."""

from __future__ import annotations

import random
import re
from collections import Counter
from typing import Any

from games import register_engine

IMPOSTER_WORDS: dict[str, list[str]] = {
    "Food & Drink": [
        "PIZZA", "SUSHI", "TACOS", "ESPRESSO", "PANCAKES", "AVOCADO", "CROISSANT",
        "CHOCOLATE", "BIRYANI", "POPCORN", "CHEESECAKE", "NOODLES", "MANGO", "PRETZEL",
    ],
    "Places": [
        "AIRPORT", "HOSPITAL", "MUSEUM", "BEACH", "LIBRARY", "CASINO", "SUBWAY",
        "VOLCANO", "STADIUM", "CASTLE", "BAKERY", "DESERT", "AQUARIUM", "SPACE STATION",
    ],
    "Animals": [
        "PENGUIN", "OCTOPUS", "CHAMELEON", "KANGAROO", "DOLPHIN", "FLAMINGO", "CHEETAH",
        "HEDGEHOG", "ELEPHANT", "PEACOCK", "PLATYPUS", "OWL", "SHARK", "PANDA",
    ],
    "Everyday Objects": [
        "UMBRELLA", "COMPASS", "BACKPACK", "MIRROR", "HEADPHONES", "CANDLE", "SUITCASE",
        "TELESCOPE", "HAMMOCK", "TOASTER", "KEYCHAIN", "FLASHLIGHT", "CALENDAR", "ALARM CLOCK",
    ],
    "Jobs & Roles": [
        "ASTRONAUT", "DETECTIVE", "CHEF", "FIREFIGHTER", "ARCHITECT", "MAGICIAN", "PILOT",
        "SURGEON", "PHOTOGRAPHER", "LIFEGUARD", "JOURNALIST", "SCIENTIST", "BARISTA", "DJ",
    ],
    "Activities & Sports": [
        "KARAOKE", "ARCHERY", "SURFING", "CAMPING", "BOWLING", "CHESS", "MARATHON",
        "SNOWBOARDING", "YOGA", "PAINTBALL", "ESCAPE ROOM", "SKATEBOARDING", "DIVING", "HIKING",
    ],
    "Movies & Pop Culture": [
        "SUPERHERO", "VAMPIRE", "TIME TRAVEL", "PIRATE", "DINOSAUR", "WIZARD", "ZOMBIE",
        "NINJA", "ROBOT", "TREASURE HUNT", "HAUNTED HOUSE", "SPY", "ALIEN", "DRAGON",
    ],
}


def _pick_word(category: str = "random") -> tuple[str, str]:
    if category in IMPOSTER_WORDS:
        cat = category
    else:
        cat = random.choice(list(IMPOSTER_WORDS.keys()))
    word = random.choice(IMPOSTER_WORDS[cat])
    return cat, word


def _normalize(text: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", str(text or "").upper())


class ImposterEngine:
    id = "imposter"
    name = "Imposter"
    min_players = 3
    max_players = 12

    def default_settings(self) -> dict[str, Any]:
        return {
            "category": "random",
            "imposter_count": "auto",        # "auto" | "1" | "2"
            "show_category_to_imposter": True,
            "allow_imposter_guess": True,
        }

    def create_state(
        self,
        players: list[dict[str, Any]],
        settings: dict[str, Any],
        round_num: int = 1,
    ) -> dict[str, Any]:
        if len(players) < 3:
            raise ValueError("Imposter requires at least 3 players")

        cfg_imp = settings.get("imposter_count", "auto")
        if cfg_imp == "auto":
            imp_n = 2 if len(players) >= 7 else 1
        else:
            imp_n = max(1, min(len(players) // 2 - 1 or 1, int(cfg_imp)))

        category, secret_word = _pick_word(settings.get("category", "random"))
        ids = [p["id"] for p in players]
        imposter_ids = set(random.sample(ids, imp_n))
        starter_idx = random.randrange(len(players))

        roster = [
            {
                "id": p["id"],
                "name": p["name"],
                "is_imposter": p["id"] in imposter_ids,
            }
            for p in players
        ]

        return {
            "players": roster,
            "round_num": round_num,
            "category": category,
            "secret_word": secret_word,
            "imposter_ids": list(imposter_ids),
            "starter_id": players[starter_idx]["id"],
            "phase": "clues",  # "clues" | "voting" | "imposter_guess" | "ended"
            "clues": {},       # player_id -> str
            "votes": {},       # player_id -> target_id
            "accused_id": None,
            "imposter_guessed_word": None,
            "show_category_to_imposter": bool(settings.get("show_category_to_imposter", True)),
            "allow_imposter_guess": bool(settings.get("allow_imposter_guess", True)),
            "scores": {p["id"]: 0 for p in players},
            "winner": None,    # "crew" | "imposter"
            "log": [f"🎭 Round {round_num}: Category is '{category}'. Give a clue without saying the word!"],
            "settings": dict(settings),
        }

    def _find_player(self, state: dict[str, Any], pid: str) -> dict[str, Any] | None:
        for p in state["players"]:
            if p["id"] == pid:
                return p
        return None

    def _award_winners(self, state: dict[str, Any], winner: str) -> dict[str, int]:
        scores = dict(state["scores"])
        for p in state["players"]:
            if winner == "crew" and not p["is_imposter"]:
                scores[p["id"]] = scores.get(p["id"], 0) + 1
            elif winner == "imposter" and p["is_imposter"]:
                scores[p["id"]] = scores.get(p["id"], 0) + 2
        return scores

    def _resolve_votes(self, state: dict[str, Any]) -> dict[str, Any]:
        votes = state["votes"]
        counts = Counter(votes.values())
        log = list(state["log"])

        if not counts:
            return state

        max_v = max(counts.values())
        leaders = [pid for pid, cnt in counts.items() if cnt == max_v]

        if len(leaders) > 1:
            log.append("⚖️ Vote tied — nobody was caught! The Imposter escapes!")
            scores = self._award_winners(state, "imposter")
            return {**state, "phase": "ended", "winner": "imposter", "scores": scores, "log": log}

        accused_id = leaders[0]
        accused = self._find_player(state, accused_id)
        accused_name = accused["name"] if accused else "Someone"

        if accused and accused["is_imposter"]:
            if state["allow_imposter_guess"]:
                log.append(f"🚨 {accused_name} was caught as the Imposter! They get 1 final guess at the word...")
                return {**state, "phase": "imposter_guess", "accused_id": accused_id, "log": log}
            log.append(f"🏆 {accused_name} was the Imposter! Crew wins — the word was {state['secret_word']}.")
            scores = self._award_winners(state, "crew")
            return {**state, "phase": "ended", "accused_id": accused_id, "winner": "crew", "scores": scores, "log": log}

        log.append(f"😱 {accused_name} was INNOCENT! The Imposter wins — the word was {state['secret_word']}.")
        scores = self._award_winners(state, "imposter")
        return {**state, "phase": "ended", "accused_id": accused_id, "winner": "imposter", "scores": scores, "log": log}

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            prev_scores = dict(state["scores"])
            new_state = self.create_state(state["players"], state["settings"], round_num=state["round_num"] + 1)
            new_state["scores"] = prev_scores
            return new_state, [{"type": "toast", "message": f"Round {new_state['round_num']} started!"}]

        if state["phase"] == "ended":
            raise ValueError("Round has already ended")

        actor = self._find_player(state, player_id)
        if not actor:
            raise ValueError("Player not in this game")

        if state["phase"] == "clues":
            if atype == "submit_clue":
                clue = str(action.get("clue", "")).strip()[:40]
                if not clue:
                    raise ValueError("Enter a short clue")
                if not actor["is_imposter"] and _normalize(clue) == _normalize(state["secret_word"]):
                    raise ValueError("Don't give away the exact secret word!")
                clues = dict(state["clues"])
                clues[player_id] = clue
                log = list(state["log"])
                log.append(f"💬 {actor['name']}: \"{clue}\"")
                next_state = {**state, "clues": clues, "log": log}
                if len(clues) >= len(state["players"]):
                    next_state["phase"] = "voting"
                    next_state["log"].append("🗳️ All clues are in — vote for the Imposter!")
                    return next_state, [{"type": "toast", "message": "Time to vote!"}]
                return next_state, []

            if atype == "start_voting":
                log = list(state["log"])
                log.append("🗳️ Voting started — pick who you think is the Imposter!")
                return {**state, "phase": "voting", "log": log}, [{"type": "toast", "message": "Voting open!"}]

        if state["phase"] == "voting" and atype == "cast_vote":
            target_id = action.get("target_id")
            target = self._find_player(state, target_id)
            if not target:
                raise ValueError("Select a valid player to vote for")
            if target_id == player_id:
                raise ValueError("You cannot vote for yourself")
            votes = dict(state["votes"])
            votes[player_id] = target_id
            next_state = {**state, "votes": votes}
            if len(votes) >= len(state["players"]):
                next_state = self._resolve_votes(next_state)
                return next_state, [{"type": "toast", "message": next_state["log"][-1]}]
            return next_state, []

        if state["phase"] == "imposter_guess" and atype == "imposter_guess_word":
            if player_id != state["accused_id"]:
                raise ValueError("Only the caught Imposter can make the final guess")
            guess = str(action.get("word", "")).strip()
            if not guess:
                raise ValueError("Enter your guess for the secret word")
            log = list(state["log"])
            if _normalize(guess) == _normalize(state["secret_word"]):
                log.append(f"🤯 {actor['name']} guessed '{state['secret_word']}' correctly and STOLE the win!")
                scores = self._award_winners(state, "imposter")
                return {
                    **state,
                    "phase": "ended",
                    "winner": "imposter",
                    "imposter_guessed_word": guess,
                    "scores": scores,
                    "log": log,
                }, [{"type": "toast", "message": f"🤯 Imposter guessed '{state['secret_word']}'!"}]

            log.append(f"🏆 {actor['name']} guessed '{guess}' — WRONG! The word was {state['secret_word']}. Crew wins!")
            scores = self._award_winners(state, "crew")
            return {
                **state,
                "phase": "ended",
                "winner": "crew",
                "imposter_guessed_word": guess,
                "scores": scores,
                "log": log,
            }, [{"type": "toast", "message": "🏆 Crew wins!"}]

        raise ValueError(f"Invalid action '{atype}' during phase '{state['phase']}'")

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        viewer = self._find_player(state, viewer_id)
        is_ended = state["phase"] == "ended"
        is_imp = bool(viewer and viewer["is_imposter"])

        show_cat = is_ended or (not is_imp) or state["show_category_to_imposter"]
        show_word = is_ended or (viewer is not None and not is_imp)

        return {
            "game_id": self.id,
            "round_num": state["round_num"],
            "phase": state["phase"],
            "players": [
                {
                    "id": p["id"],
                    "name": p["name"],
                    "clue": state["clues"].get(p["id"]),
                    "has_voted": p["id"] in state["votes"],
                    "voted_for": state["votes"].get(p["id"]) if is_ended else None,
                    "is_imposter": p["is_imposter"] if is_ended else None,
                }
                for p in state["players"]
            ],
            "starter_id": state["starter_id"],
            "category": state["category"] if show_cat else "Hidden",
            "secret_word": state["secret_word"] if show_word else None,
            "you_are_imposter": is_imp,
            "imposter_allies": (
                [p["name"] for p in state["players"] if p["is_imposter"] and p["id"] != viewer_id]
                if is_imp
                else []
            ),
            "your_clue": state["clues"].get(viewer_id),
            "your_voted": viewer_id in state["votes"],
            "votes_count": len(state["votes"]),
            "clues_count": len(state["clues"]),
            "accused_id": state["accused_id"],
            "imposter_guessed_word": state["imposter_guessed_word"],
            "scores": state["scores"],
            "winner": state["winner"],
            "log": state["log"],
        }


register_engine("imposter", ImposterEngine())
