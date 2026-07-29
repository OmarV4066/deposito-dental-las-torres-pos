"use client";

import { LogOut } from "lucide-react";
import type { AuthUser } from "@/components/auth/AuthGuard";
import UserAvatar from "@/components/ui/UserAvatar";

export default function Header({ user }: { user: AuthUser }) {
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-5 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-cyan-700">
            Deposito Dental Las Torres
          </p>
          <p className="text-lg font-bold text-slate-950">Operacion local</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-2 sm:px-3">
          <UserAvatar name={user.name} imageUrl={user.imageUrl} size="sm" />
          <div className="hidden text-right sm:block">
            <p className="max-w-48 truncate text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            title="Cerrar sesion"
            className="ml-1 grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
