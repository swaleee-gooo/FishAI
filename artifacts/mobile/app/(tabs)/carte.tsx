import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { SPECIES } from '@/constants/species';
import NativeFishingMap from '@/components/NativeFishingMap';
import { useProfile } from '@/context/ProfileContext';
import { useColors } from '@/hooks/useColors';
import {
  FishingMapData,
  FishingSpot,
  LatLng,
  distanceKm,
  formatDistanceKm,
  loadFishingMapData,
  loadFishingMapPreviewData,
} from '@/services/fishingSpots';
import {
  buildWebMapDisplayItems,
  getAllMapSpots,
} from '@/services/mapPerformance';
import {
  loadPersistedAreas,
  loadPersistedSpots,
  savePersistedAreas,
  savePersistedSpots,
} from '@/services/fishingSpotCache';
import { formatTemp, getWindDirectionLabel } from '@/services/weather';

const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 48.8566, lng: 2.3522 };
const DISTANCE_OPTIONS = [10, 20, 30, 50];
const CAMERA_IDLE_FETCH_DELAY_MS = 850;
const SHEET_RETURN_DELAY_MS = 6500;
const MAP_DATA_CACHE_LIMIT = 96;
const SPOT_CACHE_LIMIT = 1600;
const MIN_FETCH_ZOOM = 8;
const PREFETCH_TIMER_LIMIT = 5;
const PREFETCH_CONCURRENCY = 2;
const PREFETCH_WARMED_LIMIT = 120;

type Basemap = 'satellite' | 'standard';

interface Viewport {
  width: number;
  height: number;
}

interface WorldPoint {
  x: number;
  y: number;
}

interface CameraSnapshot {
  center: LatLng;
  zoom: number;
  viewport: Viewport;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function project(lat: number, lng: number, zoom: number): WorldPoint {
  const scale = TILE_SIZE * 2 ** zoom;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function unproject(x: number, y: number, zoom: number): LatLng {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: clamp(lat, -85, 85), lng };
}

function screenPoint(point: LatLng, center: LatLng, zoom: number, viewport: Viewport): WorldPoint {
  const centerWorld = project(center.lat, center.lng, zoom);
  const pointWorld = project(point.lat, point.lng, zoom);
  return {
    x: viewport.width / 2 + pointWorld.x - centerWorld.x,
    y: viewport.height / 2 + pointWorld.y - centerWorld.y,
  };
}

function tileUrl(basemap: Basemap, z: number, x: number, y: number): string {
  if (basemap === 'satellite') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

function wrapTileX(x: number, zoom: number): number {
  const count = 2 ** zoom;
  return ((x % count) + count) % count;
}

function getTileLayout(center: LatLng, zoom: number, viewport: Viewport) {
  const centerWorld = project(center.lat, center.lng, zoom);
  const topLeft = {
    x: centerWorld.x - viewport.width / 2,
    y: centerWorld.y - viewport.height / 2,
  };
  const minX = Math.floor(topLeft.x / TILE_SIZE);
  const maxX = Math.floor((topLeft.x + viewport.width) / TILE_SIZE);
  const minY = Math.floor(topLeft.y / TILE_SIZE);
  const maxY = Math.floor((topLeft.y + viewport.height) / TILE_SIZE);
  const maxTileY = 2 ** zoom - 1;
  const tiles: { key: string; x: number; y: number; left: number; top: number }[] = [];

  for (let x = minX; x <= maxX; x += 1) {
    for (let y = minY; y <= maxY; y += 1) {
      if (y < 0 || y > maxTileY) continue;
      const wrappedX = wrapTileX(x, zoom);
      tiles.push({
        key: `${zoom}-${wrappedX}-${y}`,
        x: wrappedX,
        y,
        left: x * TILE_SIZE - topLeft.x,
        top: y * TILE_SIZE - topLeft.y,
      });
    }
  }

  return tiles;
}

function getTouchDistance(touches: Array<{ pageX: number; pageY: number }>): number {
  if (touches.length < 2) return 0;
  const [a, b] = touches;
  return Math.sqrt((a.pageX - b.pageX) ** 2 + (a.pageY - b.pageY) ** 2);
}

function getViewportRadiusKm(center: LatLng, zoom: number, viewport: Viewport): number {
  if (viewport.width <= 0 || viewport.height <= 0) return 16;
  const centerWorld = project(center.lat, center.lng, zoom);
  const edge = unproject(centerWorld.x + viewport.width / 2, centerWorld.y + viewport.height / 2, zoom);
  return clamp(distanceKm(center, edge) * 1.35, 8, 50);
}

function cacheKeyForArea(center: LatLng, radiusKm: number): string {
  const cellSize = radiusKm > 30 ? 0.22 : radiusKm > 16 ? 0.14 : 0.08;
  const latCell = Math.round(center.lat / cellSize) * cellSize;
  const lngCell = Math.round(center.lng / cellSize) * cellSize;
  return `${latCell.toFixed(3)}:${lngCell.toFixed(3)}:${Math.round(radiusKm)}`;
}

function trimCache<T>(cache: Map<string, T>, maxEntries: number) {
  while (cache.size > maxEntries) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) return;
    cache.delete(oldestKey);
  }
}

function isNavigableWaterSpot(spot: FishingSpot): boolean {
  return spot.source === 'osm' &&
    Number.isFinite(spot.lat) &&
    Number.isFinite(spot.lng) &&
    Math.abs(spot.lat) <= 90 &&
    Math.abs(spot.lng) <= 180;
}

function mergeSpotCache(current: FishingSpot[], incoming: FishingSpot[]): FishingSpot[] {
  if (incoming.length === 0) return current;
  const byId = new Map<string, FishingSpot>();
  current.filter(isNavigableWaterSpot).forEach((spot) => byId.set(spot.id, spot));
  incoming.forEach((spot) => {
    if (!isNavigableWaterSpot(spot)) return;
    if (byId.has(spot.id)) byId.delete(spot.id);
    byId.set(spot.id, spot);
  });
  return [...byId.values()].sort((a, b) => b.score - a.score).slice(0, SPOT_CACHE_LIMIT);
}

