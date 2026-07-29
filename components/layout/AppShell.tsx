"use client";

import { ReactNode } from "react";
import AuthGuard from "@/components/auth/AuthGuard";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";

type AppShellProps = {
  children: ReactNode | ((user: import("@/components/auth/AuthGuard").AuthUser) => ReactNode);
};

export default function AppShell({ children }: AppShellProps) {
  return (
    <AuthGuard>
      {(user) => (
        <div className="min-h-screen bg-slate-100 text-slate-950">
          <Sidebar user={user} />
          <div className="flex min-h-screen min-w-0 flex-col lg:ml-72">
            <Header user={user} />
            <main className="min-w-0 flex-1 px-4 py-5 pb-24 sm:px-5 lg:p-8">
              {typeof children === "function" ? children(user) : children}
            </main>
          </div>
        </div>
      )}
    </AuthGuard>
  );
}
