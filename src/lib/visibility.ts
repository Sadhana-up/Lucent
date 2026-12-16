import type { Prisma } from "@prisma/client";

/**
 * Authoritative public visibility predicate for buyer-facing catalog,
 * product detail, shop directories, cart, wishlist, and checkout.
 */
export const PUBLIC_PRODUCT_WHERE: Prisma.ProductWhereInput = {
  status: "ACTIVE",
  deletedAt: null,
  seller: { isVerified: true },
};

export const PUBLIC_SELLER_WHERE: Prisma.SellerProfileWhereInput = {
  isVerified: true,
};

export function isProductPubliclyPurchasable(product: {
  status: string;
  deletedAt: Date | null;
  stock: number;
  seller: { isVerified: boolean };
}): boolean {
  return (
    product.status === "ACTIVE" &&
    product.deletedAt === null &&
    product.stock > 0 &&
    product.seller.isVerified
  );
}
