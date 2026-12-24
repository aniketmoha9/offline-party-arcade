"""Comprehensive tests for all 8 game engines and the Starlette WebSocket server."""

from __future__ import annotations

import json
import socket
import threading
import time
from collections import Counter
from itertools import combinations

import pytest
import uvicorn
from starlette.testclient import TestClient
from websockets.sync.client import connect as ws_connect

from games.connect4 import Connect4Engine
from games.contact import ContactEngine
from games.dobble import DobbleEngine, generate_dobble_deck
from games.imposter import ImposterEngine
from games.mafia import MafiaEngine
from games.monopoly import BOARD as MONOPOLY_BOARD, MonopolyEngine, calculate_rent
from games.sequence import BOARD_LAYOUT, ONE_EYED_JACKS, RANKS, SUITS, TWO_EYED_JACKS, SequenceEngine
from games.wordle import WordleEngine, evaluate_guess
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
def live_ws_url():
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


def test_connect4_win_and_rematch():
    eng = Connect4Engine()
    players = [{"id": "p1", "name": "Alice"}, {"id": "p2", "name": "Bob"}]
    state = eng.create_state(players, eng.default_settings())

    # Alice drops col 0 four times, Bob drops col 1 three times
    for turn in range(3):
        state, _ = eng.apply_action(state, "p1", {"type": "drop", "col": 0})
        state, _ = eng.apply_action(state, "p2", {"type": "drop", "col": 1})
    state, events = eng.apply_action(state, "p1", {"type": "drop", "col": 0})

    assert state["winner"] == 0
    assert len(state["win_cells"]) == 4
    assert state["scores"]["p1"] == 1
    assert any("Alice wins" in e["message"] for e in events)

    # Rematch swaps starter
    state2, _ = eng.apply_action(state, "p1", {"type": "rematch"})
    assert state2["winner"] is None
    assert state2["turn_idx"] == 1


def test_dobble_projective_plane_invariant():
    deck = generate_dobble_deck(7)
    assert len(deck) == 57
    for card in deck:
        assert len(card) == 8
        assert len(set(card)) == 8
    for c1, c2 in combinations(deck, 2):
        overlap = set(c1) & set(c2)
        assert len(overlap) == 1, f"Expected 1 overlap, got {overlap} between {c1} and {c2}"


def test_dobble_spot_and_miss_cooldown():
    eng = DobbleEngine()
    players = [{"id": "p1", "name": "Alice"}, {"id": "p2", "name": "Bob"}]
    state = eng.create_state(players, {"deck_size": 10, "penalty_sec": 1.0})

    p1_syms = {it["sym"] for it in state["player_cards"]["p1"]}
    c_syms = {it["sym"] for it in state["center_card"]}
    shared = list(p1_syms & c_syms)
    assert len(shared) == 1

    # Wrong symbol triggers cooldown
    wrong_sym = next(iter(p1_syms - c_syms))
    state, _ = eng.apply_action(state, "p1", {"type": "spot", "sym": wrong_sym})
    assert state["scores"]["p1"] == 0
    with pytest.raises(ValueError, match="Frozen"):
        eng.apply_action(state, "p1", {"type": "spot", "sym": shared[0]})

    # Bob spots valid symbol
    bob_syms = {it["sym"] for it in state["player_cards"]["p2"]}
    bob_shared = list(bob_syms & c_syms)
    assert len(bob_shared) == 1
    state, _ = eng.apply_action(state, "p2", {"type": "spot", "sym": bob_shared[0]})
    assert state["scores"]["p2"] == 1


