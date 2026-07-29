"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { AuthUser } from "@/components/auth/AuthGuard";

type RoleGateProps = {
  user: AuthUser;
  allowed: AuthUser["role"][];
  children: ReactNode;
};

export default function RoleGate({ user, allowed, children }: RoleGateProps) {
  const router = useRouter();
  const permitted = allowed.includes(user.role);

  useEffect(() => {
    if (!permitted) router.replace(user.role === "SELLER" ? "/ventas" : "/dashboard");
  }, [permitted, router, user.role]);

  if (!permitted) {
    return (
      <div className="admin-card rounded-lg p-6 text-sm font-semibold text-slate-700">
        Redirigiendo a una seccion permitida...
      </div>
    );
  }

  return children;
}
