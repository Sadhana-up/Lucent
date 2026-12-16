from __future__ import annotations
from system_instruction import INSTRUCTION
import asyncio
import base64
import hmac
import json
import logging
import os
import pathlib
import sys
import time
import uuid
import warnings
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import AsyncIterator, Optional

# psycopg's async mode cannot run on uvicorn's default ProactorEventLoop on Windows.
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from dotenv import load_dotenv
from fastapi import FastAPI, Request, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel

from google.adk.agents.llm_agent import Agent
from google.adk.agents.callback_context import CallbackContext
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.artifacts import FileArtifactService
from google.adk.models.llm_request import LlmRequest
from google.adk.models.llm_response import LlmResponse
from google.adk.runners import Runner
from google.adk.sessions.database_session_service import DatabaseSessionService
from google.adk.skills import load_skill_from_dir
from google.adk.tools.function_tool import FunctionTool
from google.adk.tools.skill_toolset import SkillToolset
from google.genai import types

# Import the product search tool
from tools import search_products
from tools.product_search import close_pool

load_dotenv()

warnings.filterwarnings("ignore", category=UserWarning, module="pydantic")

# ---------------------------------------------------------------------------
# Rate Limiter (in-memory, sliding window – no Redis required)
# ---------------------------------------------------------------------------
RATE_LIMIT_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW", "60"))  # seconds
RATE_LIMIT_MAX = int(os.getenv("RATE_LIMIT_MAX", "30"))        # requests per window
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

class InMemoryRateLimiter:
    """Simple sliding-window rate limiter backed by a dict."""

    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = defaultdict(list)

    def is_allowed(self, key: str, window: int, max_requests: int) -> bool:
        now = time.time()
        cutoff = now - window
        self._hits[key] = [t for t in self._hits[key] if t > cutoff]
        if len(self._hits[key]) >= max_requests:
            return False
        self._hits[key].append(now)
        return True

    def remaining(self, key: str, window: int, max_requests: int) -> int:
        now = time.time()
        cutoff = now - window
        self._hits[key] = [t for t in self._hits[key] if t > cutoff]
        return max(0, max_requests - len(self._hits[key]))

    def retry_after(self, key: str, window: int) -> float:
        if self._hits[key]:
            return max(0, window - (time.time() - self._hits[key][0]))
        return 0

_limiter = InMemoryRateLimiter()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


APP_ENV = os.getenv("APP_ENV", "production").lower()
DEBUG_LOGS = os.getenv("ADK_DEBUG_LOGS", "").lower() in {"1", "true", "yes"}


def _verify_api_key(request: Request) -> None:
    """Reject requests without a valid INTERNAL_API_KEY header."""
    if not INTERNAL_API_KEY:
        if APP_ENV == "production":
            raise HTTPException(
                status_code=503,
                detail="Chat service is misconfigured: INTERNAL_API_KEY is required.",
            )
        return
    provided = request.headers.get("x-api-key", "")
    if not hmac.compare_digest(provided, INTERNAL_API_KEY):
        raise HTTPException(status_code=401, detail="Invalid or missing API key")

# ---------------------------------------------------------------------------
# Logging: never persist prompts, images or model responses by default.
# Set ADK_DEBUG_LOGS=1 for local debugging only.
# ---------------------------------------------------------------------------
logging.basicConfig(level=logging.WARNING)
if DEBUG_LOGS:
    adk_log_handler = logging.FileHandler("adk_debug.log", encoding="utf-8")
    adk_log_handler.setFormatter(
        logging.Formatter("%(asctime)s - %(levelname)s - %(name)s -\n%(message)s")
    )
    _adk_log = logging.getLogger("google_adk")
    _adk_log.setLevel(logging.DEBUG)
    _adk_log.addHandler(adk_log_handler)
    _adk_log.propagate = False

    class _LLMBlockOnly(logging.Filter):
        def filter(self, record: logging.LogRecord) -> bool:
            msg = record.getMessage()
            return msg.startswith("LLM Request") or msg.startswith("LLM Response")

    _adk_log.addFilter(_LLMBlockOnly())

# Track which sessions have pending images (in-memory for this demo)
_pending_images: dict[str, list[str]] = {}

STREAM_IDLE_TIMEOUT_SECONDS = float(os.getenv("STREAM_IDLE_TIMEOUT_SECONDS", "60"))


