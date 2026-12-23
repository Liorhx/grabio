import { listAdminCategories, listAdminProducts } from "@/lib/services/admin";
import { AdminProductsClient } from "@/components/admin/AdminProductsClient";
import type { CategoryDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [productData, categoryDocs] = await Promise.all([
    listAdminProducts({ limit: 50 }),
    listAdminCategories(),
  ]);

  const categories: CategoryDTO[] = categoryDocs.map((c) => ({
    _id: String(c._id),
    name: c.name,
    slug: c.slug,
    description: c.description || "",
    image: c.image || "",
    isActive: c.isActive,
    sortOrder: c.sortOrder,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Product Management
        </h1>
        <p className="text-xs text-slate-500">
          Add, edit, publish/unpublish, archive, and manage multi-image inventory
        </p>
      </div>

      <AdminProductsClient
        initialProducts={productData.products}
        categories={categories}
      />
    </div>
  );
}
