import asyncio
import json
import unittest
from decimal import Decimal
from unittest.mock import patch

from tools import product_search


class ProductSearchSerializationTests(unittest.TestCase):
    def test_decimal_prices_are_serialized_as_json_numbers(self):
        row = {
            "id": "product-1",
            "title": "Gentle Foam Cleanser",
            "slug": "gentle-foam-cleanser",
            "description": "A mild cleanser.",
            "price": Decimal("1100.00"),
            "discountPrice": Decimal("950.00"),
            "stock": 12,
            "skinType": "sensitive",
            "skinConcerns": "dryness",
            "ingredients": "Water, Glycerin",
            "usageInstructions": "Use twice daily.",
            "status": "ACTIVE",
            "categoryName": "Cleansers & Washes",
            "categorySlug": "cleansers",
            "sellerStoreName": "Glow Lab Skincare",
            "sellerStoreSlug": "glow-lab",
            "primaryImageUrl": "/seed/products/cleanser-1.jpg",
        }

        with patch("tools.product_search._run_query", return_value=[row]):
            result = asyncio.run(product_search.search_products(query="cleanser"))

        # This is the exact failure path in google-genai's JSON request encoding.
        json.dumps(result)
        product = result["products"][0]
        self.assertEqual(product["price"], 1100.0)
        self.assertEqual(product["discount_price"], 950.0)
        self.assertEqual(product["effective_price"], 950.0)
        self.assertNotIsInstance(product["price"], Decimal)


if __name__ == "__main__":
    unittest.main()
