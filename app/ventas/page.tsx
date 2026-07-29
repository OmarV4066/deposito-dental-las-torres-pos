"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeDollarSign,
  CheckCircle2,
  ClipboardList,
  Minus,
  PackageSearch,
  Plus,
  Search,
  ShoppingCart,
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

type CartItem = {
  product: Product;
  quantity: number;
};

type SaleResult = {
  folio: string;
  total: number;
  amountPaid: number;
  change: number;
};

function createSaleRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) =>
    (
      Number(char) ^
      (Math.random() * 16) >>
        (Number(char) / 4)
    ).toString(16)
  );
}

export default function VentasPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [q, setQ] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [error, setError] = useState("");
  const [saleResult, setSaleResult] = useState<SaleResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);
  const saleRequestIdRef = useRef("");

  const getSaleRequestId = () => {
    if (!saleRequestIdRef.current) saleRequestIdRef.current = createSaleRequestId();
    return saleRequestIdRef.current;
  };

  const resetSaleRequestId = () => {
    saleRequestIdRef.current = createSaleRequestId();
  };

  const resetCurrentSale = useCallback((options: { keepSaleResult?: boolean } = {}) => {
    setCart([]);
    setQ("");
    setAmountPaid("");
    setError("");
    if (!options.keepSaleResult) setSaleResult(null);
    resetSaleRequestId();
  }, []);

  const total = useMemo(
    () => roundMoney(cart.reduce((sum, item) => sum + item.quantity * item.product.salePrice, 0)),
    [cart]
  );
  const paid = Number(amountPaid || 0);
  const change = roundMoney(paid - total);

  const filteredProducts = useMemo(() => {
    return products
      .map((product) => ({
        product,
        score: q ? fuzzyScore(q, [product.name, product.sku, product.barcode, product.category]) : 1,
      }))
      .filter(({ product, score }) => product.isActive && (!q || score > 0))
      .sort((a, b) => {
        if (q && a.score !== b.score) return b.score - a.score;
        return a.product.name.localeCompare(b.product.name);
      })
      .map(({ product }) => product);
  }, [products, q]);

  const availableProducts = useMemo(
    () => filteredProducts.filter((product) => product.stock > 0),
    [filteredProducts]
  );
  const outOfStockProducts = useMemo(
    () => filteredProducts.filter((product) => product.stock === 0),
    [filteredProducts]
  );
  const reorderProducts = useMemo(
    () =>
      products
        .filter((product) => product.isActive && product.stock <= 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [products]
  );

  const suggestions = filteredProducts.slice(0, 6);

  const loadProducts = async () => {
    setLoading(true);
    const res = await fetch("/api/products?includeOutOfStock=true", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (res.ok) setProducts(data.products);
    else setError(data?.error || "No se pudieron cargar productos.");
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    const resetFromNavigation = () => {
      if (cart.length > 0 && !saleResult) return;
      resetCurrentSale();
      searchRef.current?.focus();
    };

    window.addEventListener("ventas:reset", resetFromNavigation);
    return () => window.removeEventListener("ventas:reset", resetFromNavigation);
  }, [cart.length, resetCurrentSale, saleResult]);

  useEffect(() => {
    if (!saleResult) return;
    const timer = window.setTimeout(() => setSaleResult(null), 6000);
    return () => window.clearTimeout(timer);
  }, [saleResult]);

  const addToCart = (product: Product) => {
    setError("");
    setSaleResult(null);
    if (!product.isActive) {
      setError(`${product.name} esta inactivo y no puede venderse.`);
      return;
    }
    if (product.salePrice <= 0) {
      setError(`${product.name} esta en inventario, pero falta asignarle precio de venta.`);
      setQ(product.name);
      return;
    }
    if (product.stock <= 0) {
      setError(`${product.name} si se maneja, pero no hay existencias. Conviene encargar mas.`);
      setQ(product.name);
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          setError(`No hay mas stock disponible de ${product.name}.`);
          return current;
        }
        return current.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...current, { product, quantity: 1 }];
    });
    setQ("");
    searchRef.current?.focus();
  };

  const updateQuantity = (productId: string, quantity: number) => {
    setError("");
    setCart((current) =>
      current
        .map((item) => {
          if (item.product.id !== productId) return item;
          return { ...item, quantity: Math.min(Math.max(1, quantity), item.product.stock) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const confirmSale = async () => {
    if (submittingRef.current) return;
    setError("");
    setSaleResult(null);
    if (cart.length === 0) {
      setError("Agrega al menos un producto.");
      return;
    }
    if (paid < total) {
      setError("El pago recibido es menor al total.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: getSaleRequestId(),
          amountPaid: paid,
          items: cart.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.error || "No se pudo registrar la venta.");
        return;
      }

      const completedSale = data.sale;
      resetCurrentSale({ keepSaleResult: true });
      setSaleResult(completedSale);
      await loadProducts();
      searchRef.current?.focus();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <PageTitle
        eyebrow="Punto de venta"
        title="Ventas"
        description="Busqueda viva: escribe nombre, SKU o codigo y agrega productos al instante."
      />

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_430px]">
        <section className="min-w-0 space-y-5">
          <div className="admin-card min-w-0 rounded-lg p-4">
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <label className="text-sm font-bold text-slate-700">Buscar producto</label>
                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchRef}
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && suggestions[0]) addToCart(suggestions[0]);
                    }}
                    className="h-14 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-4 text-base font-semibold outline-none transition focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                    placeholder="Ej. resina, GUA-LAT-M, codigo de barras"
                    autoFocus
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-950 p-4 text-white">
                <p className="text-xs font-bold uppercase text-cyan-200">Venta actual</p>
                <p className="mt-2 text-3xl font-black">{formatCurrency(total)}</p>
                <p className="mt-1 text-sm text-slate-300">{cart.length} productos en carrito</p>
              </div>
            </div>

            <div className="mt-4 grid min-w-0 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {suggestions.map((product) => (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  className={`flex min-w-0 items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition ${
                    product.salePrice <= 0
                      ? "border-amber-200 bg-amber-50 hover:border-amber-300"
                      : product.stock > 0
                      ? "border-slate-200 bg-white hover:border-cyan-300 hover:bg-cyan-50"
                      : "border-amber-200 bg-amber-50 hover:border-amber-300"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">{product.name}</p>
                    <p className="text-xs text-slate-500">{product.sku} · {product.category || product.unit}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-black ${product.salePrice > 0 ? "text-cyan-800" : "text-amber-800"}`}>
                      {product.salePrice > 0 ? formatCurrency(product.salePrice) : "Sin precio"}
                    </p>
                    <p className={`text-xs font-semibold ${product.stock > 0 ? "text-slate-500" : "text-amber-700"}`}>
                      {product.salePrice <= 0 ? "Pendiente de captura" : product.stock > 0 ? `Stock ${product.stock}` : "Agotado"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="admin-card rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black">Catalogo rapido</h2>
                <p className="text-sm text-slate-500">
                  {loading ? "Cargando productos..." : `${availableProducts.length} con existencia · ${outOfStockProducts.length} agotados`}
                </p>
              </div>
              <PackageSearch className="h-5 w-5 text-cyan-700" />
            </div>

            {reorderProducts.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <ClipboardList className="mt-0.5 h-5 w-5 text-amber-700" />
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-amber-900">Por encargar</p>
                    <p className="mt-1 text-sm text-amber-800">
                      {reorderProducts.length} producto{reorderProducts.length === 1 ? "" : "s"} en cero existencias.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {reorderProducts.slice(0, 8).map((product) => (
                        <button
                          key={product.id}
                          onClick={() => setQ(product.name)}
                          className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                        >
                          {product.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        reorderProducts.map((product) => `${product.name} (${product.sku})`).join("\n")
                      );
                    }}
                    className="h-9 rounded-lg bg-amber-700 px-3 text-xs font-bold text-white hover:bg-amber-800"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {availableProducts.slice(0, 24).map((product) => (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  className="rounded-lg border border-slate-200 bg-white p-4 text-left transition hover:border-cyan-300 hover:bg-cyan-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-2 min-h-10 font-bold leading-5">{product.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{product.sku}</p>
                    </div>
                    <StatusBadge tone={product.salePrice <= 0 ? "slate" : product.stock <= 3 ? "amber" : "green"}>
                      {product.salePrice <= 0 ? "Sin precio" : product.stock}
                    </StatusBadge>
                  </div>
                  <p className={`mt-4 text-xl font-black ${product.salePrice > 0 ? "text-cyan-800" : "text-amber-800"}`}>
                    {product.salePrice > 0 ? formatCurrency(product.salePrice) : "Precio pendiente"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{product.category || product.unit}</p>
                </button>
              ))}
            </div>

            {outOfStockProducts.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-black uppercase text-amber-700">
                  Tambien lo manejamos, pero esta agotado
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                  {outOfStockProducts.slice(0, 16).map((product) => (
                    <button
                      key={product.id}
                      onClick={() => addToCart(product)}
                      className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-left transition hover:border-amber-300"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="line-clamp-2 min-h-10 font-bold leading-5 text-slate-950">{product.name}</p>
                          <p className="mt-1 text-xs text-amber-800">{product.sku}</p>
                        </div>
                        <StatusBadge tone="amber">Agotado</StatusBadge>
                      </div>
                      <p className={`mt-4 text-xl font-black ${product.salePrice > 0 ? "text-slate-700" : "text-amber-800"}`}>
                        {product.salePrice > 0 ? formatCurrency(product.salePrice) : "Precio pendiente"}
                      </p>
                      <p className="mt-1 text-xs text-amber-800">{product.category || product.unit}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="admin-card sticky top-24 self-start rounded-lg p-5">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <ShoppingCart className="h-5 w-5 text-cyan-700" />
            Carrito
          </h2>

          <div className="mt-5 max-h-[42vh] space-y-3 overflow-y-auto pr-1">
            {cart.length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                Empieza escribiendo en el buscador y elige una sugerencia.
              </div>
            )}
            {cart.map((item) => (
              <div key={item.product.id} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{item.product.name}</p>
                    <p className="text-xs text-slate-500">{formatCurrency(item.product.salePrice)} por {item.product.unit.toLowerCase()}</p>
                  </div>
                  <button
                    onClick={() => setCart((current) => current.filter((row) => row.product.id !== item.product.id))}
                    className="grid h-9 w-9 place-items-center rounded-lg text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300">
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      value={item.quantity}
                      onChange={(event) => updateQuantity(item.product.id, Number(event.target.value || 1))}
                      className="h-9 w-16 rounded-lg border border-slate-300 text-center text-sm font-bold"
                      type="number"
                    />
                    <button onClick={() => updateQuantity(item.product.id, item.quantity + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="font-black">{formatCurrency(item.quantity * item.product.salePrice)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
            <div className="rounded-lg bg-slate-50 p-4">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span className="font-bold">{formatCurrency(total)}</span>
              </div>
              <div className="mt-2 flex justify-between text-2xl font-black">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-bold text-slate-700">Pago recibido</span>
              <span className="relative block">
                <BadgeDollarSign className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  value={amountPaid}
                  onChange={(event) => setAmountPaid(event.target.value)}
                  className="h-13 w-full rounded-lg border border-slate-300 pl-11 pr-3 text-xl font-black outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                  type="number"
                  step="0.01"
                  min="0"
                />
              </span>
            </label>

            <div className={`rounded-lg p-4 ${change >= 0 ? "bg-cyan-50 text-cyan-900" : "bg-red-50 text-red-700"}`}>
              <p className="text-xs font-bold uppercase">Cambio</p>
              <p className="text-3xl font-black">{formatCurrency(Math.max(change, 0))}</p>
              {paid > 0 && paid < total && <p className="mt-1 text-sm font-semibold">Pago insuficiente.</p>}
            </div>
          </div>

          {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
          {saleResult && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <p className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Venta registrada: {saleResult.folio}
              </p>
              <p>Total {formatCurrency(saleResult.total)} · Cambio {formatCurrency(saleResult.change)}</p>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                resetCurrentSale();
                searchRef.current?.focus();
              }}
              className="h-12 rounded-lg border border-slate-300 px-4 text-sm font-bold hover:bg-slate-50"
            >
              Limpiar
            </button>
            <button
              disabled={submitting || cart.length === 0 || paid < total}
              onClick={confirmSale}
              className="h-12 rounded-lg bg-cyan-700 px-4 text-sm font-bold text-white hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {submitting ? "Registrando..." : "Confirmar"}
            </button>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
