# Fish Scan, Collection, And Global Species Intelligence Design

Date: 2026-05-26

## Goal

Build a premium fish identification and collection loop that makes the app feel more alive than a simple fishing log:

- Replace the current camera handoff with a real integrated scanner screen.
- Tell the user whether the fish is new or already captured.
- Add a game-like rarity level, personal records, and collection progression.
- Enrich the map so spots can show fish expected in the area, not only fish recently observed by iNaturalist.
- Preserve trust by separating evidence types: observed locally, known distribution, habitat match, and user-captured.

The target experience is closer to a fishing Pokedex plus field assistant than a plain catch form.

## Current Context

The current catch flow is in `artifacts/mobile/app/catch-modal.tsx`.

Today it uses `expo-image-picker`:

- `ImagePicker.launchCameraAsync()` opens the platform camera UI.
- `ImagePicker.launchImageLibraryAsync()` supports gallery fallback.
- The backend endpoint is `POST /api/coach/scan-fish`.
- The prompt is France and freshwater-biased.
- The scan result fills the catch form, but does not create a collection entry or rarity moment.

The journal storage is in `artifacts/mobile/context/JournalContext.tsx`.

- `CatchEntry` stores one capture with species, size, weight, lure, location, notes, score, and photo.
- There is no normalized species collection model.
- Unknown/global species are not represented well because `constants/species.ts` only covers a small target list.

The map species selection currently avoids false positives by only showing local reliable observations. This is trustworthy, but it creates empty states when iNaturalist has no nearby fish observations. The next version must keep this honesty while adding a broader global range and habitat dataset.

## Market And Technical References

Primary sources checked:

- Expo Camera: `CameraView` renders an in-app camera preview and supports `takePictureAsync`; base64 can be requested when capturing. Source: https://docs.expo.dev/versions/latest/sdk/camera/
- GBIF Occurrence API: global biodiversity occurrence records with coordinate and taxon search. Source: https://techdocs.gbif.org/en/openapi/v1/occurrence
- GBIF Species API: backbone taxonomy and species search. Source: https://techdocs.gbif.org/en/openapi/v1/species
- OBIS API/manual: marine biodiversity occurrence, checklist, taxon, and data quality access. Source: https://manual.obis.org/access
- FishBase/AquaMaps direction: use species distribution, native/introduced regions, habitat, depth, salinity, and model-based suitability as a probable range layer. This should be integrated through a backend provider abstraction because licensing and update cadence may differ.

## Product Principle

Never mix "seen here" and "can exist here" as if they are the same proof.

The app should make confident claims only when it has evidence. The UX must be richer than Fish AI, but not fake. A spot can show:

- Observed locally: strong signal from recent nearby occurrence/catch data.
- Known range: species is known in the region, water type, or marine area.
- Habitat match: water body type, salinity/coastal status, temperature band, and season match.
- User evidence: the user's own captures near this water body.
- Low data: not enough source coverage, score is indicative.

## Recommended Approach

Use a two-loop V1:

1. Scan and collection loop for delight and retention.
2. Global species intelligence loop for map usefulness and trust.

Do not ship only the scan. It would be fun, but the map would still feel empty. Do not ship only the data engine. It would be useful, but the product would miss the addictive personal progression that can differentiate it.

## Alternatives Considered

### Option A: Scan First

Implement only the integrated scanner and collection.

Pros:

- Fastest visible win.
- Makes the catch flow feel premium.
- Can be tested mostly on mobile UI and current backend.

Cons:

- Does not solve empty map species states.
- Still depends on the old small species constants.
- Global promise remains weak.

### Option B: Data Engine First

Build global species range providers before changing scan UX.

Pros:

- Directly improves the map.
- Creates the long-term product moat.
- Avoids over-gamifying before the data is credible.

Cons:

- Less immediately visible to users.
- More backend/data work before a strong product moment.
- The journal remains a plain log.

### Option C: Integrated V1

Build a scoped scan + collection + global species enrichment together.

Pros:

- Solves both user frustrations.
- Creates a coherent product loop: discover on map, go fishing, scan, unlock, improve recommendations.
- Builds the right data abstractions from the start.

Cons:

- Larger implementation.
- Requires careful fallback behavior and testing.

Recommended: Option C, with strict V1 scope.

## V1 Scope

### Included

- New full-screen in-app scan route using `expo-camera`.
- Camera permission flow, camera-ready state, flash toggle, capture button, retake, analyze.
- Backend identification endpoint that accepts image base64 and optional location context.
- Expanded scan response with normalized taxon fields, rarity, collection status, confidence, and legal note.
- Local collection model stored in AsyncStorage through a dedicated context/service.
- Catch save enriches collection automatically.
- Collection summary in journal/profile.
- Species intelligence provider that merges:
  - local observations,
  - user catches,
  - GBIF freshwater/global occurrences,
  - OBIS marine occurrences,
  - static habitat/range rules.
- Map species rows show expected species when local observations are absent, with evidence badges.

### Excluded From V1

