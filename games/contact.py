"""Contact (Connect) spoken & digital word-guessing party game engine (3-12 players)."""

from __future__ import annotations

import random
import re
import time
from typing import Any

from games import register_engine

CURATED_WORDS = [
    "LANTERN", "PYRAMID", "COMPASS", "VOLCANO", "DOLPHIN", "UMBRELLA", "PENGUIN",
    "GALAXY", "ANCHOR", "CRYSTAL", "PHANTOM", "ECLIPSE", "TREASURE", "WHISPER",
    "BLANKET", "OCTOPUS", "THUNDER", "JOURNAL", "DIAMOND", "BALLOON", "CABINET",
    "FEATHER", "ORCHARD", "RAINBOW", "SPARROW", "CAPTAIN", "MUSEUM", "HARMONY",
    "MYSTERY", "TORNADO", "GLACIER", "CARNIVAL", "CACTUS", "MAGNET", "PANTHER",
    "SOLDIER", "JOURNEY", "KEYHOLE", "PARADE", "MIRAGE", "ORBIT", "SHADOW",
    "FORTUNE", "SAFARI", "PUMPKIN", "CANDLE", "GARDEN", "CASTLE", "BRIDGE",
    "ROCKET", "DRAGON", "SILENCE", "FOREST", "ISLAND", "SILVER", "PLANET",
]

WORD_RE = re.compile(r"^[A-Za-z]{3,20}$")


def _clean_word(raw: str) -> str:
    w = re.sub(r"[^A-Za-z]", "", str(raw or "")).upper()
    if not WORD_RE.match(w):
        raise ValueError("Word must be 3 to 20 letters (A-Z only)")
    return w


