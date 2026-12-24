"""Comprehensive edge-case, privacy, error-handling, and WebSocket integration tests."""

from __future__ import annotations

import json
import socket
import threading
import time

import pytest
import uvicorn
from websockets.sync.client import connect as ws_connect

from games.connect4 import Connect4Engine
from games.contact import ContactEngine
from games.dobble import DobbleEngine
from games.imposter import ImposterEngine
from games.mafia import MafiaEngine
from games.monopoly import MonopolyEngine, calculate_rent
from games.sequence import SequenceEngine
from games.wordle import WordleEngine
from server import app


class JsonWS:
    def __init__(self, url: str) -> None:
        self._cm = ws_connect(url, open_timeout=5)
        self._ws = None

    def send_json(self, obj: dict) -> None:
        self._ws.send(json.dumps(obj))

    def receive_json(self) -> dict:
        return json.loads(self._ws.recv(timeout=5))

    def __enter__(self) -> "JsonWS":
        self._ws = self._cm.__enter__()
        return self

    def __exit__(self, *args) -> None:
        self._cm.__exit__(*args)


@pytest.fixture(scope="module")
def ws_server_url():
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()

    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    deadline = time.time() + 5.0
    while not server.started and time.time() < deadline:
        time.sleep(0.02)

    yield f"ws://127.0.0.1:{port}/ws"

    server.should_exit = True
    thread.join(timeout=3)


# -------------------- CONNECT 4 --------------------
def test_connect4_diagonal_win_full_column_and_draw():
    eng = Connect4Engine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}]
    state = eng.create_state(players, {"board_size": "7x6", "connect_n": 4})

    # Wrong turn / invalid column
    with pytest.raises(ValueError, match="Not your turn"):
        eng.apply_action(state, "p2", {"type": "drop", "col": 0})
    with pytest.raises(ValueError, match="Invalid column"):
        eng.apply_action(state, "p1", {"type": "drop", "col": 9})

    # Fill col 0 completely -> 7th drop fails
    for i in range(6):
        pid = "p1" if i % 2 == 0 else "p2"
        state, _ = eng.apply_action(state, pid, {"type": "drop", "col": 0})
    with pytest.raises(ValueError, match="Column is full"):
        eng.apply_action(state, "p1", {"type": "drop", "col": 0})

    # Diagonal win check directly on fresh board
    d_state = eng.create_state(players, eng.default_settings())
    # Set up diagonal / for slot 0 at (5,0), (4,1), (3,2), drop (2,3)
    d_state["board"][5][0] = 0
    d_state["board"][4][1] = 0
    d_state["board"][3][2] = 0
    d_state["board"][5][3] = 1
    d_state["board"][4][3] = 1
    d_state["board"][3][3] = 1
    d_state, _ = eng.apply_action(d_state, "p1", {"type": "drop", "col": 3})
    assert d_state["winner"] == 0
    assert len(d_state["win_cells"]) == 4

    # Draw detection when top row fills without 4-in-a-row
    draw_state = eng.create_state(players, eng.default_settings())
    # Alternating non-winning pattern across top 5 rows, leave (0, 6) empty
    pattern = [
        [0, 0, 1, 1, 0, 0, None],
        [1, 1, 0, 0, 1, 1, 0],
        [0, 0, 1, 1, 0, 0, 1],
        [1, 1, 0, 0, 1, 1, 0],
        [0, 0, 1, 1, 0, 0, 1],
        [1, 1, 0, 0, 1, 1, 0],
    ]
    draw_state["board"] = pattern
    draw_state["turn_idx"] = 1
    draw_state, _ = eng.apply_action(draw_state, "p2", {"type": "drop", "col": 6})
    assert draw_state["winner"] == "draw"


