import { listAdminCategories } from "@/lib/services/admin";
import { AdminCategoriesClient } from "@/components/admin/AdminCategoriesClient";
import type { CategoryDTO } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const docs = await listAdminCategories();
  const categories: CategoryDTO[] = docs.map((c) => ({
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
          Category Management
        </h1>
        <p className="text-xs text-slate-500">
          Organize storefront product categories and display order
        </p>
      </div>
      <AdminCategoriesClient initialCategories={categories} />
    </div>
  );
}
