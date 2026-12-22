"""Multiplayer Wordle engine for Party Arcade (1-8 players)."""

from __future__ import annotations

import random
import re
import time
from collections import Counter
from typing import Any

from games import register_engine

WORDLE_WORDS = [
    "ABOUT", "ABOVE", "ACTOR", "ACUTE", "ADMIT", "ADOPT", "ADULT", "AFTER", "AGAIN", "AGENT",
    "AGREE", "AHEAD", "ALARM", "ALBUM", "ALERT", "ALIEN", "ALIGN", "ALIKE", "ALIVE", "ALLOW",
    "ALONE", "ALONG", "ALTER", "AMONG", "ANGEL", "ANGER", "ANGLE", "ANGRY", "APART", "APPLE",
    "APPLY", "ARENA", "ARGUE", "ARISE", "ARRAY", "ASIDE", "ASSET", "AUDIO", "AUDIT", "AVOID",
    "AWARD", "AWARE", "BADGE", "BAKER", "BASIC", "BEACH", "BEGAN", "BEGIN", "BEING", "BELOW",
    "BENCH", "BIRTH", "BLACK", "BLAME", "BLANK", "BLAST", "BLEND", "BLESS", "BLIND", "BLOCK",
    "BLOOD", "BOARD", "BOOST", "BOOTH", "BOUND", "BRAIN", "BRAND", "BREAD", "BREAK", "BREED",
    "BRICK", "BRIEF", "BRING", "BROAD", "BROKE", "BROWN", "BUILD", "BUILT", "BUYER", "CABLE",
    "CALIF", "CANDY", "CARRY", "CATCH", "CAUSE", "CHAIN", "CHAIR", "CHART", "CHASE", "CHEAP",
    "CHECK", "CHEST", "CHIEF", "CHILD", "CHINA", "CHOSE", "CIVIL", "CLAIM", "CLASS", "CLEAN",
    "CLEAR", "CLICK", "CLOCK", "CLOSE", "CLOUD", "COACH", "COAST", "COULD", "COUNT", "COURT",
    "COVER", "CRAFT", "CRASH", "CREAM", "CRIME", "CROSS", "CROWD", "CROWN", "CURVE", "CYCLE",
    "DAILY", "DANCE", "DATED", "DEALT", "DEATH", "DEBUT", "DELAY", "DEPTH", "DOING", "DOUBT",
    "DOZEN", "DRAFT", "DRAMA", "DRAWN", "DREAM", "DRESS", "DRINK", "DRIVE", "DROVE", "DYING",
    "EAGER", "EARLY", "EARTH", "EIGHT", "ELITE", "EMPTY", "ENEMY", "ENJOY", "ENTER", "ENTRY",
    "EQUAL", "ERROR", "EVENT", "EVERY", "EXACT", "EXIST", "EXTRA", "FAITH", "FALSE", "FAULT",
    "FIBER", "FIELD", "FIFTH", "FIFTY", "FIGHT", "FINAL", "FIRST", "FIXED", "FLAME", "FLASH",
    "FLEET", "FLOOR", "FLUID", "FOCUS", "FORCE", "FORTH", "FORTY", "FORUM", "FOUND", "FRAME",
    "FRANK", "FRAUD", "FRESH", "FRONT", "FRUIT", "FULLY", "FUNNY", "GIANT", "GIVEN", "GLASS",
    "GLOBE", "GOING", "GRACE", "GRADE", "GRAND", "GRANT", "GRASS", "GREAT", "GREEN", "GROSS",
    "GROUP", "GROWN", "GUARD", "GUESS", "GUEST", "GUIDE", "HAPPY", "HARRY", "HEART", "HEAVY",
    "HENCE", "HENRY", "HORSE", "HOTEL", "HOUSE", "HUMAN", "IDEAL", "IMAGE", "INDEX", "INNER",
    "INPUT", "ISSUE", "JAPAN", "JOINT", "JONES", "JUDGE", "KNOWN", "LABEL", "LARGE", "LASER",
    "LATER", "LAUGH", "LAYER", "LEARN", "LEASE", "LEAST", "LEAVE", "LEGAL", "LEVEL", "LEMON",
    "LIGHT", "LIMIT", "LINKS", "LIVES", "LOCAL", "LOGIC", "LOOSE", "LOWER", "LUCKY", "LUNCH",
    "MAGIC", "MAJOR", "MAKER", "MARCH", "MATCH", "MAYBE", "MAYOR", "MEANT", "MEDIA", "METAL",
    "MIGHT", "MINOR", "MINUS", "MIXED", "MODEL", "MONEY", "MONTH", "MORAL", "MOTOR", "MOUNT",
    "MOUSE", "MOUTH", "MOVIE", "MUSIC", "NEEDS", "NEVER", "NEWLY", "NIGHT", "NOISE", "NORTH",
    "NOTED", "NOVEL", "NURSE", "OCCUR", "OCEAN", "OFFER", "OFTEN", "ORDER", "OTHER", "OUGHT",
    "PAINT", "PANEL", "PAPER", "PARTY", "PEACE", "PETER", "PHASE", "PHONE", "PHOTO", "PIECE",
    "PILOT", "PITCH", "PLACE", "PLAIN", "PLANE", "PLANT", "PLATE", "POINT", "POUND", "POWER",
    "PRESS", "PRICE", "PRIDE", "PRIME", "PRINT", "PRIOR", "PRIZE", "PROOF", "PROUD", "PROVE",
    "QUEEN", "QUICK", "QUIET", "QUITE", "RADIO", "RAISE", "RANGE", "RAPID", "RATIO", "REACH",
    "REACT", "READY", "REFER", "RIGHT", "RIVAL", "RIVER", "ROBOT", "ROUND", "ROUTE", "ROYAL",
    "RURAL", "SCALE", "SCENE", "SCOPE", "SCORE", "SENSE", "SERVE", "SEVEN", "SHALL", "SHAPE",
    "SHARE", "SHARP", "SHEET", "SHELF", "SHELL", "SHIFT", "SHIRT", "SHOCK", "SHOOT", "SHORT",
    "SHOWN", "SIGHT", "SINCE", "SIXTH", "SIXTY", "SIZED", "SKILL", "SLEEP", "SLIDE", "SMALL",
    "SMART", "SMILE", "SMITH", "SMOKE", "SOLID", "SOLVE", "SORRY", "SOUND", "SOUTH", "SPACE",
    "SPARE", "SPEAK", "SPEED", "SPEND", "SPENT", "SPLIT", "SPOKE", "SPORT", "STAFF", "STAGE",
    "STAKE", "STAND", "START", "STATE", "STEAM", "STEEL", "STICK", "STILL", "STOCK", "STONE",
    "STOOD", "STORE", "STORM", "STORY", "STRIP", "STUCK", "STUDY", "STUFF", "STYLE", "SUGAR",
    "SUITE", "SUPER", "SWEET", "TABLE", "TAKEN", "TASTE", "TAXES", "TEACH", "TEETH", "THANK",
    "THEFT", "THEIR", "THEME", "THERE", "THESE", "THICK", "THING", "THINK", "THIRD", "THOSE",
    "THREE", "THREW", "THROW", "TIGHT", "TIMES", "TIRED", "TITLE", "TODAY", "TOPIC", "TOTAL",
    "TOUCH", "TOUGH", "TOWER", "TRACK", "TRADE", "TRAIN", "TREAT", "TREND", "TRIAL", "TRIED",
    "TRIES", "TRUCK", "TRULY", "TRUST", "TRUTH", "TWICE", "UNDER", "UNDUE", "UNION", "UNITY",
    "UNTIL", "UPPER", "UPSET", "URBAN", "USAGE", "USUAL", "VALID", "VALUE", "VIDEO", "VIRUS",
    "VISIT", "VITAL", "VOICE", "WASTE", "WATCH", "WATER", "WHEEL", "WHERE", "WHICH", "WHILE",
    "WHITE", "WHOLE", "WHOSE", "WOMAN", "WORLD", "WORRY", "WORSE", "WORST", "WORTH", "WOULD",
    "WOUND", "WRITE", "WRONG", "WROTE", "YIELD", "YOUNG", "YOUTH",
]