# -------------------- DOBBLE --------------------
def test_dobble_full_game_to_winner_and_rematch():
    eng = DobbleEngine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}]
    state = eng.create_state(players, {"deck_size": 7, "penalty_sec": 1.0})
    # deck has >= 5 cards after dealing 2 player cards + 1 center card
    steps = 0
    while state["winner"] is None:
        c_syms = {it["sym"] for it in state["center_card"]}
        p1_syms = {it["sym"] for it in state["player_cards"]["p1"]}
        match = next(iter(c_syms & p1_syms))
        state, _ = eng.apply_action(state, "p1", {"type": "spot", "sym": match})
        steps += 1
        assert steps < 60

    assert state["winner"] == "A"
    assert state["scores"]["p1"] >= 5
    with pytest.raises(ValueError, match="already over"):
        eng.apply_action(state, "p1", {"type": "spot", "sym": 0})

    rematch_state, _ = eng.apply_action(state, "p1", {"type": "rematch"})
    assert rematch_state["winner"] is None
    assert rematch_state["scores"]["p1"] == 0


# -------------------- SEQUENCE --------------------
def test_sequence_locked_chip_protection_dead_card_and_2v2():
    eng = SequenceEngine()
    players = [
        {"id": "p1", "name": "A"},
        {"id": "p2", "name": "B"},
        {"id": "p3", "name": "C"},
        {"id": "p4", "name": "D"},
    ]
    state = eng.create_state(players, {"target_sequences": 2})
    # 4 players -> alternating 2v2 teams, 6 cards each
    assert [p["team"] for p in state["players"]] == [0, 1, 0, 1]
    assert len(state["hands"]["p1"]) == 6

    # Complete 1 sequence for team 0 along row 0: FREE(0,0) + (0,1)..(0,4)
    for col in range(1, 5):
        state["chips"][0][col] = 0
    counts, locked = eng._recompute_sequences(state["chips"], 2)
    state["team_sequences"] = counts
    state["locked_cells"] = locked
    assert counts[0] == 1

    # Team 1 tries One-Eyed Jack (JS) on locked chip (0, 2) -> rejected!
    state["turn_idx"] = 1
    state["hands"]["p2"][0] = "JS"
    with pytest.raises(ValueError, match="completed Sequence"):
        eng.apply_action(state, "p2", {"type": "play_card", "card_idx": 0, "row": 0, "col": 2})

    # Dead card swap: occupy both "6C" spaces (1,0) and (3,2)
    state["turn_idx"] = 0
    state["chips"][1][0] = 1
    state["chips"][3][2] = 1
    state["hands"]["p1"][0] = "6C"
    state["hands"]["p1"][1] = "7C"  # not dead
    with pytest.raises(ValueError, match="still has an open space"):
        eng.apply_action(state, "p1", {"type": "discard_dead", "card_idx": 1})

    state, _ = eng.apply_action(state, "p1", {"type": "discard_dead", "card_idx": 0})
    assert state["dead_replaced_this_turn"] is True
    with pytest.raises(ValueError, match="only replace one dead card"):
        eng.apply_action(state, "p1", {"type": "discard_dead", "card_idx": 0})