def test_sequence_board_layout_and_jacks():
    # Verify official 10x10 board has 4 FREE corners and exactly 2 of every non-Jack card
    counts = Counter()
    for r in range(10):
        for c in range(10):
            counts[BOARD_LAYOUT[r][c]] += 1
    assert counts["FREE"] == 4
    for s in SUITS:
        for r in RANKS:
            code = f"{r}{s}"
            if r == "J":
                assert counts[code] == 0
            else:
                assert counts[code] == 2, f"Expected 2 copies of {code}, found {counts[code]}"

    eng = SequenceEngine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}]
    state = eng.create_state(players, {"target_sequences": 1})

    # Place 4 chips in row 0 cols 1..4 (corner (0,0) is FREE -> 5 in a row!)
    state["hands"]["p1"] = ["2S", "3S", "4S", "JD", "5S", "6S", "7S"]
    state["hands"]["p2"] = ["6C", "5C", "4C", "JS", "3C", "2C", "AH"]

    state, _ = eng.apply_action(state, "p1", {"type": "play_card", "card_idx": 0, "row": 0, "col": 1})
    state, _ = eng.apply_action(state, "p2", {"type": "play_card", "card_idx": 0, "row": 1, "col": 0})
    state, _ = eng.apply_action(state, "p1", {"type": "play_card", "card_idx": 0, "row": 0, "col": 2})
    # Bob uses One-Eyed Jack (JS) to remove Alice's chip at (0, 2)
    js_idx = state["hands"]["p2"].index("JS")
    state, _ = eng.apply_action(state, "p2", {"type": "play_card", "card_idx": js_idx, "row": 0, "col": 2})
    assert state["chips"][0][2] is None

    # Alice uses Two-Eyed Wild Jack (JD) on (0, 2), then plays 4S and 5S to win with FREE corner (0,0)
    jd_idx = state["hands"]["p1"].index("JD")
    state, _ = eng.apply_action(state, "p1", {"type": "play_card", "card_idx": jd_idx, "row": 0, "col": 2})
    state, _ = eng.apply_action(state, "p2", {"type": "play_card", "card_idx": 0, "row": 1, "col": 1})
    s4_idx = state["hands"]["p1"].index("4S")
    state, _ = eng.apply_action(state, "p1", {"type": "play_card", "card_idx": s4_idx, "row": 0, "col": 3})
    assert state["winner_team"] is None
    c4_idx = state["hands"]["p2"].index("4C")
    state, _ = eng.apply_action(state, "p2", {"type": "play_card", "card_idx": c4_idx, "row": 1, "col": 2})
    s5_idx = state["hands"]["p1"].index("5S")
    state, _ = eng.apply_action(state, "p1", {"type": "play_card", "card_idx": s5_idx, "row": 0, "col": 4})
    assert state["winner_team"] == 0


def test_mafia_full_night_day_cycle_and_privacy():
    eng = MafiaEngine()
    players = [{"id": f"p{i}", "name": f"Player {i}"} for i in range(5)]
    state = eng.create_state(players, eng.default_settings())

    # Identify roles from authoritative state
    mafia = [p for p in state["players"] if p["role"] == "mafia"]
    detective = [p for p in state["players"] if p["role"] == "detective"]
    doctor = [p for p in state["players"] if p["role"] == "doctor"]
    villagers = [p for p in state["players"] if p["role"] == "villager"]
    assert len(mafia) == 1
    assert len(detective) == 1
    assert len(doctor) == 1
    assert len(villagers) == 2

    # Privacy check: villager public view must NOT expose other players' roles
    v_view = eng.get_public_view(state, villagers[0]["id"])
    for p_view in v_view["players"]:
        if p_view["id"] != villagers[0]["id"]:
            assert p_view["role"] is None

    # Night 1: Mafia targets villager[0], Doctor saves villager[1], Detective inspects Mafia
    state, _ = eng.apply_action(state, mafia[0]["id"], {"type": "night_action", "target_id": villagers[0]["id"]})
    state, _ = eng.apply_action(state, doctor[0]["id"], {"type": "night_action", "target_id": villagers[1]["id"]})
    state, _ = eng.apply_action(state, detective[0]["id"], {"type": "night_action", "target_id": mafia[0]["id"]})
    state, _ = eng.apply_action(state, villagers[0]["id"], {"type": "night_action"})
    state, _ = eng.apply_action(state, villagers[1]["id"], {"type": "night_action"})

    assert state["phase"] == "day"
    dead_v0 = next(p for p in state["players"] if p["id"] == villagers[0]["id"])
    assert not dead_v0["alive"]

    # Detective view has Mafia intel
    det_view = eng.get_public_view(state, detective[0]["id"])
    assert det_view["detective_reports"][0]["result"] == "Mafia"

    # Day 1: Remaining Town vote out the Mafia -> Town wins
    alive = [p for p in state["players"] if p["alive"]]
    for p in alive:
        tgt = villagers[1]["id"] if p["id"] == mafia[0]["id"] else mafia[0]["id"]
        state, _ = eng.apply_action(state, p["id"], {"type": "day_vote", "target_id": tgt})

    assert state["phase"] == "ended"
    assert state["winner"] == "town"


