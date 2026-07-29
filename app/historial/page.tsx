"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  PackageCheck,
  ReceiptText,
  Search,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/format";

type Sale = {
  id: string;
  folio: string;
  total: number;
  amountPaid: number;
  change: number;
  status: "COMPLETED" | "CANCELLED";
  createdAt: string;
  seller: { id: string; name: string; email: string };
  items: {
    id: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
};

type Seller = { id: string; name: string };
type PeriodMode = "all" | "month" | "year" | "range";

type HistoryResponse = {
  sales: Sale[];
  sellers: Seller[];
  summary: { salesCount: number; productsSold: number; totalSold: number };
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
};

const now = new Date();
const initialMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

function lastDayOfMonth(value: string) {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return "";
  const day = new Date(year, month, 0).getDate();
  return `${value}-${String(day).padStart(2, "0")}`;
}

export default function HistorialPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [selected, setSelected] = useState<Sale | null>(null);
  const [folio, setFolio] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [periodMode, setPeriodMode] = useState<PeriodMode>("all");
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(String(now.getFullYear()));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState({ salesCount: 0, productsSold: 0, totalSold: 0 });
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const buildParams = useCallback(
    (includePage = true) => {
      const params = new URLSearchParams();
      if (folio.trim()) params.set("folio", folio.trim());
      if (sellerId) params.set("sellerId", sellerId);

      if (periodMode === "month" && month) {
        params.set("from", `${month}-01`);
        params.set("to", lastDayOfMonth(month));
      }
      if (periodMode === "year" && /^\d{4}$/.test(year)) {
        params.set("from", `${year}-01-01`);
        params.set("to", `${year}-12-31`);
      }
      if (periodMode === "range") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      if (includePage) params.set("page", String(page));
      return params;
    },
    [folio, from, month, page, periodMode, sellerId, to, year]
  );

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await fetch(`/api/sales?${buildParams().toString()}`, { cache: "no-store" });
    const data = (await res.json().catch(() => null)) as HistoryResponse | { error?: string } | null;
    setLoading(false);

    if (!res.ok || !data || !("sales" in data)) {
      setError(data && "error" in data ? data.error || "No se pudo cargar el historial." : "No se pudo cargar el historial.");
      return;
    }

    setSales(data.sales);
    setSellers(data.sellers);
    setSummary(data.summary);
    setPagination(data.pagination);
    setSelected((current) => data.sales.find((sale) => sale.id === current?.id) || data.sales[0] || null);
  }, [buildParams]);

  useEffect(() => {
    const timer = window.setTimeout(loadSales, folio ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [folio, loadSales]);

  const changeFilter = (change: () => void) => {
    setPage(1);
    change();
  };

  const clearFilters = () => {
    setFolio("");
    setSellerId("");
    setPeriodMode("all");
    setMonth(initialMonth);
    setYear(String(now.getFullYear()));
    setFrom("");
    setTo("");
    setPage(1);
  };

  const exportHref = `/api/sales/export?${buildParams(false).toString()}`;
  const pageOptions = useMemo(() => {
    const total = pagination.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
    const values = new Set([1, total, page - 1, page, page + 1]);
    return Array.from(values).filter((value) => value > 0 && value <= total).sort((a, b) => a - b);
  }, [page, pagination.totalPages]);

  return (
    <AppShell>
      {(user) => (
        <>
          <PageTitle
            eyebrow="Ventas"
            title="Historico de ventas"
            description="Consulta todo lo vendido, filtra por periodo y descarga el detalle completo para trabajar en Excel."
            action={
              <a
                href={exportHref}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                Descargar historico
              </a>
            }
          />

          <section className="admin-card mb-5 rounded-lg p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase text-slate-500">Ventas encontradas</p>
                  <ReceiptText className="h-5 w-5 text-cyan-700" />
                </div>
                <p className="mt-2 text-2xl font-black">{summary.salesCount}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase text-slate-500">Unidades vendidas</p>
                  <PackageCheck className="h-5 w-5 text-emerald-700" />
                </div>
                <p className="mt-2 text-2xl font-black">{summary.productsSold}</p>
              </div>
              <div className="rounded-lg bg-slate-950 p-4 text-white">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase text-cyan-200">Total vendido</p>
                  <CircleDollarSign className="h-5 w-5 text-cyan-300" />
                </div>
                <p className="mt-2 text-2xl font-black">{formatCurrency(summary.totalSold)}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 xl:grid-cols-[minmax(240px,1fr)_auto_minmax(210px,0.7fr)]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                  placeholder="Buscar folio mientras escribes"
                  value={folio}
                  onChange={(event) => changeFilter(() => setFolio(event.target.value))}
                />
              </label>

              <div className="flex min-w-max gap-1 rounded-lg bg-slate-100 p-1">
                {([
                  ["all", "Todo"],
                  ["month", "Mes"],
                  ["year", "Año"],
                  ["range", "Rango"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => changeFilter(() => setPeriodMode(value))}
                    className={`h-9 rounded-md px-3 text-sm font-bold transition ${
                      periodMode === value ? "bg-white text-cyan-800 shadow-sm" : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {user.role === "ADMIN" ? (
                <select
                  className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={sellerId}
                  onChange={(event) => changeFilter(() => setSellerId(event.target.value))}
                >
                  <option value="">Todos los vendedores</option>
                  {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.name}</option>)}
                </select>
              ) : (
                <div className="flex h-11 items-center rounded-lg border border-cyan-200 bg-cyan-50 px-3 text-sm font-semibold text-cyan-800">
                  Mostrando únicamente tus ventas
                </div>
              )}
            </div>

            {periodMode !== "all" && (
              <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-3">
                <CalendarDays className="mb-2.5 h-5 w-5 text-cyan-700" />
                {periodMode === "month" && (
                  <label>
                    <span className="mb-1 block text-xs font-bold text-slate-500">Mes</span>
                    <input type="month" value={month} onChange={(event) => changeFilter(() => setMonth(event.target.value))} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
                  </label>
                )}
                {periodMode === "year" && (
                  <label>
                    <span className="mb-1 block text-xs font-bold text-slate-500">Año</span>
                    <input type="number" min="2000" max="2100" value={year} onChange={(event) => changeFilter(() => setYear(event.target.value))} className="h-10 w-32 rounded-lg border border-slate-300 px-3 text-sm" />
                  </label>
                )}
                {periodMode === "range" && (
                  <>
                    <label>
                      <span className="mb-1 block text-xs font-bold text-slate-500">Desde</span>
                      <input type="date" value={from} max={to || undefined} onChange={(event) => changeFilter(() => setFrom(event.target.value))} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
                    </label>
                    <label>
                      <span className="mb-1 block text-xs font-bold text-slate-500">Hasta</span>
                      <input type="date" value={to} min={from || undefined} onChange={(event) => changeFilter(() => setTo(event.target.value))} className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
                    </label>
                  </>
                )}
                <button onClick={clearFilters} className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  Limpiar filtros
                </button>
              </div>
            )}
          </section>

          {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
            <section className="admin-card min-w-0 rounded-lg p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-black">Ventas registradas</h2>
                  <p className="text-sm text-slate-500">50 ventas por página, ordenadas de la más reciente a la más antigua.</p>
                </div>
                {loading && <span className="text-xs font-bold text-cyan-700">Actualizando...</span>}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-3">Folio</th>
                      <th>Fecha</th>
                      <th>Vendedor</th>
                      <th>Estado</th>
                      <th className="text-right">Artículos</th>
                      <th className="pr-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className={loading ? "opacity-60" : ""}>
                    {sales.map((sale) => (
                      <tr
                        key={sale.id}
                        className={`cursor-pointer border-b border-slate-100 transition hover:bg-cyan-50/60 ${selected?.id === sale.id ? "bg-cyan-50" : ""}`}
                        onClick={() => setSelected(sale)}
                      >
                        <td className="px-3 py-3 font-bold text-cyan-800">{sale.folio}</td>
                        <td>{formatDateTime(sale.createdAt)}</td>
                        <td>{sale.seller.name}</td>
                        <td><StatusBadge tone={sale.status === "COMPLETED" ? "green" : "red"}>{sale.status === "COMPLETED" ? "Completada" : "Cancelada"}</StatusBadge></td>
                        <td className="text-right">{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                        <td className="pr-3 text-right font-black">{formatCurrency(sale.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loading && sales.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-500">No hay ventas que coincidan con estos filtros.</p>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  Página <strong className="text-slate-800">{pagination.page}</strong> de <strong className="text-slate-800">{pagination.totalPages}</strong>
                </p>
                <div className="flex items-center gap-1">
                  <button title="Página anterior" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300 disabled:opacity-40">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {pageOptions.map((value, index) => (
                    <span key={value} className="contents">
                      {index > 0 && value - pageOptions[index - 1] > 1 && <span className="px-1 text-slate-400">...</span>}
                      <button onClick={() => setPage(value)} className={`h-9 min-w-9 rounded-lg px-2 text-sm font-bold ${page === value ? "bg-cyan-700 text-white" : "border border-slate-300 bg-white text-slate-700"}`}>
                        {value}
                      </button>
                    </span>
                  ))}
                  <button title="Página siguiente" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-300 disabled:opacity-40">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            <aside className="admin-card self-start rounded-lg p-5 xl:sticky xl:top-24">
              <h2 className="text-lg font-black">Detalle de venta</h2>
              {!selected ? (
                <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">Selecciona una venta.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-xs font-bold uppercase text-cyan-700">Folio</p>
                    <p className="text-xl font-black">{selected.folio}</p>
                    <p className="mt-1 text-sm text-slate-500">{formatDateTime(selected.createdAt)}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase text-slate-500">Vendedor</p>
                    <p className="font-bold">{selected.seller.name}</p>
                    <p className="text-xs text-slate-500">{selected.seller.email}</p>
                  </div>
                  <div className="max-h-[42vh] space-y-3 overflow-y-auto pr-1">
                    {selected.items.map((item) => (
                      <div key={item.id} className="border-b border-slate-100 pb-3">
                        <div className="flex justify-between gap-3">
                          <p className="font-bold">{item.productName}</p>
                          <p className="font-black">{formatCurrency(item.subtotal)}</p>
                        </div>
                        <p className="text-sm text-slate-500">{item.quantity} x {formatCurrency(item.unitPrice)}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 rounded-lg bg-cyan-50 p-4 text-cyan-950">
                    <div className="flex justify-between text-sm"><span>Total</span><strong>{formatCurrency(selected.total)}</strong></div>
                    <div className="flex justify-between text-sm"><span>Pago recibido</span><strong>{formatCurrency(selected.amountPaid)}</strong></div>
                    <div className="flex justify-between text-lg"><span>Cambio</span><strong>{formatCurrency(selected.change)}</strong></div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
