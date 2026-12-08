"""Semantic product matching for the Lucent skincare marketplace.

This is a cold-start recommender: it needs no user history. The query is built
from the current skin profile (type, concerns, tone, stated needs) plus any free
text, embedded with the same model as the product catalog, and ranked by cosine
similarity. Hard constraints (category, price, stock, avoided ingredients) are
applied as SQL filters before ranking so the top results are always actionable.
"""

from __future__ import annotations

import asyncio
import math
from typing import Any, Optional

from . import embeddings
from .product_search import _run_query


# ---------------------------------------------------------------------------
# Math
# ---------------------------------------------------------------------------


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Cosine similarity between two equal-length vectors."""
    if len(a) != len(b):
        raise ValueError(f"Vector dimension mismatch: {len(a)} vs {len(b)}")
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for x, y in zip(a, b):
        dot += x * y
        norm_a += x * x
        norm_b += y * y
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (math.sqrt(norm_a) * math.sqrt(norm_b))


# ---------------------------------------------------------------------------
# Query construction
# ---------------------------------------------------------------------------


def build_query_document(
    query: Optional[str],
    skin_concerns: Optional[str],
    skin_type: Optional[str],
    tone: Optional[str],
    ingredients: Optional[str],
    avoid_ingredients: Optional[str],
) -> str:
    """Compose the natural-language profile that gets embedded as the query."""
    parts: list[str] = []

    if query and query.strip():
        parts.append(query.strip())
    if skin_type and skin_type.strip():
        parts.append(f"Skin type: {skin_type.strip()}.")
    if skin_concerns and skin_concerns.strip():
        parts.append(f"Skin concerns: {skin_concerns.strip()}.")
    if tone and tone.strip():
        parts.append(f"Skin tone: {tone.strip()}.")
    if ingredients and ingredients.strip():
        parts.append(f"Looking for these ingredients: {ingredients.strip()}.")
    if avoid_ingredients and avoid_ingredients.strip():
        parts.append(f"Avoid these ingredients: {avoid_ingredients.strip()}.")

    if not parts:
        parts.append("A gentle, general-purpose skincare product for everyday skin care.")

    return " ".join(parts)


# ---------------------------------------------------------------------------
# Candidate fetch with hard filters
# ---------------------------------------------------------------------------


def _split_terms(value: Optional[str]) -> list[str]:
    if not value:
        return []
    return [term.strip() for term in value.split(",") if term.strip()]


def _fetch_candidates(
    category: Optional[str],
    min_price: Optional[float],
    max_price: Optional[float],
    in_stock: Optional[bool],
    avoid_ingredients: Optional[str],
) -> list[dict[str, Any]]:
    params: dict[str, Any] = {}
    where = ['p."status" = \'ACTIVE\'', 'p."deletedAt" IS NULL']

    if category:
        where.append("c.slug = %(category)s")
        params["category"] = category

    if min_price is not None:
        where.append('COALESCE(p."discountPrice", p.price) >= %(min_price)s')
        params["min_price"] = min_price

    if max_price is not None:
        where.append('COALESCE(p."discountPrice", p.price) <= %(max_price)s')
        params["max_price"] = max_price

    if in_stock:
        where.append("p.stock > 0")

    avoid_terms = _split_terms(avoid_ingredients)
    if avoid_terms:
        avoid_parts: list[str] = []
        for index, term in enumerate(avoid_terms):
            key = f"avoid_{index}"
            avoid_parts.append(f"COALESCE(p.ingredients, '') ILIKE %({key})s")
            params[key] = f"%{term}%"
        where.append(f"NOT ({' OR '.join(avoid_parts)})")

    sql = f"""
        SELECT
            p.id,
            p.title,
            p.slug,
            p.description,
            p.price,
            p."discountPrice",
            p.stock,
            p."skinType",
            p."skinConcerns",
            p.ingredients,
            p."usageInstructions",
            c.name AS "categoryName",
            c.slug AS "categorySlug",
            sp."storeName" AS "sellerStoreName",
            (
                SELECT pi.url
                FROM "ProductImage" pi
                WHERE pi."productId" = p.id AND pi."isPrimary" = TRUE
                LIMIT 1
            ) AS "primaryImageUrl"
        FROM "Product" p
        LEFT JOIN "Category" c ON p."categoryId" = c.id
        LEFT JOIN "SellerProfile" sp ON p."sellerId" = sp.id
        WHERE {' AND '.join(where)}
    """
    return _run_query(sql, params)


# ---------------------------------------------------------------------------
# Tool
# ---------------------------------------------------------------------------


async def semantic_product_search(
    query: Optional[str] = None,
    skin_concerns: Optional[str] = None,
    skin_type: Optional[str] = None,
    tone: Optional[str] = None,
    ingredients: Optional[str] = None,
    avoid_ingredients: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    in_stock: Optional[bool] = None,
    limit: int = 10,
    min_similarity: float = 0.0,
) -> dict[str, Any]:
    """Recommend products by meaning, matching a skin profile to the catalog.

    Prefer this over keyword search when you want products that suit a user's
    skin type, concerns, tone, or a described need ("something for oily skin
    with visible dark spots"), because it matches on meaning rather than exact
    words. Use it after a skin analysis to turn findings into products.

    The query is built from all the profile fields you pass. Only ``query`` is
    strictly optional; passing the skin profile produces the best matches.

    Args:
        query: Free-text description of the need ("lightweight moisturizer for
            oily, acne-prone skin").
        skin_concerns: Comma-separated concerns (e.g. "acne, dark spots").
        skin_type: Skin type(s) (e.g. "oily", "dry, sensitive").
        tone: Skin tone / Fitzpatrick type or descriptor, if relevant.
        ingredients: Comma-separated ingredients the user wants.
        avoid_ingredients: Comma-separated ingredients to exclude (e.g.
            "alcohol, fragrance"). Products listing any of these are dropped.
        category: Category slug (e.g. "serums", "cleansers").
        min_price: Minimum effective price.
        max_price: Maximum effective price.
        in_stock: If True, only return products with stock > 0.
        limit: Maximum results (1-20, default 10).
        min_similarity: Drop results below this cosine similarity (0-1).

    Returns:
        A dict with 'products' (ranked, each including 'similarity'), 'total',
        the 'query_document' used for embedding, and a 'query_summary'.
    """
    limit = max(1, min(limit, 20))

    snapshot = await embeddings.get_snapshot()
    product_vectors = {
        entry["id"]: entry["embedding"]
        for entry in snapshot.get("products", [])
    }

    query_document = build_query_document(
        query=query,
        skin_concerns=skin_concerns,
        skin_type=skin_type,
        tone=tone,
        ingredients=ingredients,
        avoid_ingredients=avoid_ingredients,
    )
    query_vector = await embeddings.embed_query(query_document)

    candidates = await asyncio.to_thread(
        _fetch_candidates,
        category,
        min_price,
        max_price,
        in_stock,
        avoid_ingredients,
    )

    ranked: list[tuple[float, dict[str, Any]]] = []
    for row in candidates:
        vector = product_vectors.get(row["id"])
        if vector is None:
            continue
        score = cosine_similarity(query_vector, vector)
        if score < min_similarity:
            continue
        ranked.append((score, row))

    ranked.sort(key=lambda item: item[0], reverse=True)
    top = ranked[:limit]

    products: list[dict[str, Any]] = []
    for score, row in top:
        effective_price = row["discountPrice"] if row["discountPrice"] else row["price"]
        products.append(
            {
                "id": row["id"],
                "title": row["title"],
                "slug": row["slug"],
                "description": (row["description"] or "")[:500]
                + ("..." if len(row["description"] or "") > 500 else ""),
                "price": float(row["price"]),
                "discount_price": float(row["discountPrice"])
                if row["discountPrice"] is not None
                else None,
                "effective_price": float(effective_price),
                "stock": row["stock"],
                "in_stock": row["stock"] > 0,
                "skin_type": row["skinType"],
                "skin_concerns": row["skinConcerns"],
                "ingredients": row["ingredients"],
                "usage_instructions": row["usageInstructions"],
                "category_name": row["categoryName"],
                "seller_store_name": row["sellerStoreName"],
                "product_url": f"/shop/{row['slug']}",
                "primary_image_url": row["primaryImageUrl"],
                "similarity": round(score, 4),
            }
        )

    return {
        "products": products,
        "total": len(products),
        "query_document": query_document,
        "embedding_model": snapshot.get("model", embeddings.EMBEDDING_MODEL),
        "query_summary": {
            "query": query,
            "skin_concerns": skin_concerns,
            "skin_type": skin_type,
            "tone": tone,
            "ingredients": ingredients,
            "avoid_ingredients": avoid_ingredients,
            "category": category,
            "min_price": min_price,
            "max_price": max_price,
            "in_stock": in_stock,
            "min_similarity": min_similarity,
        },
    }