def _debug(message: str, *args: object) -> None:
    if DEBUG_LOGS:
        logging.getLogger("lucent.chat").info(message, *args)


def classify_ai_error(exc: BaseException) -> tuple[str, str, bool]:
    """Map provider/ADK failures to a stable, user-safe error contract.

    Returns (code, user_message, retryable). Raw provider messages are never
    returned to the client; they are only logged by exception type.
    """
    if isinstance(exc, (asyncio.TimeoutError, TimeoutError)):
        return (
            "AI_TIMEOUT",
            "The assistant took too long to respond. Please try again.",
            True,
        )
    name = type(exc).__name__.lower()
    text = str(exc).lower()
    haystack = f"{name} {text}"
    if any(
        marker in haystack
        for marker in ("429", "resource_exhausted", "rate limit", "ratelimit", "quota")
    ):
        return (
            "AI_RATE_LIMITED",
            "The assistant is busy right now. Please try again shortly.",
            True,
        )
    if any(
        marker in haystack
        for marker in ("safety", "blocked", "policy", "recitation", "prohibited")
    ):
        return (
            "AI_POLICY_BLOCKED",
            "The assistant couldn't answer that request.",
            False,
        )
    if any(
        marker in haystack
        for marker in (
            "401",
            "403",
            "api key",
            "api_key",
            "permission denied",
            "unauthenticated",
            "invalid credentials",
        )
    ):
        return ("AI_UNAVAILABLE", "The assistant is temporarily unavailable.", False)
    if any(
        marker in haystack
        for marker in ("timeout", "timed out", "deadline exceeded")
    ):
        return (
            "AI_TIMEOUT",
            "The assistant took too long to respond. Please try again.",
            True,
        )
    if any(
        marker in haystack
        for marker in (
            "connection",
            "unavailable",
            "503",
            "502",
            "504",
            "network",
            "temporarily",
        )
    ):
        return ("AI_UNAVAILABLE", "The assistant is temporarily unavailable.", True)
    return (
        "AI_ERROR",
        "The assistant could not complete that request. Please try again.",
        False,
    )


def _safe_error_payload(code: str, message: str, retryable: bool) -> dict:
    return {"error": message, "code": code, "retryable": retryable}

# ---------------------------------------------------------------------------
# Before-model callback: injects artifacts (images) into the LLM request
# ---------------------------------------------------------------------------
async def before_model_callback(
    callback_context: CallbackContext,
    llm_request: LlmRequest,
) -> Optional[LlmResponse]:
    """Loads image artifacts from the session and injects them into the LLM request.

    This callback runs before every model call. It checks if there are any
    pending image artifacts for this session. If found, it loads them from
    the artifact service and appends them as inline_data parts to the last
    user message in the request.
    """
    _debug("[before_model_callback] Triggered")

    session_id = callback_context.session.id if callback_context.session else None
    if not session_id:
        _debug("[before_model_callback] No session ID found")
        return None

    # Check if there are pending images for this session
    pending = _pending_images.get(session_id, [])
    if not pending:
        _debug("[before_model_callback] No pending images for session %s", session_id)
        return None

    _debug("[before_model_callback] Found %d pending image(s)", len(pending))

    # Load each artifact and collect the Parts
    image_parts: list[types.Part] = []
    for filename in pending:
        artifact = await callback_context.load_artifact(filename)
        if artifact is not None:
            image_parts.append(artifact)
        else:
            _debug("[before_model_callback] Artifact not found: %s", filename)

    # Clear the pending images after loading
    _pending_images.pop(session_id, None)

    if not image_parts:
        _debug("[before_model_callback] No artifacts could be loaded")
        return None

    # Inject image parts into the last user message
    if llm_request.contents and len(llm_request.contents) > 0:
        last_content = llm_request.contents[-1]
        if last_content.role == "user":
            # Append image parts to the existing user message
            last_content.parts.extend(image_parts)
            _debug("[before_model_callback] Injected %d image(s)", len(image_parts))
        else:
            # Create a new user message with images
            llm_request.contents.append(
                types.Content(role="user", parts=image_parts)
            )
            _debug("[before_model_callback] Appended new user message with %d image(s)", len(image_parts))
    else:
        # No contents yet, create a user message with images
        llm_request.contents = [types.Content(role="user", parts=image_parts)]
        _debug("[before_model_callback] Created new user message with %d image(s)", len(image_parts))

    return None  # Allow the LLM call to proceed