- Multiplayer trading, battles, leagues, or social comparison.
- Perfect legal regulations worldwide.
- Proprietary offline planet-scale species range ingestion.
- Guaranteed exhaustive species lists for every pond on earth.
- Full ML species classifier hosted by us; V1 can use OpenAI vision with stricter schema and source validation.

## Scan UX

Route: `artifacts/mobile/app/fish-scan.tsx`

Entry points:

- Journal floating action button.
- Catch modal scan section.
- Home quick action.
- Eventually spot detail CTA: "Scanner une capture ici".

Screen states:

- Permission needed.
- Camera preview.
- Capturing.
- Preview captured image.
- Analyzing.
- Result reveal.
- Failure or low confidence.

Interaction details:

- Use `CameraView` from `expo-camera`, not `launchCameraAsync`.
- Keep the camera screen inside the app with a dark, field-friendly UI.
- One large capture button at bottom center.
- Flash icon button.
- Gallery fallback stays available, but secondary.
- After identification, reveal a result card:
  - species name,
  - scientific name,
  - confidence,
  - estimated length/weight,
  - rarity tier,
  - "Nouvelle espece" or "Deja capture",
  - personal best if applicable,
  - save to journal CTA.

The reveal should feel like a collection unlock, but remain restrained and credible.

## Collection UX

The collection is a personal species index:

- Captured species count.
- First capture date.
- Last capture date.
- Total captures.
- Personal best length and weight.
- Rarity tier.
- Locality summaries without exact private coordinates.
- Scan confidence history.

Journal tab can gain a segment:

- Journal
- Collection

Profile can show:

- Collection progress.
- Rarest catch.
- New species this month.

The collection should work even when a species is outside the small `SPECIES` constant. The canonical key must be taxon-based, not enum-based.

## Rarity Model

Rarity is product-facing, not a scientific conservation claim.

Suggested tiers:

- Common
- Uncommon
- Rare
- Epic
- Legendary
- Mythic

Rarity score inputs:

- Global occurrence density from GBIF/OBIS.
- Regional occurrence density around the user/water body.
- User collection frequency.
- Species size/record context when available.
- Source confidence and taxonomy confidence.

V1 formula:

- Start with regional occurrence percentile.
- Lower occurrence density means higher rarity.
- Cap rarity if taxon confidence is low.
- Add small boost for first personal capture.
- Do not use conservation/endangered language unless sourced separately.

Example:

- Largemouth bass in a US lake: Common or Uncommon.
- A rare marine species in a small region: Rare/Epic.
- Low-confidence photo: maximum Uncommon until confirmed.

## Data Model

### Canonical Species

Create a new domain model independent from `constants/species.ts`.

Fields:

- `taxonKey`: stable key from provider when possible.
- `provider`: `gbif | obis | worms | fishbase | local`.
- `scientificName`.
- `canonicalName`.
- `commonNames`.
- `preferredCommonNameFr`.
- `preferredCommonNameEn`.
- `rank`.
- `family`.
- `habitats`: freshwater, brackish, marine.
- `nativeRegions`.
- `imageUrl`.
- `sourceLineage`.

### Collection Entry

Fields:

- `speciesKey`.
- `scientificName`.
- `displayName`.
- `rarityTier`.
- `firstCapturedAt`.
- `lastCapturedAt`.
- `captureCount`.
- `bestLengthCm`.
- `bestWeightKg`.
- `scanConfidenceBest`.
- `photoUri`.
- `sourceLineage`.

### Catch Entry Extension

Add optional fields to `CatchEntry`:

- `speciesKey`.
- `scientificName`.
- `displayName`.
- `rarityTier`.
- `scanConfidence`.
- `scanProvider`.
- `identificationSourceLineage`.

Keep old `species` string for backward compatibility.

## Backend API

### `POST /api/fish/identify`

Request:

- `imageBase64`
- optional `lat`, `lng`
- optional `waterKind`
- optional `countryCode`
- optional `knownUserSpeciesKeys`

Response:

- `identified`: boolean
- `speciesKey`
- `scientificName`
- `displayName`
- `commonNames`
- `confidence`: high, medium, low
- `estimatedLengthCm`
- `estimatedWeightKg`
- `rarityTier`
- `isNewForUser`
- `habitats`
- `legalNote`
- `description`
- `sourceLineage`
- `warnings`

Implementation:

- Use OpenAI vision for image identification.
- Prompt must be global, not France-only.
- Ask model for candidates, not one overconfident answer.
- Validate or enrich top candidate through taxonomy providers where possible.
- If confidence is low, return no unlock and ask for a clearer scan.

### `GET /api/fish/species-nearby`

Query:

- `lat`
- `lng`
- `radiusKm`
- `waterKind`
- optional `marine=true`
- optional `limit`

Response:

- `species[]`
- each species includes evidence breakdown:
  - observedCount
  - gbifCount
  - obisCount
  - userCatchCount
  - habitatScore
  - confidence
  - evidence: `observed | range | habitat | user`

Provider strategy:

- If marine/coast: query OBIS first, then GBIF.
- If freshwater/inland: query GBIF first, then static/habitat rules.
- Use local user catches as high-quality private signal.
- Cache by geohash/radius/waterKind.