# -------------------- MAFIA --------------------
def test_mafia_doctor_save_day_tie_dead_lockout_and_mafia_win():
    eng = MafiaEngine()
    players = [{"id": f"p{i}", "name": f"P{i}"} for i in range(4)]
    state = eng.create_state(players, eng.default_settings())

    mafia = next(p for p in state["players"] if p["role"] == "mafia")
    doc = next(p for p in state["players"] if p["role"] == "doctor")
    det = next(p for p in state["players"] if p["role"] == "detective")
    vil = next(p for p in state["players"] if p["role"] == "villager")

    # Night 1: Mafia targets vil, Doctor ALSO saves vil -> nobody dies!
    state, _ = eng.apply_action(state, mafia["id"], {"type": "night_action", "target_id": vil["id"]})
    state, _ = eng.apply_action(state, doc["id"], {"type": "night_action", "target_id": vil["id"]})
    state, _ = eng.apply_action(state, det["id"], {"type": "night_action", "target_id": doc["id"]})
    state, _ = eng.apply_action(state, vil["id"], {"type": "night_action"})
    assert state["phase"] == "day"
    assert all(p["alive"] for p in state["players"])
    assert "Nobody died" in state["log"][-1]

    # Day 1: 2v2 tie vote -> nobody voted out -> Night 2
    state, _ = eng.apply_action(state, mafia["id"], {"type": "day_vote", "target_id": doc["id"]})
    state, _ = eng.apply_action(state, doc["id"], {"type": "day_vote", "target_id": doc["id"]})
    state, _ = eng.apply_action(state, det["id"], {"type": "day_vote", "target_id": mafia["id"]})
    state, _ = eng.apply_action(state, vil["id"], {"type": "day_vote", "target_id": mafia["id"]})
    assert state["phase"] == "night"
    assert state["round_num"] == 2
    assert all(p["alive"] for p in state["players"])

    # Night 2: Doctor saves self, Mafia kills vil -> 3 alive (1 Mafia vs 2 Town) -> Day 2
    state, _ = eng.apply_action(state, mafia["id"], {"type": "night_action", "target_id": vil["id"]})
    state, _ = eng.apply_action(state, doc["id"], {"type": "night_action", "target_id": doc["id"]})
    state, _ = eng.apply_action(state, det["id"], {"type": "night_action", "target_id": mafia["id"]})
    state, _ = eng.apply_action(state, vil["id"], {"type": "night_action"})
    assert state["phase"] == "day"

    # Dead villager cannot vote
    with pytest.raises(ValueError, match="Only alive players"):
        eng.apply_action(state, vil["id"], {"type": "day_vote", "target_id": mafia["id"]})

    # Day 2: 2 votes eliminate det -> 1 Mafia vs 1 Doctor -> Mafia wins!
    state, _ = eng.apply_action(state, mafia["id"], {"type": "day_vote", "target_id": det["id"]})
    state, _ = eng.apply_action(state, doc["id"], {"type": "day_vote", "target_id": det["id"]})
    state, _ = eng.apply_action(state, det["id"], {"type": "day_vote", "target_id": mafia["id"]})
    assert state["phase"] == "ended"
    assert state["winner"] == "mafia"


# -------------------- CONTACT (CONNECT) --------------------
def test_contact_block_win_direct_connect_and_rematch_reset():
    eng = ContactEngine()
    players = [{"id": "wm", "name": "WM"}, {"id": "g1", "name": "G1"}, {"id": "g2", "name": "G2"}]
    state = eng.create_state(players, {"countdown_sec": 3, "max_blocks_to_win": 2})
    state, _ = eng.apply_action(state, "wm", {"type": "set_word", "word": "ORBIT"})

    # Clue giver cannot connect on own clue
    state, _ = eng.apply_action(state, "g1", {"type": "give_clue", "clue": "Round fruit", "intended_word": "ORANGE"})
    with pytest.raises(ValueError, match="Another player must connect"):
        eng.apply_action(state, "g1", {"type": "connect_clue", "word": "ORANGE"})

    # Wordmaster breaks 2 clues -> Wordmaster wins!
    state, _ = eng.apply_action(state, "wm", {"type": "break_clue", "word": "ORANGE"})
    assert state["blocks_count"] == 1
    state, _ = eng.apply_action(state, "wm", {"type": "wm_mark_block"})
    assert state["phase"] == "ended"
    assert state["winner"] == "wordmaster"
    assert state["scores"]["wm"] == 3  # +1 break_clue + 2 win bonus

    # Rematch clears used words/hints/direct guesses and rotates WM
    next_st, _ = eng.apply_action(state, "wm", {"type": "rematch"})
    assert next_st["wordmaster_id"] == "g1"
    assert next_st["used_clue_words"] == []
    assert next_st["used_clues"] == []
    assert next_st["direct_guesses_used"] == 0

    # Direct Connect on secret word ends immediately
    next_st, _ = eng.apply_action(next_st, "g1", {"type": "set_word", "word": "PLANET"})
    next_st, _ = eng.apply_action(next_st, "g2", {"type": "give_clue", "clue": "Earth or Mars", "intended_word": "PLANET"})
    next_st, _ = eng.apply_action(next_st, "wm", {"type": "connect_clue", "word": "PLANET"})
    assert next_st["phase"] == "ended"
    assert next_st["winner"] == "guessers"


