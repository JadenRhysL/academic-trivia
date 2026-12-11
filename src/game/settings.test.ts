import { describe, expect, it } from 'vitest';
import { resolveSettings } from './settings';

const all = ['History', 'Law', 'Religion'];
describe('settings', () => {
  it('switches on fields added since the settings were saved', () => {
    expect(resolveSettings({ fields: ['Law'], tiers: [1] }, all).fields).toEqual(['Law', 'Religion']);
  });
  it('keeps a field the player switched off', () => {
    expect(resolveSettings({ fields: ['Law'], tiers: [1], seen: all }, all).fields).toEqual(['Law']);
  });
  it('drops fields that no longer exist and defaults when empty', () => {
    expect(resolveSettings({ fields: ['Gone'], tiers: [2], seen: [...all, 'Gone'] }, all).fields).toEqual(all);
    expect(resolveSettings(null, all)).toEqual({ fields: all, tiers: [1, 2, 3], seen: all });
  });
});
