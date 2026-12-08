"""Rebuild the product embedding snapshot used by semantic search.

Run from the server directory:

    uv run python -m scripts.build_embeddings           # incremental
    uv run python -m scripts.build_embeddings --force   # re-embed everything

The snapshot is written under ARTIFACTS_DIR (artifacts/product_embeddings.json
by default). Re-run after seeding or editing product content.
"""

from __future__ import annotations

import argparse
import asyncio
import json

from tools.embeddings import build_snapshot
from tools.product_search import close_pool


def main() -> None:
    parser = argparse.ArgumentParser(description="Build product embeddings.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-embed every product instead of only new/changed ones.",
    )
    args = parser.parse_args()

    try:
        summary = asyncio.run(build_snapshot(force=args.force))
    finally:
        close_pool()
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
