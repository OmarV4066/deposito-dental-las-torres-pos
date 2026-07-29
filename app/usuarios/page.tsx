"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Eraser, Save, Search, Trash2, UserPlus, Users } from "lucide-react";
import RoleGate from "@/components/auth/RoleGate";
import AppShell from "@/components/layout/AppShell";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import AvatarCropper from "@/components/ui/AvatarCropper";
import UserAvatar from "@/components/ui/UserAvatar";
import { formatDateTime } from "@/lib/format";
import { fuzzyScore } from "@/lib/search";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "SELLER";
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
};

const emptyForm = {
  name: "",
  email: "",
  password: "",
  role: "SELLER" as "ADMIN" | "SELLER",
  imageUrl: "",
  isActive: true,
};

export default function UsuariosPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const selectedUser = useMemo(
    () => users.find((user) => user.id === editingId) || null,
    [editingId, users]
  );

  const visibleUsers = useMemo(() => {
    return users
      .map((user) => ({
        user,
        score: q ? fuzzyScore(q, [user.name, user.email, user.role]) : 1,
      }))
      .filter(({ score }) => !q || score > 0)
      .sort((a, b) => {
        if (q && a.score !== b.score) return b.score - a.score;
        return a.user.name.localeCompare(b.user.name);
      })
      .map(({ user }) => user);
  }, [q, users]);

  const loadUsers = async () => {
    setLoading(true);
    const res = await fetch("/api/users", { cache: "no-store" });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (res.ok) setUsers(data.users);
    else setError(data?.error || "No se pudieron cargar usuarios.");
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setMessage("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const payload: Record<string, unknown> = { ...form, imageUrl: form.imageUrl || null };
    if (editingId && !form.password) delete payload.password;

    const res = await fetch(editingId ? `/api/users/${editingId}` : "/api/users", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);

    if (!res.ok) {
      setError(data?.error || "No se pudo guardar el usuario.");
      return;
    }

    setMessage(editingId ? "Usuario actualizado." : "Usuario creado.");
    await loadUsers();
    if (!editingId && data.user?.id) {
      setEditingId(data.user.id);
      setForm({
        name: data.user.name,
        email: data.user.email,
        password: "",
        role: data.user.role,
        imageUrl: data.user.imageUrl || "",
        isActive: data.user.isActive,
      });
    }
  };

  const edit = (user: UserRow) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      imageUrl: user.imageUrl || "",
      isActive: user.isActive,
    });
    setError("");
    setMessage("");
  };

  const remove = async (id: string) => {
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error || "No se pudo eliminar el usuario.");
      return;
    }

    setMessage(data?.message || "Usuario eliminado.");
    resetForm();
    await loadUsers();
  };

  return (
    <AppShell>
      {(authUser) => (
        <RoleGate user={authUser} allowed={["ADMIN"]}>
          <PageTitle
            eyebrow="Configuracion"
            title="Usuarios"
            description="Selecciona un usuario para editarlo o da de alta vendedores y administradores."
            action={
              <button
                onClick={resetForm}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <UserPlus className="h-4 w-4" />
                Nuevo usuario
              </button>
            }
          />

          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(360px,0.8fr)_minmax(620px,1.2fr)]">
            <section className="admin-card min-w-0 rounded-lg p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-black">Equipo</h2>
                  <p className="text-sm text-slate-500">{visibleUsers.length} usuarios visibles</p>
                </div>
                <Users className="h-5 w-5 text-cyan-700" />
              </div>

              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                  placeholder="Buscar por nombre, correo o rol"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                />
              </div>

              <div className="mt-4 min-w-0 max-h-[calc(100vh-280px)] min-h-[360px] space-y-2 overflow-y-auto pr-1">
                {loading && <p className="rounded-lg bg-slate-50 p-4 text-sm font-semibold text-slate-500">Cargando usuarios...</p>}
                {!loading && visibleUsers.length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                    No encontre usuarios con esa busqueda.
                  </p>
                )}
                {visibleUsers.map((user) => {
                  const active = user.id === editingId;
                  return (
                    <button
                      key={user.id}
                      onClick={() => edit(user)}
                      className={`flex min-w-0 w-full items-center gap-3 rounded-lg border p-3 text-left transition ${
                        active
                          ? "border-cyan-400 bg-cyan-50 shadow-sm"
                          : "border-slate-200 bg-white hover:border-cyan-200 hover:bg-cyan-50/60"
                      }`}
                    >
                      <UserAvatar name={user.name} imageUrl={user.imageUrl} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{user.name}</p>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatDateTime(user.createdAt)}</p>
                      </div>
                      <div className="shrink-0 space-y-2 text-right">
                        <StatusBadge tone={user.role === "ADMIN" ? "cyan" : "slate"}>
                          {user.role === "ADMIN" ? "Admin" : "Vendedor"}
                        </StatusBadge>
                        <StatusBadge tone={user.isActive ? "green" : "red"}>
                          {user.isActive ? "Activo" : "Inactivo"}
                        </StatusBadge>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <form onSubmit={submit} className="admin-card min-w-0 rounded-lg p-5">
              <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 lg:flex-row lg:items-start">
                <UserAvatar name={form.name || "Usuario"} imageUrl={form.imageUrl} size="lg" className="border-4 border-white shadow-lg" />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase text-cyan-700">
                    {editingId ? "Editar usuario" : "Alta de usuario"}
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">
                    {form.name || "Nuevo integrante"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {editingId
                      ? "Actualiza datos, rol, estado o fotografia del usuario."
                      : "Crea accesos para vendedores o administradores del sistema."}
                  </p>
                  {selectedUser && (
                    <p className="mt-2 text-xs font-semibold text-slate-500">
                      Creado el {formatDateTime(selectedUser.createdAt)}
                    </p>
                  )}
                </div>

                {editingId ? (
                  <AvatarCropper
                    endpoint="/api/users/avatar"
                    name={form.name || "usuario"}
                    buttonLabel="Subir foto"
                    userId={editingId}
                    onUploaded={(imageUrl) => {
                      setForm((current) => ({ ...current, imageUrl }));
                      setUsers((current) =>
                        current.map((user) =>
                          user.id === editingId ? { ...user, imageUrl } : user
                        )
                      );
                      if (editingId === authUser.id) {
                        window.dispatchEvent(new Event("auth:refresh"));
                      }
                      setMessage("Foto recortada, guardada y asociada al usuario.");
                    }}
                  />
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
                    Guarda el usuario para habilitar su foto.
                  </div>
                )}
              </div>

              <div className="mt-5 grid gap-5">
                <section>
                  <h3 className="mb-3 text-sm font-bold uppercase text-slate-500">Datos de acceso</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Nombre completo</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Correo</span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">
                        {editingId ? "Nueva contrasena opcional" : "Contrasena inicial"}
                      </span>
                      <input className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Rol</span>
                      <select className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as "ADMIN" | "SELLER" })}>
                        <option value="SELLER">Vendedor</option>
                        <option value="ADMIN">Administrador</option>
                      </select>
                    </label>
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-bold uppercase text-slate-500">Estado</h3>
                  <div className="flex flex-wrap gap-3">
                    <label className="flex h-11 items-center gap-2 self-end rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">
                      <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
                      Usuario activo
                    </label>
                    {form.imageUrl && (
                      <StatusBadge tone="cyan">Foto lista</StatusBadge>
                    )}
                  </div>
                </section>
              </div>

              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
              {message && <p className="mt-4 rounded-lg bg-cyan-50 p-3 text-sm font-medium text-cyan-700">{message}</p>}

              <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                <button className="inline-flex h-11 items-center gap-2 rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800">
                  <Save className="h-4 w-4" />
                  {editingId ? "Actualizar usuario" : "Crear usuario"}
                </button>
                <button type="button" onClick={resetForm} className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50">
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
