export interface LandingProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  discountPrice?: number | null;
  stock?: number;
  status: string;
  images: { url: string; isPrimary?: boolean; altText?: string | null }[];
  category?: { name: string } | null;
  seller?: {
    storeName: string;
    storeSlug: string;
    logo?: string | null;
    isVerified?: boolean;
  } | null;
  avgRating?: number | null;
  reviewCount?: number;
}

export interface LandingShop {
  id: string;
  storeName: string;
  storeSlug: string;
  bio: string | null;
  logo: string | null;
  productCount: number;
}
