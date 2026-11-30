export type AppRoute = 'landing' | 'app';
export type StoredSessionMode = 'signed_in' | 'guest';

export const HASH_LANDING = '#/';
export const HASH_APP = '#/app';
export const SESSION_MODE_STORAGE_KEY = 'trackmaxxxer_session_mode';

const EXPLICIT_LANDING_HASHES = new Set(['#/', '#showcase', '#benefits', '#faq']);

export function isExplicitLandingHash(hash: string): boolean {
  const normalized = hash.trim().toLowerCase();
  if (EXPLICIT_LANDING_HASHES.has(normalized)) {
    return true;
  }
  return normalized.startsWith('#/?');
}

export function parseRouteFromLocation(hash: string, search: string): AppRoute {
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') {
    return 'app';
  }
  const normalized = hash.trim().toLowerCase();
  if (normalized === '#/app' || normalized.startsWith('#/app/') || normalized.startsWith('#/app?')) {
    return 'app';
  }
  return 'landing';
}

export function resolveInitialRoute(options: {
  hash: string;
  search: string;
  sessionMode: StoredSessionMode | null;
}): { route: AppRoute; restoreGuest: boolean } {
  const params = new URLSearchParams(options.search);
  if (params.get('autostart') === '1') {
    return { route: 'app', restoreGuest: options.sessionMode !== 'signed_in' };
  }

  const parsed = parseRouteFromLocation(options.hash, options.search);
  if (parsed === 'app') {
    return { route: 'app', restoreGuest: options.sessionMode === 'guest' };
  }

  if (isExplicitLandingHash(options.hash)) {
    return { route: 'landing', restoreGuest: false };
  }

  if (options.sessionMode === 'guest') {
    return { route: 'app', restoreGuest: true };
  }

  if (options.sessionMode === 'signed_in') {
    return { route: 'app', restoreGuest: false };
  }

  return { route: 'landing', restoreGuest: false };
}

export function readStoredSessionMode(): StoredSessionMode | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_MODE_STORAGE_KEY);
    return raw === 'signed_in' || raw === 'guest' ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredSessionMode(mode: StoredSessionMode | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (mode === null) {
      window.localStorage.removeItem(SESSION_MODE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function getPrimaryCtaLabel(isSignedIn: boolean, variant: 'nav' | 'hero'): string {
  if (isSignedIn) {
    return 'Continue tracking';
  }
  return variant === 'nav' ? 'Start tracking' : 'Start tracking your workouts';
}