function surroundingAreaCenters(center: LatLng, radiusKm: number): LatLng[] {
  const offsetKm = clamp(radiusKm * 0.55, 4, 14);
  const latOffset = offsetKm / 111;
  const lngOffset = offsetKm / Math.max(35, 111 * Math.cos((center.lat * Math.PI) / 180));
  return [
    { lat: clamp(center.lat + latOffset, -85, 85), lng: center.lng },
    { lat: clamp(center.lat - latOffset, -85, 85), lng: center.lng },
    { lat: center.lat, lng: center.lng + lngOffset },
    { lat: center.lat, lng: center.lng - lngOffset },
    { lat: clamp(center.lat + latOffset, -85, 85), lng: center.lng + lngOffset },
    { lat: clamp(center.lat + latOffset, -85, 85), lng: center.lng - lngOffset },
    { lat: clamp(center.lat - latOffset, -85, 85), lng: center.lng + lngOffset },
    { lat: clamp(center.lat - latOffset, -85, 85), lng: center.lng - lngOffset },
  ];
}

function fishFilterLabel(id: string): string {
  if (id === 'all') return 'Tous poissons';
  return SPECIES[id]?.nameFr ?? 'Poisson';
}

function evidenceLabel(evidence: string): string {
  if (evidence === 'observed') return 'Observe localement';
  if (evidence === 'profile') return 'Votre cible';
  if (evidence === 'seasonal') return 'Saison';
  if (evidence === 'regional') return 'Espece attendue';
  return 'Regional';
}

function sourceLabel(source: FishingSpot['source']): string {
  if (source === 'osm') return 'OSM';
  if (source === 'inat') return 'iNaturalist';
  return 'A verifier';
}

function FishGlyph({ color = '#0B1220', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size * 0.66} viewBox="0 0 42 28">
      <Path
        fill={color}
        d="M28.7 14c0 5.2-5.7 9.4-12.8 9.4-4.2 0-7.8-1.4-10.2-3.7L.9 23.1c-.6.4-1.3-.2-1-.8L3 14 .9 5.7c-.2-.7.5-1.2 1-.8l3.9 3.4C8.1 6 11.8 4.6 15.9 4.6c7.1 0 12.8 4.2 12.8 9.4Zm5.6-5.5 7 5.5-7 5.5c-1 .8-2.4.1-2.4-1.2V9.7c0-1.3 1.4-2 2.4-1.2ZM12.5 11.7a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6Z"
      />
    </Svg>
  );
}

function ScoreBubble({ spot, selected }: { spot: FishingSpot; selected: boolean }) {
  return (
    <View style={[styles.markerBubble, selected && styles.markerSelected]}>
      <FishGlyph size={15} />
      <Text style={styles.markerScore}>{spot.score}</Text>
    </View>
  );
}

const ScoreMarker = React.memo(function ScoreMarker({
  spot,
  selected,
  x,
  y,
  onSelect,
}: {
  spot: FishingSpot;
  selected: boolean;
  x: number;
  y: number;
  onSelect: (spot: FishingSpot) => void;
}) {
  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    onSelect(spot);
  }, [onSelect, spot]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      style={[
        styles.marker,
        {
          left: x - 34,
          top: y - 18,
          transform: [{ scale: selected ? 1.08 : 1 }],
          zIndex: selected ? 20 : spot.score,
        },
      ]}
    >
      <ScoreBubble spot={spot} selected={selected} />
    </TouchableOpacity>
  );
});

const ClusterMarker = React.memo(function ClusterMarker({
  count,
  score,
  x,
  y,
  lat,
  lng,
  onZoom,
}: {
  count: number;
  score: number;
  x: number;
  y: number;
  lat: number;
  lng: number;
  onZoom: (center: LatLng) => void;
}) {
  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    onZoom({ lat, lng });
  }, [lat, lng, onZoom]);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      style={[
        styles.marker,
        {
          left: x - 38,
          top: y - 20,
          zIndex: Math.min(30, score),
        },
      ]}
    >
      <View style={styles.clusterBubble}>
        <Text style={styles.clusterScore}>{score}</Text>
        <Text style={styles.clusterCount}>/{count}</Text>
      </View>
    </TouchableOpacity>
  );
});

