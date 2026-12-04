import { NearestFilter, Sprite, SpriteMaterial, SRGBColorSpace, TextureLoader } from 'three';
import explosion from './atlases/fire-explosion.png';
import ice from './atlases/ice-shatter.png';
import magma from './atlases/magma-fissure.png';
import thunder from './atlases/thunder-strike.png';
import wind from './atlases/wind-vortex.png';
import shock from './atlases/shockwave.png';
import sweep from './atlases/spatial-sweep.png';
import layout from './atlases/layout.json';

const urls = {
  'fire-explosion': explosion, 'ice-shatter': ice, 'magma-fissure': magma,
  'thunder-strike': thunder, 'wind-vortex': wind, shockwave: shock, 'spatial-sweep': sweep,
};

export type AtlasId = keyof typeof urls;

export function createAtlasSprite(id: AtlasId) {
  const { frames, rows } = layout.effects[id];
  let ready = false;
  const texture = new TextureLoader().load(urls[id], () => { ready = true; });
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.repeat.set(1 / layout.columns, 1 / rows);

  const material = new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  const sprite = new Sprite(material);

  return {
    sprite,
    update(time: number, opacity: number) {
      const frame = Math.floor(Math.max(0, time) * layout.fps) % frames;
      texture.offset.set((frame % layout.columns) / layout.columns, 1 - (1 + Math.floor(frame / layout.columns)) / rows);
      material.opacity = opacity;
      sprite.visible = ready && opacity > .01;
    },
    dispose() { texture.dispose(); },
  };
}
