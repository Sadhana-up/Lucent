"""Product embedding generation and caching for semantic search.

Products are embedded once with Gemini embeddings and stored in a JSON snapshot
on disk (under the artifacts directory, which already persists in Docker). The
snapshot is rebuilt incrementally: unchanged products reuse their previous
vector, so a refresh only pays for new or edited products.

This module deliberately keeps no per-user state. The cold-start query is built
from the current skin profile at request time (see ``semantic_search``), so no
training or interaction history is required.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
import pathlib
from typing import Any

from dotenv import load_dotenv

# Load env before importing google-genai so it never falls back to Application
# Default Credentials (which can stall on metadata lookups) when an API key is
# configured in .env.
load_dotenv()

from google import genai  # noqa: E402
from google.genai import types  # noqa: E402

from .product_search import _run_query  # noqa: E402

EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "768"))

_ARTIFACTS_DIR = pathlib.Path(
    os.getenv("ARTIFACTS_DIR", str(pathlib.Path(__file__).resolve().parent.parent / "artifacts"))
)
EMBEDDINGS_PATH = pathlib.Path(
    os.getenv("PRODUCT_EMBEDDINGS_PATH", str(_ARTIFACTS_DIR / "product_embeddings.json"))
)

TASK_DOCUMENT = "RETRIEVAL_DOCUMENT"
TASK_QUERY = "RETRIEVAL_QUERY"

# Snapshot cache: avoids re-reading the JSON file (and re-parsing ~MBs of floats)
# on every tool call. Invalidated when the file's mtime changes.
_snapshot_cache: dict[str, Any] | None = None
_snapshot_mtime: float | None = None
_build_lock = asyncio.Lock()

_client: genai.Client | None = None


# ---------------------------------------------------------------------------
# Gemini embedding client
# ---------------------------------------------------------------------------


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError(
                "GOOGLE_API_KEY (or GEMINI_API_KEY) must be set to embed products."
            )
        _client = genai.Client(api_key=api_key)
    return _client


async def embed_texts(texts: list[str], task_type: str) -> list[list[float]]:
    """Embed a batch of texts, preserving input order.

    Gemini accepts multiple contents per call; we chunk to stay well under the
    per-request item limit.
    """
    if not texts:
        return []

    client = _get_client()
    vectors: list[list[float]] = []
    batch_size = 100
    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        response = await client.aio.models.embed_content(
            model=EMBEDDING_MODEL,
            contents=batch,
            config=types.EmbedContentConfig(
                task_type=task_type,
                output_dimensionality=EMBEDDING_DIM,
            ),
        )
        for embedding in response.embeddings:
            vectors.append(list(embedding.values))
    return vectors


async def embed_query(text: str) -> list[float]:
    """Embed a single search/profile query."""
    vectors = await embed_texts([text], TASK_QUERY)
    return vectors[0]


# ---------------------------------------------------------------------------
# Product document construction
# ---------------------------------------------------------------------------


def build_product_document(product: dict[str, Any]) -> str:
    """Turn a product row into the text that represents it semantically.

    Structured labels ("Targets concerns: ...") give the embedding model more
    signal than the raw description alone, especially for short descriptions.
    """
    parts: list[str] = []

    title = (product.get("title") or "").strip()
    category = (product.get("categoryName") or "").strip()
    if title and category:
        parts.append(f"{title} ({category}).")
    elif title:
        parts.append(f"{title}.")

    description = (product.get("description") or "").strip()
    if description:
        parts.append(description)

    skin_type = (product.get("skinType") or "").strip()
    if skin_type:
        parts.append(f"Suitable for skin types: {skin_type.rstrip('.')}.")

    concerns = (product.get("skinConcerns") or "").strip()
    if concerns:
        parts.append(f"Targets skin concerns: {concerns.rstrip('.')}.")

    ingredients = (product.get("ingredients") or "").strip()
    if ingredients:
        parts.append(f"Key ingredients: {ingredients.rstrip('.')}.")

    usage = (product.get("usageInstructions") or "").strip()
    if usage:
        parts.append(f"Usage: {usage.rstrip('.')}.")

    return " ".join(parts).strip()


def content_hash(document: str) -> str:
    """Stable fingerprint of a product document, used for incremental rebuild."""
    return hashlib.sha256(document.encode("utf-8")).hexdigest()


# ---------------------------------------------------------------------------
# Snapshot persistence
# ---------------------------------------------------------------------------


def _read_snapshot_file() -> dict[str, Any] | None:
    try:
        with EMBEDDINGS_PATH.open("r", encoding="utf-8") as handle:
            return json.load(handle)
    except (FileNotFoundError, json.JSONDecodeError):
        return None


def _write_snapshot(snapshot: dict[str, Any]) -> None:
    global _snapshot_cache, _snapshot_mtime
    EMBEDDINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = EMBEDDINGS_PATH.with_suffix(".json.tmp")
    with tmp.open("w", encoding="utf-8") as handle:
        json.dump(snapshot, handle)
    tmp.replace(EMBEDDINGS_PATH)
    _snapshot_cache = snapshot
    _snapshot_mtime = EMBEDDINGS_PATH.stat().st_mtime


# ---------------------------------------------------------------------------
# Product fetch (read-only)
# ---------------------------------------------------------------------------

_PRODUCT_SQL = """
    SELECT
        p.id,
        p.title,
        p.description,
        p."skinType",
        p."skinConcerns",
        p.ingredients,
        p."usageInstructions",
        c.name AS "categoryName"
    FROM "Product" p
    LEFT JOIN "Category" c ON p."categoryId" = c.id
    WHERE p."status" = 'ACTIVE' AND p."deletedAt" IS NULL
