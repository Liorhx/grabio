import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck, Truck } from "lucide-react";
import { getPublishedProductBySlug } from "@/lib/services/catalog";
import { formatINR } from "@/lib/utils/format";
import { ProductGallery } from "@/components/store/ProductGallery";
import { ProductDetailActions } from "@/components/store/ProductDetailActions";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <nav className="mb-6 flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          <span>Products</span>
        </Link>
        <span>/</span>
        <span className="truncate text-slate-800">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <ProductGallery images={product.images} productName={product.name} />

        <div className="space-y-6">
          <div className="space-y-3 border-b border-slate-100 pb-5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900">
                {formatINR(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <>
                  <span className="text-lg text-slate-400 line-through">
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

          <div className="flex flex-wrap items-center gap-6 pt-1 text-xs sm:text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-4 w-4 text-slate-400" />
              <span>Cash on Delivery</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-slate-400" />
              <span>Free delivery</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-slate-400" />
              <span>Order tracking</span>
            </span>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-base font-semibold text-slate-900">
              Product Details
            </h2>
            <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
