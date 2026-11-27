import assert from 'node:assert/strict';
import test from 'node:test';
import { getPrimaryCtaLabel, HASH_APP, HASH_LANDING, parseRouteFromLocation } from './routing';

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

test('getPrimaryCtaLabel adapts copy when user is signed in', () => {
  assert.equal(getPrimaryCtaLabel(false, 'nav'), 'Start tracking');
  assert.equal(getPrimaryCtaLabel(false, 'hero'), 'Start tracking your workouts');
  assert.equal(getPrimaryCtaLabel(true, 'nav'), 'Continue tracking');
  assert.equal(getPrimaryCtaLabel(true, 'hero'), 'Continue tracking');
});
