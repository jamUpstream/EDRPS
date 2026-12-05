export const handSkins = {
  stone: { name: 'Stone', price: 0 },
  voxel: { name: 'Voxel', price: 120 },
  crystal: { name: 'Crystal', price: 200 },
  spirit: { name: 'Spirit', price: 280 },
  titan: { name: 'Titan', price: 360 },
} as const;

export type HandSkin = keyof typeof handSkins;
export const skinIds = Object.keys(handSkins) as HandSkin[];
export interface Profile {
  readonly coins: number;
  readonly owned: readonly HandSkin[];
  readonly equipped: HandSkin;
}

export const starterProfile: Profile = { coins: 0, owned: ['stone'], equipped: 'stone' };
export const profileKey = 'epic-duel.profile';

export function duelReward(won: boolean, roll: number) {
  if (won) return roll < .45 ? 135 : roll < .80 ? 95 : 70;
  return roll < .10 ? 90 : roll < .35 ? 50 : 30;
}

export function chooseSkin(profile: Profile, skin: HandSkin): Profile {
  if (skin === profile.equipped) return profile;
  if (profile.owned.includes(skin)) return { ...profile, equipped: skin };
  const price = handSkins[skin].price;
  if (profile.coins < price) return profile;
  return { coins: profile.coins - price, owned: [...profile.owned, skin], equipped: skin };
}

export function loadProfile(): Profile | null {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey) ?? 'null');
    if (!saved || typeof saved !== 'object') return starterProfile;
    const owned = skinIds.filter(skin => skin === 'stone' || (Array.isArray(saved.owned) && saved.owned.includes(skin)));
    return {
      coins: Number.isSafeInteger(saved.coins) && saved.coins >= 0 ? saved.coins : 0,
      owned,
      equipped: owned.includes(saved.equipped) ? saved.equipped : 'stone',
    };
  } catch {
    return null;
  }
}

export function createProfileStore() {
  let current = loadProfile() ?? starterProfile;
  let persistent = true;
  function refresh() {
    if (persistent) current = loadProfile() ?? current;
    return current;
  }

  return {
    read: refresh,
    update(change: (profile: Profile) => Profile) {
      function write() {
        const previous = refresh();
        current = change(previous);
        if (current !== previous && persistent) {
          try { localStorage.setItem(profileKey, JSON.stringify(current)); }
          catch { persistent = false; }
        }
        return current;
      }
      return navigator.locks ? navigator.locks.request(profileKey, write).catch(write) : Promise.resolve(write());
    },
  };
}
