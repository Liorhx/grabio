import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { ArrowLeft, CalendarClock, Lock, Truck } from "lucide-react";
import {
  getPublishedProductBySlug,
  queryPublishedProducts,
} from "@/lib/services/catalog";
import {
  formatINR,
  getEstimatedDeliveryDate,
  getWhatsAppSupportUrl,
} from "@/lib/utils/format";
import { ProductGallery } from "@/components/store/ProductGallery";
import { ProductDetailActions } from "@/components/store/ProductDetailActions";
import { ProductCard } from "@/components/store/ProductCard";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

export const revalidate = 60;

const getCachedProduct = unstable_cache(
  async (slug: string) => getPublishedProductBySlug(slug),
  ["storefront-product-detail"],
  { revalidate: 60, tags: ["catalog"] }
);

const getCachedOtherProducts = unstable_cache(
  async () =>
    queryPublishedProducts({
      sort: "featured",
      page: 1,
      limit: 8,
    }),
  ["storefront-related-products"],
  { revalidate: 60, tags: ["catalog"] }
);

async function RelatedProducts({
  currentProductId,
}: {
  currentProductId: string;
}) {
  const allProducts = await getCachedOtherProducts();
  const relatedProducts = allProducts.products
    .filter((p) => p._id !== currentProductId)
    .slice(0, 4);

  if (relatedProducts.length === 0) return null;

  return (
    <section className="border-t border-slate-200 pt-8 space-y-4">
      <h2 className="text-lg sm:text-xl font-bold text-slate-900">
        Related Products
      </h2>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4">
        {relatedProducts.map((rel) => (
          <ProductCard key={rel._id} product={rel} />
        ))}
      </div>
    </section>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getCachedProduct(slug);

  if (!product) {
    notFound();
  }

  const estimatedBy = getEstimatedDeliveryDate();

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 pb-20 sm:px-6 sm:py-6 sm:pb-8 lg:px-8 space-y-10">
      <nav className="hidden sm:flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          <span>Products</span>
        </Link>
        <span>/</span>
        <span className="truncate text-slate-800">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-2">
        <ProductGallery images={product.images} productName={product.name} />

        <div className="space-y-5 sm:space-y-6">
          <div className="space-y-2.5 border-b border-slate-100 pb-4 sm:pb-5">
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                {formatINR(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <>
                  <span className="text-base sm:text-lg text-slate-400 line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                  <span className="rounded bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                    {product.discountPercent}%
                  </span>
                </>
              )}
            </div>
          </div>

          <ProductDetailActions product={product} />

          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-900">
            <CalendarClock className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Estimated delivery within 7 days</strong> (by {estimatedBy})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs sm:text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-slate-400" />
              <span>Secure payments</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-slate-400" />
              <span>Order tracking</span>
            </span>
            <a
              href={getWhatsAppSupportUrl(
                `Hi Grabio, I have a question about "${product.name}".`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-emerald-700"
            >
              <WhatsAppIcon className="h-4 w-4 shrink-0" />
              <span>WhatsApp support</span>
            </a>
          </div>

          <div className="border-t border-slate-100 pt-4 sm:pt-5">
            <h2 className="text-base font-semibold text-slate-900">
              Product Details
            </h2>
            <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description}
            </div>
          </div>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="border-t border-slate-200 pt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="aspect-square animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        }
      >
        <RelatedProducts currentProductId={product._id} />
      </Suspense>
    </div>
  );
}
