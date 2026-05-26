import {
  buildWebMapDisplayItems,
  getAllMapSpots,
} from './mapPerformance';

interface TestSpot {
  id: string;
  score: number;
  lat: number;
  lng: number;
}

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function spot(id: string, score: number, lat = 48.85, lng = 2.35): TestSpot {
  return { id, score, lat, lng };
}

const spots = Array.from({ length: 8 }, (_, index) => spot(String(index + 1), 90 - index, 48.85 + index * 0.001, 2.35));
const selectedOutsideList = spot('selected', 99, 48.91, 2.42);

const allSpots = getAllMapSpots(spots, selectedOutsideList);
assert(allSpots.length === spots.length + 1, 'map spot selection should not drop any spot');
assert(allSpots[0]?.id === 'selected', 'selected spot outside the list should be promoted first');
assert(
  !allSpots.some((candidate: TestSpot, index: number) => index > 0 && candidate.id === 'selected'),
  'selected spot should not be duplicated'
);

const zoomedOutItems = buildWebMapDisplayItems(spots, {
  zoom: 10,
  cellSize: 96,
  project: (candidate) => ({
    x: 120 + Math.round((candidate.lng - 2.35) * 1000),
    y: 180 + Math.round((candidate.lat - 48.85) * 1000),
  }),
});
assert(zoomedOutItems.length === 1, 'nearby spots should become one cluster when zoomed out');
assert(zoomedOutItems[0]?.kind === 'cluster', 'zoomed out display item should be a cluster');
assert(zoomedOutItems[0]?.count === spots.length, 'cluster should represent every grouped spot');
assert(zoomedOutItems[0]?.score === 90, 'cluster should expose the best score in the group');

const zoomedInItems = buildWebMapDisplayItems(spots, {
  zoom: 15,
  cellSize: 96,
  project: (candidate) => ({ x: candidate.lng * 100, y: candidate.lat * 100 }),
});
assert(zoomedInItems.length === spots.length, 'zoomed in map should expose every individual spot');
assert(zoomedInItems.every((item) => item.kind === 'spot'), 'zoomed in items should be individual spots');
