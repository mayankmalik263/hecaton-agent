"""One adapter for each AI tool that Hecaton Agent can use: Claude Code, Codex, Antigravity, DeepSeek Harness.

Each adapter uses only the official command of the tool. Hecaton Agent never reads a sign-in file and removes API
keys from the environment, so the user's plan is used and never paid API billing.
"""

from .base import AccountRef, Engine, EngineCheck, Limits, LimitWindow, Mode, SessionRequest
from .registry import ENGINES, all_engines, get_engine

__all__ = [
    "ENGINES",
    "AccountRef",
    "Engine",
    "EngineCheck",
    "LimitWindow",
    "Limits",
    "Mode",
    "SessionRequest",
    "all_engines",
    "get_engine",
]