# ---------------------------------------------------------------------------
# Agent
# ---------------------------------------------------------------------------
MODEL_NAME = "gemini-3-flash-preview"
APP_NAME = "web_chat"
DEFAULT_USER_ID = "web-client"  # fallback when a client doesn't supply a user id

# ---------------------------------------------------------------------------
# Skills — loaded from the skills/ directory next to this file.
# Each sub-directory must contain a SKILL.md whose `name` field matches the
# directory name (kebab-case, per ADK spec).
# ---------------------------------------------------------------------------
_SKILLS_DIR = pathlib.Path(__file__).parent / "skills"

def _load_all_skills():
    """Load every valid skill directory found under server/skills/."""
    skills = []
    if _SKILLS_DIR.is_dir():
        for skill_dir in sorted(_SKILLS_DIR.iterdir()):
            if skill_dir.is_dir():
                try:
                    skill = load_skill_from_dir(skill_dir)
                    skills.append(skill)
                    logging.getLogger("google_adk").info(
                        "Loaded skill: %s", skill.name
                    )
                except Exception as exc:
                    logging.getLogger("google_adk").warning(
                        "Skipping skill directory '%s': %s", skill_dir.name, exc
                    )
    return skills

skill_toolset = SkillToolset(skills=_load_all_skills())

root_agent = Agent(
    model=MODEL_NAME,
    name="root_agent",
    description="Ai agent that can answer questions and perform tasks.",
    instruction=INSTRUCTION,
    tools=[skill_toolset, FunctionTool(func=search_products)],
    before_model_callback=before_model_callback,
    generate_content_config=types.GenerateContentConfig(
        thinking_config=types.ThinkingConfig(
            include_thoughts=True,
            thinking_budget=-1,
        ),
    ),
)

# ---------------------------------------------------------------------------
# Persistent session + artifact storage
# ---------------------------------------------------------------------------
# ADK stores conversation history in a "session service". We swap the default
# in-memory service for a database-backed one so conversations survive API
# restarts (InMemoryRunner drops everything when the process exits). We reuse
# the same Postgres instance as the rest of the app, converting the sync
# `postgresql://` DSN into the psycopg3 async dialect SQLAlchemy needs
# (`postgresql+psycopg://`). Set ADK_DB_URL to override (e.g. point it at
# `sqlite+aiosqlite:///./adk_sessions.db` for a zero-dependency dev setup).
#
# Images are also persisted to disk (FileArtifactService) instead of memory so
# an upload referenced by a past turn is still resolvable after a restart.
ARTIFACTS_DIR = os.getenv(
    "ARTIFACTS_DIR", str(pathlib.Path(__file__).parent / "artifacts")
)


def _build_session_db_url() -> str:
    url = os.getenv("ADK_DB_URL", "").strip()
    if url:
        return url
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        return "sqlite+aiosqlite:///./adk_sessions.db"
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


pathlib.Path(ARTIFACTS_DIR).mkdir(parents=True, exist_ok=True)

session_service = DatabaseSessionService(_build_session_db_url())
artifact_service = FileArtifactService(ARTIFACTS_DIR)

# One runner for the process. Sessions (and their full event history) are
# persisted by session_service and keyed by (app_name, user_id, session_id).
runner = Runner(
    agent=root_agent,
    app_name=APP_NAME,
    session_service=session_service,
    artifact_service=artifact_service,
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # Dispose the async DB engine on shutdown so pooled connections close
    # cleanly instead of being torn down by the process.
    await session_service.close()
    close_pool()


app = FastAPI(title="Chat Backend", lifespan=lifespan)

logger = logging.getLogger("lucent.chat")


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Request failed."
    status = exc.status_code
    if status == 400:
        code, retryable = "INVALID_REQUEST", False
    elif status == 401:
        code, retryable, message = "UNAUTHORIZED", False, "Invalid or missing API key."
    elif status == 404:
        code, retryable = "NOT_FOUND", False
    elif status == 429:
        code, retryable = "RATE_LIMITED", True
    elif status == 503:
        code, retryable, message = "AI_UNAVAILABLE", False, "The assistant is temporarily unavailable."
    else:
        code, retryable, message = "INTERNAL_ERROR", False, "Internal server error."
    return JSONResponse(
        status_code=status,
        content=_safe_error_payload(code, message, retryable),
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, _exc: RequestValidationError):
    return JSONResponse(
        status_code=400,
        content=_safe_error_payload("INVALID_REQUEST", "Invalid request.", False),
    )

# This service is called server-to-server by the Next.js proxy. CORS is
# disabled by default; only add explicit origins if direct browser access is
# ever intentionally exposed.
_cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOW_ORIGINS", "").split(",")
    if origin.strip()
]
if _cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins,
        allow_methods=["POST", "GET", "DELETE"],
        allow_headers=["Content-Type", "X-API-Key"],
    )