def test_http_and_websocket_room_lifecycle(live_ws_url):
    client = TestClient(app)

    res = client.get("/")
    assert res.status_code == 200
    assert "Party Arcade" in res.text

    info = client.get("/api/info?room=ABCD")
    assert info.status_code == 200
    data = info.json()
    assert "qr_svg" in data and "<svg" in data["qr_svg"]

    with JsonWS(live_ws_url) as ws1:
        ws1.send_json({"type": "create_room", "name": "Host", "game_id": "connect4"})
        msg1 = ws1.receive_json()
        assert msg1["type"] == "room_state"
        code = msg1["room"]["code"]

        with JsonWS(live_ws_url) as ws2:
            ws2.send_json({"type": "join_room", "code": code, "name": "Guest"})
            _ = ws1.receive_json()
            msg2 = ws2.receive_json()
            assert len(msg2["room"]["players"]) == 2

            ws1.send_json({"type": "start_game"})
            g1 = ws1.receive_json()
            g2 = ws2.receive_json()
            assert g1["room"]["in_game"] is True
            assert g1["game"]["game_id"] == "connect4"
            assert g2["game"]["game_id"] == "connect4"

            ws1.send_json({"type": "game_action", "action": {"type": "drop", "col": 3}})
            after1 = ws1.receive_json()
            after2 = ws2.receive_json()
            assert after1["game"]["board"][5][3] == 0
            assert after2["game"]["turn_idx"] == 1

            # Switch to Dobble and play 1 spot
            ws1.send_json({"type": "select_game", "game_id": "dobble"})
            _ = ws1.receive_json()
            _ = ws2.receive_json()
            ws1.send_json({"type": "start_game"})
            d1 = ws1.receive_json()
            _ = ws2.receive_json()
            p1_syms = {it["sym"] for it in d1["game"]["your_card"]}
            c_syms = {it["sym"] for it in d1["game"]["center_card"]}
            match_sym = next(iter(p1_syms & c_syms))
            ws1.send_json({"type": "game_action", "action": {"type": "spot", "sym": match_sym}})
            d1_after = ws1.receive_json()
            _ = ws2.receive_json()
            assert d1_after["game"]["scores"][d1["you"]["id"]] == 1

            # Switch to Sequence and verify private hands differ
            ws1.send_json({"type": "select_game", "game_id": "sequence"})
            _ = ws1.receive_json()
            _ = ws2.receive_json()
            ws1.send_json({"type": "start_game"})
            s1 = ws1.receive_json()
            s2 = ws2.receive_json()
            assert len(s1["game"]["your_hand"]) == 7
            assert len(s2["game"]["your_hand"]) == 7

    for path in (
        "/manifest.json",
        "/sw.js",
        "/static/icon.svg",
        "/static/styles.css",
        "/static/js/fx.js",
        "/static/js/net.js",
        "/static/js/app.js",
        "/static/js/games/contact.js",
        "/static/js/games/connect4.js",
        "/static/js/games/dobble.js",
        "/static/js/games/sequence.js",
        "/static/js/games/mafia.js",
        "/static/js/games/wordle.js",
        "/static/js/games/monopoly.js",
        "/static/js/games/imposter.js",
    ):
        asset = client.get(path)
        assert asset.status_code == 200, f"Failed serving {path}"


