import { Router } from "express";
import { TtlCache } from "../services/map/mapCache";
import { createOsmWaterProvider } from "../services/map/osmWaterProvider";
import type { WaterCell } from "../services/map/types";

const router = Router();
const provider = createOsmWaterProvider();
const cache = new TtlCache<WaterCell[]>(1000 * 60 * 20, 2000);

function numberParam(value: unknown, fallback: number): number {
  const parsed = typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

router.get("/map/water-cells", async (req, res) => {
  const lat = numberParam(req.query.lat, Number.NaN);
  const lng = numberParam(req.query.lng, Number.NaN);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    res.status(400).json({ error: "Invalid lat/lng" });
    return;
  }

  const radiusKm = clamp(numberParam(req.query.radiusKm, 30), 1, 50);
  const limit = clamp(numberParam(req.query.limit, 120), 1, 300);
  const key = `${lat.toFixed(3)}:${lng.toFixed(3)}:${Math.round(radiusKm)}:${limit}`;
  const cached = cache.get(key);
  if (cached) {
    res.json({ cells: cached, cached: true });
    return;
  }

  const cells = await provider.getWaterCells({ center: { lat, lng }, radiusKm, limit });
  cache.set(key, cells);
  res.json({ cells, cached: false });
});

export default router;
