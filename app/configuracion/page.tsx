"use client";

import { FormEvent, useState } from "react";
import { Database, FileText, Save, ShieldCheck, UserRound } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import AvatarCropper from "@/components/ui/AvatarCropper";
import UserAvatar from "@/components/ui/UserAvatar";
import type { AuthUser } from "@/components/auth/AuthGuard";

function ProfileSettings({ user }: { user: AuthUser }) {
  const [form, setForm] = useState({
    name: user.name,
    email: user.email,
    password: "",
    imageUrl: user.imageUrl || "",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const payload: Record<string, unknown> = {
      name: form.name,
      email: form.email,
      imageUrl: form.imageUrl || null,
    };
    if (form.password.trim()) payload.password = form.password;

    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    setSaving(false);

    if (!res.ok) {
      setError(data?.error || "No se pudo actualizar el perfil.");
      return;
    }

    setForm((current) => ({ ...current, password: "" }));
    setMessage("Perfil actualizado. Refresca la pagina para ver todos los cambios.");
  };

  return (
    <form onSubmit={submit} className="admin-card rounded-lg p-5">
      <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 md:flex-row md:items-start">
        <UserAvatar name={form.name} imageUrl={form.imageUrl} size="lg" className="border-4 border-white shadow-lg" />

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase text-cyan-700">Mi usuario</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight">{form.name}</h2>
          <p className="mt-1 text-sm text-slate-500">
            Ajusta tu informacion de acceso, foto y contrasena.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge tone={user.role === "ADMIN" ? "cyan" : "slate"}>
              {user.role === "ADMIN" ? "Administrador" : "Vendedor"}
            </StatusBadge>
            <StatusBadge tone={user.isActive ? "green" : "red"}>
              {user.isActive ? "Activo" : "Inactivo"}
            </StatusBadge>
          </div>
        </div>

        <AvatarCropper
          endpoint="/api/profile/avatar"
          name={form.name || "usuario"}
          buttonLabel="Cambiar foto"
          onUploaded={(imageUrl) => {
            setForm((current) => ({ ...current, imageUrl }));
            window.dispatchEvent(new Event("auth:refresh"));
            setMessage("Foto actualizada y aplicada en tu perfil.");
          }}
        />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Nombre</span>
          <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Correo</span>
          <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1 block text-sm font-semibold">Nueva contrasena</span>
          <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Dejala vacia si no quieres cambiarla" />
        </label>
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-cyan-50 p-3 text-sm font-medium text-cyan-700">{message}</p>}

      <div className="mt-5 border-t border-slate-200 pt-5">
        <button disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800 disabled:bg-slate-400">
          <Save className="h-4 w-4" />
          {saving ? "Guardando..." : "Guardar ajustes"}
        </button>
      </div>
    </form>
  );
}

export default function ConfiguracionPage() {
  return (
    <AppShell>
      {(user) => (
        <>
          <PageTitle
            eyebrow="Ajustes"
            title="Perfil y configuracion"
            description="Tu usuario vive aqui. Los parametros del sistema se muestran aparte para administradores."
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <ProfileSettings user={user} />

            <aside className="space-y-4">
              <div className="admin-card rounded-lg p-5">
                <h2 className="flex items-center gap-2 font-black">
                  <ShieldCheck className="h-5 w-5 text-cyan-700" />
                  Permisos
                </h2>
                <p className="mt-3 text-sm text-slate-600">
                  {user.role === "ADMIN"
                    ? "Tienes acceso completo a dashboard, inventario, usuarios, ventas e historial."
                    : "Tu acceso esta enfocado en ventas e historial propio."}
                </p>
              </div>

              {user.role === "ADMIN" && (
                <div className="admin-card rounded-lg p-5">
                  <h2 className="font-black">Sistema local</h2>
                  <dl className="mt-4 space-y-4">
                    <div className="flex gap-3">
                      <Database className="mt-0.5 h-5 w-5 text-cyan-700" />
                      <div>
                        <dt className="text-xs font-bold uppercase text-slate-500">Base de datos</dt>
                        <dd className="font-semibold">SQLite local + Prisma</dd>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <UserRound className="mt-0.5 h-5 w-5 text-cyan-700" />
                      <div>
                        <dt className="text-xs font-bold uppercase text-slate-500">Roles</dt>
                        <dd className="font-semibold">ADMIN / SELLER</dd>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <FileText className="mt-0.5 h-5 w-5 text-cyan-700" />
                      <div>
                        <dt className="text-xs font-bold uppercase text-slate-500">Reportes</dt>
                        <dd className="font-semibold">PDF de inventario con logo</dd>
                      </div>
                    </div>
                  </dl>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
