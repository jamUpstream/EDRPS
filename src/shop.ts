import { chooseSkin, handSkins, profileKey, skinIds, type createProfileStore, type HandSkin } from './progress';
import { find } from './ui';

const art = import.meta.glob<string>('./art/skins/*.webp', { eager: true, import: 'default', query: '?url' });

export function bindShop(store: ReturnType<typeof createProfileStore>, equip: (skin: HandSkin) => void) {
  const cleanup = new AbortController();
  const { signal } = cleanup;
  const toggle = find<HTMLButtonElement>('open-shop');
  const dialog = find<HTMLDialogElement>('shop');
  const catalog = find('shop-catalog');
  const status = find('shop-status');
  const menuCoins = find('menu-coins');
  const shopCoins = find('shop-coins');
  let pending = false;

  const cards = skinIds.map(skin => {
    const item = handSkins[skin];
    const card = document.createElement('article');
    card.className = 'skin-card';
    const picture = document.createElement('img');
    picture.src = art[`./art/skins/${skin}.webp`];
    picture.alt = '';
    const name = document.createElement('h3');
    name.textContent = item.name;
    const action = document.createElement('button');
    action.type = 'button';
    action.addEventListener('click', async () => {
      if (pending) return;
      pending = true;
      try {
        const before = store.read();
        const next = await store.update(profile => chooseSkin(profile, skin));
        if (next.equipped === skin) {
          status.textContent = before.owned.includes(skin) ? `${item.name} equipped.` : `${item.name} purchased and equipped.`;
          equip(skin);
        } else status.textContent = `${item.name} costs ${item.price} coins.`;
      } finally {
        pending = false;
        refresh();
      }
    }, { signal });
    card.append(picture, name, action);
    catalog.append(card);
    return { skin, item, action, card };
  });

  function refresh() {
    const profile = store.read();
    menuCoins.textContent = shopCoins.textContent = String(profile.coins);
    for (const { skin, item, action, card } of cards) {
      const equipped = skin === profile.equipped;
      const owned = profile.owned.includes(skin);
      const label = equipped ? 'Equipped' : owned ? 'Equip' : `${item.price} coins`;
      card.toggleAttribute('data-equipped', equipped);
      action.textContent = label;
      action.setAttribute('aria-label', equipped ? `${item.name} equipped` : owned ? `Equip ${item.name}` : `Buy ${item.name} for ${label}`);
      action.disabled = equipped || (!owned && profile.coins < item.price);
    }
  }

  toggle.addEventListener('click', () => {
    status.textContent = '';
    refresh();
    dialog.showModal();
  }, { signal });
  window.addEventListener('storage', event => {
    if (event.key === profileKey || event.key === null) refresh();
  }, { signal });
  refresh();
  return { refresh, dispose: () => cleanup.abort() };
}
