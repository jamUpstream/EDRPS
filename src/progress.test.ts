import { afterEach, expect, it, vi } from 'vitest';
import { chooseSkin, createProfileStore, duelReward, loadProfile, skinIds, starterProfile } from './progress';

afterEach(() => vi.unstubAllGlobals());

it('gives wins a better chance of a large payout and rewards every completed loss', () => {
  expect([.01, .2, .6, .95].map(roll => duelReward(true, roll))).toEqual([135, 135, 95, 70]);
  expect([.01, .2, .6, .95].map(roll => duelReward(false, roll))).toEqual([90, 50, 30, 30]);
});

it('charges once per unlock, allows switching to owned hands and rejects unaffordable hands', () => {
  const initial = { ...starterProfile, coins: 125 };
  const purchased = chooseSkin(initial, 'voxel');
  expect(purchased).toEqual({ coins: 5, owned: ['stone', 'voxel'], equipped: 'voxel' });
  expect(chooseSkin(purchased, 'voxel')).toBe(purchased);
  expect(chooseSkin(chooseSkin(purchased, 'stone'), 'voxel')).toEqual(purchased);
  expect(chooseSkin(purchased, 'crystal')).toBe(purchased);
});

it('keeps only valid purchases and maintains a session wallet if storage is unavailable', async () => {
  const storage = { getItem: vi.fn(), setItem: vi.fn(() => { throw Error('unavailable'); }) };
  storage.getItem.mockReturnValue(JSON.stringify({ coins: -10, owned: ['voxel', 'void'], equipped: 'void' }));
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', {});
  expect(loadProfile()).toEqual({ coins: 0, owned: ['stone', 'voxel'], equipped: 'stone' });
  const store = createProfileStore();
  await store.update(profile => ({ ...profile, coins: 200 }));
  await store.update(profile => chooseSkin(profile, 'crystal'));
  expect(store.read()).toEqual({ coins: 0, owned: ['stone', 'voxel', 'crystal'], equipped: 'crystal' });
  expect(skinIds).toEqual(['stone', 'voxel', 'crystal', 'spirit', 'titan']);
});