WORD5_RE = re.compile(r"^[A-Z]{5}$")


def clean_word5(raw: str) -> str:
    w = re.sub(r"[^A-Za-z]", "", str(raw or "")).upper()
    if not WORD5_RE.match(w):
        raise ValueError("Word must be exactly 5 letters (A-Z)")
    return w


def evaluate_guess(secret: str, guess: str) -> list[str]:
    """Return 5 statuses ('correct', 'present', 'absent') using exact Wordle duplicate rules."""
    result = ["absent"] * 5
    remaining = Counter(secret)

    # First pass: exact greens
    for i in range(5):
        if guess[i] == secret[i]:
            result[i] = "correct"
            remaining[guess[i]] -= 1

    # Second pass: yellows
    for i in range(5):
        if result[i] == "correct":
            continue
        ch = guess[i]
        if remaining[ch] > 0:
            result[i] = "present"
            remaining[ch] -= 1

    return result


class WordleEngine:
    id = "wordle"
    name = "Wordle"
    min_players = 1
    max_players = 8

    def default_settings(self) -> dict[str, Any]:
        return {
            "word_source": "random",       # "random" | "custom"
            "race_mode": "fewest_guesses",  # "fewest_guesses" | "first_solve"
            "max_guesses": 6,
        }

    def create_state(
        self,
        players: list[dict[str, Any]],
        settings: dict[str, Any],
        setter_idx: int = 0,
    ) -> dict[str, Any]:
        if len(players) < 1:
            raise ValueError("Wordle requires at least 1 player")

        word_source = settings.get("word_source", "random")
        if word_source == "custom" and len(players) < 2:
            word_source = "random"

        max_guesses = max(4, min(8, int(settings.get("max_guesses", 6))))
        race_mode = settings.get("race_mode", "fewest_guesses")
        s_idx = setter_idx % len(players)
        setter_id = players[s_idx]["id"] if word_source == "custom" else None

        secret = random.choice(WORDLE_WORDS) if word_source == "random" else None
        phase = "playing" if secret else "setup"

        boards: dict[str, dict[str, Any]] = {}
        for p in players:
            if p["id"] == setter_id:
                continue
            boards[p["id"]] = {
                "guesses": [],   # list of {"word": str, "marks": list[str]}
                "solved": False,
                "failed": False,
                "finished_at": None,
            }

        return {
            "players": [{"id": p["id"], "name": p["name"]} for p in players],
            "setter_idx": s_idx,
            "setter_id": setter_id,
            "word_source": word_source,
            "race_mode": race_mode,
            "max_guesses": max_guesses,
            "phase": phase,
            "secret_word": secret,
            "started_at": time.time() if phase == "playing" else None,
            "boards": boards,
            "scores": {p["id"]: 0 for p in players},
            "winner_ids": [],
            "settings": dict(settings),
        }

    def _finalize_winners(self, state: dict[str, Any]) -> tuple[list[str], dict[str, int]]:
        scores = dict(state["scores"])
        solved_entries = [
            (pid, len(b["guesses"]), b["finished_at"] or 0.0)
            for pid, b in state["boards"].items()
            if b["solved"]
        ]
        if not solved_entries:
            # Setter wins if custom word stumped everyone
            if state["setter_id"]:
                sid = state["setter_id"]
                scores[sid] = scores.get(sid, 0) + 1
                return [sid], scores
            return [], scores

        solved_entries.sort(key=lambda item: (item[1], item[2]))
        best_guesses = solved_entries[0][1]
        if state["race_mode"] == "first_solve":
            winners = [solved_entries[0][0]]
        else:
            winners = [pid for pid, g, _ in solved_entries if g == best_guesses]

        for wid in winners:
            scores[wid] = scores.get(wid, 0) + 1
        return winners, scores

    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        atype = action.get("type")

        if atype == "rematch":
            next_setter = (state["setter_idx"] + 1) % len(state["players"])
            prev_scores = dict(state["scores"])
            new_state = self.create_state(state["players"], state["settings"], setter_idx=next_setter)
            new_state["scores"] = prev_scores
            return new_state, [{"type": "toast", "message": "New Wordle round started!"}]

        if state["phase"] == "ended":
            raise ValueError("Round is already over")

        if state["phase"] == "setup":
            if player_id != state["setter_id"]:
                raise ValueError("Waiting for the Word Setter to pick a 5-letter word")
            if atype == "random_word":
                word = random.choice(WORDLE_WORDS)
            elif atype == "set_word":
                word = clean_word5(action.get("word", ""))
            else:
                raise ValueError("Invalid setup action")
            return (
                {
                    **state,
                    "phase": "playing",
                    "secret_word": word,
                    "started_at": time.time(),
                },
                [{"type": "toast", "message": "5-letter secret word locked in — start guessing!"}],
            )

        if atype != "guess":
            raise ValueError(f"Unknown action: {atype}")

        if player_id not in state["boards"]:
            raise ValueError("Word Setter watches this round")

        board = state["boards"][player_id]
        if board["solved"] or board["failed"]:
            raise ValueError("You have already finished this round")

        guess = clean_word5(action.get("word", ""))
        marks = evaluate_guess(state["secret_word"], guess)
        guesses = list(board["guesses"]) + [{"word": guess, "marks": marks}]
        solved = guess == state["secret_word"]
        failed = (not solved) and len(guesses) >= state["max_guesses"]
        finished_at = time.time() if (solved or failed) else None

        boards = dict(state["boards"])
        boards[player_id] = {
            "guesses": guesses,
            "solved": solved,
            "failed": failed,
            "finished_at": finished_at,
        }

        pname = next((p["name"] for p in state["players"] if p["id"] == player_id), "Player")
        events: list[dict[str, Any]] = []
        if solved:
            events.append({"type": "toast", "message": f"🟩 {pname} solved it in {len(guesses)}!"})

        next_state = {**state, "boards": boards}
        all_done = all(b["solved"] or b["failed"] for b in boards.values())
        end_early = solved and state["race_mode"] == "first_solve"

        if all_done or end_early:
            winners, scores = self._finalize_winners(next_state)
            next_state = {
                **next_state,
                "phase": "ended",
                "winner_ids": winners,
                "scores": scores,
            }
            if winners:
                names = ", ".join(p["name"] for p in state["players"] if p["id"] in winners)
                events.append({"type": "toast", "message": f"🏆 {names} won! Word: {state['secret_word']}"})
            else:
                events.append({"type": "toast", "message": f"Word was {state['secret_word']}!"})

        return next_state, events

    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        is_ended = state["phase"] == "ended"
        is_setter = viewer_id == state["setter_id"]

        progress = []
        for p in state["players"]:
            pid = p["id"]
            if pid == state["setter_id"]:
                progress.append(
                    {
                        "id": pid,
                        "name": p["name"],
                        "is_setter": True,
                        "guesses_used": 0,
                        "solved": False,
                        "failed": False,
                        "grid": [],
                    }
                )
                continue
            b = state["boards"][pid]
            # Show color-only grid (never leak letters to opponents until round ends!)
            color_grid = [g["marks"] for g in b["guesses"]]
            progress.append(
                {
                    "id": pid,
                    "name": p["name"],
                    "is_setter": False,
                    "guesses_used": len(b["guesses"]),
                    "solved": b["solved"],
                    "failed": b["failed"],
                    "grid": color_grid,
                    "words": [g["word"] for g in b["guesses"]] if is_ended else None,
                }
            )

        return {
            "game_id": self.id,
            "players": state["players"],
            "setter_id": state["setter_id"],
            "is_setter": is_setter,
            "word_source": state["word_source"],
            "race_mode": state["race_mode"],
            "max_guesses": state["max_guesses"],
            "phase": state["phase"],
            "your_board": state["boards"].get(viewer_id),
            "progress": progress,
            "scores": state["scores"],
            "winner_ids": state["winner_ids"],
            "secret_word": state["secret_word"] if (is_ended or is_setter) else None,
        }


register_engine("wordle", WordleEngine())
