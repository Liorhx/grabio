import Link from "next/link";
import { queryPublishedProducts } from "@/lib/services/catalog";
import { ProductCard } from "@/components/store/ProductCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const catalog = await queryPublishedProducts({
    sort: "featured",
    page: 1,
    limit: 24,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Products
        </h1>
      </div>

      {catalog.products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-800">
            No products published yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Add and publish products in the{" "}
            <Link href="/admin/products" className="text-rose-600 underline">
              Admin Dashboard
            </Link>{" "}
            to display them here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
