import Image from "next/image";
import Link from "next/link";
import { formatINR } from "@/lib/utils/format";
import { AddToCartButton } from "@/components/store/AddToCartButton";
import type { ProductDTO } from "@/types";

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductDTO;
  priority?: boolean;
}) {
  const primaryImage =
    product.images.find((img) => img.isPrimary) ||
    product.images[0] || {
      url: "/images/placeholder-product.svg",
      alt: product.name,
    };

  const inStock = product.stock > 0;

  return (
    <article className="group min-w-0 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-white"
      >
        <Image
          src={primaryImage.url}
          alt={primaryImage.alt || product.name}
          fill
          priority={priority}
          quality={75}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
          loading={priority ? "eager" : "lazy"}
          className="object-contain p-1.5 sm:p-2 transition-transform duration-300 group-hover:scale-105"
        />
        {product.discountPercent > 0 && (
          <span className="absolute right-1.5 top-1.5 sm:right-2.5 sm:top-2.5 rounded-md bg-orange-600 px-1.5 py-0.5 sm:px-2 text-[10px] sm:text-xs font-semibold text-white">
            {product.discountPercent}% off
          </span>
        )}
        {!inStock && (
          <span className="absolute left-1.5 top-1.5 sm:left-2.5 sm:top-2.5 rounded-md bg-slate-900/80 px-1.5 py-0.5 sm:px-2 text-[10px] sm:text-xs font-semibold text-white">
            Out of Stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-2.5 sm:p-3.5">
        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 text-xs sm:text-sm font-medium text-slate-900 hover:text-rose-600"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-2">
          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
            <span className="text-sm sm:text-base font-bold text-slate-900">
              {formatINR(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[11px] sm:text-xs text-slate-400 line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>

          <div className="mt-2.5 sm:mt-3">
            <AddToCartButton
              productId={product._id}
              disabled={!inStock}
              productMeta={{
                name: product.name,
                sku: product.sku,
                price: product.price,
              }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
