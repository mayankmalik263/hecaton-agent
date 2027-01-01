"""FastAPI application (control plane). Binds to 127.0.0.1 by default."""

import asyncio
import contextlib
import logging
import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from .api import routes_coding, routes_entities, routes_runs, routes_system, routes_workbench, stream
from .api.errors import install_error_handlers, install_request_logging
from .core.config import get_settings
from .core.lock import hold_or_exit
from .core.logging import configure_logging
from .database.migrate import upgrade
from .runner.worker import Runner
from .services.chat_worker import ChatWorker

log = logging.getLogger("agent_fleet")


RUNNER_RESTART_SECONDS = 5.0


class KeyMiddleware:
    """The Windows app: only the app's own window has the key. Without it, a request gets nothing."""

    def __init__(self, app: ASGIApp, key: str) -> None:
        self.app = app
        self.expected = f"Bearer {key}".encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            given = dict(scope["headers"]).get(b"authorization", b"")
            if not secrets.compare_digest(given, self.expected):
                body = {"error": {"code": "no_key", "message": "This Hecaton Agent belongs to the app.", "details": {}}}
                await JSONResponse(body, status_code=401)(scope, receive, send)
                return
        await self.app(scope, receive, send)


class WakeRunnerMiddleware:
    """After a change the runner looks for work at once and does not wait for its timer."""

    def __init__(self, app: ASGIApp, owner: FastAPI) -> None:
        self.app = app
        self.owner = owner

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        await self.app(scope, receive, send)
        runner = getattr(self.owner.state, "runner", None)
        if runner is not None and scope["type"] == "http" and scope["method"] == "POST":
            runner.wake()


async def _keep_runner(app: FastAPI) -> None:
    """The runner inside the API process. After a problem it starts again."""
    while True:
        app.state.runner = Runner()
        try:
            await app.state.runner.run_forever()
            return
        except Exception:
            log.exception("the runner had a problem and starts again")
            await asyncio.sleep(RUNNER_RESTART_SECONDS)


def create_app(
    *,
    run_migrations: bool = True,
    api_key: str | None = None,
    origins: list[str] | None = None,
    with_runner: bool = False,
) -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if run_migrations:
            upgrade()
        worker = ChatWorker()
        app.state.chat_worker = worker
        task = asyncio.create_task(worker.run(), name="chat-worker")
        tasks = [task]
        if with_runner:
            tasks.append(asyncio.create_task(_keep_runner(app), name="runner"))
        log.info("Hecaton Agent API ready on %s (local mode)", settings.api_base_url)
        try:
            yield
        finally:
            for each in tasks:
                each.cancel()
            for each in tasks:
                with contextlib.suppress(asyncio.CancelledError):
                    await each
            await worker.close()

    app = FastAPI(
        title="Hecaton Agent",
        version="2.1.0",
        lifespan=lifespan,
        description="Multi-agent orchestration and observability control plane (local mode).",
    )
    if with_runner:
        app.add_middleware(WakeRunnerMiddleware, owner=app)
    if api_key:
        app.add_middleware(KeyMiddleware, key=api_key)
    # Reject requests whose Host header is not local. This blocks DNS-rebinding pages from using the API.
    app.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=sorted({"127.0.0.1", "localhost", "[::1]", "testserver", settings.api_host}),
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list if origins is None else origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type", "Last-Event-ID", "Authorization", "X-Agent-Fleet-Workspace"],
    )
    install_request_logging(app)
    install_error_handlers(app)
    for module in (routes_system, routes_runs, routes_coding, routes_entities, routes_workbench, stream):
        app.include_router(module.router)
    return app


def run() -> None:
    import uvicorn

    settings = get_settings()
    configure_logging(settings.log_level)
    if settings.api_host not in ("127.0.0.1", "localhost", "::1"):
        log.warning("API is bound to %s. Local mode has no authentication; keep it on 127.0.0.1.", settings.api_host)
    hold_or_exit("api", settings.data_dir)
    uvicorn.run(create_app(), host=settings.api_host, port=settings.api_port, log_level="warning")