class ContactEngine:
    id = "contact"
    name = "Connect (Contact)"
    min_players = 3
    max_players = 12

    def default_settings(self) -> dict[str, Any]:
        return {
            "countdown_sec": 5,
            "max_blocks_to_win": 0,  # 0 = endless defense until Guessers solve; >0 = Wordmaster wins after N blocks
        }

    def create_state(
        self,
        players: list[dict[str, Any]],
        settings: dict[str, Any],
        wordmaster_idx: int = 0,
    ) -> dict[str, Any]:
        if len(players) < 3:
            raise ValueError("Connect (Contact) requires at least 3 players")
        wm_idx = wordmaster_idx % len(players)
        wm = players[wm_idx]
        return {
            "players": [{"id": p["id"], "name": p["name"]} for p in players],
            "wordmaster_idx": wm_idx,
            "wordmaster_id": wm["id"],
            "phase": "setup",  # "setup" | "playing" | "ended"
            "secret_word": None,
            "revealed_count": 1,
            "active_clue": None,  # {"id", "giver_id", "giver_name", "clue", "intended_word"}
            "clues_solved": 0,
            "blocks_count": 0,
            "used_clue_words": [],
            "used_clues": [],
            "used_direct_guesses": [],
            "direct_guesses_used": 0,
            "max_direct_guesses": 2,
            "max_blocks_to_win": int(settings.get("max_blocks_to_win", 0)),
            "countdown_sec": int(settings.get("countdown_sec", 5)),
            "timer_ends_at": None,
            "timer_started_by": None,
            "timer_seq": 0,
            "scores": {p["id"]: 0 for p in players},
            "log": [f"🎤 {wm['name']} is the Wordmaster. Waiting for a secret word..."],
            "winner": None,  # "guessers" | "wordmaster"
            "settings": dict(settings),
        }

    def _find_player(self, state: dict[str, Any], pid: str) -> dict[str, Any] | None:
        for p in state["players"]:
            if p["id"] == pid:
                return p
        return None

    def _check_wordmaster_win(self, state: dict[str, Any]) -> dict[str, Any]:
        limit = state["max_blocks_to_win"]
        if limit > 0 and state["blocks_count"] >= limit:
            wm = self._find_player(state, state["wordmaster_id"])
            wm_name = wm["name"] if wm else "Wordmaster"
            scores = dict(state["scores"])
            scores[state["wordmaster_id"]] = scores.get(state["wordmaster_id"], 0) + 2
            log = list(state["log"])
            log.append(f"🛡️ {wm_name} blocked {limit} clues and wins! The word was {state['secret_word']}.")
            return {
                **state,
                "phase": "ended",
                "winner": "wordmaster",
                "active_clue": None,
                "scores": scores,
                "log": log,
            }
        return state

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            next_wm = (state["wordmaster_idx"] + 1) % len(state["players"])
            prev_scores = dict(state["scores"])
            new_state = self.create_state(state["players"], state["settings"], wordmaster_idx=next_wm)
            new_state["scores"] = prev_scores
            wm_name = new_state["players"][next_wm]["name"]
            return new_state, [{"type": "toast", "message": f"New round! {wm_name} is Wordmaster."}]

        if state["phase"] == "ended":
            raise ValueError("Round has already ended")

        actor = self._find_player(state, player_id)
        if not actor:
            raise ValueError("Player not in this game")

        is_wm = player_id == state["wordmaster_id"]

        # SETUP PHASE: Wordmaster sets the secret word
        if state["phase"] == "setup":
            if atype not in ("set_word", "random_word"):
                raise ValueError("Waiting for Wordmaster to choose a secret word")
            if not is_wm:
                raise ValueError("Only the Wordmaster can set the secret word")

            word = random.choice(CURATED_WORDS) if atype == "random_word" else _clean_word(action.get("word", ""))
            log = list(state["log"])
            log.append(f"🔤 Wordmaster locked in a secret word starting with '{word[0]}'!")
            return (
                {
                    **state,
                    "phase": "playing",
                    "secret_word": word,
                    "revealed_count": 1,
                    "log": log,
                },
                [{"type": "toast", "message": f"Secret word starts with '{word[0]}'!"}],
            )

        # PLAYING PHASE
        secret = state["secret_word"]
        prefix = secret[: state["revealed_count"]]

        # 1. Spoken-mode / Synced countdown timer / Wordmaster manual controls
        if atype == "start_timer":
            ends_at = time.time() + state["countdown_sec"]
            return (
                {
                    **state,
                    "timer_ends_at": ends_at,
                    "timer_started_by": actor["name"],
                    "timer_seq": state["timer_seq"] + 1,
                },
                [{"type": "toast", "message": f"⏱️ {actor['name']} started {state['countdown_sec']}s Connect countdown!"}],
            )

        if atype == "wm_reveal_letter":
            if not is_wm:
                raise ValueError("Only Wordmaster can manually reveal a letter")
            return self._advance_letter({**state, "timer_ends_at": None}, reason="Contact succeeded (spoken)!"), [
                {"type": "toast", "message": "Next letter revealed!"}
            ]

        if atype == "wm_mark_block":
            if not is_wm:
                raise ValueError("Only Wordmaster can mark a block")
            log = list(state["log"])
            log.append(f"🛑 {actor['name']} broke the contact!")
            next_state = {
                **state,
                "active_clue": None,
                "timer_ends_at": None,
                "blocks_count": state["blocks_count"] + 1,
                "log": log,
            }
            next_state = self._check_wordmaster_win(next_state)
            return next_state, [{"type": "toast", "message": "Contact broken!"}]

        if atype == "wm_mark_solved":
            if not is_wm:
                raise ValueError("Only Wordmaster can mark solved")
            return self._guessers_win(state, winner_name="Guessers"), [
                {"type": "toast", "message": f"🏆 Guessers found '{secret}'!"}
            ]

        # 2. Digital Clue Posting (by any Guesser)
        if atype == "give_clue":
            if is_wm:
                raise ValueError("Wordmaster cannot give clues")
            if state["active_clue"] is not None:
                raise ValueError("A clue is already active — connect or break it first")
            clue_text = re.sub(r"\s+", " ", str(action.get("clue", "")).strip())[:120]
            if len(clue_text) < 2:
                raise ValueError("Enter a short clue for other guessers")
            intended = _clean_word(action.get("intended_word", ""))
            if not intended.startswith(prefix):
                raise ValueError(f"Clue word must start with '{prefix}'")
            if len(intended) < len(prefix):
                raise ValueError("Clue word is shorter than the revealed prefix")
            clue_norm = clue_text.lower()
            if intended in state["used_clue_words"]:
                raise ValueError(f"Word '{intended}' was already used in a clue this round")
            if clue_norm in state["used_clues"]:
                raise ValueError("That exact hint was already used this round")

            clue_obj = {
                "id": f"c_{state['clues_solved'] + state['blocks_count'] + len(state['log'])}",
                "giver_id": player_id,
                "giver_name": actor["name"],
                "clue": clue_text,
                "intended_word": intended,
            }
            log = list(state["log"])
            log.append(f"💡 {actor['name']} gave a clue: \"{clue_text}\"")
            return (
                {
                    **state,
                    "active_clue": clue_obj,
                    "used_clue_words": [*state["used_clue_words"], intended],
                    "used_clues": [*state["used_clues"], clue_norm],
                    "log": log,
                },
                [{"type": "toast", "message": f"New clue from {actor['name']}!"}],
            )

        # 3. Digital Connect (another Guesser attempts to match the active clue)
        if atype == "connect_clue":
            if is_wm:
                raise ValueError("Wordmaster uses Break Contact, not Connect")
            clue = state["active_clue"]
            if clue is None:
                raise ValueError("No active clue to connect on")
            if clue["giver_id"] == player_id:
                raise ValueError("Another player must connect on your clue")

            guess = _clean_word(action.get("word", ""))
            log = list(state["log"])
            if guess == clue["intended_word"]:
                scores = dict(state["scores"])
                scores[clue["giver_id"]] = scores.get(clue["giver_id"], 0) + 1
                scores[player_id] = scores.get(player_id, 0) + 1
                log.append(
                    f"⚡ CONNECT! {clue['giver_name']} & {actor['name']} matched '{guess}'!"
                )
                next_state = {
                    **state,
                    "active_clue": None,
                    "timer_ends_at": None,
                    "clues_solved": state["clues_solved"] + 1,
                    "scores": scores,
                    "log": log,
                }
                if guess == secret:
                    return self._guessers_win(next_state, winner_name=f"{clue['giver_name']} & {actor['name']}"), [
                        {"type": "toast", "message": f"🏆 Direct Connect on '{secret}'! Guessers win!"}
                    ]
                next_state = self._advance_letter(next_state, reason=None)
                return next_state, [{"type": "toast", "message": f"⚡ Contact '{guess}'! Letter revealed."}]

            log.append(
                f"❌ {actor['name']} missed contact (guessed '{guess}', clue was '{clue['intended_word']}')."
            )
            return {**state, "active_clue": None, "timer_ends_at": None, "log": log}, [
                {"type": "toast", "message": "Contact missed! Try a new clue."}
            ]

        # 4. Wordmaster Break Contact (guess the active clue word before Guessers connect)
        if atype == "break_clue":
            if not is_wm:
                raise ValueError("Only the Wordmaster can break contact")
            clue = state["active_clue"]
            if clue is None:
                raise ValueError("No active clue to break")
            guess = _clean_word(action.get("word", ""))
            log = list(state["log"])
            if guess == clue["intended_word"]:
                scores = dict(state["scores"])
                scores[player_id] = scores.get(player_id, 0) + 1
                log.append(f"🛑 {actor['name']} broke contact! Clue word was '{guess}'.")
                next_state = {
                    **state,
                    "active_clue": None,
                    "timer_ends_at": None,
                    "blocks_count": state["blocks_count"] + 1,
                    "scores": scores,
                    "log": log,
                }
                next_state = self._check_wordmaster_win(next_state)
                return next_state, [{"type": "toast", "message": f"🛑 Wordmaster broke contact ({guess})!"}]

            log.append(f"💨 {actor['name']} tried to break with '{guess}' — wrong!")
            return {**state, "log": log}, [{"type": "toast", "message": f"Not '{guess}'! Clue stays open."}]

        # 5. Direct Guess of the Secret Word (capped at 2 overall per round)
        if atype == "guess_secret":
            if is_wm:
                raise ValueError("Wordmaster already knows the secret word")
            used = state["direct_guesses_used"]
            limit = state["max_direct_guesses"]
            if used >= limit:
                raise ValueError("No direct guesses left this round — use clues & Connect!")
            guess = _clean_word(action.get("word", ""))
            if guess in state["used_direct_guesses"]:
                raise ValueError(f"'{guess}' was already guessed this round")
            used += 1
            used_direct = [*state["used_direct_guesses"], guess]
            log = list(state["log"])
            if guess == secret:
                scores = dict(state["scores"])
                scores[player_id] = scores.get(player_id, 0) + 2
                next_state = {**state, "direct_guesses_used": used, "used_direct_guesses": used_direct, "scores": scores, "log": log}
                return self._guessers_win(next_state, winner_name=actor["name"]), [
                    {"type": "toast", "message": f"🏆 {actor['name']} guessed '{secret}'!"}
                ]
            left = limit - used
            log.append(f"❓ {actor['name']} guessed '{guess}' — incorrect ({left}/{limit} direct guesses left).")
            return {**state, "direct_guesses_used": used, "used_direct_guesses": used_direct, "log": log}, [
                {"type": "toast", "message": f"Wrong! {left} direct guess{'es' if left != 1 else ''} left."}
            ]

        raise ValueError(f"Unknown action: {atype}")

    def _advance_letter(self, state: dict[str, Any], reason: str | None) -> dict[str, Any]:
        secret = state["secret_word"]
        next_count = state["revealed_count"] + 1
        log = list(state["log"])
        if reason:
            log.append(f"⚡ {reason}")
        if next_count >= len(secret):
            log.append(f"🏆 All letters revealed! The word was {secret} — Guessers win!")
            return {
                **state,
                "revealed_count": len(secret),
                "phase": "ended",
                "winner": "guessers",
                "active_clue": None,
                "log": log,
            }
        prefix = secret[:next_count]
        log.append(f"🔓 Revealed prefix is now: {prefix}")
        return {**state, "revealed_count": next_count, "log": log}

    def _guessers_win(self, state: dict[str, Any], winner_name: str) -> dict[str, Any]:
        secret = state["secret_word"]
        log = list(state["log"])
        log.append(f"🏆 {winner_name} solved the secret word: {secret}!")
        return {
            **state,
            "revealed_count": len(secret),
            "phase": "ended",
            "winner": "guessers",
            "active_clue": None,
            "log": log,
        }

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        is_wm = viewer_id == state["wordmaster_id"]
        is_ended = state["phase"] == "ended"
        secret = state["secret_word"]
        prefix = secret[: state["revealed_count"]] if secret else ""

        clue_view = None
        if state["active_clue"]:
            clue_view = {
                "id": state["active_clue"]["id"],
                "giver_id": state["active_clue"]["giver_id"],
                "giver_name": state["active_clue"]["giver_name"],
                "clue": state["active_clue"]["clue"],
            }

        return {
            "game_id": self.id,
            "players": state["players"],
            "wordmaster_id": state["wordmaster_id"],
            "is_wordmaster": is_wm,
            "phase": state["phase"],
            "prefix": prefix,
            "word_length": len(secret) if (secret and (is_wm or is_ended)) else None,
            "secret_word": secret if (is_wm or is_ended) else None,
            "revealed_count": state["revealed_count"],
            "active_clue": clue_view,
            "clues_solved": state["clues_solved"],
            "blocks_count": state["blocks_count"],
            "direct_guesses_used": state["direct_guesses_used"],
            "max_direct_guesses": state["max_direct_guesses"],
            "max_blocks_to_win": state["max_blocks_to_win"],
            "countdown_sec": state["countdown_sec"],
            "timer_active": state["timer_ends_at"] is not None,
            "timer_remaining_ms": max(0, int((state["timer_ends_at"] - time.time()) * 1000)) if state["timer_ends_at"] else 0,
            "timer_started_by": state["timer_started_by"],
            "timer_seq": state["timer_seq"],
            "scores": state["scores"],
            "log": state["log"],
            "winner": state["winner"],
        }


register_engine("contact", ContactEngine())