const InteractiveTileMap = React.memo(function InteractiveTileMap({
  anchor,
  spots,
  selectedSpot,
  onSelectSpot,
  onLocate,
  onInteractionStart,
  onInteractionEnd,
  onCameraIdle,
}: {
  anchor: LatLng;
  spots: FishingSpot[];
  selectedSpot: FishingSpot | null;
  onSelectSpot: (spot: FishingSpot) => void;
  onLocate: () => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
  onCameraIdle: (snapshot: CameraSnapshot) => void;
}) {
  if (NativeFishingMap) {
    return (
      <NativeFishingMap
        anchor={anchor}
        spots={spots}
        selectedSpot={selectedSpot}
        onSelectSpot={onSelectSpot}
        onLocate={onLocate}
        onInteractionStart={onInteractionStart}
        onInteractionEnd={onInteractionEnd}
        onCameraIdle={onCameraIdle}
      />
    );
  }

  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0 });
  const [center, setCenter] = useState(anchor);
  const [zoom, setZoom] = useState(13);
  const [basemap, setBasemap] = useState<Basemap>('satellite');
  const centerRef = useRef(center);
  const zoomRef = useRef(zoom);
  const viewportRef = useRef<Viewport>({ width: 0, height: 0 });
  const gestureRef = useRef({ startWorld: project(anchor.lat, anchor.lng, zoom), startZoom: zoom, startDistance: 0 });
  const rafRef = useRef<number | null>(null);
  const pendingCenterRef = useRef<LatLng | null>(null);
  const pendingZoomRef = useRef<number | null>(null);
  const interactionActiveRef = useRef(false);
  const interactionEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const beginInteraction = useCallback(() => {
    if (interactionEndTimerRef.current) clearTimeout(interactionEndTimerRef.current);
    if (!interactionActiveRef.current) {
      interactionActiveRef.current = true;
      onInteractionStart();
    }
  }, [onInteractionStart]);

  const finishInteractionSoon = useCallback(() => {
    if (interactionEndTimerRef.current) clearTimeout(interactionEndTimerRef.current);
    if (cameraIdleTimerRef.current) clearTimeout(cameraIdleTimerRef.current);
    cameraIdleTimerRef.current = setTimeout(() => {
      onCameraIdle({
        center: centerRef.current,
        zoom: zoomRef.current,
        viewport: viewportRef.current,
      });
    }, CAMERA_IDLE_FETCH_DELAY_MS);
    interactionEndTimerRef.current = setTimeout(() => {
      interactionActiveRef.current = false;
      onInteractionEnd();
    }, SHEET_RETURN_DELAY_MS);
  }, [onCameraIdle, onInteractionEnd]);

  const queueViewportUpdate = useCallback((nextCenter?: LatLng, nextZoom?: number) => {
    if (nextCenter) {
      pendingCenterRef.current = nextCenter;
      centerRef.current = nextCenter;
    }
    if (typeof nextZoom === 'number') {
      pendingZoomRef.current = nextZoom;
      zoomRef.current = nextZoom;
    }
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const queuedCenter = pendingCenterRef.current;
      const queuedZoom = pendingZoomRef.current;
      pendingCenterRef.current = null;
      pendingZoomRef.current = null;
      if (queuedCenter) setCenter(queuedCenter);
      if (typeof queuedZoom === 'number') setZoom(queuedZoom);
    });
  }, []);

  useEffect(() => {
    centerRef.current = anchor;
    setCenter(anchor);
  }, [anchor.lat, anchor.lng]);

  useEffect(() => {
    centerRef.current = center;
  }, [center]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    return () => {
      if (interactionEndTimerRef.current) clearTimeout(interactionEndTimerRef.current);
      if (cameraIdleTimerRef.current) clearTimeout(cameraIdleTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3 || gesture.numberActiveTouches > 1,
      onPanResponderGrant: (event) => {
        beginInteraction();
        const currentZoom = zoomRef.current;
        gestureRef.current = {
          startWorld: project(centerRef.current.lat, centerRef.current.lng, currentZoom),
          startZoom: currentZoom,
          startDistance: getTouchDistance(event.nativeEvent.touches),
        };
      },
      onPanResponderMove: (event, gesture) => {
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2) {
          const startDistance = gestureRef.current.startDistance || getTouchDistance(touches);
          const nextDistance = getTouchDistance(touches);
          if (startDistance > 0 && nextDistance > 0) {
            const nextZoom = Math.round(clamp(gestureRef.current.startZoom + Math.log2(nextDistance / startDistance), 10, 17));
            queueViewportUpdate(undefined, nextZoom);
          }
          return;
        }
        const { startWorld, startZoom } = gestureRef.current;
        queueViewportUpdate(unproject(startWorld.x - gesture.dx, startWorld.y - gesture.dy, startZoom));
      },
      onPanResponderRelease: finishInteractionSoon,
      onPanResponderTerminate: finishInteractionSoon,
    }),
    [beginInteraction, finishInteractionSoon, queueViewportUpdate]
  );

  const updateZoom = useCallback((delta: number) => {
    beginInteraction();
    setZoom((z) => {
      const nextZoom = clamp(z + delta, 10, 17);
      zoomRef.current = nextZoom;
      return nextZoom;
    });
    finishInteractionSoon();
  }, [beginInteraction, finishInteractionSoon]);

  const recenter = useCallback(() => {
    beginInteraction();
    centerRef.current = anchor;
    setCenter(anchor);
    finishInteractionSoon();
  }, [anchor, beginInteraction, finishInteractionSoon]);

  const zoomToCluster = useCallback((nextCenter: LatLng) => {
    beginInteraction();
    const nextZoom = clamp(zoomRef.current + 2, 10, 17);
    centerRef.current = nextCenter;
    zoomRef.current = nextZoom;
    setCenter(nextCenter);
    setZoom(nextZoom);
    finishInteractionSoon();
  }, [beginInteraction, finishInteractionSoon]);

  const tiles = useMemo(() => {
    if (viewport.width === 0 || viewport.height === 0) return [];
    return getTileLayout(center, zoom, viewport);
  }, [center, zoom, viewport]);

  const visibleMarkers = useMemo(() => {
    if (viewport.width === 0 || viewport.height === 0) return [];
    const items = buildWebMapDisplayItems(spots, {
      zoom,
      cellSize: zoom < 11 ? 122 : 96,
      project: (spot) => screenPoint(spot, center, zoom, viewport),
    });

    return items.filter((item) => {
      if (
        item.x < -90 ||
        item.x > viewport.width + 90 ||
        item.y < -90 ||
        item.y > viewport.height + 90
      ) {
        return false;
      }
      return true;
    });
  }, [center, spots, viewport, zoom]);

  const anchorPosition = useMemo(() => {
    if (viewport.width === 0 || viewport.height === 0) return null;
    return screenPoint(anchor, center, zoom, viewport);
  }, [anchor, center, viewport, zoom]);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const nextViewport = { width, height };
    if (viewportRef.current.width === width && viewportRef.current.height === height) return;
    viewportRef.current = nextViewport;
    setViewport(nextViewport);
  }, []);

  return (
    <View style={styles.map} onLayout={onLayout} {...panResponder.panHandlers}>
      {tiles.map((tile) => (
        <ExpoImage
          key={`${basemap}-${tile.key}`}
          source={{ uri: tileUrl(basemap, zoom, tile.x, tile.y) }}
          cachePolicy="memory-disk"
          recyclingKey={`${basemap}-${tile.key}`}
          style={[styles.tile, { left: tile.left, top: tile.top }]}
        />
      ))}

      {visibleMarkers.map((item) => (
        item.kind === 'cluster' ? (
          <ClusterMarker
            key={item.id}
            count={item.count}
            score={item.score}
            x={item.x}
            y={item.y}
            lat={item.lat}
            lng={item.lng}
            onZoom={zoomToCluster}
          />
        ) : (
          <ScoreMarker
            key={item.id}
            spot={item.spot}
            selected={selectedSpot?.id === item.spot.id}
            x={item.x}
            y={item.y}
            onSelect={onSelectSpot}
          />
        )
      ))}

      {anchorPosition && (
        <View
          style={[
            styles.userPin,
            {
              left: anchorPosition.x - 11,
              top: anchorPosition.y - 11,
            },
          ]}
        />
      )}

      <View style={styles.mapControls}>
        <TouchableOpacity style={styles.controlButton} onPress={() => updateZoom(1)}>
          <Feather name="plus" size={18} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={() => updateZoom(-1)}>
          <Feather name="minus" size={18} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={recenter}>
          <Feather name="crosshair" size={17} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={() => setBasemap((m) => (m === 'satellite' ? 'standard' : 'satellite'))}>
          <Feather name="layers" size={17} color="#0B1220" />
        </TouchableOpacity>
      </View>

      <View style={styles.mapActionRow}>
        <TouchableOpacity style={styles.actionPill} onPress={onLocate}>
          <Feather name="navigation" size={14} color="#0B1220" />
          <Text style={styles.actionPillText}>GPS</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.attribution}>
        {basemap === 'satellite' ? 'Esri imagery' : 'OpenStreetMap'} | OSM + iNaturalist
      </Text>
    </View>
  );
});