class ImageData(BaseModel):
    mime_type: str
    data: str  # base64 encoded


class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    user_id: Optional[str] = None
    message: str
    images: Optional[list[ImageData]] = None  # up to 3 images


MAX_CHAT_IMAGES = 3
MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


def _image_matches_mime(data: bytes, mime: str) -> bool:
    if mime == "image/jpeg":
        return len(data) >= 3 and data[:3] == b"\xff\xd8\xff"
    if mime == "image/png":
        return len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n"
    if mime == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def _validated_images(images: Optional[list[ImageData]]) -> list[tuple[str, bytes]]:
    """Decode and validate attachments before they touch the model/artifacts."""
    if not images:
        return []
    if len(images) > MAX_CHAT_IMAGES:
        raise HTTPException(status_code=400, detail=f"A maximum of {MAX_CHAT_IMAGES} images is allowed.")
    validated: list[tuple[str, bytes]] = []
    for image in images:
        mime = image.mime_type.lower()
        if mime not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(status_code=400, detail="Only JPEG, PNG and WebP images are supported.")
        try:
            data = base64.b64decode(image.data, validate=True)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid image encoding.") from exc
        if not data or len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(status_code=400, detail="Each image must be 5 MB or smaller.")
        if not _image_matches_mime(data, mime):
            raise HTTPException(status_code=400, detail="An attached file is not a valid image.")
        validated.append((mime, data))
    return validated


def sse(event: dict) -> str:
    return f"data: {json.dumps(event)}\n\n"


def _derive_title(message: str) -> str:
    cleaned = " ".join(message.split())
    if not cleaned:
        return "New conversation"
    return cleaned[:80] + ("..." if len(cleaned) > 80 else "")


def _derive_preview(message: str) -> str:
    cleaned = " ".join(message.split())
    if not cleaned:
        return ""
    return cleaned[:140] + ("..." if len(cleaned) > 140 else "")


