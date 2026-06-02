declare const process: { env: Record<string, string | undefined> };

import { fetchBackendWaterCells } from "./fishingMapApi";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.example.test/api";
  const fakeFetch = async (input: string | URL | Request) => {
    const url = String(input);
    assert(url.includes("/api/map/water-cells"), "client should call backend map endpoint");
    return new Response(JSON.stringify({
      cells: [
        {
          id: "osm-way-100",
          waterBodyId: "osm-way-100",
          name: "Canal QA mondial",
          kind: "canal",
          lat: 43.402,
          lng: 5.055,
          geometrySource: "osm",
          geometryConfidence: 92,
          sourceLineage: ["osm:way:100"],
          geometry: [
            { lat: 43.402, lng: 5.05 },
            { lat: 43.402, lng: 5.06 },
          ],
        },
      ],
    }), { status: 200, headers: { "content-type": "application/json" } });
  };

  const cells = await fetchBackendWaterCells({
    center: { lat: 43.407, lng: 5.055 },
    radiusKm: 30,
    fetchImpl: fakeFetch as typeof fetch,
  });

  assert(cells.length === 1, "one backend cell should be returned");
  assert(cells[0]?.source === "osm", "backend cell should normalize to mobile osm source");
  assert(cells[0]?.name === "Canal QA mondial", "name should be preserved");
  assert(cells[0]?.waterGeometry?.length === 2, "backend geometry should be preserved for map zones");

  const fallbackCells = await fetchBackendWaterCells({
    center: { lat: 43.407, lng: 5.055 },
    radiusKm: 30,
    fetchImpl: (async () => {
      throw new Error("backend unavailable");
    }) as typeof fetch,
  });

  assert(fallbackCells.length === 0, "backend errors should return empty cells for local fallback");

  delete process.env.EXPO_PUBLIC_API_BASE_URL;
  delete process.env.EXPO_PUBLIC_DOMAIN;
  const noEnvCells = await fetchBackendWaterCells({
    center: { lat: 43.407, lng: 5.055 },
    radiusKm: 30,
    fetchImpl: (async () => {
      throw new Error("local backend should be skipped when no public API is configured");
    }) as typeof fetch,
  });

  assert(noEnvCells.length === 0, "missing production API config should skip backend and use OSM fallback");
}

void main();