export default function CarteScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, updateProfile, isLoaded: profileLoaded } = useProfile();
  const profileCenter = useMemo(
    () => ({
      lat: profile.lat ?? DEFAULT_CENTER.lat,
      lng: profile.lng ?? DEFAULT_CENTER.lng,
    }),
    [profile.lat, profile.lng]
  );

  const [anchor, setAnchor] = useState<LatLng>(profileCenter);
  const [queryCenter, setQueryCenter] = useState<LatLng>(profileCenter);
  const [queryRadiusKm, setQueryRadiusKm] = useState(() => clamp(profile.maxTravelKm || 30, 8, 50));
  const [mapData, setMapData] = useState<FishingMapData | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<FishingSpot | null>(null);
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [radiusKm, setRadiusKm] = useState(() => clamp(profile.maxTravelKm || 30, 5, 50));
  const [loading, setLoading] = useState(true);
  const [cachedSpots, setCachedSpots] = useState<FishingSpot[]>([]);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasGpsLock, setHasGpsLock] = useState(false);
  const [mapInteracting, setMapInteracting] = useState(false);
  const autoLocationAttemptedRef = useRef(false);
  const areaCacheRef = useRef(new Map<string, FishingMapData>());
  const areaSavedAtRef = useRef(new Map<string, number>());
  const inflightAreasRef = useRef(new Map<string, Promise<FishingMapData>>());
  const lastCameraCenterRef = useRef<LatLng | null>(null);
  const lastRequestedAreaRef = useRef<{ center: LatLng; radiusKm: number } | null>(null);
  const mapDataRef = useRef<FishingMapData | null>(null);
  const mapInteractingRef = useRef(false);
  const persistedHydratedRef = useRef(false);
  const prefetchTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const prefetchInFlightRef = useRef(0);
  const persistAreasTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistSpotsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warmedAreasRef = useRef<string[]>([]);
  const loadSeqRef = useRef(0);
  const sheetProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!profileLoaded) return;
    setAnchor(profileCenter);
    setQueryCenter(profileCenter);
    lastRequestedAreaRef.current = null;
  }, [profileCenter, profileLoaded]);

  useEffect(() => {
    mapInteractingRef.current = mapInteracting;
    Animated.spring(sheetProgress, {
      toValue: mapInteracting ? 1 : 0,
      useNativeDriver: true,
      damping: 22,
      stiffness: 210,
      mass: 0.9,
    }).start();
  }, [mapInteracting, sheetProgress]);

  useEffect(() => () => {
    prefetchTimersRef.current.forEach((timer) => clearTimeout(timer));
    prefetchTimersRef.current = [];
    if (persistAreasTimerRef.current) clearTimeout(persistAreasTimerRef.current);
    if (persistSpotsTimerRef.current) clearTimeout(persistSpotsTimerRef.current);
  }, []);

  const fishOptions = useMemo(() => {
    const sourceSpots = mapData?.spots.length ? mapData.spots : cachedSpots;
    const localSpecies = sourceSpots
      .flatMap((spot) => spot.species)
      .map((species) => species.id)
      .filter((id): id is string => Boolean(id && SPECIES[id]));
    const preferredLocalSpecies = profile.targetSpecies.filter((id) => localSpecies.includes(id));
    return ['all', ...new Set([...preferredLocalSpecies, ...localSpecies])];
  }, [cachedSpots, mapData?.spots, profile.targetSpecies]);

  useEffect(() => {
    if (!fishOptions.includes(speciesFilter)) setSpeciesFilter('all');
  }, [fishOptions, speciesFilter]);

  const schedulePersistAreas = useCallback(() => {
    if (persistAreasTimerRef.current) clearTimeout(persistAreasTimerRef.current);
    persistAreasTimerRef.current = setTimeout(() => {
      if (mapInteractingRef.current) return;
      const entries = [...areaCacheRef.current.entries()].map(([key, data]) => ({
        key,
        data,
        savedAt: areaSavedAtRef.current.get(key) ?? Date.now(),
      }));
      void savePersistedAreas(entries).catch(() => undefined);
    }, 2200);
  }, []);

  useEffect(() => {
    if (!mapInteracting && areaCacheRef.current.size > 0) {
      schedulePersistAreas();
    }
  }, [mapInteracting, schedulePersistAreas]);

  const fetchAreaData = useCallback(
    async (center: LatLng, dataRadiusKm: number) => {
      const key = cacheKeyForArea(center, dataRadiusKm);
      const cached = areaCacheRef.current.get(key);
      if (cached) return cached;

      const inflight = inflightAreasRef.current.get(key);
      if (inflight) return inflight;

      const request = loadFishingMapData({
        lat: center.lat,
        lng: center.lng,
        locationName: profile.locationName,
        targetSpecies: profile.targetSpecies,
        radiusKm,
        dataRadiusKm,
        hasPreciseLocation: hasGpsLock,
        hasHistory: profile.catchCount > 3,
      });

      inflightAreasRef.current.set(key, request);
      try {
        const data = await request;
        areaCacheRef.current.set(key, data);
        areaSavedAtRef.current.set(key, Date.now());
        trimCache(areaCacheRef.current, MAP_DATA_CACHE_LIMIT);
        schedulePersistAreas();
        return data;
      } finally {
        inflightAreasRef.current.delete(key);
      }
    },
    [hasGpsLock, profile.catchCount, profile.locationName, profile.targetSpecies, radiusKm, schedulePersistAreas]
  );

  const mergeLoadedSpots = useCallback((spots: FishingSpot[]) => {
    if (spots.length === 0) return;
    setCachedSpots((current) => mergeSpotCache(current, spots));
    setSelectedSpot((current) => spots.find((spot) => spot.id === current?.id) ?? current);
  }, []);

  useEffect(() => {
    if (!profileLoaded) return;
    if (persistedHydratedRef.current) return;
    persistedHydratedRef.current = true;
    let cancelled = false;
    void Promise.all([loadPersistedSpots(), loadPersistedAreas()])
      .then(([spots, areas]) => {
        if (cancelled) return;
        areas.forEach((entry) => {
          areaCacheRef.current.set(entry.key, entry.data);
          areaSavedAtRef.current.set(entry.key, entry.savedAt);
        });
        const areaSpots = areas.flatMap((entry) => entry.data.spots);
        mergeLoadedSpots([...spots, ...areaSpots]);
        const nearbyArea = areas.find((entry) =>
          entry.data.spots.some((spot) => distanceKm(queryCenter, spot) <= queryRadiusKm * 1.5)
        );
        if (!mapDataRef.current && nearbyArea?.data) {
          mapDataRef.current = nearbyArea.data;
          setMapData(nearbyArea.data);
          setLoading(false);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mergeLoadedSpots, profileLoaded, queryCenter, queryRadiusKm]);

  useEffect(() => {
    if (cachedSpots.length === 0 || mapInteracting) return;
    if (persistSpotsTimerRef.current) clearTimeout(persistSpotsTimerRef.current);
    persistSpotsTimerRef.current = setTimeout(() => {
      void savePersistedSpots(cachedSpots).catch(() => undefined);
    }, 2400);
  }, [cachedSpots, mapInteracting]);

  const warmAreaGrid = useCallback((center: LatLng, dataRadiusKm: number, leadCenter?: LatLng) => {
    const candidates = leadCenter
      ? [leadCenter, ...surroundingAreaCenters(center, dataRadiusKm)]
      : surroundingAreaCenters(center, dataRadiusKm);

    candidates.forEach((candidate, index) => {
      const key = cacheKeyForArea(candidate, dataRadiusKm);
      if (
        warmedAreasRef.current.includes(key) ||
        areaCacheRef.current.has(key) ||
        inflightAreasRef.current.has(key)
      ) {
        return;
      }

      warmedAreasRef.current.push(key);
      if (warmedAreasRef.current.length > PREFETCH_WARMED_LIMIT) {
        warmedAreasRef.current.splice(0, warmedAreasRef.current.length - PREFETCH_WARMED_LIMIT);
      }

      const timer = setTimeout(() => {
        prefetchTimersRef.current = prefetchTimersRef.current.filter((item) => item !== timer);
        if (prefetchInFlightRef.current >= PREFETCH_CONCURRENCY) {
          warmedAreasRef.current = warmedAreasRef.current.filter((item) => item !== key);
          return;
        }
        prefetchInFlightRef.current += 1;
        void fetchAreaData(candidate, dataRadiusKm)
          .then((data) => mergeLoadedSpots(data.spots))
          .catch(() => undefined)
          .finally(() => {
            prefetchInFlightRef.current = Math.max(0, prefetchInFlightRef.current - 1);
          });
      }, 280 + index * 360);

      prefetchTimersRef.current.push(timer);
      if (prefetchTimersRef.current.length > PREFETCH_TIMER_LIMIT) {
        const oldTimer = prefetchTimersRef.current.shift();
        if (oldTimer) clearTimeout(oldTimer);
      }
    });
  }, [fetchAreaData, mergeLoadedSpots]);

  const loadPreview = useCallback(async (
    center: LatLng,
    dataRadiusKm: number,
    seq?: number,
    replaceCurrent = false
  ) => {
    try {
      const preview = await loadFishingMapPreviewData({
        lat: center.lat,
        lng: center.lng,
        locationName: profile.locationName,
        targetSpecies: profile.targetSpecies,
        radiusKm,
        dataRadiusKm,
        hasPreciseLocation: hasGpsLock,
        hasHistory: profile.catchCount > 3,
      });
      if (!preview || preview.spots.length === 0) return null;
      mergeLoadedSpots(preview.spots);
      if (typeof seq === 'number' && seq === loadSeqRef.current && (replaceCurrent || !mapDataRef.current)) {
        mapDataRef.current = preview;
        setMapData(preview);
        setLoading(false);
      }
      return preview;
    } catch {
      return null;
    }
  }, [hasGpsLock, mergeLoadedSpots, profile.catchCount, profile.locationName, profile.targetSpecies, radiusKm]);

  const load = useCallback(
    async (center: LatLng, dataRadiusKm = queryRadiusKm, foreground = true) => {
      const seq = foreground ? ++loadSeqRef.current : loadSeqRef.current;
      const areaKey = cacheKeyForArea(center, dataRadiusKm);
      const hasCachedArea = areaCacheRef.current.has(areaKey);
      const shouldShowLoading = foreground && !mapDataRef.current;
      if (shouldShowLoading) {
        setLoading(true);
      }
      if (foreground) {
        setError(null);
        if (!hasCachedArea) {
          void loadPreview(center, dataRadiusKm, seq, !shouldShowLoading);
        }
      }
      try {
        const data = await fetchAreaData(center, dataRadiusKm);
        mergeLoadedSpots(data.spots);
        if (!foreground || seq !== loadSeqRef.current) return data;
        mapDataRef.current = data;
        setMapData(data);
        setSelectedSpot((current) => data.spots.find((spot) => spot.id === current?.id) ?? current);
        warmAreaGrid(center, dataRadiusKm);
        return data;
      } catch {
        if (foreground && seq === loadSeqRef.current && !mapDataRef.current) {
          setError('Impossible de charger les spots sur cette zone.');
        }
        return null;
      } finally {
        if (shouldShowLoading && seq === loadSeqRef.current) setLoading(false);
      }
    },
    [fetchAreaData, loadPreview, mergeLoadedSpots, queryRadiusKm, warmAreaGrid]
  );

  useEffect(() => {
    if (!profileLoaded) return;
    void load(queryCenter, queryRadiusKm);
  }, [profileLoaded, queryCenter, queryRadiusKm, load]);

  const applyDeviceLocation = useCallback(async (position: Location.LocationObject, updateName: boolean) => {
    const next = { lat: position.coords.latitude, lng: position.coords.longitude };
    let locationName = profile.locationName;
    if (updateName) {
      try {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: next.lat,
          longitude: next.lng,
        });
        const city = place?.city ?? place?.district ?? place?.subregion ?? place?.region;
        if (city) locationName = place?.country ? `${city}, ${place.country}` : city;
      } catch {
        // Keep the existing profile label if reverse geocoding is unavailable.
      }
    }
    setHasGpsLock(true);
    setAnchor(next);
    setQueryCenter(next);
    setQueryRadiusKm((current) => Math.max(current, clamp(profile.maxTravelKm || 30, 8, 50)));
    await updateProfile({ lat: next.lat, lng: next.lng, locationName });
  }, [profile.locationName, profile.maxTravelKm, updateProfile]);

  const requestDeviceLocation = useCallback(async (showErrors: boolean) => {
    setLocating(true);
    if (showErrors) setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        if (showErrors) setError('Activez la localisation pour voir les spots autour de vous.');
        return;
      }

      let quickPosition: Location.LocationObject | null = null;
      try {
        quickPosition = await Location.getLastKnownPositionAsync({
          maxAge: 60000,
          requiredAccuracy: 150,
        });
      } catch {
        quickPosition = null;
      }

      if (quickPosition) {
        await applyDeviceLocation(quickPosition, false);
      }

      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await applyDeviceLocation(position, true);
    } catch {
      if (showErrors) setError('Position GPS indisponible pour le moment.');
    } finally {
      setLocating(false);
    }
  }, [applyDeviceLocation]);

  useEffect(() => {
    if (!profileLoaded || profile.lat !== null && profile.lng !== null) return;
    if (autoLocationAttemptedRef.current) return;
    autoLocationAttemptedRef.current = true;
    void requestDeviceLocation(false);
  }, [profile.lat, profile.lng, profileLoaded, requestDeviceLocation]);

  const locateUser = useCallback(async () => {
    await requestDeviceLocation(true);
  }, [requestDeviceLocation]);

  const showMapChrome = useCallback(() => {
    setMapInteracting(false);
  }, []);

  const hideMapChrome = useCallback(() => {
    setMapInteracting(true);
  }, []);

  const prefetchNextArea = useCallback((center: LatLng, dataRadiusKm: number) => {
    const previous = lastCameraCenterRef.current;
    lastCameraCenterRef.current = center;
    if (!previous) return;

    const dLat = center.lat - previous.lat;
    const dLng = center.lng - previous.lng;
    if (Math.abs(dLat) + Math.abs(dLng) < 0.01) return;

    const lookAhead = {
      lat: clamp(center.lat + dLat * 0.85, -85, 85),
      lng: center.lng + dLng * 0.85,
    };
    warmAreaGrid(center, dataRadiusKm, lookAhead);
  }, [warmAreaGrid]);

  const handleCameraIdle = useCallback((snapshot: CameraSnapshot) => {
    const explorationRadiusKm = Math.max(radiusKm, getViewportRadiusKm(snapshot.center, snapshot.zoom, snapshot.viewport));
    if (snapshot.zoom < MIN_FETCH_ZOOM && mapDataRef.current) {
      lastCameraCenterRef.current = snapshot.center;
      return;
    }
    const previous = lastRequestedAreaRef.current;
    const movedKm = previous ? distanceKm(previous.center, snapshot.center) : Number.POSITIVE_INFINITY;
    const movedEnough = movedKm > Math.max(2.5, explorationRadiusKm * 0.35);
    const radiusChanged = previous ? Math.abs(previous.radiusKm - explorationRadiusKm) > 7 : true;
    if (!movedEnough && !radiusChanged) return;

    lastRequestedAreaRef.current = { center: snapshot.center, radiusKm: explorationRadiusKm };
    setQueryCenter(snapshot.center);
    setQueryRadiusKm(explorationRadiusKm);
    prefetchNextArea(snapshot.center, explorationRadiusKm);
  }, [prefetchNextArea, radiusKm]);

  const cycleFishFilter = () => {
    const currentIndex = fishOptions.indexOf(speciesFilter);
    setSpeciesFilter(fishOptions[(currentIndex + 1) % fishOptions.length] ?? 'all');
    setSelectedSpot(null);
  };

  const cycleDistance = () => {
    const currentIndex = DISTANCE_OPTIONS.findIndex((distance) => distance >= radiusKm);
    const next = DISTANCE_OPTIONS[(currentIndex + 1) % DISTANCE_OPTIONS.length] ?? 30;
    setRadiusKm(next);
    setSelectedSpot(null);
  };

  const visibleSpots = useMemo(() => {
    const cachedNavigable = cachedSpots.filter(isNavigableWaterSpot);
    const spots = cachedNavigable.length > 0 ? cachedNavigable : (mapData?.spots ?? []).filter(isNavigableWaterSpot);
    const filtered = speciesFilter === 'all'
      ? spots
      : spots.filter((spot) => spot.species.some((species) => species.id === speciesFilter));
    return [...filtered].sort((a, b) => {
      const aScore = speciesFilter === 'all' ? a.score : a.species.find((species) => species.id === speciesFilter)?.score ?? a.score;
      const bScore = speciesFilter === 'all' ? b.score : b.species.find((species) => species.id === speciesFilter)?.score ?? b.score;
      const aDistancePenalty = Math.min(24, distanceKm(queryCenter, a) * 0.45);
      const bDistancePenalty = Math.min(24, distanceKm(queryCenter, b) * 0.45);
      return (bScore - bDistancePenalty) - (aScore - aDistancePenalty);
    });
  }, [cachedSpots, mapData?.spots, queryCenter, speciesFilter]);

  const mapSpots = useMemo(
    () => getAllMapSpots(visibleSpots, selectedSpot),
    [selectedSpot, visibleSpots]
  );

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const sheetHeight = selectedSpot ? '55%' : '43%';
  const bestScore = visibleSpots[0]?.score;
  const sheetSpots = useMemo(() => visibleSpots.slice(0, 12), [visibleSpots]);
  const sheetTranslateY = sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 520] });
  const sheetOpacity = sheetProgress.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 0.5, 0] });
  const filterOpacity = sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <View style={[styles.root, { backgroundColor: '#080D17' }]}>
      <InteractiveTileMap
        anchor={anchor}
        spots={mapSpots}
        selectedSpot={selectedSpot}
        onSelectSpot={setSelectedSpot}
        onLocate={locateUser}
        onInteractionStart={hideMapChrome}
        onInteractionEnd={showMapChrome}
        onCameraIdle={handleCameraIdle}
      />

      <View style={[styles.headerOverlay, { paddingTop: topPad + 10 }]}>
        <View style={styles.locationPill}>
          <Feather name="map-pin" size={13} color="#FFFFFF" />
          <Text numberOfLines={1} style={styles.locationText}>{profile.locationName || 'Autour de moi'}</Text>
        </View>
      </View>

      <Animated.View
        pointerEvents={mapInteracting ? 'none' : 'auto'}
        style={[styles.filterOverlay, { bottom: selectedSpot ? '55%' : '43%', opacity: filterOpacity }]}
      >
        <TouchableOpacity style={styles.filterPill} onPress={cycleFishFilter}>
          <Text style={styles.filterText}>{fishFilterLabel(speciesFilter)}</Text>
          <Feather name="chevron-down" size={16} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.filterPill} onPress={cycleDistance}>
          <Text style={styles.filterText}>{radiusKm} km</Text>
          <Feather name="chevron-down" size={16} color="#0B1220" />
        </TouchableOpacity>
      </Animated.View>

      <Animated.View
        pointerEvents={mapInteracting ? 'none' : 'auto'}
        style={[
          styles.sheet,
          {
            height: sheetHeight,
            paddingBottom: insets.bottom + 90,
            backgroundColor: colors.card,
            opacity: sheetOpacity,
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        {selectedSpot ? (
          <SpotDetail
            spot={selectedSpot}
            mapData={mapData}
            colors={colors}
            onClose={() => setSelectedSpot(null)}
          />
        ) : (
          <SpotList
            spots={sheetSpots}
            loading={loading && visibleSpots.length === 0}
            error={error}
            bestScore={bestScore}
            mapData={mapData}
            colors={colors}
            onSelect={setSelectedSpot}
            onLocate={locateUser}
          />
        )}
      </Animated.View>
    </View>
  );
}

function SpotList({
  spots,
  loading,
  error,
  bestScore,
  mapData,
  colors,
  onSelect,
  onLocate,
}: {
  spots: FishingSpot[];
  loading: boolean;
  error: string | null;
  bestScore?: number;
  mapData: FishingMapData | null;
  colors: ReturnType<typeof useColors>;
  onSelect: (spot: FishingSpot) => void;
  onLocate: () => void;
}) {
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.sheetHandle}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
      </View>
      <View style={styles.sheetTitleRow}>
        <View>
          <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Meilleurs spots de la zone</Text>
          <Text style={[styles.sheetSubtitle, { color: colors.mutedForeground }]}>
            {mapData ? `${mapData.waterFeatureCount} zones d eau | ${mapData.observationsCount} observations poissons` : 'Recherche des donnees locales'}
          </Text>
        </View>
        {typeof bestScore === 'number' && (
          <View style={styles.bestScoreBadge}>
            <Feather name="award" size={16} color="#0B1220" />
            <Text style={styles.bestScoreText}>{bestScore}</Text>
          </View>
        )}
      </View>

      {error ? (
        <TouchableOpacity style={[styles.notice, { backgroundColor: colors.muted }]} onPress={onLocate}>
          <Feather name="alert-circle" size={16} color={colors.scoreMedium} />
          <Text style={[styles.noticeText, { color: colors.foreground }]}>{error}</Text>
        </TouchableOpacity>
      ) : null}

      {loading && spots.length === 0 ? (
        <View style={[styles.loadingState, { backgroundColor: colors.muted }]}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingStateText, { color: colors.mutedForeground }]}>Analyse des points d eau, poissons et meteo...</Text>
        </View>
      ) : null}

      {!loading && spots.length === 0 && !error ? (
        <View style={[styles.loadingState, { backgroundColor: colors.muted }]}>
          <Feather name="map" size={20} color={colors.mutedForeground} />
          <Text style={[styles.loadingStateText, { color: colors.mutedForeground }]}>
            Aucun point d eau credible trouve ici. Deplacez la carte vers un lac, une riviere ou un canal.
          </Text>
        </View>
      ) : null}

      {spots.map((spot) => {
        const topSpecies = spot.species.slice(0, 3);
        return (
          <TouchableOpacity
            key={spot.id}
            activeOpacity={0.85}
            style={[styles.spotRow, { borderBottomColor: colors.border }]}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(spot);
            }}
          >
            <View style={styles.spotRowMain}>
              <View style={styles.spotNameRow}>
                <Text numberOfLines={1} style={[styles.spotRowName, { color: colors.foreground }]}>{spot.name}</Text>
                <Text style={[styles.sourceChip, { color: colors.mutedForeground }]}>{sourceLabel(spot.source)}</Text>
              </View>
              <Text style={[styles.spotMeta, { color: colors.mutedForeground }]}>
                {spot.waterLabel} | {formatDistanceKm(spot.distanceKm)}
              </Text>
              <View style={styles.speciesChipRow}>
                {topSpecies.map((species) => (
                  <View key={`${spot.id}-${species.nameFr}`} style={[styles.speciesChip, { backgroundColor: colors.muted }]}>
                    {species.imageUrl ? (
                      <ExpoImage source={{ uri: species.imageUrl }} cachePolicy="memory-disk" style={styles.speciesChipPhoto} />
                    ) : null}
                    <Text style={[styles.speciesChipText, { color: colors.foreground }]}>{species.nameFr}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.rowScoreBox}>
              <Text style={styles.rowScore}>{spot.score}</Text>
              <FishGlyph size={14} />
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

function SpotDetail({
  spot,
  mapData,
  colors,
  onClose,
}: {
  spot: FishingSpot;
  mapData: FishingMapData | null;
  colors: ReturnType<typeof useColors>;
  onClose: () => void;
}) {
  const weather = mapData?.weather;
  const bestSpecies = spot.species[0];

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.sheetHandle}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
      </View>
      <View style={styles.detailHeader}>
        <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={styles.detailTitleWrap}>
          <Text numberOfLines={1} style={[styles.detailTitle, { color: colors.foreground }]}>{spot.name}</Text>
          <Text style={[styles.detailSubtitle, { color: colors.mutedForeground }]}>
            {spot.waterLabel} | {formatDistanceKm(spot.distanceKm)} | {sourceLabel(spot.source)}
          </Text>
        </View>
      </View>

      <View style={styles.detailStats}>
        <View style={[styles.scorePanel, { backgroundColor: colors.muted }]}>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Fish score</Text>
          <Text style={styles.detailScore}>{spot.score}</Text>
          <Text style={[styles.bestSpecies, { color: colors.foreground }]}>Confiance {spot.confidence}/100</Text>
          {bestSpecies ? <Text style={[styles.bestSpecies, { color: colors.foreground }]}>{bestSpecies.nameFr}</Text> : null}
        </View>
        {weather ? (
          <View style={[styles.weatherPanel, { backgroundColor: colors.muted }]}>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Meteo actuelle</Text>
            <Text style={[styles.weatherTemp, { color: colors.foreground }]}>{formatTemp(weather.current.temperature)}</Text>
            <Text style={[styles.weatherMeta, { color: colors.mutedForeground }]}>
              {Math.round(weather.current.windSpeed)} km/h {getWindDirectionLabel(weather.current.windDirection)}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Poissons attendus sur ce spot</Text>
      {spot.species.length === 0 ? (
        <View style={[styles.dataNote, { backgroundColor: colors.muted }]}>
          <Feather name="database" size={14} color={colors.mutedForeground} />
          <Text style={[styles.dataNoteText, { color: colors.mutedForeground }]}>
            Donnees poisson insuffisantes sur cette zone. Aucune espece observee ou attendue avec confiance suffisante.
          </Text>
        </View>
      ) : (
        spot.species.map((species) => (
          <View key={`${species.nameFr}-${species.scientificName ?? species.id}`} style={[styles.speciesRow, { borderColor: colors.border }]}>
            <View style={styles.speciesIconWrap}>
              {species.imageUrl ? (
                <ExpoImage source={{ uri: species.imageUrl }} cachePolicy="memory-disk" style={styles.speciesPhoto} />
              ) : (
                <FishGlyph size={18} color="#0B1220" />
              )}
            </View>
            <View style={styles.speciesInfo}>
              <Text style={[styles.speciesName, { color: colors.foreground }]}>{species.nameFr}</Text>
              <Text numberOfLines={1} style={[styles.speciesEvidence, { color: colors.mutedForeground }]}>
                {evidenceLabel(species.evidence)}
                {species.observationCount > 0 ? ` | ${species.observationCount} observation(s)` : ''}
                {species.photoAttribution ? ' | photo iNaturalist' : ''}
              </Text>
            </View>
            <Text style={styles.speciesScore}>{species.score}</Text>
          </View>
        ))
      )}

      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Pourquoi ce score</Text>
      <View style={styles.factorList}>
        {spot.factors.map((factor) => (
          <View key={factor} style={styles.factorRow}>
            <Feather name="check-circle" size={15} color={colors.primary} />
            <Text style={[styles.factorText, { color: colors.foreground }]}>{factor}</Text>
          </View>
        ))}
      </View>

      {bestSpecies?.scientificName ? (
        <View style={[styles.dataNote, { backgroundColor: colors.muted }]}>
          <Feather name="database" size={14} color={colors.mutedForeground} />
          <Text style={[styles.dataNoteText, { color: colors.mutedForeground }]}>
            Derniere espece observee: {bestSpecies.commonName ?? bestSpecies.nameFr} ({bestSpecies.scientificName})
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0B1220', overflow: 'hidden' },
  tile: { position: 'absolute', width: TILE_SIZE + 1, height: TILE_SIZE + 1 },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    gap: 10,
  },
  locationPill: {
    maxWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(7, 12, 23, 0.62)',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'Inter_600SemiBold', flexShrink: 1 },
  filterOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F7F7FB',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 42,
    flexGrow: 1,
  },
  filterText: { color: '#0B1220', fontSize: 14, fontFamily: 'Inter_700Bold' },
  mapControls: { position: 'absolute', right: 14, top: 96, gap: 8 },
  controlButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 19,
  },
  mapActionRow: { position: 'absolute', left: 14, top: 96, flexDirection: 'row', gap: 8 },
  actionPill: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 20,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  actionPillText: { color: '#0B1220', fontSize: 12, fontFamily: 'Inter_800ExtraBold' },
  attribution: {
    position: 'absolute',
    right: 10,
    bottom: 8,
    color: 'rgba(255,255,255,0.82)',
    fontSize: 9,
    fontFamily: 'Inter_500Medium',
    backgroundColor: 'rgba(7,12,23,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  userPin: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#3B82F6',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  marker: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerBubble: {
    minWidth: 58,
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#FFBE78',
    borderWidth: 1,
    borderColor: 'rgba(11,18,32,0.18)',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 7,
    elevation: 7,
  },
  markerSelected: { borderColor: '#FFFFFF', borderWidth: 2, backgroundColor: '#FFA142' },
  markerScore: { color: '#0B1220', fontSize: 17, fontFamily: 'Inter_900Black' },
  clusterBubble: {
    minWidth: 70,
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    backgroundColor: '#FFD08F',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.92)',
    shadowColor: '#000',
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 8,
  },
  clusterScore: { color: '#0B1220', fontSize: 18, fontFamily: 'Inter_900Black' },
  clusterCount: { color: 'rgba(11,18,32,0.72)', fontSize: 12, fontFamily: 'Inter_800ExtraBold' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 16,
  },
  sheetHandle: { alignItems: 'center', paddingVertical: 8 },
  handle: { width: 42, height: 4, borderRadius: 2 },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 },
  sheetTitle: { fontSize: 18, fontFamily: 'Inter_800ExtraBold' },
  sheetSubtitle: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 3 },
  bestScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFBE78',
    borderRadius: 17,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  bestScoreText: { color: '#0B1220', fontSize: 18, fontFamily: 'Inter_900Black' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12, marginBottom: 8 },
  noticeText: { flex: 1, fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  loadingState: { alignItems: 'center', gap: 10, borderRadius: 14, padding: 20, marginTop: 8 },
  loadingStateText: { fontSize: 13, fontFamily: 'Inter_500Medium', textAlign: 'center' },
  spotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  spotRowMain: { flex: 1 },
  spotNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spotRowName: { flex: 1, fontSize: 16, fontFamily: 'Inter_800ExtraBold' },
  sourceChip: { fontSize: 10, fontFamily: 'Inter_700Bold', textTransform: 'uppercase' },
  spotMeta: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 3 },
  speciesChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  speciesChip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5 },
  speciesChipPhoto: { width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.12)' },
  speciesChipText: { fontSize: 11, fontFamily: 'Inter_700Bold' },
  rowScoreBox: {
    minWidth: 60,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#FFBE78',
    borderRadius: 21,
    paddingHorizontal: 10,
  },
  rowScore: { color: '#0B1220', fontSize: 20, fontFamily: 'Inter_900Black' },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  detailTitleWrap: { flex: 1 },
  detailTitle: { fontSize: 21, fontFamily: 'Inter_900Black' },
  detailSubtitle: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 2 },
  detailStats: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  scorePanel: { flex: 1, borderRadius: 16, padding: 14 },
  weatherPanel: { flex: 1, borderRadius: 16, padding: 14 },
  statLabel: { fontSize: 12, fontFamily: 'Inter_700Bold', marginBottom: 3 },
  detailScore: { color: '#FF9F3F', fontSize: 36, fontFamily: 'Inter_900Black' },
  bestSpecies: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  weatherTemp: { fontSize: 26, fontFamily: 'Inter_900Black' },
  weatherMeta: { fontSize: 12, fontFamily: 'Inter_600SemiBold', marginTop: 4 },
  sectionTitle: { fontSize: 16, fontFamily: 'Inter_800ExtraBold', marginTop: 8, marginBottom: 10 },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  speciesIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFBE78',
    overflow: 'hidden',
  },
  speciesPhoto: { width: 36, height: 36 },
  speciesInfo: { flex: 1 },
  speciesName: { fontSize: 15, fontFamily: 'Inter_800ExtraBold' },
  speciesEvidence: { fontSize: 12, fontFamily: 'Inter_500Medium', marginTop: 2 },
  speciesScore: { color: '#FF9F3F', fontSize: 22, fontFamily: 'Inter_900Black' },
  factorList: { gap: 8, marginBottom: 14 },
  factorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  factorText: { flex: 1, fontSize: 13, fontFamily: 'Inter_600SemiBold', lineHeight: 18 },
  dataNote: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', borderRadius: 14, padding: 12, marginBottom: 16 },
  dataNoteText: { flex: 1, fontSize: 12, fontFamily: 'Inter_500Medium', lineHeight: 17 },
});
