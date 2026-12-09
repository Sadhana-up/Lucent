"""Self-check for the semantic product recommender.

Run from the repo root:

    npm run verify:semantic

or from the server directory:

    uv run python -m scripts.verify_semantic

It builds the embedding snapshot if missing, then runs a few skin profiles
through ``semantic_product_search`` and asserts the results are sane. Exits
non-zero if any check fails, so it is safe to use in CI.
"""

from __future__ import annotations

import asyncio
import sys

from tools.embeddings import EMBEDDINGS_PATH, build_snapshot
from tools.product_search import close_pool
from tools.semantic_search import semantic_product_search

_failures: list[str] = []


def check(name: str, passed: bool, detail: str = "") -> None:
    print(f"[{'PASS' if passed else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))
    if not passed:
        _failures.append(name)


def print_results(label: str, result: dict, top: int = 5) -> None:
    print(f"\n{label}")
    print(f"  query: {result['query_document']}")
    for product in result["products"][:top]:
        print(
            f"  {product['similarity']:.4f}  "
            f"{product['title'][:42]:42}  {product['product_url']}"
        )


async def main() -> int:
    if not EMBEDDINGS_PATH.exists():
        print(f"No embedding snapshot at {EMBEDDINGS_PATH}; building one now...")
        await build_snapshot()

    oily = await semantic_product_search(
        skin_type="oily", skin_concerns="acne, blackheads", limit=5
    )
    print_results("Profile: oily + acne-prone", oily)
    sims = [p["similarity"] for p in oily["products"]]
    check("returns results", oily["total"] > 0, f"{oily['total']} products")
    check("ranked by similarity (descending)", sims == sorted(sims, reverse=True))
    check("similarity scores are in [0, 1]", all(0.0 <= s <= 1.0 for s in sims))
    check(
        "results have marketplace links",
        all(p["product_url"].startswith("/shop/") for p in oily["products"]),
    )

    dry = await semantic_product_search(
        skin_type="dry, sensitive",
        skin_concerns="dryness, irritation",
        limit=5,
    )
    print_results("Profile: dry + sensitive", dry)
    check(
        "a different profile ranks differently",
        [p["id"] for p in oily["products"]] != [p["id"] for p in dry["products"]],
    )

    avoid = await semantic_product_search(
        skin_concerns="acne", avoid_ingredients="alcohol, fragrance", limit=10
    )
    leaked = [
        p["title"]
        for p in avoid["products"]
        if any(
            term in (p["ingredients"] or "").lower()
            for term in ("alcohol", "fragrance")
        )
    ]
    check(
        "avoid_ingredients filter is respected",
        not leaked,
        f"{avoid['total']} products, no alcohol/fragrance",
    )

    serums = await semantic_product_search(query="brightening", category="serums", limit=10)
    wrong_category = [
        p["category_name"]
        for p in serums["products"]
        if not (p["category_name"] or "").lower().startswith("serum")
    ]
    check(
        "category filter is respected",
        not wrong_category,
        f"{serums['total']} serum(s)",
    )

    print()
    if _failures:
        print(f"FAILED ({len(_failures)}): {', '.join(_failures)}")
        return 1
    print("ALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    exit_code = 1
    try:
        exit_code = asyncio.run(main())
    finally:
        close_pool()
    raise SystemExit(exit_code)
