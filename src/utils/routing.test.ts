import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPrimaryCtaLabel,
  HASH_APP,
  HASH_LANDING,
  isExplicitLandingHash,
  parseRouteFromLocation,
  resolveInitialRoute,
} from './routing';

test('parseRouteFromLocation defaults to landing page', () => {
  assert.equal(parseRouteFromLocation('', ''), 'landing');
  assert.equal(parseRouteFromLocation('#', ''), 'landing');
  assert.equal(parseRouteFromLocation(HASH_LANDING, ''), 'landing');
  assert.equal(parseRouteFromLocation('#showcase', ''), 'landing');
});

test('parseRouteFromLocation routes #/app or autostart=1 to app view', () => {
  assert.equal(parseRouteFromLocation(HASH_APP, ''), 'app');
  assert.equal(parseRouteFromLocation('#/app/', ''), 'app');
  assert.equal(parseRouteFromLocation('', '?autostart=1'), 'app');
});

test('isExplicitLandingHash identifies explicit landing and anchor hashes', () => {
  assert.equal(isExplicitLandingHash(''), false);
  assert.equal(isExplicitLandingHash('#'), false);
  assert.equal(isExplicitLandingHash('#/'), true);
  assert.equal(isExplicitLandingHash('#showcase'), true);
  assert.equal(isExplicitLandingHash('#benefits'), true);
  assert.equal(isExplicitLandingHash('#faq'), true);
});

test('resolveInitialRoute starts first-time and signed-out visitors on landing', () => {
  assert.deepEqual(
    resolveInitialRoute({ hash: '', search: '', sessionMode: null }),
    { route: 'landing', restoreGuest: false }
  );
  assert.deepEqual(
    resolveInitialRoute({ hash: '#', search: '', sessionMode: null }),
    { route: 'landing', restoreGuest: false }
  );
});

test('resolveInitialRoute sends returning guest and signed-in visitors directly to app on bare root', () => {
  assert.deepEqual(
    resolveInitialRoute({ hash: '', search: '', sessionMode: 'guest' }),
    { route: 'app', restoreGuest: true }
  );
  assert.deepEqual(
    resolveInitialRoute({ hash: '#', search: '', sessionMode: 'signed_in' }),
    { route: 'app', restoreGuest: false }
  );
});

test('resolveInitialRoute keeps explicit #/ landing links on landing even for returning users', () => {
  assert.deepEqual(
    resolveInitialRoute({ hash: HASH_LANDING, search: '', sessionMode: 'guest' }),
    { route: 'landing', restoreGuest: false }
  );
  assert.deepEqual(
    resolveInitialRoute({ hash: '#faq', search: '', sessionMode: 'signed_in' }),
    { route: 'landing', restoreGuest: false }
  );
});

test('getPrimaryCtaLabel adapts copy when user is signed in', () => {
  assert.equal(getPrimaryCtaLabel(false, 'nav'), 'Start tracking');
  assert.equal(getPrimaryCtaLabel(false, 'hero'), 'Start tracking your workouts');
  assert.equal(getPrimaryCtaLabel(true, 'nav'), 'Continue tracking');
  assert.equal(getPrimaryCtaLabel(true, 'hero'), 'Continue tracking');
});
