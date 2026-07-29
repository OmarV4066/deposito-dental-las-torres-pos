"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Download,
  Eraser,
  PackagePlus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import RoleGate from "@/components/auth/RoleGate";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatCurrency } from "@/lib/format";
import { fuzzyScore } from "@/lib/search";

type Product = {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  barcode: string | null;
  category: string | null;
  unit: string;
  salePrice: number;
  costPrice: number | null;
  stock: number;
  minStock: number;
  isActive: boolean;
};

const emptyForm = {
  name: "",
  description: "",
  sku: "",
  barcode: "",
  category: "",
  unit: "Pieza",
  salePrice: "",
  costPrice: "",
  stock: "0",
  minStock: "0",
  isActive: true,
};

function productToForm(product: Product) {
  return {
    name: product.name,
    description: product.description || "",
    sku: product.sku,
    barcode: product.barcode || "",
    category: product.category || "",
    unit: product.unit,
    salePrice: String(product.salePrice),
    costPrice: product.costPrice == null ? "" : String(product.costPrice),
    stock: String(product.stock),
    minStock: String(product.minStock),
    isActive: product.isActive,
  };
}

export default function InventarioPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === editingId) || null,
    [editingId, products]
  );

  const categories = useMemo(
    () =>
      Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort() as string[],
    [products]
  );

  const visibleProducts = useMemo(() => {
    return products
      .map((product) => ({
        product,
        score: q
          ? fuzzyScore(q, [product.name, product.sku, product.barcode, product.category])
          : 1,
      }))
      .filter(({ product, score }) => {
        if (q && score <= 0) return false;
        if (category && product.category !== category) return false;
        if (status === "active" && !product.isActive) return false;
        if (status === "inactive" && product.isActive) return false;
        if (lowOnly && product.stock > product.minStock) return false;
        return true;
      })
      .sort((a, b) => {
        if (q && a.score !== b.score) return b.score - a.score;
        return a.product.name.localeCompare(b.product.name);
      })
      .map(({ product }) => product);
  }, [category, lowOnly, products, q, status]);

  const loadProducts = async () => {
    setLoading(true);
    const res = await fetch("/api/products", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (res.ok) setProducts(data.products);
    else setError(data?.error || "No se pudo cargar inventario.");
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setError("");
  };

  const edit = (product: Product) => {
    setEditingId(product.id);
    setForm(productToForm(product));
    setMessage("");
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const payload = {
      ...form,
      description: form.description || null,
      barcode: form.barcode || null,
      category: form.category || null,
      salePrice: Number(form.salePrice),
      costPrice: form.costPrice === "" ? null : Number(form.costPrice),
      stock: Number(form.stock),
      minStock: Number(form.minStock),
    };

    const res = await fetch(editingId ? `/api/products/${editingId}` : "/api/products", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error || "No se pudo guardar el producto.");
      return;
    }

    setMessage(editingId ? "Producto actualizado." : "Producto creado.");
    await loadProducts();
    if (!editingId && data.product?.id) {
      setEditingId(data.product.id);
      setForm(productToForm(data.product));
    }
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error || "No se pudo eliminar el producto.");
      return;
    }

    setMessage(data?.message || "Producto eliminado.");
    reset();
    await loadProducts();
  };

  return (
    <AppShell>
      {(user) => (
        <RoleGate user={user} allowed={["ADMIN"]}>
          <PageTitle
            eyebrow="Inventario"
            title="Productos"
            description="Selecciona un producto para editarlo o crea uno nuevo desde el panel de captura."
            action={
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={reset}
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <PackagePlus className="h-4 w-4" />
                  Nuevo producto
                </button>
                <button
                  onClick={() => {
                    window.location.href = "/api/products/export";
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Exportar PDF
                </button>
              </div>
            }
          />

          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(360px,0.8fr)_minmax(620px,1.2fr)]">
            <section className="admin-card min-w-0 rounded-lg p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold">Lista de productos</h2>
                  <p className="text-sm text-slate-500">{visibleProducts.length} visibles de {products.length}</p>
                </div>
                <Archive className="h-5 w-5 text-cyan-700" />
              </div>

              <div className="mt-4 space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                    placeholder="Escribe nombre, SKU, codigo o categoria"
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                  />
                </div>

                <div className="grid min-w-0 gap-2 sm:grid-cols-3">
                  <select className="h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="">Categoria</option>
                    {categories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                  <select className="h-10 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="">Estado</option>
                    <option value="active">Activos</option>
                    <option value="inactive">Inactivos</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setLowOnly((current) => !current)}
                    className={`h-10 rounded-lg border px-3 text-sm font-semibold ${
                      lowOnly
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Stock bajo
                  </button>
                </div>
              </div>

              <div className="mt-4 max-h-[calc(100vh-330px)] min-h-[360px] space-y-2 overflow-y-auto pr-1">
                {loading && <p className="rounded-lg bg-slate-50 p-4 text-sm font-semibold text-slate-500">Cargando inventario...</p>}
                {!loading && visibleProducts.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                    No encontre productos con esos filtros.
                  </p>
                )}
                {visibleProducts.map((product) => {
                  const active = product.id === editingId;
                  return (
                    <button
                      key={product.id}
                      onClick={() => edit(product)}
                      className={`min-w-0 w-full rounded-lg border p-4 text-left transition ${
                        active
                          ? "border-cyan-400 bg-cyan-50 shadow-sm"
                          : "border-slate-200 bg-white hover:border-cyan-200 hover:bg-cyan-50/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-950">{product.name}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {product.sku} · {product.category || "Sin categoria"}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <StatusBadge tone={product.isActive ? "green" : "red"}>
                            {product.isActive ? "Activo" : "Inactivo"}
                          </StatusBadge>
                          {product.salePrice <= 0 && <StatusBadge tone="amber">Precio pendiente</StatusBadge>}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span className={`font-bold ${product.salePrice > 0 ? "text-cyan-800" : "text-amber-800"}`}>
                          {product.salePrice > 0 ? formatCurrency(product.salePrice) : "Sin precio"}
                        </span>
                        <span className={product.stock <= product.minStock ? "font-bold text-amber-700" : "font-semibold text-slate-700"}>
                          Stock {product.stock}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <form onSubmit={submit} className="admin-card min-w-0 rounded-lg p-5">
              <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-cyan-700">
                    {editingId ? "Edicion de producto" : "Alta de producto"}
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">
                    {editingId ? form.name || "Producto seleccionado" : "Nuevo producto"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {editingId
                      ? "Actualiza precios, stock, estado o datos comerciales."
                      : "Completa lo esencial primero; descripcion y codigo de barras pueden ir despues."}
                  </p>
                </div>
                {selectedProduct && (
                  <div className="rounded-lg bg-slate-50 px-4 py-3 text-right">
                    <p className="text-xs uppercase text-slate-500">Valor stock</p>
                    <p className="text-lg font-black">{formatCurrency(selectedProduct.stock * selectedProduct.salePrice)}</p>
                  </div>
                )}
              </div>

              <div className="mt-5 grid gap-5">
                <section>
                  <h3 className="mb-3 text-sm font-bold uppercase text-slate-500">Identificacion</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block md:col-span-2">
                      <span className="mb-1 block text-sm font-semibold">Nombre del producto</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">SKU interno</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Codigo de barras</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.barcode} onChange={(event) => setForm({ ...form, barcode: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Categoria</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Unidad</span>
                      <select className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })}>
                        {["Pieza", "Caja", "Paquete", "Frasco", "Bolsa", "Unidad"].map((unit) => <option key={unit}>{unit}</option>)}
                      </select>
                    </label>
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-bold uppercase text-slate-500">Operacion</h3>
                  <div className="grid gap-3 md:grid-cols-4">
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Precio venta</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="number" step="0.01" value={form.salePrice} onChange={(event) => setForm({ ...form, salePrice: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Costo</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="number" step="0.01" value={form.costPrice} onChange={(event) => setForm({ ...form, costPrice: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Stock actual</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Stock minimo</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="number" value={form.minStock} onChange={(event) => setForm({ ...form, minStock: event.target.value })} />
                    </label>
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-bold uppercase text-slate-500">Descripcion y estado</h3>
                  <textarea className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Notas internas, presentacion, marca o uso del producto" />
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">
                      <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
                      Producto activo para venta
                    </label>
                    {Number(form.stock || 0) <= Number(form.minStock || 0) && (
                      <StatusBadge tone="amber">Stock bajo</StatusBadge>
                    )}
                  </div>
                </section>
              </div>

              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
              {message && <p className="mt-4 rounded-lg bg-cyan-50 p-3 text-sm font-medium text-cyan-700">{message}</p>}

              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                <button className="inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800">
                  <Save className="h-4 w-4" />
                  {editingId ? "Actualizar producto" : "Guardar producto"}
                </button>
                <button type="button" onClick={reset} className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50">
                  <Eraser className="h-4 w-4" />
                  Limpiar
                </button>
                {editingId && (
                  <button type="button" onClick={() => remove(editingId)} className="ml-auto inline-flex h-11 items-center gap-2 rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                    Eliminar
                  </button>
                )}
              </div>
            </form>
          </div>
        </RoleGate>
      )}
    </AppShell>
  );
}