# -------------------- WORDLE --------------------
def test_wordle_setter_wins_on_exhausted_guesses_and_first_solve():
    eng = WordleEngine()
    players = [{"id": "p1", "name": "Setter"}, {"id": "p2", "name": "G1"}, {"id": "p3", "name": "G2"}]
    state = eng.create_state(players, {"word_source": "custom", "race_mode": "fewest_guesses", "max_guesses": 4})
    state, _ = eng.apply_action(state, "p1", {"type": "set_word", "word": "GHOST"})

    with pytest.raises(ValueError, match="exactly 5 letters"):
        eng.apply_action(state, "p2", {"type": "guess", "word": "HI"})

    # Both guessers fail 4 guesses -> Setter wins!
    for w in ("CRANE", "SLATE", "BLIND", "AUDIO"):
        state, _ = eng.apply_action(state, "p2", {"type": "guess", "word": w})
    for w in ("CRANE", "SLATE", "BLIND", "AUDIO"):
        state, _ = eng.apply_action(state, "p3", {"type": "guess", "word": w})
    assert state["phase"] == "ended"
    assert state["winner_ids"] == ["p1"]
    assert state["scores"]["p1"] == 1

    # First-to-solve race mode ends immediately on first solve
    race_st = eng.create_state(players[:2], {"word_source": "random", "race_mode": "first_solve", "max_guesses": 6})
    secret = race_st["secret_word"]
    race_st, _ = eng.apply_action(race_st, "p2", {"type": "guess", "word": secret})
    assert race_st["phase"] == "ended"
    assert race_st["winner_ids"] == ["p2"]


# -------------------- MONOPOLY --------------------
def test_monopoly_jail_bail_utilities_railroads_and_free_parking():
    eng = MonopolyEngine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}]
    state = eng.create_state(players, {"starting_cash": 1500, "free_parking_jackpot": True, "fast_start": False})

    # Railroad scaling: 1 RR = $25, 2 RR = $50, 3 RR = $100, 4 RR = $200
    state["props"]["5"]["owner"] = "p2"
    assert calculate_rent(state["props"], 5, 7) == 25
    state["props"]["15"]["owner"] = "p2"
    assert calculate_rent(state["props"], 5, 7) == 50
    state["props"]["25"]["owner"] = "p2"
    state["props"]["35"]["owner"] = "p2"
    assert calculate_rent(state["props"], 5, 7) == 200

    # Utilities: 1 = 4x dice, 2 = 10x dice
    state["props"]["12"]["owner"] = "p2"
    assert calculate_rent(state["props"], 12, 8) == 32
    state["props"]["28"]["owner"] = "p2"
    assert calculate_rent(state["props"], 12, 8) == 80

    # Free Parking Jackpot collects taxes and pays out when landing on tile 20
    state["players"][0]["pos"] = 4
    state = eng._resolve_landing(state, state["players"][0], 4, False)
    assert state["free_parking_pot"] == 200
    state["players"][0]["pos"] = 20
    state = eng._resolve_landing(state, state["players"][0], 6, False)
    assert state["free_parking_pot"] == 0
    assert state["players"][0]["cash"] == 1500

    # Jail bail and Jail Free card
    state["players"][0]["in_jail"] = True
    state["phase"] = "await_roll"
    state, _ = eng.apply_action(state, "p1", {"type": "pay_bail"})
    assert state["players"][0]["in_jail"] is False
    assert state["players"][0]["cash"] == 1450

    state["players"][0]["in_jail"] = True
    state["players"][0]["jail_cards"] = 1
    state, _ = eng.apply_action(state, "p1", {"type": "use_jail_card"})
    assert state["players"][0]["in_jail"] is False
    assert state["players"][0]["jail_cards"] == 0


