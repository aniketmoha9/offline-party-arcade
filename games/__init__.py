"""Game engine registry for Party Arcade."""

from __future__ import annotations

from typing import Any, Protocol


class GameEngine(Protocol):
    id: str
    name: str
    min_players: int
    max_players: int

    def default_settings(self) -> dict[str, Any]: ...
    def create_state(self, players: list[dict[str, Any]], settings: dict[str, Any]) -> dict[str, Any]: ...
    def apply_action(
        self, state: dict[str, Any], player_id: str, action: dict[str, Any]
    ) -> tuple[dict[str, Any], list[dict[str, Any]]]: ...
    def get_public_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]: ...


_REGISTRY: dict[str, Any] = {}


def register_engine(game_id: str, engine: Any) -> None:
    _REGISTRY[game_id] = engine


def get_engine(game_id: str) -> Any | None:
    if not _REGISTRY:
        _load_all()
    return _REGISTRY.get(game_id)


def list_engines() -> dict[str, Any]:
    if not _REGISTRY:
        _load_all()
    return dict(_REGISTRY)


def _load_all() -> None:
    for mod_name in ("connect4", "contact", "dobble", "sequence", "mafia", "wordle", "monopoly", "imposter"):
        try:
            __import__(f"games.{mod_name}")
        except ImportError:
            pass
