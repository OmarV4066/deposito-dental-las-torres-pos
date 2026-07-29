"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eraser,
  FileText,
  Minus,
  PackageSearch,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatCurrency, roundMoney } from "@/lib/format";
import { fuzzyScore } from "@/lib/search";

type Product = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string | null;
  unit: string;
  salePrice: number;
  stock: number;
  isActive: boolean;
};

type QuoteItem = { product: Product; quantity: number };

export default function CotizacionesPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [query, setQuery] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loadProducts = async () => {
      const res = await fetch("/api/products?includeOutOfStock=true", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      setLoading(false);
      if (res.ok) setProducts(data.products);
      else setError(data?.error || "No se pudieron cargar los productos.");
    };
    loadProducts();
  }, []);

  const matches = useMemo(
    () =>
      products
        .filter((product) => product.isActive)
        .map((product) => ({
          product,
          score: query ? fuzzyScore(query, [product.name, product.sku, product.barcode, product.category]) : 1,
        }))
        .filter(({ score }) => !query || score > 0)
        .sort((a, b) => (query && a.score !== b.score ? b.score - a.score : a.product.name.localeCompare(b.product.name)))
        .map(({ product }) => product),
    [products, query]
  );
  const suggestions = matches.slice(0, query ? 8 : 12);
  const total = useMemo(
    () => roundMoney(items.reduce((sum, item) => sum + item.product.salePrice * item.quantity, 0)),
    [items]
  );

  const addProduct = (product: Product) => {
    if (product.salePrice <= 0) {
      setError(`${product.name} esta en inventario, pero falta asignarle precio de venta.`);
      setQuery(product.name);
      return;
    }
    setItems((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        return current.map((item) => item.product.id === product.id ? { ...item, quantity: Math.min(9999, item.quantity + 1) } : item);
      }
      return [...current, { product, quantity: 1 }];
    });
    setQuery("");
    setError("");
    searchRef.current?.focus();
  };

  const updateQuantity = (productId: string, quantity: number) => {
    const safeQuantity = Math.min(9999, Math.max(1, Number.isFinite(quantity) ? quantity : 1));
    setItems((current) => current.map((item) => item.product.id === productId ? { ...item, quantity: safeQuantity } : item));
  };

  const clearQuote = () => {
    setItems([]);
    setCustomerName("");
    setNotes("");
    setQuery("");
    setError("");
    searchRef.current?.focus();
  };

  const downloadPdf = async () => {
    if (items.length === 0) {
      setError("Agrega al menos un producto para generar la cotizacion.");
      return;
    }

    setDownloading(true);
    setError("");
    const res = await fetch("/api/quotations/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        notes,
        items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setDownloading(false);
      setError(data?.error || "No se pudo generar la cotizacion.");
      return;
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const disposition = res.headers.get("Content-Disposition") || "";
    const filename = disposition.match(/filename="([^"]+)"/)?.[1] || "cotizacion-las-torres.pdf";
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    setDownloading(false);
  };

  return (
    <AppShell>
      <PageTitle
        eyebrow="Atencion al cliente"
        title="Cotizacion"
        description="Arma una propuesta con precios actuales. No registra una venta ni modifica las existencias."
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className="space-y-5">
          <div className="admin-card rounded-lg p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_230px]">
              <label>
                <span className="text-sm font-bold text-slate-700">Buscar producto</span>
                <span className="relative mt-2 block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && suggestions[0]) addProduct(suggestions[0]);
                    }}
                    className="h-14 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-4 text-base font-semibold outline-none transition focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                    placeholder="Nombre, SKU o codigo de barras"
                    autoFocus
                  />
                </span>
              </label>
              <div className="rounded-lg bg-slate-950 p-4 text-white">
                <p className="text-xs font-bold uppercase text-cyan-200">Total cotizado</p>
                <p className="mt-2 text-2xl font-black">{formatCurrency(total)}</p>
                <p className="mt-1 text-sm text-slate-300">{items.length} productos</p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 md:grid-cols-2 2xl:grid-cols-4">
              {suggestions.map((product) => (
                <button
                  key={product.id}
                  onClick={() => addProduct(product)}
                  className={`rounded-lg border p-3 text-left transition ${product.salePrice <= 0 || product.stock <= 0 ? "border-amber-200 bg-amber-50 hover:border-amber-300" : "border-slate-200 bg-white hover:border-cyan-300 hover:bg-cyan-50"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 min-h-10 font-bold leading-5">{product.name}</p>
                    <StatusBadge tone={product.salePrice <= 0 ? "slate" : product.stock > 0 ? "green" : "amber"}>
                      {product.salePrice <= 0 ? "Sin precio" : product.stock > 0 ? product.stock : "Agotado"}
                    </StatusBadge>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{product.sku} · {product.category || product.unit}</p>
                  <p className={`mt-2 text-lg font-black ${product.salePrice > 0 ? "text-cyan-800" : "text-amber-800"}`}>
                    {product.salePrice > 0 ? formatCurrency(product.salePrice) : "Precio pendiente"}
                  </p>
                </button>
              ))}
            </div>

            {!loading && suggestions.length === 0 && (
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No encontre productos con esa busqueda.
              </div>
            )}
            {loading && <p className="mt-4 text-sm font-semibold text-slate-500">Cargando catalogo...</p>}
          </div>

          <div className="admin-card rounded-lg p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-black">Productos seleccionados</h2>
                <p className="text-sm text-slate-500">La cantidad puede superar el stock; el PDF indicara si requiere surtido.</p>
              </div>
              <PackageSearch className="h-5 w-5 text-cyan-700" />
            </div>

            <div className="mt-4 space-y-3">
              {items.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Selecciona productos del catalogo para comenzar.</p>
              )}
              {items.map((item) => (
                <div key={item.product.id} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold">{item.product.name}</p>
                      <StatusBadge tone={item.product.stock >= item.quantity ? "green" : "amber"}>
                        {item.product.stock >= item.quantity ? "Disponible" : "Requiere surtido"}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{item.product.sku} · {formatCurrency(item.product.salePrice)} por {item.product.unit.toLowerCase()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button title="Reducir cantidad" onClick={() => updateQuantity(item.product.id, item.quantity - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300"><Minus className="h-4 w-4" /></button>
                    <input type="number" min="1" max="9999" value={item.quantity} onChange={(event) => updateQuantity(item.product.id, Number(event.target.value))} className="h-9 w-20 rounded-lg border border-slate-300 text-center text-sm font-bold" />
                    <button title="Aumentar cantidad" onClick={() => updateQuantity(item.product.id, item.quantity + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300"><Plus className="h-4 w-4" /></button>
                  </div>
                  <div className="flex items-center justify-between gap-3 md:justify-end">
                    <p className="min-w-28 text-right font-black">{formatCurrency(item.product.salePrice * item.quantity)}</p>
                    <button title="Quitar producto" onClick={() => setItems((current) => current.filter((row) => row.product.id !== item.product.id))} className="grid h-9 w-9 place-items-center rounded-lg text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="admin-card self-start rounded-lg p-5 xl:sticky xl:top-24">
          <h2 className="flex items-center gap-2 text-lg font-black"><FileText className="h-5 w-5 text-cyan-700" />Datos de cotizacion</h2>
          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-bold text-slate-700">Cliente <span className="font-normal text-slate-400">(opcional)</span></span>
              <input value={customerName} maxLength={120} onChange={(event) => setCustomerName(event.target.value)} placeholder="Nombre o razon social" className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-bold text-slate-700">Notas <span className="font-normal text-slate-400">(opcional)</span></span>
              <textarea value={notes} maxLength={500} onChange={(event) => setNotes(event.target.value)} placeholder="Condiciones, entrega o comentario para el cliente" className="min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" />
            </label>
          </div>

          <div className="mt-5 rounded-lg bg-slate-50 p-4">
            <div className="flex justify-between text-sm"><span>Productos distintos</span><strong>{items.length}</strong></div>
            <div className="mt-2 flex justify-between text-sm"><span>Unidades</span><strong>{items.reduce((sum, item) => sum + item.quantity, 0)}</strong></div>
            <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 text-2xl font-black"><span>Total</span><span>{formatCurrency(total)}</span></div>
            <p className="mt-2 text-xs text-slate-500">Precios en MXN. Vigencia predeterminada de 7 dias.</p>
          </div>

          {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

          <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
            <button title="Limpiar cotizacion" onClick={clearQuote} className="grid h-12 w-12 place-items-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"><Eraser className="h-5 w-5" /></button>
            <button disabled={downloading || items.length === 0} onClick={downloadPdf} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-bold text-white hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-400">
              <Download className="h-4 w-4" />
              {downloading ? "Generando PDF..." : "Descargar cotizacion"}
            </button>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
