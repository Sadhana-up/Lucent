import {
  isValidProductImageUrl,
  parsePrice,
  parseStockQuantity,
} from "@/lib/utils";

export const PRODUCT_WRITE_STATUSES = ["ACTIVE", "DRAFT", "OUT_OF_STOCK"] as const;
export type ProductWriteStatus = (typeof PRODUCT_WRITE_STATUSES)[number];

export const MAX_PRODUCT_IMAGES = 5;

export class ProductValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductValidationError";
  }
}

export interface ProductWriteValues {
  title: string;
  description: string;
  price: number;
  discountPrice: number | null;
  stock: number;
  categoryId: string | null;
  skinType: string | null;
  skinConcerns: string | null;
  ingredients: string | null;
  usageInstructions: string | null;
  images: string[] | undefined;
  status: ProductWriteStatus;
}

function optionalText(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new ProductValidationError("Invalid text field.");
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export function parseProductImages(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new ProductValidationError("Images must be an array of image URLs.");
  }
  if (value.length > MAX_PRODUCT_IMAGES) {
    throw new ProductValidationError(`A product can have at most ${MAX_PRODUCT_IMAGES} images.`);
  }
  const urls: string[] = [];
  for (const item of value) {
    if (!isValidProductImageUrl(item)) {
      throw new ProductValidationError("One or more image URLs are not allowed.");
    }
    const url = item.trim();
    if (!urls.includes(url)) urls.push(url);
  }
  return urls;
}

export function validateProductWrite(
  body: unknown,
  existing?: {
    title: string;
    description: string;
    price: number;
    discountPrice: number | null;
    stock: number;
    categoryId: string | null;
    skinType: string | null;
    skinConcerns: string | null;
    ingredients: string | null;
    usageInstructions: string | null;
    status: string;
  },
): ProductWriteValues {
  if (!body || typeof body !== "object") {
    throw new ProductValidationError("Invalid request body.");
  }
  const input = body as Record<string, unknown>;

  const rawTitle = input.title !== undefined ? input.title : existing?.title;
  if (typeof rawTitle !== "string" || !rawTitle.trim()) {
    throw new ProductValidationError("Title is required.");
  }
  if (rawTitle.trim().length > 160) {
    throw new ProductValidationError("Title must be 160 characters or fewer.");
  }
  const rawDescription =
    input.description !== undefined ? input.description : existing?.description;
  if (typeof rawDescription !== "string" || !rawDescription.trim()) {
    throw new ProductValidationError("Description is required.");
  }
  if (rawDescription.trim().length > 5000) {
    throw new ProductValidationError("Description must be 5000 characters or fewer.");
  }

  let price: number | null;
  if (input.price !== undefined) {
    price = parsePrice(input.price);
  } else {
    price = existing ? existing.price : null;
  }
  if (price === null) {
    throw new ProductValidationError("Price must be a positive number up to 10,000,000.");
  }

  let discountPrice: number | null;
  if (input.discountPrice === undefined) {
    discountPrice = existing ? existing.discountPrice : null;
  } else if (input.discountPrice === null || input.discountPrice === "") {
    discountPrice = null;
  } else {
    discountPrice = parsePrice(input.discountPrice);
    if (discountPrice === null) {
      throw new ProductValidationError("Discount price must be a positive number up to 10,000,000.");
    }
  }
  if (discountPrice !== null && discountPrice >= price) {
    throw new ProductValidationError("Discount price must be less than price.");
  }

  let stock: number | null;
  if (input.stock === undefined) {
    stock = existing ? existing.stock : 0;
  } else if (input.stock === null || input.stock === "") {
    stock = 0;
  } else {
    stock = parseStockQuantity(input.stock);
  }
  if (stock === null) {
    throw new ProductValidationError("Stock quantity must be a whole number of 0 or more.");
  }

  let categoryId: string | null;
  if (input.categoryId === undefined) {
    categoryId = existing ? existing.categoryId : null;
  } else if (input.categoryId === null || input.categoryId === "") {
    categoryId = null;
  } else if (typeof input.categoryId === "string") {
    categoryId = input.categoryId.trim().slice(0, 100);
  } else {
    throw new ProductValidationError("Invalid category.");
  }

  let status: ProductWriteStatus;
  if (input.status === undefined) {
    status = (existing?.status as ProductWriteStatus) ?? "ACTIVE";
  } else if (
    typeof input.status === "string" &&
    (PRODUCT_WRITE_STATUSES as readonly string[]).includes(input.status)
  ) {
    status = input.status as ProductWriteStatus;
  } else {
    throw new ProductValidationError("Invalid product status.");
  }

  const images =
    input.images !== undefined ? parseProductImages(input.images) : undefined;

  return {
    title: rawTitle.trim(),
    description: rawDescription.trim(),
    price,
    discountPrice,
    stock,
    categoryId,
    skinType:
      input.skinType !== undefined
        ? optionalText(input.skinType, 200)
        : existing?.skinType ?? null,
    skinConcerns:
      input.skinConcerns !== undefined
        ? optionalText(input.skinConcerns, 500)
        : existing?.skinConcerns ?? null,
    ingredients:
      input.ingredients !== undefined
        ? optionalText(input.ingredients, 5000)
        : existing?.ingredients ?? null,
    usageInstructions:
      input.usageInstructions !== undefined
        ? optionalText(input.usageInstructions, 5000)
        : existing?.usageInstructions ?? null,
    images,
    status,
  };
}