async def stream_reply(
    user_id: str,
    session_id: str,
    message: str,
    images: Optional[list[tuple[str, bytes]]] = None,
    request_id: Optional[str] = None,
) -> AsyncIterator[str]:
    # First frame tells the client which session it's now attached to, so it
    # can reuse it on the next turn instead of starting a fresh conversation.
    yield sse({"type": "session", "session_id": session_id})

    try:
        # Validated images are saved as private artifacts and injected by the
        # before_model_callback. They are deleted when the session is deleted.
        if images:
            extensions = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
            filenames = []
            for idx, (mime, image_bytes) in enumerate(images):
                filename = f"session_{session_id}_image_{idx}.{extensions.get(mime, 'bin')}"
                artifact = types.Part.from_bytes(data=image_bytes, mime_type=mime)
                await runner.artifact_service.save_artifact(
                    app_name=APP_NAME,
                    user_id=user_id,
                    filename=filename,
                    artifact=artifact,
                    session_id=session_id,
                )
                filenames.append(filename)

            _pending_images[session_id] = filenames

        content = types.Content(role="user", parts=[types.Part.from_text(text=message)])

        # ADK streams "partial" chunks as they arrive, then re-emits one final
        # non-partial chunk per channel (thought / answer) containing the full
        # consolidated text. If we forwarded both we'd duplicate everything, so
        # once a channel has streamed partials we drop its non-partial replay —
        # same dedup the CLI version does with saw_partial_thought/answer.
        saw_partial_thought = False
        saw_partial_answer = False

        stream = runner.run_async(
            user_id=user_id,
            session_id=session_id,
            new_message=content,
            state_delta={"preview": _derive_preview(message)},
            run_config=RunConfig(streaming_mode=StreamingMode.SSE),
        ).__aiter__()

        while True:
            try:
                event = await asyncio.wait_for(
                    stream.__anext__(), timeout=STREAM_IDLE_TIMEOUT_SECONDS
                )
            except StopAsyncIteration:
                break
            except asyncio.TimeoutError as exc:
                raise TimeoutError("model stream idle timeout") from exc

            if not event.content or not event.content.parts:
                continue

            for part in event.content.parts:
                if not part.text:
                    continue
                is_thought = bool(getattr(part, "thought", False))

                if event.partial:
                    if is_thought:
                        saw_partial_thought = True
                    else:
                        saw_partial_answer = True
                else:
                    if is_thought and saw_partial_thought:
                        continue
                    if not is_thought and saw_partial_answer:
                        continue

                yield sse({
                    "type": "reasoning" if is_thought else "answer",
                    "text": part.text,
                })
    except asyncio.CancelledError:
        logger.info("chat stream cancelled request_id=%s", request_id or "-")
        raise
    except Exception as exc:  # surfaced as an inline error bubble in the UI
        code, message_text, retryable = classify_ai_error(exc)
        logger.warning(
            "chat stream error request_id=%s code=%s exception=%s",
            request_id or "-",
            code,
            type(exc).__name__,
        )
        yield sse({
            "type": "error",
            "text": message_text,
            "code": code,
            "retryable": retryable,
        })

    yield sse({"type": "done"})


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest, request: Request):
    # 1. Verify internal API key
    _verify_api_key(request)

    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message is required.")
    if len(req.message) > 8000:
        raise HTTPException(status_code=400, detail="Message is too long.")

    user_id = req.user_id or (DEFAULT_USER_ID if APP_ENV != "production" else "")
    if not user_id:
        raise HTTPException(status_code=400, detail="Authenticated user id is required.")

    request_id = uuid.uuid4().hex[:12]

    # 2. Rate limit per authenticated user. Client IP is the Next.js proxy
    # for server-to-server calls, so it is only a fallback.
    rate_key = f"user:{user_id}" if req.user_id else _client_ip(request)
    if not _limiter.is_allowed(rate_key, RATE_LIMIT_WINDOW, RATE_LIMIT_MAX):
        retry = _limiter.retry_after(rate_key, RATE_LIMIT_WINDOW)
        return JSONResponse(
            status_code=429,
            content={"error": "Rate limit exceeded. Try again later."},
            headers={
                "Retry-After": str(int(retry) + 1),
                "X-RateLimit-Limit": str(RATE_LIMIT_MAX),
                "X-RateLimit-Remaining": "0",
            },
        )

    validated_images = _validated_images(req.images)
    session_id = req.session_id
    if session_id:
        existing = await runner.session_service.get_session(
            app_name=APP_NAME, user_id=user_id, session_id=session_id
        )
        if existing is None:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    if not session_id:
        try:
            session = await runner.session_service.create_session(
                app_name=APP_NAME, user_id=user_id, state={"title": _derive_title(req.message)}
            )
        except Exception as exc:
            logger.warning(
                "chat session create failed request_id=%s exception=%s",
                request_id,
                type(exc).__name__,
            )
            return JSONResponse(
                status_code=500,
                content=_safe_error_payload(
                    "AI_SESSION_ERROR",
                    "Failed to start a chat session. Please try again.",
                    True,
                ),
            )
        session_id = session.id

    remaining = _limiter.remaining(rate_key, RATE_LIMIT_WINDOW, RATE_LIMIT_MAX)
    return StreamingResponse(
        stream_reply(user_id, session_id, req.message, validated_images, request_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "X-RateLimit-Limit": str(RATE_LIMIT_MAX),
            "X-RateLimit-Remaining": str(remaining),
        },
    )


