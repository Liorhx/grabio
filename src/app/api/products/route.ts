import { NextResponse } from "next/server";
import {
  getActiveCategories,
  queryPublishedProducts,
} from "@/lib/services/catalog";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? undefined;
    const search = searchParams.get("q") ?? undefined;
    const sortParam = searchParams.get("sort");
    const sort =
      sortParam === "best-selling" ||
      sortParam === "price-asc" ||
      sortParam === "price-desc" ||
      sortParam === "newest" ||
      sortParam === "featured"
        ? sortParam
        : "featured";
    const inStock = searchParams.get("inStock") === "true";
    const featured = searchParams.get("featured") === "true";
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const limit = Number(searchParams.get("limit") ?? "12") || 12;

    const [catalog, categories] = await Promise.all([
      queryPublishedProducts({
        category,
        search,
        sort,
        inStock,
        featured,
        page,
        limit,
      }),
      getActiveCategories(),
    ]);

    return NextResponse.json({ ...catalog, categories });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { error: "Failed to load products" },
      { status: 500 }
    );
  }
}
