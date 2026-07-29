import type { AuthenticatedUser } from "@/lib/session";

export type AppPermission =
  | "dashboard:read"
  | "users:manage"
  | "inventory:manage"
  | "sales:create"
  | "sales:read_all"
  | "sales:read_own"
  | "quotations:create"
  | "reports:export";

const rolePermissions: Record<AuthenticatedUser["role"], AppPermission[]> = {
  ADMIN: [
    "dashboard:read",
    "users:manage",
    "inventory:manage",
    "sales:create",
    "sales:read_all",
    "sales:read_own",
    "quotations:create",
    "reports:export",
  ],
  SELLER: ["sales:create", "sales:read_own", "quotations:create"],
};

export function hasPermission(
  user: Pick<AuthenticatedUser, "role">,
  permission: AppPermission
) {
  return rolePermissions[user.role]?.includes(permission) ?? false;
}