# ---------------------------------------------------------------------------
# Session history endpoints
# ---------------------------------------------------------------------------
def _session_to_messages(session) -> list[dict]:
    """Flatten a persisted ADK session into a UI-friendly message list.

    A single agent turn may be split across several events (thoughts, tool
    calls, final answer). We merge consecutive agent events into one assistant
    message, separating ``thought`` parts into reasoning and the rest into the
    visible answer text.
    """
    messages: list[dict] = []
    reasoning: list[str] = []
    answer: list[str] = []
    timestamp: Optional[float] = None

    def flush_assistant() -> None:
        nonlocal reasoning, answer, timestamp
        if reasoning or answer:
            messages.append({
                "role": "assistant",
                "content": "".join(answer),
                "reasoning": "".join(reasoning),
                "timestamp": timestamp,
            })
        reasoning = []
        answer = []
        timestamp = None

    for event in session.events:
        if not event.content or not event.content.parts:
            continue

        if event.author == "user":
            flush_assistant()
            text = "".join(
                part.text
                for part in event.content.parts
                if part.text and not getattr(part, "thought", False)
            )
            if text:
                messages.append({
                    "role": "user",
                    "content": text,
                    "reasoning": "",
                    "timestamp": event.timestamp,
                })
        else:
            if timestamp is None:
                timestamp = event.timestamp
            for part in event.content.parts:
                if not part.text:
                    continue
                if getattr(part, "thought", False):
                    reasoning.append(part.text)
                else:
                    answer.append(part.text)

    flush_assistant()
    return messages


@app.get("/sessions")
async def list_sessions(request: Request, user_id: str = Query(default=DEFAULT_USER_ID)):
    _verify_api_key(request)
    response = await session_service.list_sessions(
        app_name=APP_NAME, user_id=user_id
    )
    sessions = []
    for session in response.sessions:
        state = session.state or {}
        sessions.append({
            "id": session.id,
            "title": state.get("title") or "New conversation",
            "preview": state.get("preview") or "",
            "last_update_time": session.last_update_time,
        })
    sessions.sort(key=lambda s: s["last_update_time"], reverse=True)
    return {"sessions": sessions}


@app.get("/sessions/{session_id}")
async def get_session_history(
    session_id: str,
    request: Request,
    user_id: str = Query(default=DEFAULT_USER_ID),
):
    _verify_api_key(request)
    session = await session_service.get_session(
        app_name=APP_NAME, user_id=user_id, session_id=session_id
    )
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    state = session.state or {}
    return {
        "id": session.id,
        "title": state.get("title") or "New conversation",
        "messages": _session_to_messages(session),
    }


async def _delete_session_artifacts(user_id: str, session_id: str) -> None:
    """Remove retained face/product photos for one conversation."""
    try:
        filenames = await runner.artifact_service.list_artifact_keys(
            app_name=APP_NAME, user_id=user_id, session_id=session_id
        )
        for filename in filenames:
            if filename.startswith(f"session_{session_id}_image_"):
                await runner.artifact_service.delete_artifact(
                    app_name=APP_NAME,
                    user_id=user_id,
                    filename=filename,
                    session_id=session_id,
                )
    finally:
        _pending_images.pop(session_id, None)


@app.delete("/sessions/{session_id}")
async def delete_session_history(
    session_id: str,
    request: Request,
    user_id: str = Query(default=DEFAULT_USER_ID),
):
    _verify_api_key(request)
    existing = await session_service.get_session(
        app_name=APP_NAME, user_id=user_id, session_id=session_id
    )
    if existing is None:
        # Idempotent: deleting an already-deleted session still removes any
        # orphaned artifacts and reports success.
        await _delete_session_artifacts(user_id, session_id)
        return {"ok": True}
    await _delete_session_artifacts(user_id, session_id)
    await session_service.delete_session(
        app_name=APP_NAME, user_id=user_id, session_id=session_id
    )
    return {"ok": True}


@app.delete("/chat/users/{user_id}")
async def delete_user_chat_history(user_id: str, request: Request):
    """Account-deletion cleanup: remove every conversation and photo for a user."""
    _verify_api_key(request)
    response = await session_service.list_sessions(
        app_name=APP_NAME, user_id=user_id
    )
    deleted = 0
    for session in response.sessions:
        # Artifacts first: if this fails, the session remains listed and the
        # outbox retry can find it again.
        await _delete_session_artifacts(user_id, session.id)
        await session_service.delete_session(
            app_name=APP_NAME, user_id=user_id, session_id=session.id
        )
        deleted += 1
    return {"deletedSessions": deleted}


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000, loop="none", log_level="info")
