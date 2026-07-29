"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  LockKeyhole,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

function getRedirectTarget(fallback = "/dashboard") {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  const next = params.get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next === "/login") {
    return fallback;
  }
  return next;
}

const featureCards: Array<{ title: string; body: string; Icon: LucideIcon }> = [
  { title: "Ventas", body: "Carrito, pago y cambio", Icon: ShoppingBag },
  { title: "Control", body: "Stock y productos activos", Icon: ShieldCheck },
  { title: "Acceso", body: "Funciones según tus permisos", Icon: LockKeyhole },
];

const LOGIN_MESSAGES = {
  missing: "Escribe tu correo o nombre de usuario y tu contraseña.",
  invalid: "No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.",
  inactive:
    "Tu cuenta está desactivada. Solicita ayuda a la persona administradora.",
  unavailable:
    "No fue posible conectarse con el sistema. Verifica que esté encendido e inténtalo de nuevo.",
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    let mounted = true;
    const checkSession = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (res.ok && mounted) {
          router.replace(
            data.user.role === "SELLER" ? "/ventas" : getRedirectTarget()
          );
          return;
        }
      } catch {
        // Login remains available when no session exists.
      } finally {
        if (mounted) setCheckingSession(false);
      }
    };

    checkSession();
    return () => {
      mounted = false;
    };
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");

    if (!identifier.trim() || !password) {
      setErrorMessage(LOGIN_MESSAGES.missing);
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          res.status === 403
            ? LOGIN_MESSAGES.inactive
            : res.status === 401 || res.status === 400
              ? LOGIN_MESSAGES.invalid
              : data?.error || LOGIN_MESSAGES.unavailable
        );
        return;
      }

      router.replace(
        data.user?.role === "SELLER" ? "/ventas" : getRedirectTarget()
      );
      router.refresh();
    } catch {
      setErrorMessage(LOGIN_MESSAGES.unavailable);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#eef8f8] text-slate-950">
      <div className="grid min-h-screen grid-cols-1 xl:grid-cols-[minmax(620px,1fr)_520px]">
        <section className="relative hidden overflow-hidden xl:block">
          <div className="absolute inset-0 bg-[linear-gradient(145deg,#eaffff_0%,#ffffff_42%,#dff4f4_100%)]" />
          <div className="absolute left-12 top-12 h-48 w-48 rounded-full border border-cyan-200/80" />
          <div className="absolute bottom-16 right-20 h-72 w-72 rounded-full border border-slate-200" />

          <div className="relative flex min-h-screen flex-col justify-between p-12">
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
                <Image
                  src="/logo-las-torres.png"
                  alt="Deposito Dental Las Torres"
                  fill
                  sizes="288px"
                  className="object-contain p-1"
                  priority
                />
              </div>
              <div className="rounded-lg border border-cyan-100 bg-white/80 px-4 py-3 shadow-sm">
                <p className="text-xs font-bold uppercase text-cyan-700">POS local</p>
                <p className="text-sm font-semibold text-slate-700">Inventario y ventas</p>
              </div>
            </div>

            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-4 py-2 text-sm font-semibold text-cyan-800 shadow-sm">
                <Sparkles className="h-4 w-4" />
                Operacion diaria sin servicios externos obligatorios
              </div>
              <h1 className="mt-6 text-6xl font-black leading-[0.96] tracking-tight text-slate-950">
                Deposito Dental Las Torres
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
                Punto de venta rapido para mostrador, control de existencias y
                administracion local del negocio en una sola herramienta.
              </p>
            </div>

            <div className="grid max-w-4xl grid-cols-3 gap-4">
              {featureCards.map(({ title, body, Icon }) => (
                <div key={title} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                  <Icon className="h-5 w-5 text-cyan-700" />
                  <p className="mt-4 font-bold">{title}</p>
                  <p className="mt-1 text-sm text-slate-500">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex min-h-screen items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-7 flex justify-center xl:hidden">
              <div className="relative h-24 w-72 overflow-hidden rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
                <Image
                  src="/logo-las-torres.png"
                  alt="Deposito Dental Las Torres"
                  fill
                  sizes="288px"
                  className="object-contain p-1"
                  priority
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xl shadow-cyan-900/10 sm:p-8">
              <p className="text-xs font-bold uppercase text-cyan-700">Acceso al sistema</p>
              <h2 className="mt-2 text-3xl font-black tracking-tight">Iniciar sesion</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Entra con tu usuario autorizado para abrir el punto de venta o el panel administrativo.
              </p>

              <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Correo o usuario</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      autoComplete="username"
                      disabled={checkingSession || submitting}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm font-medium outline-none transition focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                      placeholder="admin@lastorres.local"
                    />
                  </span>
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Contrasena</span>
                  <span className="relative block">
                    <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type="password"
                      autoComplete="current-password"
                      disabled={checkingSession || submitting}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm font-medium outline-none transition focus:border-cyan-700 focus:ring-4 focus:ring-cyan-100"
                      placeholder="Tu contrasena"
                    />
                  </span>
                </label>

                {errorMessage && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={checkingSession || submitting}
                  className="h-12 w-full rounded-lg bg-slate-950 px-5 text-sm font-bold text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {checkingSession
                    ? "Preparando acceso..."
                    : submitting
                      ? "Ingresando..."
                      : "Entrar al sistema"}
                </button>
              </form>

              <div className="mt-6 rounded-lg bg-cyan-50 px-4 py-3 text-xs font-medium text-cyan-900">
                Los vendedores entran directo a ventas. Los administradores ven dashboard, inventario y usuarios.
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
