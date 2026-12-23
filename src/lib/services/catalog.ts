import { connectDB } from "@/lib/db/connect";
import { Category } from "@/models/Category";
import { Product } from "@/models/Product";
import { escapeRegex } from "@/lib/security/sanitize";
import type { CategoryDTO, ProductDTO } from "@/types";

export interface ProductQueryOptions {
  category?: string;
  search?: string;
  sort?: "featured" | "best-selling" | "price-asc" | "price-desc" | "newest";
  inStock?: boolean;
  featured?: boolean;
  page?: number;
  limit?: number;
}

function serializeCategory(doc: Record<string, unknown>): CategoryDTO {
  return {
    _id: String(doc._id),
    name: String(doc.name),
    slug: String(doc.slug),
    description: doc.description ? String(doc.description) : "",
    image: doc.image ? String(doc.image) : "",
    isActive: Boolean(doc.isActive),
    sortOrder: Number(doc.sortOrder ?? 0),
  };
}

export function serializeProduct(doc: Record<string, unknown>): ProductDTO {
  const cat = doc.category as Record<string, unknown> | string | undefined;
  return {
    _id: String(doc._id),
    name: String(doc.name),
    slug: String(doc.slug),
    sku: String(doc.sku),
    description: String(doc.description),
    shortDescription: doc.shortDescription ? String(doc.shortDescription) : "",
    price: Number(doc.price),
    originalPrice:
      doc.originalPrice !== undefined && doc.originalPrice !== null
        ? Number(doc.originalPrice)
        : undefined,
    discountPercent: Number(doc.discountPercent ?? 0),
    stock: Number(doc.stock),
    category:
      cat && typeof cat === "object" && "_id" in cat
        ? serializeCategory(cat)
        : String(cat ?? ""),
    images: Array.isArray(doc.images)
      ? doc.images.map((img: Record<string, unknown>) => ({
          url: String(img.url),
          alt: String(img.alt || doc.name),
          isPrimary: Boolean(img.isPrimary),
        }))
      : [],
    isPublished: Boolean(doc.isPublished),
    isActive: Boolean(doc.isActive),
    isFeatured: Boolean(doc.isFeatured),
    soldCount: Number(doc.soldCount ?? 0),
    tags: Array.isArray(doc.tags) ? doc.tags.map(String) : [],
    createdAt: doc.createdAt ? new Date(doc.createdAt as string).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string).toISOString() : undefined,
  };
}

export async function getActiveCategories(): Promise<CategoryDTO[]> {
  await connectDB();
  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .lean();
  return categories.map((c) => serializeCategory(c as unknown as Record<string, unknown>));
}

export async function queryPublishedProducts(options: ProductQueryOptions = {}) {
  await connectDB();

  const page = Math.max(1, Math.floor(options.page ?? 1));
  const limit = Math.min(48, Math.max(1, Math.floor(options.limit ?? 12)));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    isPublished: true,
    isActive: true,
  };

  if (options.inStock) {
    filter.stock = { $gt: 0 };
  }
  if (options.featured) {
    filter.isFeatured = true;
  }

  if (options.category && options.category !== "all") {
    const catDoc = await Category.findOne({
      slug: options.category.toLowerCase(),
      isActive: true,
    })
      .select("_id")
      .lean();
    if (!catDoc) {
      return {
        products: [] as ProductDTO[],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }
    filter.category = catDoc._id;
  }

  if (options.search && options.search.trim().length > 0) {
    const safeTerm = escapeRegex(options.search.trim().slice(0, 80));
    const rx = new RegExp(safeTerm, "i");
    filter.$or = [
      { name: rx },
      { shortDescription: rx },
      { sku: rx },
      { tags: rx },
    ];
  }

  let sortStage: Record<string, 1 | -1> = { isFeatured: -1, createdAt: -1 };
  switch (options.sort) {
    case "best-selling":
      sortStage = { soldCount: -1, createdAt: -1 };
      break;
    case "price-asc":
      sortStage = { price: 1, createdAt: -1 };
      break;
    case "price-desc":
      sortStage = { price: -1, createdAt: -1 };
      break;
    case "newest":
      sortStage = { createdAt: -1 };
      break;
    default:
      sortStage = { isFeatured: -1, soldCount: -1, createdAt: -1 };
      break;
  }

  const [docs, total] = await Promise.all([
    Product.find(filter)
      .select(
        "name slug sku shortDescription price originalPrice discountPercent stock category images isPublished isActive isFeatured soldCount tags createdAt updatedAt"
      )
      .populate("category", "name slug isActive sortOrder")
      .sort(sortStage)
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products: docs.map((d) =>
      serializeProduct({ description: "", ...(d as unknown as Record<string, unknown>) })
    ),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getFeaturedProducts(limit = 4): Promise<ProductDTO[]> {
  await connectDB();
  const docs = await Product.find({
    isPublished: true,
    isActive: true,
    isFeatured: true,
  })
    .populate("category", "name slug isActive sortOrder")
    .sort({ soldCount: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeProduct(d as unknown as Record<string, unknown>));
}

export async function getBestSellingProducts(limit = 4): Promise<ProductDTO[]> {
  await connectDB();
  const docs = await Product.find({
    isPublished: true,
    isActive: true,
    stock: { $gt: 0 },
  })
    .populate("category", "name slug isActive sortOrder")
    .sort({ soldCount: -1, isFeatured: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeProduct(d as unknown as Record<string, unknown>));
}

export async function getPublishedProductBySlug(
  slug: string
): Promise<ProductDTO | null> {
  await connectDB();
  const doc = await Product.findOne({
    slug: slug.toLowerCase().trim(),
    isPublished: true,
    isActive: true,
  })
    .populate("category", "name slug isActive sortOrder")
    .lean();

  if (!doc) return null;
  return serializeProduct(doc as unknown as Record<string, unknown>);
}
