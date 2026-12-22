# Party Arcade — Mafia, Connect 4, Dobble & Sequence

A multiplayer tabletop & party game hub designed to run smoothly across **Pass & Play (1 device, offline)**, **Offline Wi-Fi / LAN (multiple devices, no internet)**, and **Online Rooms**.

## Games Included
1. **Connect (Contact)** — The classic spoken & digital word-guessing game (3–12 players). Wordmaster sets a secret word; Guessers give prefix clues, shout/click Connect before the countdown ends, and force letter reveals.
2. **Dobble (Spot It!)** — Authentic 57-card `PG(2,7)` projective-plane deck (8 symbols per card, every pair shares exactly 1 symbol). Supports shared-screen multi-zone play on one device and real-time multi-device racing on LAN/Online.
3. **Sequence** — Full 10×10 board, two 52-card decks, 4 FREE wild corners, Two-Eyed Wild Jacks (`J♦`, `J♣`), One-Eyed Remove Jacks (`J♥`, `J♠`), dead card swapping, and 2v2 teams for 4 players.
4. **Mafia** — Moderator-free social deduction for 4–12 players with Mafia, Doctor, Detective, and Villager roles, privacy curtains for Pass & Play, and private device screens for LAN/Online.
5. **Connect 4** — Classic 7×6 or Big Board 8×7, Connect-4 or Connect-5, rematch starter-swap, plus optional Smart Bot in Pass & Play.
6. **Wordle** — Solo, Pass & Play (random or custom 5-letter word), and live LAN/Online multiplayer race with spoiler-free color grids.
7. **Monopoly** — Full 40-space board for 2–6 players with buying, Chance & Community Chest, Jail/doubles, even-building houses & hotels, mortgaging, trades, and bankruptcy.
8. **Imposter** — Word-bluffing party game for 3–12 players where everyone knows the secret word except the Imposter(s), with clue rounds, voting, and a last-chance word guess twist.

## Quick Start

```bash
./start.sh
```

Or directly with `uv`:

```bash
uv run python server.py
```

Then open `http://localhost:8000`.

### Play Modes
- **Pass & Play (1 device, offline):** Select **Pass & Play** in the top hub and pick any game. Hidden-info games (Sequence & Mafia) automatically show a privacy curtain between turns.
- **Offline Wi-Fi / LAN (multiple devices, no internet):** Run `./start.sh` on one laptop connected to the same Wi-Fi or phone hotspot. Select **Offline Wi-Fi / LAN**, pick a game to open a room, and have other players scan the on-screen **QR code** or open the printed `http://<lan-ip>:8000` URL.
- **Online Mode:** Expose the server publicly (for example `cloudflared tunnel --url http://localhost:8000`, `ngrok http 8000`, or deploy to a cloud host) and share the URL + 4-letter room code.

## Running Tests

```bash
uv run pytest -v
```
