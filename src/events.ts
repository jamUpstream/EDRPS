export const events = {
  meteor: { name: 'Meteor Rain', color: '#ff7139', audio: 'meteor-thud' },
  thunder: { name: 'Thunderstorm', color: '#8b91ff', audio: 'thunder-crack' },
  eclipse: { name: 'Void Eclipse', color: '#c271ff', audio: 'eclipse-drone' },
  tornado: { name: 'Tornado', color: '#84d8c1', audio: 'cyclone-gust' },
  blizzard: { name: 'Blizzard', color: '#87d8ff', audio: 'ice-crackle' },
  earthquake: { name: 'Earthquake', color: '#e0ad78', audio: 'earth-rumble' },
  volcano: { name: 'Volcano', color: '#ff5431', audio: 'volcanic-eruption' },
} as const;

export type EventId = keyof typeof events;
export type EventPair = readonly [EventId, EventId];

export function chooseEvents(previous: EventPair | null, random: () => number): EventPair {
  const pool = (Object.keys(events) as EventId[]).filter(event => !previous?.includes(event));
  const [player] = pool.splice(Math.floor(random() * pool.length), 1);
  return [player, pool[Math.floor(random() * pool.length)]];
}