def test_contact_spoken_and_digital_gameplay():
    eng = ContactEngine()
    players = [{"id": "wm", "name": "Wordmaster"}, {"id": "g1", "name": "Guesser1"}, {"id": "g2", "name": "Guesser2"}]
    state = eng.create_state(players, eng.default_settings())

    # Wordmaster sets secret word
    state, _ = eng.apply_action(state, "wm", {"type": "set_word", "word": "lantern"})
    assert state["phase"] == "playing"

    # Privacy check: guessers must NOT see secret_word or word_length, only prefix "L"
    g1_view = eng.get_public_view(state, "g1")
    wm_view = eng.get_public_view(state, "wm")
    assert g1_view["secret_word"] is None
    assert g1_view["prefix"] == "L"
    assert g1_view["word_length"] is None
    assert wm_view["word_length"] == 7

    # Prefix enforcement: clue word not starting with L must fail
    with pytest.raises(ValueError, match="must start with 'L'"):
        eng.apply_action(state, "g1", {"type": "give_clue", "clue": "Round fruit", "intended_word": "APPLE"})

    # Valid clue -> Wordmaster breaks it
    state, _ = eng.apply_action(state, "g1", {"type": "give_clue", "clue": "Yellow sour fruit", "intended_word": "LEMON"})
    assert eng.get_public_view(state, "g2")["active_clue"]["clue"] == "Yellow sour fruit"
    state, _ = eng.apply_action(state, "wm", {"type": "break_clue", "word": "lemon"})
    assert state["blocks_count"] == 1
    assert state["active_clue"] is None

    # Duplicate word & duplicate hint checks in the same round
    with pytest.raises(ValueError, match="already used in a clue"):
        eng.apply_action(state, "g2", {"type": "give_clue", "clue": "Citrus", "intended_word": "LEMON"})
    with pytest.raises(ValueError, match="exact hint was already used"):
        eng.apply_action(state, "g2", {"type": "give_clue", "clue": "  yellow   sour  fruit ", "intended_word": "LIME"})

    # Valid clue -> Guesser 2 connects -> reveals next letter "LA"
    state, _ = eng.apply_action(state, "g1", {"type": "give_clue", "clue": "Big cat", "intended_word": "LION"})
    state, _ = eng.apply_action(state, "g2", {"type": "connect_clue", "word": "LION"})
    assert state["clues_solved"] == 1
    assert eng.get_public_view(state, "g1")["prefix"] == "LA"

    # Direct guess limit: 2 overall per round + no repeating same direct guess
    state2 = eng.create_state(players, eng.default_settings())
    state2, _ = eng.apply_action(state2, "wm", {"type": "set_word", "word": "lantern"})
    assert eng.get_public_view(state2, "g1")["word_length"] is None
    state2, _ = eng.apply_action(state2, "g1", {"type": "guess_secret", "word": "LAMP"})
    with pytest.raises(ValueError, match="already guessed"):
        eng.apply_action(state2, "g2", {"type": "guess_secret", "word": "lamp"})
    assert state2["direct_guesses_used"] == 1
    state2, _ = eng.apply_action(state2, "g2", {"type": "guess_secret", "word": "LAKE"})
    assert state2["direct_guesses_used"] == 2
    with pytest.raises(ValueError, match="No direct guesses left"):
        eng.apply_action(state2, "g1", {"type": "guess_secret", "word": "LANTERN"})

    # Direct guess wins when within the 2-guess limit
    state, _ = eng.apply_action(state, "g2", {"type": "guess_secret", "word": "LANTERN"})
    assert state["phase"] == "ended"
    assert state["winner"] == "guessers"

    # Rematch rotates wordmaster
    next_state, _ = eng.apply_action(state, "wm", {"type": "rematch"})
    assert next_state["wordmaster_id"] == "g1"


