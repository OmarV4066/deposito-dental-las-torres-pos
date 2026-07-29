"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  FileText,
  History,
  LogOut,
  Settings,
  ShoppingCart,
  Users,
} from "lucide-react";
import type { AuthUser } from "@/components/auth/AuthGuard";
import UserAvatar from "@/components/ui/UserAvatar";

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AuthUser["role"][];
};

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: BarChart3, roles: ["ADMIN"] },
  { label: "Ventas", href: "/ventas", icon: ShoppingCart },
  { label: "Cotizacion", href: "/cotizaciones", icon: FileText },
  { label: "Historial", href: "/historial", icon: History },
  { label: "Inventario", href: "/inventario", icon: Boxes, roles: ["ADMIN"] },
  { label: "Usuarios", href: "/usuarios", icon: Users, roles: ["ADMIN"] },
  { label: "Ajustes", href: "/configuracion", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function handleNavClick(href: string) {
  if (href === "/ventas") {
    window.dispatchEvent(new Event("ventas:reset"));
  }
}

export default function Sidebar({ user }: { user: AuthUser }) {
  const pathname = usePathname();
  const visibleItems = navItems.filter((item) => !item.roles || item.roles.includes(user.role));

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 overflow-hidden border-t border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur lg:hidden">
        <div className="flex max-w-full gap-2 overflow-x-auto">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => handleNavClick(item.href)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-cyan-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col bg-slate-950 text-white lg:flex">
        <div className="border-b border-slate-800 px-6 py-5">
          <div className="relative h-20 w-full overflow-hidden rounded-lg bg-white p-2">
            <Image
              src="/logo-las-torres.png"
              alt="Deposito Dental Las Torres"
              fill
              sizes="240px"
              className="object-contain p-1"
              priority
            />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase text-cyan-300">
            Punto de venta local
          </p>
          <h1 className="mt-1 text-xl font-bold">Las Torres POS</h1>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-6">
          <div className="space-y-2">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => handleNavClick(item.href)}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                    active
                      ? "bg-cyan-700 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-slate-800 px-6 py-5">
          <div className="rounded-lg bg-slate-900 px-4 py-4">
            <div className="flex items-center gap-3">
              <UserAvatar name={user.name} imageUrl={user.imageUrl} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="mt-1 text-xs text-cyan-200">{user.role === "ADMIN" ? "Administrador" : "Vendedor"}</p>
              </div>
            </div>
            <button
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                window.location.href = "/login";
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-50"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesion
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
