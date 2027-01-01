"""The engine of the Windows app: API, runner and chats in one process. Start: python -m agent_fleet.desktop.

The app starts it and writes one JSON line to its input: port, key and origin. The key is never in an argument or in the
environment, so agents do not get it. When the input closes (the app quits or crashes), the engine stops itself.
"""

import json
import logging
import os
import sys
import threading

import uvicorn

from .core.config import get_settings
from .core.job import end_children_with_me
from .core.lock import hold_or_exit
from .core.logging import configure_logging
from .main import create_app

log = logging.getLogger("agent_fleet")
STOP_SECONDS = 10.0


def main() -> None:
    order = json.loads(sys.stdin.readline() or "{}")
    if not order.get("key") or not order.get("port") or not order.get("origin"):
        raise SystemExit("The Windows app starts this program. To start Hecaton Agent yourself, use `pnpm dev`.")
    settings = get_settings()
    configure_logging(settings.log_level)
    hold_or_exit("api", settings.data_dir)
    hold_or_exit("runner", settings.data_dir)
    end_children_with_me()
    app = create_app(api_key=order["key"], origins=[order["origin"]], with_runner=True)
    server = uvicorn.Server(
        uvicorn.Config(app, host="127.0.0.1", port=int(order["port"]), log_level="warning", timeout_graceful_shutdown=1)
    )

    def watch() -> None:
        sys.stdin.read()  # returns when the app closes the pipe
        log.info("the app closed; the engine stops")
        server.should_exit = True
        end = threading.Timer(STOP_SECONDS, os._exit, args=(1,))
        end.daemon = True
        end.start()

    threading.Thread(target=watch, daemon=True, name="app-watch").start()
    server.run()
    os._exit(0)  # do not wait for helper threads, for example a check of an account


if __name__ == "__main__":
    main()