def test_contact_websocket_3_players(live_ws_url):
    with JsonWS(live_ws_url) as ws1, JsonWS(live_ws_url) as ws2, JsonWS(live_ws_url) as ws3:
        ws1.send_json({"type": "create_room", "name": "WM", "game_id": "contact"})
        r1 = ws1.receive_json()
        code = r1["room"]["code"]

        ws2.send_json({"type": "join_room", "code": code, "name": "G1"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()

        ws3.send_json({"type": "join_room", "code": code, "name": "G2"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()
        _ = ws3.receive_json()

        ws1.send_json({"type": "start_game"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()
        _ = ws3.receive_json()

        ws1.send_json({"type": "game_action", "action": {"type": "set_word", "word": "COMPASS"}})
        s1 = ws1.receive_json()
        s2 = ws2.receive_json()
        s3 = ws3.receive_json()
        assert s1["game"]["secret_word"] == "COMPASS"
        assert s1["game"]["word_length"] == 7
        assert s2["game"]["secret_word"] is None
        assert s2["game"]["prefix"] == "C"
        assert s2["game"]["word_length"] is None
        assert s3["game"]["word_length"] is None

        # Synced countdown timer broadcast to all 3 players
        ws2.send_json({"type": "game_action", "action": {"type": "start_timer"}})
        t1 = ws1.receive_json()["game"]
        t2 = ws2.receive_json()["game"]
        t3 = ws3.receive_json()["game"]
        assert t1["timer_active"] is True and t1["timer_remaining_ms"] > 0
        assert t2["timer_started_by"] == "G1"
        assert t3["timer_seq"] == 1

        # Wordmaster breaking contact clears the active timer
        ws1.send_json({"type": "game_action", "action": {"type": "wm_mark_block"}})
        b1 = ws1.receive_json()["game"]
        _ = ws2.receive_json()
        _ = ws3.receive_json()
        assert b1["timer_active"] is False


def test_wordle_duplicate_letters_and_multiplayer_race():
    # Exact NYT duplicate-letter evaluation
    assert evaluate_guess("APPLE", "PAPER") == ["present", "present", "correct", "present", "absent"]
    assert evaluate_guess("APPLE", "PUPPY") == ["present", "absent", "correct", "absent", "absent"]

    eng = WordleEngine()
    players = [{"id": "p1", "name": "Alice"}, {"id": "p2", "name": "Bob"}]
    state = eng.create_state(players, {"word_source": "custom", "race_mode": "fewest_guesses", "max_guesses": 6})
    assert state["phase"] == "setup"

    # Setter (p1) locks in CRANE
    state, _ = eng.apply_action(state, "p1", {"type": "set_word", "word": "crane"})
    assert state["phase"] == "playing"

    # Guesser (p2) cannot see secret word, gets marks
    v2 = eng.get_public_view(state, "p2")
    assert v2["secret_word"] is None
    state, _ = eng.apply_action(state, "p2", {"type": "guess", "word": "CRATE"})
    assert state["boards"]["p2"]["guesses"][0]["marks"] == ["correct", "correct", "correct", "absent", "correct"]

    state, _ = eng.apply_action(state, "p2", {"type": "guess", "word": "CRANE"})
    assert state["phase"] == "ended"
    assert state["winner_ids"] == ["p2"]
    assert state["scores"]["p2"] == 1


def test_wordle_websocket_race_hides_opponent_letters(live_ws_url):
    with JsonWS(live_ws_url) as ws1, JsonWS(live_ws_url) as ws2:
        ws1.send_json({"type": "create_room", "name": "Alice", "game_id": "wordle"})
        r1 = ws1.receive_json()
        code = r1["room"]["code"]

        ws2.send_json({"type": "join_room", "code": code, "name": "Bob"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()

        ws1.send_json({"type": "start_game"})
        g1 = ws1.receive_json()
        g2 = ws2.receive_json()
        assert g1["game"]["game_id"] == "wordle"
        assert g1["game"]["secret_word"] is None
        assert g2["game"]["secret_word"] is None

        ws1.send_json({"type": "game_action", "action": {"type": "guess", "word": "SLATE"}})
        after1 = ws1.receive_json()
        after2 = ws2.receive_json()
        assert after1["game"]["your_board"]["guesses"][0]["word"] == "SLATE"
        # Bob sees Alice's color grid (5 marks) without seeing "SLATE"
        alice_prog = next(p for p in after2["game"]["progress"] if p["name"] == "Alice")
        assert len(alice_prog["grid"]) == 1
        assert len(alice_prog["grid"][0]) == 5
        assert alice_prog["words"] is None


def test_monopoly_rent_building_mortgage_trade_and_bankruptcy():
    assert len(MONOPOLY_BOARD) == 40
    eng = MonopolyEngine()
    players = [{"id": "p1", "name": "Alice"}, {"id": "p2", "name": "Bob"}]
    state = eng.create_state(players, eng.default_settings())

    # Give Alice full brown monopoly (Mediterranean idx 1 & Baltic idx 3)
    state["props"]["1"]["owner"] = "p1"
    state["props"]["3"]["owner"] = "p1"
    # Unimproved monopoly doubles base rent (2 -> 4)
    assert calculate_rent(state["props"], 1, 7) == 4

    # Even building rule: cannot build 2 houses on 1 before building 1 on 3
    state, _ = eng.apply_action(state, "p1", {"type": "build_house", "tile_idx": 1})
    with pytest.raises(ValueError, match="Build evenly"):
        eng.apply_action(state, "p1", {"type": "build_house", "tile_idx": 1})
    state, _ = eng.apply_action(state, "p1", {"type": "build_house", "tile_idx": 3})
    assert calculate_rent(state["props"], 3, 7) == 20

    # Trade Reading RR (5) from Alice to Bob for $150
    state["props"]["5"]["owner"] = "p1"
    state, _ = eng.apply_action(
        state,
        "p1",
        {"type": "propose_trade", "to_id": "p2", "offer_cash": 0, "request_cash": 150, "offer_props": [5], "request_props": []},
    )
    state, _ = eng.apply_action(state, "p2", {"type": "respond_trade", "accept": True})
    assert state["props"]["5"]["owner"] == "p2"

    # Mortgage & unmortgage Reading RR by Bob on his turn
    state["phase"] = "turn_end"
    state, _ = eng.apply_action(state, "p1", {"type": "end_turn"})
    state, _ = eng.apply_action(state, "p2", {"type": "mortgage", "tile_idx": 5})
    assert state["props"]["5"]["mortgaged"] is True
    assert calculate_rent(state["props"], 5, 7) == 0
    state, _ = eng.apply_action(state, "p2", {"type": "unmortgage", "tile_idx": 5})
    assert state["props"]["5"]["mortgaged"] is False

    # Debt -> Bankruptcy transfers winner
    state["players"][1]["cash"] = -50
    state["phase"] = "debt"
    state["debt_creditor_id"] = "p1"
    state, _ = eng.apply_action(state, "p2", {"type": "declare_bankruptcy"})
    assert state["phase"] == "ended"
    assert state["winner_id"] == "p1"
    assert state["props"]["5"]["owner"] == "p1"


def test_monopoly_websocket_roll_and_end_turn(live_ws_url):
    with JsonWS(live_ws_url) as ws1, JsonWS(live_ws_url) as ws2:
        ws1.send_json({"type": "create_room", "name": "Alice", "game_id": "monopoly"})
        r1 = ws1.receive_json()
        code = r1["room"]["code"]

        ws2.send_json({"type": "join_room", "code": code, "name": "Bob"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()

        ws1.send_json({"type": "start_game"})
        g1 = ws1.receive_json()
        _ = ws2.receive_json()
        assert g1["game"]["game_id"] == "monopoly"
        assert len(g1["game"]["board"]) == 40

        ws1.send_json({"type": "game_action", "action": {"type": "roll_dice"}})
        after1 = ws1.receive_json()
        _ = ws2.receive_json()
        assert after1["game"]["last_dice"] is not None


def test_imposter_privacy_clues_voting_and_final_guess():
    eng = ImposterEngine()
    players = [{"id": "p1", "name": "A"}, {"id": "p2", "name": "B"}, {"id": "p3", "name": "C"}]
    state = eng.create_state(players, eng.default_settings())

    imp_id = state["imposter_ids"][0]
    crew = [p["id"] for p in state["players"] if not p["is_imposter"]]
    assert len(crew) == 2

    # Privacy check: Imposter does NOT see secret word; Crew DOES
    imp_view = eng.get_public_view(state, imp_id)
    crew_view = eng.get_public_view(state, crew[0])
    assert imp_view["you_are_imposter"] is True
    assert imp_view["secret_word"] is None
    assert crew_view["you_are_imposter"] is False
    assert crew_view["secret_word"] == state["secret_word"]

    # Crew cannot type exact secret word as clue
    with pytest.raises(ValueError, match="exact secret word"):
        eng.apply_action(state, crew[0], {"type": "submit_clue", "clue": state["secret_word"]})

    # Submit clues -> transitions to voting
    state, _ = eng.apply_action(state, crew[0], {"type": "submit_clue", "clue": "HintOne"})
    state, _ = eng.apply_action(state, crew[1], {"type": "submit_clue", "clue": "HintTwo"})
    state, _ = eng.apply_action(state, imp_id, {"type": "submit_clue", "clue": "Bluff"})
    assert state["phase"] == "voting"

    # Both crew vote for imposter -> imposter_guess phase
    state, _ = eng.apply_action(state, crew[0], {"type": "cast_vote", "target_id": imp_id})
    state, _ = eng.apply_action(state, crew[1], {"type": "cast_vote", "target_id": imp_id})
    state, _ = eng.apply_action(state, imp_id, {"type": "cast_vote", "target_id": crew[0]})
    assert state["phase"] == "imposter_guess"
    assert state["accused_id"] == imp_id

    # Wrong final guess -> Crew wins
    state, _ = eng.apply_action(state, imp_id, {"type": "imposter_guess_word", "word": "WRONGGUESS123"})
    assert state["phase"] == "ended"
    assert state["winner"] == "crew"
    assert state["scores"][crew[0]] == 1


def test_imposter_websocket_3_players(live_ws_url):
    with JsonWS(live_ws_url) as ws1, JsonWS(live_ws_url) as ws2, JsonWS(live_ws_url) as ws3:
        ws1.send_json({"type": "create_room", "name": "A", "game_id": "imposter"})
        code = ws1.receive_json()["room"]["code"]

        ws2.send_json({"type": "join_room", "code": code, "name": "B"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()

        ws3.send_json({"type": "join_room", "code": code, "name": "C"})
        _ = ws1.receive_json()
        _ = ws2.receive_json()
        _ = ws3.receive_json()

        ws1.send_json({"type": "start_game"})
        g1 = ws1.receive_json()["game"]
        g2 = ws2.receive_json()["game"]
        g3 = ws3.receive_json()["game"]
        views = [g1, g2, g3]
        assert sum(1 for v in views if v["you_are_imposter"]) == 1
        assert sum(1 for v in views if v["secret_word"] is not None) == 2
