import { apiClient } from './client';
import { API_BASE_URL } from '@/app/config/env';

/** Company-wide brand theme, managed by an admin on the web (Admin → Branding & Theme). */
export interface Branding {
  preset: string | null;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
  version: number;
  updatedAt: string;
  /** Relative to the API base, e.g. `/branding/logo?v=12`; null when no logo is uploaded. */
  logoPath: string | null;
  tokens: { light: Record<string, string>; dark: Record<string, string> };
  chart: { light: string[]; dark: string[] } | null;
}

export const brandingApi = {
  /** Public endpoint — works before login too. */
  get: () => apiClient.get<Branding>('/branding'),
};

export function brandingLogoUri(branding?: Branding | null): string | null {
  return branding?.logoPath ? `${API_BASE_URL}${branding.logoPath}` : null;
}
