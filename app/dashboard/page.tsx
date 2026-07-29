"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import RoleGate from "@/components/auth/RoleGate";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatCurrency, formatDateTime } from "@/lib/format";

type DashboardData = {
  metrics: {
    todayTotal: number;
    weekTotal: number;
    monthTotal: number;
    totalSold: number;
    salesCount: number;
    inventoryCount: number;
    inventoryValue: number;
  };
  salesByDay: { day: string; total: number }[];
  topProducts: { name: string; quantity: number; total: number }[];
  lowStock: { id: string; name: string; sku: string; stock: number; minStock: number }[];
  latestSales: { id: string; folio: string; total: number; createdAt: string; seller: { name: string } }[];
  sellerActivity: { seller: string; sales: number; total: number }[];
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) setError(body?.error || "No se pudo cargar el dashboard.");
      else setData(body);
    };
    load();
  }, []);

  return (
    <AppShell>
      {(user) => (
        <RoleGate user={user} allowed={["ADMIN"]}>
          <PageTitle
            eyebrow="Dashboard"
            title="Resumen administrativo"
            description="Ventas, inventario y actividad calculados desde la base de datos local."
          />

          {error && <div className="admin-card mb-5 rounded-lg p-4 text-red-700">{error}</div>}
          {!data ? (
            <div className="admin-card rounded-lg p-6 text-sm font-semibold text-slate-600">
              Cargando metricas...
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Ventas del dia", data.metrics.todayTotal],
                  ["Ventas semana", data.metrics.weekTotal],
                  ["Ventas mes", data.metrics.monthTotal],
                  ["Total vendido", data.metrics.totalSold],
                ].map(([label, value]) => (
                  <div key={label} className="admin-card rounded-lg p-5">
                    <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
                    <p className="mt-3 text-2xl font-bold text-slate-950">
                      {formatCurrency(Number(value))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.6fr)]">
                <section className="admin-card rounded-lg p-5">
                  <h2 className="text-lg font-bold">Ventas por dia</h2>
                  <div className="mt-4 h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.salesByDay}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="day" />
                        <YAxis />
                        <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                        <Bar dataKey="total" fill="#0e7490" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className="admin-card rounded-lg p-5">
                  <h2 className="text-lg font-bold">Inventario</h2>
                  <div className="mt-5 space-y-4">
                    <div>
                      <p className="text-xs uppercase text-slate-500">Unidades</p>
                      <p className="text-2xl font-bold">{data.metrics.inventoryCount}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase text-slate-500">Valor estimado</p>
                      <p className="text-2xl font-bold">
                        {formatCurrency(data.metrics.inventoryValue)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase text-slate-500">Ventas registradas</p>
                      <p className="text-2xl font-bold">{data.metrics.salesCount}</p>
                    </div>
                  </div>
                </section>
              </div>

              <div className="grid gap-6 xl:grid-cols-3">
                <section className="admin-card rounded-lg p-5">
                  <h2 className="text-lg font-bold">Productos mas vendidos</h2>
                  <div className="mt-4 space-y-3">
                    {data.topProducts.length === 0 && <p className="text-sm text-slate-500">Sin ventas registradas.</p>}
                    {data.topProducts.map((product) => (
                      <div key={product.name} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-semibold">{product.name}</p>
                          <p className="text-sm text-slate-500">{product.quantity} piezas</p>
                        </div>
                        <p className="font-semibold text-cyan-700">{formatCurrency(product.total)}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="admin-card rounded-lg p-5">
                  <h2 className="text-lg font-bold">Stock bajo</h2>
                  <div className="mt-4 space-y-3">
                    {data.lowStock.length === 0 && <p className="text-sm text-slate-500">Sin alertas de stock.</p>}
                    {data.lowStock.map((product) => (
                      <div key={product.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-semibold">{product.name}</p>
                          <p className="text-xs text-slate-500">{product.sku}</p>
                        </div>
                        <StatusBadge tone="amber">{product.stock}/{product.minStock}</StatusBadge>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="admin-card rounded-lg p-5">
                  <h2 className="text-lg font-bold">Actividad por vendedor</h2>
                  <div className="mt-4 space-y-3">
                    {data.sellerActivity.map((seller) => (
                      <div key={seller.seller} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-semibold">{seller.seller}</p>
                          <p className="text-sm text-slate-500">{seller.sales} ventas</p>
                        </div>
                        <p className="font-semibold">{formatCurrency(seller.total)}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <section className="admin-card rounded-lg p-5">
                <h2 className="text-lg font-bold">Ultimas ventas</h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-3">Folio</th>
                        <th>Fecha</th>
                        <th>Vendedor</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.latestSales.map((sale) => (
                        <tr key={sale.id} className="border-t border-slate-100">
                          <td className="py-3 font-semibold">{sale.folio}</td>
                          <td>{formatDateTime(sale.createdAt)}</td>
                          <td>{sale.seller.name}</td>
                          <td className="text-right font-semibold">{formatCurrency(sale.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </RoleGate>
      )}
    </AppShell>
  );
}
