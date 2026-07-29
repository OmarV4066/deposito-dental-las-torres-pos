"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "SELLER";
  isActive: boolean;
  imageUrl: string | null;
};

type AuthGuardProps = {
  children: (user: AuthUser) => ReactNode;
};

function buildLoginUrl(pathname: string) {
  const next = pathname && pathname !== "/login" ? pathname : "/dashboard";
  return `/login?next=${encodeURIComponent(next)}`;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.user) {
          router.replace(buildLoginUrl(pathname));
          return;
        }

        if (mounted) setUser(data.user);
      } catch {
        router.replace(buildLoginUrl(pathname));
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadSession();
    window.addEventListener("auth:refresh", loadSession);

    return () => {
      mounted = false;
      window.removeEventListener("auth:refresh", loadSession);
    };
  }, [pathname, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-6 text-slate-700">
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-5 text-sm font-semibold shadow-sm">
          Validando sesion...
        </div>
      </div>
    );
  }

  return children(user);
}
