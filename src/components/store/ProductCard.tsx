import Image from "next/image";
import Link from "next/link";
import { formatINR } from "@/lib/utils/format";
import { AddToCartButton } from "@/components/store/AddToCartButton";
import type { ProductDTO } from "@/types";

export function ProductCard({ product }: { product: ProductDTO }) {
  const primaryImage =
    product.images.find((img) => img.isPrimary) ||
    product.images[0] || {
      url: "/images/placeholder-product.svg",
      alt: product.name,
    };

  const inStock = product.stock > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-square w-full overflow-hidden bg-slate-100"
      >
        <Image
          src={primaryImage.url}
          alt={primaryImage.alt || product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          loading="lazy"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {product.discountPercent > 0 && (
          <span className="absolute right-2.5 top-2.5 rounded-md bg-orange-600 px-2 py-0.5 text-xs font-semibold text-white">
            {product.discountPercent}% off
          </span>
        )}
        {!inStock && (
          <span className="absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-xs font-semibold text-white">
            Out of Stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 text-sm font-medium text-slate-900 hover:text-rose-600"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-slate-900">
              {formatINR(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-slate-400 line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>

          <div className="mt-3">
            <AddToCartButton productId={product._id} disabled={!inStock} />
          </div>
        </div>
      </div>
    </article>
  );
}
