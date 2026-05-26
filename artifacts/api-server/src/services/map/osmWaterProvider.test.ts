import { createOsmWaterProvider } from "./osmWaterProvider";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const fakeFetch = async () => new Response(JSON.stringify({
    elements: [
      { type: "node", id: 1, lat: 43.402, lon: 5.05 },
      { type: "node", id: 2, lat: 43.402, lon: 5.06 },
      { type: "way", id: 100, nodes: [1, 2], tags: { name: "Canal QA US/Canada/UK/Sweden compatible", waterway: "canal" } },
      { type: "node", id: 3, lat: 43.405, lon: 5.05, tags: { water: "swimming_pool" } },
    ],
  }), { status: 200, headers: { "content-type": "application/json" } });

  const provider = createOsmWaterProvider({ fetchImpl: fakeFetch as typeof fetch });
  const cells = await provider.getWaterCells({
    center: { lat: 43.407, lng: 5.055 },
    radiusKm: 30,
    limit: 20,
  });

  assert(cells.length === 1, "only verified water geometry should become a cell");
  assert(cells[0]?.name === "Canal QA US/Canada/UK/Sweden compatible", "name should come from OSM tags");
  assert(cells[0]?.kind === "canal", "kind should be normalized");
  assert(cells[0]?.geometrySource === "osm", "source should be osm");
  assert((cells[0]?.geometryConfidence ?? 0) >= 90, "OSM geometry should be high confidence");
  assert(cells[0]?.geometry?.length === 2, "OSM way geometry should be preserved for zone rendering");

  const overpassRequests: string[] = [];
  const globalFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    overpassRequests.push(`${url}\n${decodeURIComponent(String(init?.body ?? ""))}`);
    if (url.includes("overpass")) {
      return new Response(JSON.stringify({
        elements: [
          {
            type: "way",
            id: 200,
            tags: { name: "Tokyo river QA", waterway: "river" },
            geometry: [
              { lat: 35.6812, lon: 139.7671 },
              { lat: 35.6842, lon: 139.7721 },
            ],
          },
        ],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ elements: [] }), { status: 200, headers: { "content-type": "application/json" } });
  };

  const globalProvider = createOsmWaterProvider({ fetchImpl: globalFetch as typeof fetch });
  const globalCells = await globalProvider.getWaterCells({
    center: { lat: 35.6764, lng: 139.65 },
    radiusKm: 30,
    limit: 20,
  });

  assert(globalCells.length === 1, "worldwide provider should not be limited to sample countries");
  assert(globalCells[0]?.name === "Tokyo river QA", "global water name should be preserved");
  assert(globalCells[0]?.kind === "river", "global water kind should be normalized");
  assert(globalCells[0]?.geometry?.length === 2, "global Overpass geometry should be returned to clients");
  assert(overpassRequests.some((request) => request.includes("around:30000")), "provider should query the requested radius globally");
  assert(!overpassRequests.some((request) => /\b(?:US|Canada|UK|Sweden)\b/i.test(request)), "provider must not contain country allowlists");
}

void main();
