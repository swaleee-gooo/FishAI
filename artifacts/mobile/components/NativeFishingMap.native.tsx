import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  NativeSyntheticEvent,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Camera,
  GeoJSONSource,
  Layer,
  Marker,
  Map as MapLibreMap,
  type CameraRef,
  type FilterSpecification,
  type GeoJSONSourceProps,
  type GeoJSONSourceRef,
  type PressEventWithFeatures,
  type StyleSpecification,
  type ViewStateChangeEvent,
} from '@maplibre/maplibre-react-native';
import type { Feature, Point } from 'geojson';
import {
  buildAnchorFeatureCollection,
  buildFishSpotFeatureCollection,
  buildWaterZoneFeatureCollection,
  type FishSpotFeatureProperties,
} from '@/services/fishMapEngine';
import type { FishingSpot, LatLng } from '@/services/fishingSpots';

const MAP_CHROME_RETURN_DELAY_MS = 900;
const CAMERA_IDLE_DELAY_MS = 340;
const DEFAULT_ZOOM = 13;
const MIN_ZOOM = 2.2;
const MAX_ZOOM = 18;
const EMPTY_SELECTED_ID = '__none__';

interface Viewport {
  width: number;
  height: number;
}

interface CameraSnapshot {
  center: LatLng;
  zoom: number;
  viewport: Viewport;
}

interface NativeFishingMapProps {
  anchor: LatLng;
  spots: FishingSpot[];
  selectedSpot: FishingSpot | null;
  onSelectSpot: (spot: FishingSpot) => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
  onCameraIdle: (snapshot: CameraSnapshot) => void;
}

interface CameraState {
  center: [number, number];
  zoom: number;
}

type PressedFishFeature = Feature<Point, FishSpotFeatureProperties & {
  cluster?: boolean;
  cluster_id?: number;
  point_count?: number;
  maxScore?: number;
}>;

const DARK_NAVIGATION_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    cartoVoyager: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
        'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
        'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      attribution: 'CARTO, OpenStreetMap',
    },
  },
  layers: [
    {
      id: 'carto-voyager',
      type: 'raster',
      source: 'cartoVoyager',
      paint: {
        'raster-fade-duration': 80,
        'raster-resampling': 'linear',
        'raster-saturation': -0.04,
        'raster-contrast': 0.04,
      },
    },
  ],
};

const CLUSTER_FILTER = ['has', 'point_count'] as unknown as FilterSpecification;
const UNCLUSTERED_FILTER = ['!', ['has', 'point_count']] as unknown as FilterSpecification;
const WATER_AREA_FILTER = ['==', ['geometry-type'], 'Polygon'] as unknown as FilterSpecification;
const WATER_LINE_FILTER = ['==', ['geometry-type'], 'LineString'] as unknown as FilterSpecification;
const CLUSTER_PROPERTIES = {
  maxScore: [['max', ['accumulated'], ['get', 'score']], ['get', 'score']],
} as NonNullable<GeoJSONSourceProps['clusterProperties']>;

const SPOT_TONE_EXPRESSION = ['case', ['>=', ['get', 'score'], 70], '#28D982', ['>=', ['get', 'score'], 58], '#F5A524', '#F97316'];
const CLUSTER_TONE_EXPRESSION = ['case', ['>=', ['get', 'maxScore'], 70], '#28D982', ['>=', ['get', 'maxScore'], 58], '#F5A524', '#F97316'];

const CLUSTER_CIRCLE_PAINT = {
  'circle-color': 'rgba(4,14,24,0.96)',
  'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 19, 16, 25, 80, 32],
  'circle-stroke-color': CLUSTER_TONE_EXPRESSION,
  'circle-stroke-width': 2,
  'circle-opacity': 0.97,
} as const;

function spotCirclePaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  return {
    'circle-color': ['case', ['==', ['get', 'id'], selectedId], '#28E6D2', 'rgba(4,14,24,0.96)'],
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 15, 11, 18, 15, 23],
    'circle-stroke-color': ['case', ['==', ['get', 'id'], selectedId], '#D9FFF5', SPOT_TONE_EXPRESSION],
    'circle-stroke-width': ['case', ['==', ['get', 'id'], selectedId], 3, 2],
    'circle-opacity': ['interpolate', ['linear'], ['get', 'confidence'], 30, 0.64, 75, 0.98],
  } as const;
}

function waterZoneFillPaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  return {
    'fill-color': ['case', ['==', ['get', 'id'], selectedId], '#28E6D2', '#38BDF8'],
    'fill-opacity': ['case', ['==', ['get', 'id'], selectedId], 0.36, ['interpolate', ['linear'], ['get', 'confidence'], 30, 0.12, 80, 0.22]],
  } as const;
}

function waterZoneOutlinePaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  const selected = ['==', ['get', 'id'], selectedId];
  return {
    'line-color': ['case', selected, '#0F766E', '#0284C7'],
    'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', selected, 2.2, 1.3], 12, ['case', selected, 3.4, 2], 16, ['case', selected, 4.4, 2.8]],
    'line-opacity': ['case', selected, 0.9, 0.72],
  } as const;
}

function waterZoneLinePaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  const selected = ['==', ['get', 'id'], selectedId];
  return {
    'line-color': ['case', selected, '#0F766E', '#0284C7'],
    'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', selected, 5, 3], 12, ['case', selected, 7, 5], 16, ['case', selected, 10, 8]],
    'line-opacity': ['case', selected, 0.88, 0.56],
  } as const;
}

const WATER_LINE_LAYOUT = {
  'line-cap': 'round',
  'line-join': 'round',
} as const;

const SCORE_LABEL_LAYOUT = {
  'text-field': ['get', 'scoreLabel'],
  'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 11, 13, 15, 15],
  'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
  'text-allow-overlap': true,
  'text-ignore-placement': true,
  'text-anchor': 'center',
  'symbol-sort-key': ['get', 'sortKey'],
} as const;

const CLUSTER_LABEL_LAYOUT = {
  'text-field': ['concat', ['to-string', ['get', 'maxScore']], '/', ['to-string', ['get', 'point_count']]],
  'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 9, 13, 12, 15],
  'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
  'text-allow-overlap': true,
  'text-ignore-placement': true,
  'text-anchor': 'center',
} as const;

const SCORE_LABEL_PAINT = {
  'text-color': SPOT_TONE_EXPRESSION,
  'text-halo-color': 'rgba(0,0,0,0.3)',
  'text-halo-width': 0.6,
} as const;

const CLUSTER_LABEL_PAINT = {
  'text-color': CLUSTER_TONE_EXPRESSION,
  'text-halo-color': 'rgba(0,0,0,0.3)',
  'text-halo-width': 0.6,
} as const;

const ANCHOR_CIRCLE_PAINT = {
  'circle-color': '#2F80ED',
  'circle-radius': 9,
  'circle-stroke-color': '#FFFFFF',
  'circle-stroke-width': 3,
} as const;

const ANCHOR_HALO_PAINT = {
  'circle-color': '#2F80ED',
  'circle-radius': 18,
  'circle-opacity': 0.18,
} as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function cameraStateFromEvent(event: NativeSyntheticEvent<ViewStateChangeEvent>): CameraState {
  return {
    center: event.nativeEvent.center,
    zoom: event.nativeEvent.zoom,
  };
}

function featureCoordinates(feature: Feature): [number, number] | null {
  if (!feature.geometry || feature.geometry.type !== 'Point') return null;
  const [lng, lat] = feature.geometry.coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return null;
  return [lng, lat];
}

function scoreTone(score: number): string {
  if (score >= 70) return '#22C55E';
  if (score >= 58) return '#F59E0B';
  return '#F97316';
}

