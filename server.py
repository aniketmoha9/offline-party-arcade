"""Starlette + WebSocket multiplayer server for Party Arcade (pure-Python deps for desktop & Android Termux)."""

from __future__ import annotations

import io
import os
import random
import socket
import subprocess
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import qrcode
import qrcode.image.svg
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route, WebSocketRoute
from starlette.staticfiles import StaticFiles
from starlette.websockets import WebSocket, WebSocketDisconnect

from games import get_engine, list_engines

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def get_lan_ips() -> list[str]:
    """Detect non-loopback IPv4 addresses on the host without requiring internet."""
    ips: list[str] = []
    # Method 1: UDP route probe (no packets sent, works even on local Wi-Fi without DNS)
    for target in ("10.255.255.255", "192.168.1.1", "8.8.8.8"):
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            sock.connect((target, 1))
            ip = sock.getsockname()[0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
        except OSError:
            pass
        finally:
            sock.close()

    # Method 2: parse ifconfig or `ip -4 addr` output as fallback for hotspot/isolated LAN
    for cmd in (["ifconfig"], ["ip", "-4", "addr"]):
        try:
            out = subprocess.check_output(cmd, text=True, stderr=subprocess.DEVNULL, timeout=1)
            for line in out.splitlines():
                line = line.strip()
                if line.startswith("inet ") and "127.0.0.1" not in line:
                    parts = line.split()
                    if len(parts) >= 2:
                        ip = parts[1].split("/")[0]
                        if ip not in ips:
                            ips.append(ip)
        except Exception:
            pass

    return ips


def make_qr_svg(url: str) -> str:
    """Return an inline SVG QR code for easy phone scanning on LAN."""
    factory = qrcode.image.svg.SvgPathImage
    img = qrcode.make(url, image_factory=factory, box_size=10, border=2)
    buf = io.BytesIO()
    img.save(buf)
    return buf.getvalue().decode("utf-8")


@dataclass
class PlayerConn:
    id: str
    name: str
    connected: bool = True
    ws: WebSocket | None = None
    last_seen: float = field(default_factory=time.time)


@dataclass
class Room:
    code: str
    host_id: str
    game_id: str = "connect4"
    settings: dict[str, Any] = field(default_factory=dict)
    players: list[PlayerConn] = field(default_factory=list)
    state: dict[str, Any] | None = None
    created_at: float = field(default_factory=time.time)

    def get_player(self, player_id: str) -> PlayerConn | None:
        for p in self.players:
            if p.id == player_id:
                return p
        return None

    def public_players(self) -> list[dict[str, Any]]:
        return [
            {
                "id": p.id,
                "name": p.name,
                "connected": p.connected,
                "is_host": p.id == self.host_id,
            }
            for p in self.players
        ]


class RoomManager:
    def __init__(self) -> None:
        self.rooms: dict[str, Room] = {}

    def generate_code(self) -> str:
        for _ in range(100):
            code = "".join(random.choice(ROOM_ALPHABET) for _ in range(4))
            if code not in self.rooms:
                return code
        raise RuntimeError("No free room codes")

    def create_room(self, player_name: str, game_id: str = "connect4", player_id: str | None = None) -> tuple[Room, PlayerConn]:
        engine = get_engine(game_id)
        if engine is None:
            game_id = "connect4"
            engine = get_engine(game_id)
        settings = engine.default_settings() if engine else {}
        pid = player_id or uuid.uuid4().hex[:12]
        code = self.generate_code()
        player = PlayerConn(id=pid, name=player_name.strip()[:20] or "Player 1")
        room = Room(code=code, host_id=pid, game_id=game_id, settings=settings, players=[player])
        self.rooms[code] = room
        return room, player

    def join_room(self, code: str, player_name: str, player_id: str | None = None) -> tuple[Room, PlayerConn]:
        code = code.strip().upper()
        room = self.rooms.get(code)
        if not room:
            raise ValueError(f"Room '{code}' not found")

        if player_id:
            existing = room.get_player(player_id)
            if existing:
                if player_name.strip():
                    existing.name = player_name.strip()[:20]
                existing.connected = True
                existing.last_seen = time.time()
                return room, existing

        if room.state is not None and not room.state.get("allow_late_join", False):
            raise ValueError("Game already in progress")

        engine = get_engine(room.game_id)
        max_p = engine.max_players if engine else 12
        if len(room.players) >= max_p:
            raise ValueError(f"Room is full (max {max_p} players)")

        pid = player_id or uuid.uuid4().hex[:12]
        clean_name = player_name.strip()[:20] or f"Player {len(room.players) + 1}"
        player = PlayerConn(id=pid, name=clean_name)
        room.players.append(player)
        return room, player

    def remove_player(self, room: Room, player_id: str, disconnect_only: bool = True) -> None:
        player = room.get_player(player_id)
        if not player:
            return
        if disconnect_only:
            player.connected = False
            player.ws = None
            player.last_seen = time.time()
        else:
            room.players = [p for p in room.players if p.id != player_id]
            if room.host_id == player_id and room.players:
                room.host_id = room.players[0].id
            if not room.players:
                self.rooms.pop(room.code, None)

    async def broadcast(self, room: Room, extra_events: list[dict[str, Any]] | None = None) -> None:
        engine = get_engine(room.game_id)
        for p in list(room.players):
            if not p.connected or p.ws is None:
                continue
            game_view = None
            if room.state is not None and engine is not None:
                game_view = engine.get_public_view(room.state, p.id)
            payload = {
                "type": "room_state",
                "room": {
                    "code": room.code,
                    "host_id": room.host_id,
                    "game_id": room.game_id,
                    "settings": room.settings,
                    "players": room.public_players(),
                    "in_game": room.state is not None,
                },
                "you": {"id": p.id, "name": p.name},
                "game": game_view,
                "events": extra_events or [],
            }
            try:
                await p.ws.send_json(payload)
            except Exception:
                p.connected = False
                p.ws = None


manager = RoomManager()


async def index(request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


async def manifest(request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "manifest.json", media_type="application/manifest+json")


async def service_worker(request: Request) -> FileResponse:
    return FileResponse(STATIC_DIR / "sw.js", media_type="application/javascript")


async def health(request: Request) -> JSONResponse:
    return JSONResponse({"status": "ok", "games": list(list_engines().keys())})


async def server_info(request: Request) -> JSONResponse:
    port_param = request.query_params.get("port")
    room = request.query_params.get("room")
    actual_port = int(port_param) if port_param and port_param.isdigit() else int(os.environ.get("PORT", "8000"))
    ips = get_lan_ips()
    primary_ip = ips[0] if ips else "127.0.0.1"
    suffix = f"?room={room.upper()}" if room else ""
    lan_url = f"http://{primary_ip}:{actual_port}{suffix}"
    return JSONResponse(
        {
            "ips": ips,
            "port": actual_port,
            "lan_url": lan_url,
            "qr_svg": make_qr_svg(lan_url),
        }
    )


async def websocket_endpoint(ws: WebSocket) -> None:
    await ws.accept()
    current_room: Room | None = None
    current_player_id: str | None = None

    try:
        while True:
            msg = await ws.receive_json()
            mtype = msg.get("type")

            if mtype == "ping":
                await ws.send_json({"type": "pong"})
                continue

            if mtype == "create_room":
                name = msg.get("name", "Player 1")
                game_id = msg.get("game_id", "connect4")
                pid = msg.get("player_id")
                room, player = manager.create_room(name, game_id, pid)
                player.ws = ws
                player.connected = True
                current_room = room
                current_player_id = player.id
                await manager.broadcast(room)
                continue

            if mtype == "join_room":
                code = msg.get("code", "")
                name = msg.get("name", "Player")
                pid = msg.get("player_id")
                try:
                    room, player = manager.join_room(code, name, pid)
                except ValueError as exc:
                    await ws.send_json({"type": "error", "message": str(exc)})
                    continue
                player.ws = ws
                player.connected = True
                current_room = room
                current_player_id = player.id
                await manager.broadcast(room)
                continue

            if current_room is None or current_player_id is None:
                await ws.send_json({"type": "error", "message": "Not in a room"})
                continue

            room = manager.rooms.get(current_room.code)
            if not room:
                await ws.send_json({"type": "error", "message": "Room closed"})
                continue

            if mtype == "leave_room":
                manager.remove_player(room, current_player_id, disconnect_only=False)
                if room.code in manager.rooms:
                    await manager.broadcast(room)
                current_room = None
                current_player_id = None
                await ws.send_json({"type": "left_room"})
                continue

            if mtype == "select_game":
                if current_player_id != room.host_id:
                    await ws.send_json({"type": "error", "message": "Only host can switch games"})
                    continue
                gid = msg.get("game_id", "")
                engine = get_engine(gid)
                if not engine:
                    await ws.send_json({"type": "error", "message": f"Unknown game: {gid}"})
                    continue
                room.game_id = gid
                room.settings = engine.default_settings()
                room.state = None
                await manager.broadcast(room)
                continue

            if mtype == "update_settings":
                if current_player_id != room.host_id:
                    await ws.send_json({"type": "error", "message": "Only host can change settings"})
                    continue
                new_settings = msg.get("settings", {})
                if isinstance(new_settings, dict):
                    room.settings.update(new_settings)
                await manager.broadcast(room)
                continue

            if mtype == "start_game":
                if current_player_id != room.host_id:
                    await ws.send_json({"type": "error", "message": "Only host can start"})
                    continue
                engine = get_engine(room.game_id)
                if not engine:
                    await ws.send_json({"type": "error", "message": "Game engine not available"})
                    continue
                connected_players = [{"id": p.id, "name": p.name} for p in room.players]
                if len(connected_players) < engine.min_players:
                    await ws.send_json(
                        {
                            "type": "error",
                            "message": f"{engine.name} needs at least {engine.min_players} players",
                        }
                    )
                    continue
                try:
                    room.state = engine.create_state(connected_players, room.settings)
                except ValueError as exc:
                    await ws.send_json({"type": "error", "message": str(exc)})
                    continue
                await manager.broadcast(room, [{"type": "game_started"}])
                continue

            if mtype == "back_to_lobby":
                if current_player_id != room.host_id:
                    await ws.send_json({"type": "error", "message": "Only host can return to lobby"})
                    continue
                room.state = None
                await manager.broadcast(room)
                continue

            if mtype == "game_action":
                if room.state is None:
                    await ws.send_json({"type": "error", "message": "Game has not started"})
                    continue
                engine = get_engine(room.game_id)
                if not engine:
                    continue
                action = msg.get("action", {})
                try:
                    new_state, events = engine.apply_action(room.state, current_player_id, action)
                    room.state = new_state
                except ValueError as exc:
                    await ws.send_json({"type": "error", "message": str(exc)})
                    continue
                await manager.broadcast(room, events)
                continue

            if mtype == "chat":
                text = str(msg.get("text", "")).strip()[:240]
                if text:
                    sender = room.get_player(current_player_id)
                    await manager.broadcast(
                        room,
                        [{"type": "chat", "player_id": current_player_id, "name": sender.name if sender else "?", "text": text}],
                    )
                continue

    except WebSocketDisconnect:
        if current_room and current_player_id:
            room = manager.rooms.get(current_room.code)
            if room:
                manager.remove_player(room, current_player_id, disconnect_only=True)
                await manager.broadcast(room)
    except Exception:
        if current_room and current_player_id:
            room = manager.rooms.get(current_room.code)
            if room:
                manager.remove_player(room, current_player_id, disconnect_only=True)
                await manager.broadcast(room)


routes = [
    Route("/", index),
    Route("/manifest.json", manifest),
    Route("/sw.js", service_worker),
    Route("/api/health", health),
    Route("/api/info", server_info),
    WebSocketRoute("/ws", websocket_endpoint),
]
if STATIC_DIR.exists():
    routes.append(Mount("/static", app=StaticFiles(directory=str(STATIC_DIR)), name="static"))

app = Starlette(routes=routes)


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    ips = get_lan_ips()
    print("\n=== Party Arcade Server ===")
    print(f"Local:   http://localhost:{port}")
    for ip in ips:
        print(f"LAN/WiFi: http://{ip}:{port}")
    print("===========================\n")
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=False)