# -------------------- IMPOSTER --------------------
def test_imposter_tie_innocent_caught_steal_win_and_hard_mode():
    eng = ImposterEngine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}, {"id": "p3", "name": "C"}]
    state = eng.create_state(
        players,
        {"category": "Food & Drink", "imposter_count": "1", "show_category_to_imposter": False, "allow_imposter_guess": True},
    )
    imp_id = state["imposter_ids"][0]
    crew = [p["id"] for p in state["players"] if not p["is_imposter"]]

    # Hard mode hides category from Imposter
    assert eng.get_public_view(state, imp_id)["category"] == "Hidden"
    assert eng.get_public_view(state, crew[0])["category"] == "Food & Drink"

    # Skip to voting -> 3-way tie -> Imposter wins!
    state, _ = eng.apply_action(state, crew[0], {"type": "start_voting"})
    state, _ = eng.apply_action(state, crew[0], {"type": "cast_vote", "target_id": crew[1]})
    state, _ = eng.apply_action(state, crew[1], {"type": "cast_vote", "target_id": imp_id})
    state, _ = eng.apply_action(state, imp_id, {"type": "cast_vote", "target_id": crew[0]})
    assert state["phase"] == "ended"
    assert state["winner"] == "imposter"

    # Rematch -> catch Imposter -> Imposter steals win with exact word guess (case-insensitive)
    state2, _ = eng.apply_action(state, crew[0], {"type": "rematch"})
    imp2 = state2["imposter_ids"][0]
    crew2 = [p["id"] for p in state2["players"] if not p["is_imposter"]]
    state2, _ = eng.apply_action(state2, crew2[0], {"type": "start_voting"})
    state2, _ = eng.apply_action(state2, crew2[0], {"type": "cast_vote", "target_id": imp2})
    state2, _ = eng.apply_action(state2, crew2[1], {"type": "cast_vote", "target_id": imp2})
    state2, _ = eng.apply_action(state2, imp2, {"type": "cast_vote", "target_id": crew2[0]})
    assert state2["phase"] == "imposter_guess"
    state2, _ = eng.apply_action(state2, imp2, {"type": "imposter_guess_word", "word": state2["secret_word"].lower()})
    assert state2["phase"] == "ended"
    assert state2["winner"] == "imposter"


# -------------------- WEBSOCKET SERVER LIFECYCLE & RECONNECT --------------------
def test_websocket_permissions_leave_and_midgame_reconnect(ws_server_url):
    with JsonWS(ws_server_url) as ws1:
        # Join nonexistent room returns error
        ws1.send_json({"type": "join_room", "code": "ZZZZ", "name": "Nope"})
        err = ws1.receive_json()
        assert err["type"] == "error"

        ws1.send_json({"type": "create_room", "name": "Host", "game_id": "contact", "player_id": "pid_host"})
        r1 = ws1.receive_json()
        code = r1["room"]["code"]

        # Cannot start 3-player game with 1 player
        ws1.send_json({"type": "start_game"})
        assert ws1.receive_json()["type"] == "error"

        with JsonWS(ws_server_url) as ws2:
            ws2.send_json({"type": "join_room", "code": code, "name": "Guest", "player_id": "pid_guest"})
            _ = ws1.receive_json()
            _ = ws2.receive_json()

            # Non-host cannot switch game
            ws2.send_json({"type": "select_game", "game_id": "connect4"})
            assert ws2.receive_json()["type"] == "error"

            # Host switches to Connect 4 and starts
            ws1.send_json({"type": "select_game", "game_id": "connect4"})
            _ = ws1.receive_json()
            _ = ws2.receive_json()
            ws1.send_json({"type": "start_game"})
            _ = ws1.receive_json()
            _ = ws2.receive_json()

            ws1.send_json({"type": "game_action", "action": {"type": "drop", "col": 2}})
            _ = ws1.receive_json()
            _ = ws2.receive_json()

        # ws2 disconnected -> ws1 gets disconnect broadcast
        disc = ws1.receive_json()
        guest_state = next(p for p in disc["room"]["players"] if p["id"] == "pid_guest")
        assert guest_state["connected"] is False

        # Reconnect with same player_id resumes mid-game seat!
        with JsonWS(ws_server_url) as ws2_re:
            ws2_re.send_json({"type": "join_room", "code": code, "name": "Guest", "player_id": "pid_guest"})
            _ = ws1.receive_json()
            rejoined = ws2_re.receive_json()
            assert rejoined["room"]["in_game"] is True
            assert rejoined["game"]["board"][5][2] == 0
            assert rejoined["game"]["turn_idx"] == 1