### `GET /api/fish/species/:speciesKey`

Returns full species profile for collection and scan result cards.

## Map Integration

Current behavior: only local observations are shown.

New behavior:

- Preserve observed species rows.
- Add expected species rows when observations are missing.
- Label source clearly:
  - "Observe localement"
  - "Present dans la region"
  - "Habitat compatible"
  - "Deja capture par vous"
- Show confidence meter per species.
- Empty state changes from "Aucune observation" to a more useful message:
  - If no local observation but range data exists: "Aucune observation publique locale, especes attendues selon distribution et habitat."
  - If no source data exists: "Donnees poisson insuffisantes sur cette zone."

This avoids lying while making the app feel much richer globally.

## Mobile Architecture

New files:

- `artifacts/mobile/app/fish-scan.tsx`
- `artifacts/mobile/services/fishIdentification.ts`
- `artifacts/mobile/services/fishCollection.ts`
- `artifacts/mobile/context/CollectionContext.tsx`
- `artifacts/mobile/services/speciesCatalog.ts`
- tests for identification normalization, rarity, and collection updates.

Refactors:

- `catch-modal.tsx` should call the new scan route or reuse the scan result component.
- `JournalContext` should persist backward-compatible catch entries.
- `constants/species.ts` remains for onboarding defaults, not the canonical global catalog.

## API Architecture

New files:

- `artifacts/api-server/src/routes/fish.ts`
- `artifacts/api-server/src/services/fish/identifyFish.ts`
- `artifacts/api-server/src/services/fish/speciesProviders.ts`
- `artifacts/api-server/src/services/fish/gbifProvider.ts`
- `artifacts/api-server/src/services/fish/obisProvider.ts`
- `artifacts/api-server/src/services/fish/rarity.ts`
- `artifacts/api-server/src/services/fish/types.ts`

Mount route from `routes/index.ts`.

Caching:

- In-memory TTL first, similar to map cache.
- Key nearby species by rounded coordinates/radius/waterKind.
- Key species profiles by provider/taxon key.

## Privacy

- Exact catch locations stay private.
- Collection can show broad location labels only.
- User catches can improve personal recommendations locally, but should not be shared as public spot evidence without explicit consent.
- Scan images should not be stored by backend in V1 unless user saves them locally.

## Error Handling

Scan:

- Permission denied: explain camera permission and offer gallery.
- Camera unavailable on web/device: offer gallery fallback.
- Low confidence: no collection unlock, allow manual species selection.
- Network/API failure: save manual catch possible.

Species data:

- GBIF/OBIS timeout: use cached or habitat fallback.
- Taxonomy mismatch: keep provider lineage and lower confidence.
- No data: show transparent low-data state.

## Testing Strategy

TDD required for implementation.

Unit tests:

- Rarity tier calculation.
- Collection add/update:
  - first catch creates species entry,
  - repeated catch increments count,
  - personal best updates only when larger.
- Identification response normalization.
- Species provider merge:
  - observed beats range,
  - user catch boosts confidence,
  - habitat-only remains lower confidence.
- Map species fallback:
  - no iNaturalist observations but GBIF/OBIS data produces expected species,
  - no source data still shows low-data message.

Integration tests:

- `POST /api/fish/identify` schema validation with mocked OpenAI/provider response.
- `GET /api/fish/species-nearby` merges provider results.
- Mobile typecheck.

Manual QA:

- Camera permission flow on native/dev client.
- Web fallback path.
- Capture a mocked fish and verify collection unlock.
- Open map on Martigues and US lake examples and verify expected species appear with source badges.

## Rollout Plan

Phase 1:

- Spec and implementation plan.
- Add data models, rarity, collection tests.

Phase 2:

- Backend fish routes and provider abstractions.
- Mocked GBIF/OBIS tests.

Phase 3:

- Integrated scanner screen.
- Collection context and journal integration.

Phase 4:

- Map species intelligence enrichment.
- QA with multiple world locations.

## Acceptance Criteria

- The app has a real integrated camera scan screen, not only system camera handoff.
- A successful scan can create or update a collection species.
- The result tells the user whether the species is new or already captured.
- Rarity is displayed and is deterministic from the rarity service.
- The map can show expected fish from global range/habitat data even when local observations are empty.
- Every species row states why it is shown.
- Existing catch entries still load.
- Typecheck, targeted tests, API build, and browser/mobile QA pass.

## Risks And Mitigations

- Global data can be noisy: expose confidence and source lineage.
- Scientific names can mismatch: normalize through provider taxonomies and retain candidates.
- Camera testing in Expo Go can differ from dev builds: use `expo-camera` and verify on dev client path.
- Rarity may be perceived as ecological rarity: label it as "rarete de capture" or "rarete collection".
- Provider rate limits: cache aggressively and keep fallback habitat rules.

## Self-Review

- Scope is a single coherent feature set because scan, collection, and species intelligence share the canonical species model.
- V1 avoids claiming exhaustive certainty for every fish worldwide.
- The map UX keeps trust by separating observed and probable evidence.
- The scanner is explicitly in-app with `expo-camera`.
- Backward compatibility is covered for existing journal entries.
