"""One program per job on the same data: a lock file that the system frees when the program ends, also after a crash."""

import os
import sys
from pathlib import Path
from typing import IO

_held: list[IO[bytes]] = []


def hold(name: str, folder: Path) -> bool:
    """Take the lock until this process ends. False when another process has it."""
    folder.mkdir(parents=True, exist_ok=True)
    handle = open(folder / f"{name}.lock", "a+b")  # noqa: SIM115 - it stays open on purpose
    try:
        if sys.platform == "win32":
            import msvcrt

            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        handle.close()
        return False
    _held.append(handle)
    return True


def hold_or_exit(name: str, folder: Path) -> None:
    if not hold(name, folder):
        raise SystemExit(
            f"Hecaton Agent already runs with this data ({folder}). Quit the app near the clock, or stop `pnpm dev`, "
            f"and start again. This process has the number {os.getpid()} and ends now."
        )
