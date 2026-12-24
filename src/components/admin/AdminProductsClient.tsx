"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Archive,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/utils/format";
import type { CategoryDTO, ProductDTO, ProductImage } from "@/types";

interface AdminProductsClientProps {
  initialProducts: ProductDTO[];
  categories: CategoryDTO[];
}

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  shortDescription: string;
  description: string;
  price: string;
  originalPrice: string;
  categoryId: string;
  isPublished: boolean;
  isFeatured: boolean;
  tags: string;
  images: ProductImage[];
}

function emptyForm(defaultCategoryId: string): ProductFormState {
  return {
    name: "",
    sku: "",
    shortDescription: "",
    description: "",
    price: "",
    originalPrice: "",
    categoryId: defaultCategoryId,
    isPublished: true,
    isFeatured: false,
    tags: "",
    images: [],
  };
}

async function compressImageForUpload(file: File): Promise<File> {
  const MAX_DIMENSION = 1400;
  const TARGET_BYTES = 1.2 * 1024 * 1024;

  // Skip canvas re-encode if already small (< 500 KB)
  if (file.size <= 500 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
          const scale = MAX_DIMENSION / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        const toBlob = (mime: string, quality: number) =>
          new Promise<Blob | null>((res) =>
            canvas.toBlob((blob) => res(blob), mime, quality)
          );

        let blob = await toBlob("image/webp", 0.85);
        if (!blob || blob.type !== "image/webp") {
          blob = await toBlob("image/jpeg", 0.85);
        }
        if (blob && blob.size > TARGET_BYTES) {
          const retry = await toBlob(blob.type, 0.7);
          if (retry) blob = retry;
        }

        if (!blob || blob.size >= file.size) {
          resolve(file);
          return;
        }

        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        const baseName = file.name.replace(/\.[^.]+$/, "") || "product";
        resolve(new File([blob], `${baseName}.${ext}`, { type: blob.type }));
      } catch {
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function AdminProductsClient({
  initialProducts,
  categories,
}: AdminProductsClientProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(() =>
    emptyForm(categories[0]?._id || "")
  );
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function openCreateModal() {
    setForm(emptyForm(categories[0]?._id || ""));
    setError("");
    setModalOpen(true);
  }

  function openEditModal(product: ProductDTO) {
    const catId =
      typeof product.category === "object" && product.category !== null
        ? product.category._id
        : String(product.category);
    setForm({
      id: product._id,
      name: product.name,
      sku: product.sku,
      shortDescription: product.shortDescription || "",
      description: product.description,
      price: String(product.price),
      originalPrice: product.originalPrice ? String(product.originalPrice) : "",
      categoryId: catId,
      isPublished: product.isPublished,
      isFeatured: product.isFeatured,
      tags: product.tags.join(", "),
      images: product.images,
    });
    setError("");
    setModalOpen(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError("");

    try {
      const compressedFiles = await Promise.all(
        Array.from(files).map((f) => compressImageForUpload(f))
      );

      const uploadedImages: Array<{ url: string; alt: string }> = [];
      // Upload one compressed file per request to stay well under serverless body limits
      for (const file of compressedFiles) {
        const fd = new FormData();
        fd.append("files", file);

        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as {
          images?: Array<{ url: string; alt: string }>;
          error?: string;
        };
        if (!res.ok || !data.images) {
          setError(data.error || "Image upload failed");
          break;
        }
        uploadedImages.push(...data.images);
      }

      if (uploadedImages.length > 0) {
        setForm((prev) => {
          const nextImages = [
            ...prev.images,
            ...uploadedImages.map((img, i) => ({
              url: img.url,
              alt: img.alt || prev.name || "Product image",
              isPrimary: prev.images.length === 0 && i === 0,
            })),
          ];
          return { ...prev, images: nextImages };
        });
      }
    } catch {
      setError("Failed to upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addImageUrl() {
    const url = imageUrlInput.trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      images: [
        ...prev.images,
        {
          url,
          alt: prev.name || "Product image",
          isPrimary: prev.images.length === 0,
        },
      ],
    }));
    setImageUrlInput("");
  }

  function removeImage(idx: number) {
    setForm((prev) => {
      const next = prev.images.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, images: next };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (form.images.length === 0) {
      setError("Please upload or add at least one product image.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
      ...(form.id ? {} : { stock: 9999 }),
      categoryId: form.categoryId,
      isPublished: form.isPublished,
      isActive: true,
      isFeatured: form.isFeatured,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      images: form.images,
    };

    try {
      const url = form.id
        ? `/api/admin/products/${form.id}`
        : "/api/admin/products";
      const method = form.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: ProductDTO; error?: string };
      if (!res.ok || !data.product) {
        setError(data.error || "Failed to save product");
        setSaving(false);
        return;
      }

      if (form.id) {
        setProducts((prev) =>
          prev.map((p) => (p._id === form.id ? data.product! : p))
        );
      } else {
        setProducts((prev) => [data.product!, ...prev]);
      }

      setModalOpen(false);
      router.refresh();
    } catch {
      setError("Network error while saving product");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(product: ProductDTO) {
    const res = await fetch(`/api/admin/products/${product._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !product.isPublished }),
    });
    if (res.ok) {
      const data = (await res.json()) as { product: ProductDTO };
      setProducts((prev) =>
        prev.map((p) => (p._id === product._id ? data.product : p))
      );
      router.refresh();
    }
  }

  async function handleArchiveOrDelete(product: ProductDTO, hard: boolean) {
    const msg = hard
      ? `Delete "${product.name}"? (If it has existing orders, it will be archived safely instead.)`
      : `Archive "${product.name}"? It will be hidden from the storefront.`;
    if (!window.confirm(msg)) return;

    const res = await fetch(
      `/api/admin/products/${product._id}${hard ? "?hard=true" : ""}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      router.refresh();
    }
  }

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by product name or SKU..."
          className="w-full sm:max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
        />

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((product) => {
              const img =
                product.images.find((i) => i.isPrimary)?.url ||
                product.images[0]?.url ||
                "/images/placeholder-product.svg";
              return (
                <tr key={product._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        <Image
                          src={img}
                          alt={product.name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate max-w-[220px]">
                          {product.name}
                        </p>
                        {product.isFeatured && (
                          <span className="text-[11px] font-semibold text-amber-600">
                            Featured
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {product.sku}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {formatINR(product.price)}
                    </p>
                    {product.originalPrice && product.originalPrice > product.price && (
                      <p className="text-xs text-slate-400 line-through">
                        {formatINR(product.originalPrice)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => togglePublish(product)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        product.isPublished
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {product.isPublished ? (
                        <>
                          <Eye className="h-3 w-3" /> Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Draft
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                        title="Edit product"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveOrDelete(product, false)}
                        className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                        title="Archive product"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveOrDelete(product, true)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        title="Delete product"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500">
                  No products found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="my-8 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {form.id ? "Edit Product" : "Add New Product"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sku: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.price}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, price: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.originalPrice}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        originalPrice: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        categoryId: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Summary
                </label>
                <input
                  type="text"
                  value={form.shortDescription}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      shortDescription: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Product Images * (Upload JPEG/PNG/WebP or add HTTPS/local URL)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                    {uploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>Upload Images</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex flex-1 items-center gap-1.5 min-w-[200px]">
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="https://... or /images/..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={addImageUrl}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-100"
                    >
                      Add URL
                    </button>
                  </div>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-2">
                    {form.images.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white"
                      >
                        <Image
                          src={img.url}
                          alt={img.alt}
                          fill
                          unoptimized={img.url.startsWith("/api/media/")}
                          sizes="100px"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-1 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isPublished: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded text-emerald-600"
                  />
                  <span>Publish on storefront</span>
                </label>

                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isFeatured: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded text-emerald-600"
                  />
                  <span>Featured product</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>{form.id ? "Save Changes" : "Create Product"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