"""


async def _fetch_products() -> list[dict[str, Any]]:
    return await asyncio.to_thread(_run_query, _PRODUCT_SQL, {})


# ---------------------------------------------------------------------------
# Build / load
# ---------------------------------------------------------------------------


async def build_snapshot(force: bool = False) -> dict[str, Any]:
    """(Re)build the product embedding snapshot.

    Only new or changed products are embedded unless ``force`` is True. Returns
    a small summary suitable for CLI output.
    """
    async with _build_lock:
        existing = _read_snapshot_file()
        existing_by_id: dict[str, dict[str, Any]] = {}
        if existing and existing.get("model") == EMBEDDING_MODEL:
            for entry in existing.get("products", []):
                existing_by_id[entry.get("id")] = entry

        rows = await _fetch_products()

        to_embed_ids: list[str] = []
        to_embed_docs: list[str] = []
        pending: dict[str, dict[str, Any]] = {}

        for row in rows:
            document = build_product_document(row)
            if not document:
                continue
            digest = content_hash(document)
            previous = existing_by_id.get(row["id"])

            reuse = (
                not force
                and previous is not None
                and previous.get("content_hash") == digest
                and len(previous.get("embedding") or []) == EMBEDDING_DIM
            )
            if reuse:
                pending[row["id"]] = {
                    "id": row["id"],
                    "content_hash": digest,
                    "document": document,
                    "embedding": previous["embedding"],
                }
            else:
                to_embed_ids.append(row["id"])
                to_embed_docs.append(document)
                pending[row["id"]] = {
                    "id": row["id"],
                    "content_hash": digest,
                    "document": document,
                    "embedding": None,
                }

        new_vectors = await embed_texts(to_embed_docs, TASK_DOCUMENT)
        for product_id, vector in zip(to_embed_ids, new_vectors):
            pending[product_id]["embedding"] = vector

        products = [
            entry for entry in pending.values() if entry.get("embedding")
        ]
        products.sort(key=lambda entry: entry["id"])

        snapshot = {
            "model": EMBEDDING_MODEL,
            "dim": EMBEDDING_DIM,
            "products": products,
        }
        _write_snapshot(snapshot)

        return {
            "total": len(products),
            "embedded": len(to_embed_ids),
            "reused": len(products) - len(to_embed_ids),
            "removed": len(existing_by_id) - len([p for p in products if p["id"] in existing_by_id]),
            "model": EMBEDDING_MODEL,
            "dim": EMBEDDING_DIM,
            "path": str(EMBEDDINGS_PATH),
        }


async def get_snapshot(allow_build: bool = True) -> dict[str, Any]:
    """Return the cached snapshot, reloading it if the file changed.

    When no snapshot exists yet and ``allow_build`` is True, one is built
    lazily so the first semantic query works on a fresh install.
    """
    global _snapshot_cache, _snapshot_mtime

    if EMBEDDINGS_PATH.exists():
        mtime = EMBEDDINGS_PATH.stat().st_mtime
        if _snapshot_cache is not None and mtime == _snapshot_mtime:
            return _snapshot_cache
        snapshot = _read_snapshot_file()
        if snapshot is not None:
            _snapshot_cache = snapshot
            _snapshot_mtime = mtime
            return snapshot

    if not allow_build:
        return {"model": EMBEDDING_MODEL, "dim": EMBEDDING_DIM, "products": []}

    await build_snapshot()
    return _snapshot_cache or {"model": EMBEDDING_MODEL, "dim": EMBEDDING_DIM, "products": []}
