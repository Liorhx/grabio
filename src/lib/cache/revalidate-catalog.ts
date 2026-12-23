import { revalidatePath, revalidateTag } from "next/cache";

export function revalidateCatalogCache(slug?: string): void {
  try {
    revalidateTag("catalog", "max");
    revalidatePath("/");
    if (slug) {
      revalidatePath(`/products/${slug}`);
    } else {
      revalidatePath("/products/[slug]", "page");
    }
  } catch {
    // Ignore when executed outside a Next.js request context (e.g., Vitest)
  }
}