const NativeFishingMap = React.memo(function NativeFishingMap({
  anchor,
  spots,
  selectedSpot,
  onSelectSpot,
  onInteractionStart,
  onInteractionEnd,
  onCameraIdle,
}: NativeFishingMapProps) {
  const { width, height } = useWindowDimensions();
  const cameraRef = useRef<CameraRef | null>(null);
  const sourceRef = useRef<GeoJSONSourceRef | null>(null);
  const interactionRef = useRef(false);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraAnimationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnchorRef = useRef(anchor);
  const lastCameraRef = useRef<CameraState>({
    center: [anchor.lng, anchor.lat],
    zoom: DEFAULT_ZOOM,
  });

  const spotFeatures = useMemo(() => buildFishSpotFeatureCollection(spots), [spots]);
  const waterZoneFeatures = useMemo(() => buildWaterZoneFeatureCollection(spots), [spots]);
  const selectedSpotPaint = useMemo(() => spotCirclePaint(selectedSpot?.id), [selectedSpot?.id]);
  const selectedWaterFillPaint = useMemo(() => waterZoneFillPaint(selectedSpot?.id), [selectedSpot?.id]);
  const selectedWaterOutlinePaint = useMemo(() => waterZoneOutlinePaint(selectedSpot?.id), [selectedSpot?.id]);
  const selectedWaterLinePaint = useMemo(() => waterZoneLinePaint(selectedSpot?.id), [selectedSpot?.id]);
  const anchorFeatures = useMemo(() => buildAnchorFeatureCollection(anchor), [anchor.lat, anchor.lng]);
  const markerSpots = useMemo(() => spots.slice(0, 120), [spots]);
  const spotsById = useMemo(() => {
    const byId = new globalThis.Map<string, FishingSpot>();
    spots.forEach((spot) => byId.set(spot.id, spot));
    return byId;
  }, [spots]);

  const clearTimers = useCallback(() => {
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    if (cameraIdleTimerRef.current) clearTimeout(cameraIdleTimerRef.current);
    if (cameraAnimationTimerRef.current) clearTimeout(cameraAnimationTimerRef.current);
    finishTimerRef.current = null;
    cameraIdleTimerRef.current = null;
    cameraAnimationTimerRef.current = null;
  }, []);

  const beginInteraction = useCallback(() => {
    clearTimers();
    if (!interactionRef.current) {
      interactionRef.current = true;
      onInteractionStart();
    }
  }, [clearTimers, onInteractionStart]);

  const finishInteraction = useCallback((state = lastCameraRef.current) => {
    clearTimers();
    lastCameraRef.current = state;

    cameraIdleTimerRef.current = setTimeout(() => {
      const current = lastCameraRef.current;
      onCameraIdle({
        center: { lat: current.center[1], lng: current.center[0] },
        zoom: current.zoom,
        viewport: { width, height },
      });
    }, CAMERA_IDLE_DELAY_MS);

    finishTimerRef.current = setTimeout(() => {
      interactionRef.current = false;
      onInteractionEnd();
    }, MAP_CHROME_RETURN_DELAY_MS);
  }, [clearTimers, height, onCameraIdle, onInteractionEnd, width]);

  const finishAfter = useCallback((state: CameraState, delayMs: number) => {
    if (cameraAnimationTimerRef.current) clearTimeout(cameraAnimationTimerRef.current);
    cameraAnimationTimerRef.current = setTimeout(() => {
      cameraAnimationTimerRef.current = null;
      finishInteraction(state);
    }, delayMs);
  }, [finishInteraction]);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    const anchorChanged =
      Math.abs(lastAnchorRef.current.lat - anchor.lat) + Math.abs(lastAnchorRef.current.lng - anchor.lng) > 0.00001;
    if (!anchorChanged) return;
    lastAnchorRef.current = anchor;
    const nextZoom = Math.max(lastCameraRef.current.zoom, DEFAULT_ZOOM);
    const nextState = { center: [anchor.lng, anchor.lat] as [number, number], zoom: nextZoom };
    lastCameraRef.current = nextState;
    cameraRef.current?.easeTo({
      center: nextState.center,
      zoom: nextState.zoom,
      duration: 360,
      easing: 'ease',
    });
    finishAfter(nextState, 420);
  }, [anchor.lat, anchor.lng, finishAfter]);

  const updateCameraFromEvent = useCallback((event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    lastCameraRef.current = cameraStateFromEvent(event);
  }, []);

  const handleRegionWillChange = useCallback((event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    updateCameraFromEvent(event);
    beginInteraction();
  }, [beginInteraction, updateCameraFromEvent]);

  const handleRegionDidChange = useCallback((event: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const state = cameraStateFromEvent(event);
    finishInteraction(state);
  }, [finishInteraction]);

  const selectSpotImmediately = useCallback((spot: FishingSpot) => {
    clearTimers();
    interactionRef.current = false;
    onInteractionEnd();
    void Haptics.selectionAsync();
    onSelectSpot(spot);
  }, [clearTimers, onInteractionEnd, onSelectSpot]);

  const selectFeature = useCallback((feature: Feature) => {
    const properties = feature.properties as PressedFishFeature['properties'] | null;
    if (!properties) return;

    if (properties.cluster && typeof properties.cluster_id === 'number') {
      const coordinates = featureCoordinates(feature);
      if (!coordinates) return;
      void Haptics.selectionAsync();
      beginInteraction();
      void sourceRef.current?.getClusterExpansionZoom(properties.cluster_id)
        .then((zoom) => {
          const nextZoom = clamp((zoom ?? lastCameraRef.current.zoom) + 0.2, MIN_ZOOM, MAX_ZOOM);
          const nextState = { center: coordinates, zoom: nextZoom };
          lastCameraRef.current = nextState;
          cameraRef.current?.easeTo({
            center: coordinates,
            zoom: nextZoom,
            duration: 260,
            easing: 'ease',
          });
          finishAfter(nextState, 300);
        })
        .catch(() => finishInteraction());
      return;
    }

    const spot = spotsById.get(properties.id);
    if (!spot) return;
    selectSpotImmediately(spot);
  }, [beginInteraction, finishAfter, finishInteraction, selectSpotImmediately, spotsById]);

  const handleSourcePress = useCallback((event: NativeSyntheticEvent<PressEventWithFeatures>) => {
    const [feature] = event.nativeEvent.features ?? [];
    if (feature) selectFeature(feature);
  }, [selectFeature]);

  return (
    <View style={styles.map}>
      <MapLibreMap
        style={StyleSheet.absoluteFillObject}
        mapStyle={DARK_NAVIGATION_STYLE}
        preferredFramesPerSecond={60}
        androidView={Platform.OS === 'android' ? 'surface' : undefined}
        dragPan
        touchZoom
        doubleTapZoom
        touchRotate={false}
        touchPitch={false}
        compass={false}
        scaleBar={false}
        logo={false}
        attribution={false}
        onRegionWillChange={handleRegionWillChange}
        onRegionDidChange={handleRegionDidChange}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [anchor.lng, anchor.lat], zoom: DEFAULT_ZOOM }}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
        />

        <GeoJSONSource
          id="water-zones"
          data={waterZoneFeatures}
          maxzoom={18}
          buffer={128}
          tolerance={0.35}
          hitbox={{ top: 18, right: 18, bottom: 18, left: 18 }}
          onPress={handleSourcePress}
        >
          <Layer
            id="water-zone-fills"
            type="fill"
            filter={WATER_AREA_FILTER}
            paint={selectedWaterFillPaint as any}
          />
          <Layer
            id="water-zone-outlines"
            type="line"
            filter={WATER_AREA_FILTER}
            layout={WATER_LINE_LAYOUT as any}
            paint={selectedWaterOutlinePaint as any}
          />
          <Layer
            id="water-zone-lines"
            type="line"
            filter={WATER_LINE_FILTER}
            layout={WATER_LINE_LAYOUT as any}
            paint={selectedWaterLinePaint as any}
          />
        </GeoJSONSource>

        <GeoJSONSource
          ref={sourceRef}
          id="fish-spots"
          data={spotFeatures}
          cluster
          clusterRadius={56}
          clusterMinPoints={2}
          clusterMaxZoom={12}
          clusterProperties={CLUSTER_PROPERTIES}
          maxzoom={18}
          buffer={128}
          tolerance={0.2}
          hitbox={{ top: 18, right: 18, bottom: 18, left: 18 }}
          onPress={handleSourcePress}
        >
          <Layer
            id="fish-clusters"
            type="circle"
            filter={CLUSTER_FILTER}
            paint={CLUSTER_CIRCLE_PAINT as any}
          />
          <Layer
            id="fish-cluster-labels"
            type="symbol"
            filter={CLUSTER_FILTER}
            layout={CLUSTER_LABEL_LAYOUT as any}
            paint={CLUSTER_LABEL_PAINT as any}
          />
          <Layer
            id="fish-spots"
            type="circle"
            filter={UNCLUSTERED_FILTER}
            paint={selectedSpotPaint as any}
          />
          <Layer
            id="fish-score-labels"
            type="symbol"
            filter={UNCLUSTERED_FILTER}
            layout={SCORE_LABEL_LAYOUT as any}
            paint={SCORE_LABEL_PAINT as any}
          />
        </GeoJSONSource>

        <GeoJSONSource id="angler-position" data={anchorFeatures}>
          <Layer id="angler-halo" type="circle" paint={ANCHOR_HALO_PAINT as any} />
          <Layer id="angler-dot" type="circle" paint={ANCHOR_CIRCLE_PAINT as any} />
        </GeoJSONSource>

        {markerSpots.map((spot) => {
          const selected = selectedSpot?.id === spot.id;
          const tone = scoreTone(spot.score);
          return (
            <Marker
              key={`native-marker-${spot.id}`}
              id={`native-marker-${spot.id}`}
              lngLat={[spot.lng, spot.lat]}
              anchor="center"
              onPress={() => {
                selectSpotImmediately(spot);
              }}
            >
              <View style={[
                styles.scoreMarker,
                {
                  backgroundColor: selected ? '#28E6D2' : tone,
                  borderColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.92)',
                },
              ]}>
                <Text style={styles.scoreMarkerText}>{spot.score}</Text>
              </View>
            </Marker>
          );
        })}
      </MapLibreMap>
    </View>
  );
});

export default NativeFishingMap;

const styles = StyleSheet.create({
  map: { ...StyleSheet.absoluteFillObject, backgroundColor: '#DDEAF1', overflow: 'hidden' },
  scoreMarker: {
    minWidth: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderWidth: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 9,
  },
  scoreMarkerText: {
    color: '#06111D',
    fontSize: 15,
    fontFamily: 'Inter_900Black',
  },
});
