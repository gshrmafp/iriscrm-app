// Role labels and role facts shared across the app. The server decides what
// each person can do (permission keys); these are only for labels and for
// sensible defaults while permissions are still loading.

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Regional Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_EXECUTIVE: 'Sales Executive',
  AUDITOR: 'Auditor',
  HR_ADMIN: 'HR Admin',
  SITE_TEAM: 'Site Team',
  COORDINATOR: 'Coordinator',
  ACCOUNTS: 'Accounts',
};

export const roleLabel = (role?: string | null, fallback = '—') => (role ? ROLE_LABELS[role] ?? role : fallback);

// Roles with no Sales access by default: HR, site team, coordinators, accounts.
const NO_SALES_ROLES = new Set(['HR_ADMIN', 'SITE_TEAM', 'COORDINATOR', 'ACCOUNTS']);

/** Whether to show Sales before (or without) the permission list. Unknown role → hide. */
export const isSalesRole = (role?: string | null) => !!role && !NO_SALES_ROLES.has(role);
