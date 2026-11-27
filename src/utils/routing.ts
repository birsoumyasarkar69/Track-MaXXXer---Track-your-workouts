export type AppRoute = 'landing' | 'app';

export const HASH_LANDING = '#/';
export const HASH_APP = '#/app';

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

export function getPrimaryCtaLabel(isSignedIn: boolean, variant: 'nav' | 'hero'): string {
  if (isSignedIn) {
    return 'Continue tracking';
  }
  return variant === 'nav' ? 'Start tracking' : 'Start tracking your workouts';
}
