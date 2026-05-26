import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl, {
  type GeoJSONSource,
  type LngLatLike,
  type MapLayerMouseEvent,
  type Map as MapLibreWebMap,
  type StyleSpecification,
} from 'maplibre-gl';
import type { Feature, Point } from 'geojson';
import {
  buildAnchorFeatureCollection,
  buildFishSpotFeatureCollection,
  buildWaterZoneFeatureCollection,
  type AnchorFeatureCollection,
  type FishSpotFeatureProperties,
  type FishSpotFeatureCollection,
  type WaterZoneFeatureCollection,
} from '@/services/fishMapEngine';
import type { FishingSpot, LatLng } from '@/services/fishingSpots';

const DEFAULT_ZOOM = 13;
const MIN_ZOOM = 2.2;
const MAX_ZOOM = 18;
const CAMERA_IDLE_DELAY_MS = 220;
const CHROME_RETURN_DELAY_MS = 900;
const EMPTY_SELECTED_ID = '__none__';
type BasemapMode = 'topographic' | 'satellite';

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
  onLocate: () => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
  onCameraIdle: (snapshot: CameraSnapshot) => void;
}

type PressedFishFeature = Feature<Point, FishSpotFeatureProperties & {
  cluster?: boolean;
  cluster_id?: number;
  point_count?: number;
  maxScore?: number;
}>;

type SourceFeatureCollection = FishSpotFeatureCollection | AnchorFeatureCollection | WaterZoneFeatureCollection;

interface CallbackRefs {
  onSelectSpot: (spot: FishingSpot) => void;
  onInteractionStart: () => void;
  onInteractionEnd: () => void;
  onCameraIdle: (snapshot: CameraSnapshot) => void;
}

const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    esriSatellite: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Esri World Imagery',
    },
  },
  layers: [
    {
      id: 'esri-satellite',
      type: 'raster',
      source: 'esriSatellite',
      paint: {
        'raster-fade-duration': 80,
        'raster-resampling': 'linear',
      },
    },
  ],
};

const TOPOGRAPHIC_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    esriTopographic: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Esri World Topographic Map',
    },
  },
  layers: [
    {
      id: 'esri-topographic',
      type: 'raster',
      source: 'esriTopographic',
      paint: {
        'raster-fade-duration': 80,
        'raster-resampling': 'linear',
        'raster-saturation': -0.04,
        'raster-contrast': 0.08,
      },
    },
  ],
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function featureCoordinates(feature: Feature): [number, number] | null {
  if (!feature.geometry || feature.geometry.type !== 'Point') return null;
  const [lng, lat] = feature.geometry.coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return null;
  return [lng, lat];
}

function getViewport(map: MapLibreWebMap): Viewport {
  const canvas = map.getCanvas();
  return { width: canvas.clientWidth, height: canvas.clientHeight };
}

function getSnapshot(map: MapLibreWebMap): CameraSnapshot {
  const center = map.getCenter();
  return {
    center: { lat: center.lat, lng: center.lng },
    zoom: map.getZoom(),
    viewport: getViewport(map),
  };
}

function selectedSpotPaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  return {
    'circle-color': ['case', ['==', ['get', 'id'], selectedId], '#FFA142', '#FFBE78'],
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 15, 11, 18, 15, 23],
    'circle-stroke-color': ['case', ['==', ['get', 'id'], selectedId], '#FFFFFF', 'rgba(11,18,32,0.2)'],
    'circle-stroke-width': ['case', ['==', ['get', 'id'], selectedId], 3, 1],
    'circle-opacity': ['interpolate', ['linear'], ['get', 'confidence'], 30, 0.64, 75, 0.98],
  };
}

function waterZoneFillPaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  return {
    'fill-color': ['case', ['==', ['get', 'id'], selectedId], '#67E8F9', '#7DD3FC'],
    'fill-opacity': ['case', ['==', ['get', 'id'], selectedId], 0.42, ['interpolate', ['linear'], ['get', 'confidence'], 30, 0.16, 80, 0.28]],
  };
}

function waterZoneOutlinePaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  const selected = ['==', ['get', 'id'], selectedId];
  return {
    'line-color': ['case', selected, '#FFFFFF', '#BAF7FF'],
    'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', selected, 2, 1.1], 12, ['case', selected, 3.2, 1.8], 16, ['case', selected, 4, 2.5]],
    'line-opacity': ['case', selected, 0.94, 0.68],
  };
}

function waterZoneLinePaint(selectedSpotId?: string) {
  const selectedId = selectedSpotId ?? EMPTY_SELECTED_ID;
  const selected = ['==', ['get', 'id'], selectedId];
  return {
    'line-color': ['case', selected, '#67E8F9', '#7DD3FC'],
    'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', selected, 5, 3], 12, ['case', selected, 7, 5], 16, ['case', selected, 10, 8]],
    'line-opacity': ['case', selected, 0.9, 0.5],
  };
}

function addRuntimeLayers(map: MapLibreWebMap, selectedSpotId?: string) {
  if (!map.getSource('water-zones')) {
    map.addSource('water-zones', {
      type: 'geojson',
      data: buildWaterZoneFeatureCollection([]),
      maxzoom: 18,
      buffer: 96,
      tolerance: 0.35,
    });
  }

  if (!map.getLayer('water-zone-fills')) {
    map.addLayer({
      id: 'water-zone-fills',
      type: 'fill',
      source: 'water-zones',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: waterZoneFillPaint(selectedSpotId) as never,
    });
  }

  if (!map.getLayer('water-zone-outlines')) {
    map.addLayer({
      id: 'water-zone-outlines',
      type: 'line',
      source: 'water-zones',
      filter: ['==', ['geometry-type'], 'Polygon'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: waterZoneOutlinePaint(selectedSpotId) as never,
    });
  }

  if (!map.getLayer('water-zone-lines')) {
    map.addLayer({
      id: 'water-zone-lines',
      type: 'line',
      source: 'water-zones',
      filter: ['==', ['geometry-type'], 'LineString'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: waterZoneLinePaint(selectedSpotId) as never,
    });
  }

  if (!map.getSource('fish-spots')) {
    map.addSource('fish-spots', {
      type: 'geojson',
      data: buildFishSpotFeatureCollection([]),
      cluster: true,
      clusterRadius: 58,
      clusterMinPoints: 2,
      clusterMaxZoom: 13,
      clusterProperties: {
        maxScore: ['max', ['get', 'score']],
      },
      maxzoom: 18,
      buffer: 96,
      tolerance: 0.35,
    });
  }

  if (!map.getLayer('fish-clusters')) {
    map.addLayer({
      id: 'fish-clusters',
      type: 'circle',
      source: 'fish-spots',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': '#FFD08F',
        'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 19, 16, 25, 80, 34],
        'circle-stroke-color': 'rgba(255,255,255,0.9)',
        'circle-stroke-width': 2,
        'circle-opacity': 0.97,
      },
    });
  }

  if (!map.getLayer('fish-cluster-labels')) {
    map.addLayer({
      id: 'fish-cluster-labels',
      type: 'symbol',
      source: 'fish-spots',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['concat', ['to-string', ['get', 'maxScore']], ' / ', ['to-string', ['get', 'point_count']]],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 11, 9, 13, 12, 15],
        'text-font': ['Arial'],
        'text-allow-overlap': true,
        'text-ignore-placement': true,
        'text-anchor': 'center',
      },
      paint: {
        'text-color': '#0B1220',
        'text-halo-color': 'rgba(255,255,255,0.32)',
        'text-halo-width': 0.6,
      },
    });
  }

  if (!map.getLayer('fish-spots')) {
    map.addLayer({
      id: 'fish-spots',
      type: 'circle',
      source: 'fish-spots',
      filter: ['!', ['has', 'point_count']],
      paint: selectedSpotPaint(selectedSpotId) as never,
    });
  }

  if (!map.getLayer('fish-score-labels')) {
    map.addLayer({
      id: 'fish-score-labels',
      type: 'symbol',
      source: 'fish-spots',
      filter: ['!', ['has', 'point_count']],
      layout: {
        'text-field': ['get', 'scoreLabel'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 11, 13, 15, 15],
        'text-font': ['Arial'],
        'text-allow-overlap': true,
        'text-ignore-placement': true,
        'text-anchor': 'center',
        'symbol-sort-key': ['get', 'sortKey'],
      },
      paint: {
        'text-color': '#0B1220',
        'text-halo-color': 'rgba(255,255,255,0.32)',
        'text-halo-width': 0.6,
      },
    });
  }

  if (!map.getSource('angler-position')) {
    map.addSource('angler-position', {
      type: 'geojson',
      data: buildAnchorFeatureCollection({ lat: 0, lng: 0 }),
    });
  }

  if (!map.getLayer('angler-halo')) {
    map.addLayer({
      id: 'angler-halo',
      type: 'circle',
      source: 'angler-position',
      paint: {
        'circle-color': '#2F80ED',
        'circle-radius': 18,
        'circle-opacity': 0.18,
      },
    });
  }

  if (!map.getLayer('angler-dot')) {
    map.addLayer({
      id: 'angler-dot',
      type: 'circle',
      source: 'angler-position',
      paint: {
        'circle-color': '#2F80ED',
        'circle-radius': 9,
        'circle-stroke-color': '#FFFFFF',
        'circle-stroke-width': 3,
      },
    });
  }
}

function setFishPaint(map: MapLibreWebMap, selectedSpotId?: string) {
  if (!map.getLayer('fish-spots')) return;
  const paint = selectedSpotPaint(selectedSpotId);
  Object.entries(paint).forEach(([key, value]) => {
    map.setPaintProperty('fish-spots', key, value);
  });
}

function setWaterZonePaint(map: MapLibreWebMap, selectedSpotId?: string) {
  if (map.getLayer('water-zone-fills')) {
    Object.entries(waterZoneFillPaint(selectedSpotId)).forEach(([key, value]) => {
      map.setPaintProperty('water-zone-fills', key, value);
    });
  }
  if (map.getLayer('water-zone-outlines')) {
    Object.entries(waterZoneOutlinePaint(selectedSpotId)).forEach(([key, value]) => {
      map.setPaintProperty('water-zone-outlines', key, value);
    });
  }
  if (map.getLayer('water-zone-lines')) {
    Object.entries(waterZoneLinePaint(selectedSpotId)).forEach(([key, value]) => {
      map.setPaintProperty('water-zone-lines', key, value);
    });
  }
}

function setSourceData(map: MapLibreWebMap, id: string, data: SourceFeatureCollection) {
  const source = map.getSource(id) as GeoJSONSource | undefined;
  source?.setData(data);
}

const NativeFishingMap = React.memo(function NativeFishingMap({
  anchor,
  spots,
  selectedSpot,
  onSelectSpot,
  onLocate,
  onInteractionStart,
  onInteractionEnd,
  onCameraIdle,
}: NativeFishingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreWebMap | null>(null);
  const styleLoadedRef = useRef(false);
  const interactionRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const anchorRef = useRef(anchor);
  const spotFeaturesRef = useRef<FishSpotFeatureCollection>({ type: 'FeatureCollection', features: [] });
  const waterZoneFeaturesRef = useRef<WaterZoneFeatureCollection>({ type: 'FeatureCollection', features: [] });
  const anchorFeaturesRef = useRef<AnchorFeatureCollection>({ type: 'FeatureCollection', features: [] });
  const spotsByIdRef = useRef(new Map<string, FishingSpot>());
  const selectedSpotIdRef = useRef(selectedSpot?.id);
  const lastBasemapRef = useRef<BasemapMode>('topographic');
  const callbacksRef = useRef<CallbackRefs>({
    onSelectSpot,
    onInteractionStart,
    onInteractionEnd,
    onCameraIdle,
  });
  const [basemap, setBasemap] = useState<BasemapMode>('topographic');

  const spotFeatures = useMemo(() => buildFishSpotFeatureCollection(spots), [spots]);
  const waterZoneFeatures = useMemo(() => buildWaterZoneFeatureCollection(spots), [spots]);
  const anchorFeatures = useMemo(() => buildAnchorFeatureCollection(anchor), [anchor.lat, anchor.lng]);
  const spotsById = useMemo(() => {
    const byId = new Map<string, FishingSpot>();
    spots.forEach((spot) => byId.set(spot.id, spot));
    return byId;
  }, [spots]);

  useEffect(() => {
    anchorRef.current = anchor;
    anchorFeaturesRef.current = anchorFeatures;
  }, [anchor, anchorFeatures]);

  useEffect(() => {
    spotFeaturesRef.current = spotFeatures;
    waterZoneFeaturesRef.current = waterZoneFeatures;
  }, [spotFeatures, waterZoneFeatures]);

  useEffect(() => {
    spotsByIdRef.current = spotsById;
  }, [spotsById]);

  useEffect(() => {
    selectedSpotIdRef.current = selectedSpot?.id;
  }, [selectedSpot?.id]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectSpot,
      onInteractionStart,
      onInteractionEnd,
      onCameraIdle,
    };
  }, [onSelectSpot, onInteractionStart, onInteractionEnd, onCameraIdle]);

  const clearTimers = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (endTimerRef.current) clearTimeout(endTimerRef.current);
    idleTimerRef.current = null;
    endTimerRef.current = null;
  }, []);

  const beginInteraction = useCallback(() => {
    clearTimers();
    if (!interactionRef.current) {
      interactionRef.current = true;
      callbacksRef.current.onInteractionStart();
    }
  }, [clearTimers]);

  const finishInteraction = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    clearTimers();

    idleTimerRef.current = setTimeout(() => {
      const current = mapRef.current;
      if (current) callbacksRef.current.onCameraIdle(getSnapshot(current));
    }, CAMERA_IDLE_DELAY_MS);

    endTimerRef.current = setTimeout(() => {
      interactionRef.current = false;
      callbacksRef.current.onInteractionEnd();
    }, CHROME_RETURN_DELAY_MS);
  }, [clearTimers]);

  const refreshRuntimeData = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    addRuntimeLayers(map, selectedSpotIdRef.current);
    setSourceData(map, 'water-zones', waterZoneFeaturesRef.current);
    setSourceData(map, 'fish-spots', spotFeaturesRef.current);
    setSourceData(map, 'angler-position', anchorFeaturesRef.current);
    setWaterZonePaint(map, selectedSpotIdRef.current);
    setFishPaint(map, selectedSpotIdRef.current);
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: TOPOGRAPHIC_STYLE,
      center: [anchor.lng, anchor.lat],
      zoom: DEFAULT_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      attributionControl: false,
      fadeDuration: 80,
      dragRotate: false,
      pitchWithRotate: false,
    });
    mapRef.current = map;

    map.touchZoomRotate.disableRotation();

    const handleStyleReady = () => {
      styleLoadedRef.current = true;
      refreshRuntimeData();
    };

    const handleMoveStart = () => beginInteraction();
    const handleMoveEnd = () => finishInteraction();
    const handleClusterClick = async (event: MapLayerMouseEvent) => {
      const mapInstance = mapRef.current;
      if (!mapInstance) return;
      const [feature] = mapInstance.queryRenderedFeatures(event.point, { layers: ['fish-clusters'] }) as unknown as PressedFishFeature[];
      const clusterId = feature?.properties?.cluster_id;
      const coordinates = feature ? featureCoordinates(feature) : null;
      if (typeof clusterId !== 'number' || !coordinates) return;
      void Haptics.selectionAsync();
      beginInteraction();
      const source = mapInstance.getSource('fish-spots') as GeoJSONSource;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      mapInstance.easeTo({
        center: coordinates as LngLatLike,
        zoom: clamp((zoom ?? mapInstance.getZoom()) + 0.2, MIN_ZOOM, MAX_ZOOM),
        duration: 260,
        easing: (t) => t,
      });
    };

    const handleSpotClick = (event: MapLayerMouseEvent) => {
      const [feature] = event.features as unknown as PressedFishFeature[] | undefined ?? [];
      const id = feature?.properties?.id;
      if (!id) return;
      const spot = spotsByIdRef.current.get(id);
      if (!spot) return;
      void Haptics.selectionAsync();
      callbacksRef.current.onSelectSpot(spot);
    };

    const handleWaterZoneClick = (event: MapLayerMouseEvent) => {
      const [feature] = event.features as unknown as PressedFishFeature[] | undefined ?? [];
      const id = feature?.properties?.id;
      if (!id) return;
      const spot = spotsByIdRef.current.get(id);
      if (!spot) return;
      void Haptics.selectionAsync();
      callbacksRef.current.onSelectSpot(spot);
    };

    map.on('load', handleStyleReady);
    map.on('styledata', handleStyleReady);
    map.on('movestart', handleMoveStart);
    map.on('moveend', handleMoveEnd);
    map.on('click', 'fish-clusters', handleClusterClick);
    map.on('click', 'fish-spots', handleSpotClick);
    map.on('click', 'water-zone-fills', handleWaterZoneClick);
    map.on('click', 'water-zone-lines', handleWaterZoneClick);
    map.on('mouseenter', 'fish-clusters', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'fish-clusters', () => {
      map.getCanvas().style.cursor = '';
    });
    map.on('mouseenter', 'fish-spots', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'fish-spots', () => {
      map.getCanvas().style.cursor = '';
    });
    map.on('mouseenter', 'water-zone-fills', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'water-zone-fills', () => {
      map.getCanvas().style.cursor = '';
    });
    map.on('mouseenter', 'water-zone-lines', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'water-zone-lines', () => {
      map.getCanvas().style.cursor = '';
    });

    return () => {
      clearTimers();
      map.remove();
      mapRef.current = null;
    };
  }, [beginInteraction, clearTimers, finishInteraction, refreshRuntimeData]);

  useEffect(() => {
    refreshRuntimeData();
  }, [refreshRuntimeData, spotFeatures, waterZoneFeatures, anchorFeatures, selectedSpot?.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      center: [anchor.lng, anchor.lat],
      zoom: Math.max(map.getZoom(), DEFAULT_ZOOM),
      duration: 320,
      easing: (t) => t,
    });
  }, [anchor.lat, anchor.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || lastBasemapRef.current === basemap) return;
    lastBasemapRef.current = basemap;
    styleLoadedRef.current = false;
    map.setStyle(basemap === 'satellite' ? SATELLITE_STYLE : TOPOGRAPHIC_STYLE);
  }, [basemap]);

  const zoomBy = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    beginInteraction();
    map.easeTo({
      zoom: clamp(map.getZoom() + delta, MIN_ZOOM, MAX_ZOOM),
      duration: 180,
      easing: (t) => t,
    });
  }, [beginInteraction]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    beginInteraction();
    map.easeTo({
      center: [anchor.lng, anchor.lat],
      zoom: DEFAULT_ZOOM,
      duration: 260,
      easing: (t) => t,
    });
  }, [anchor.lat, anchor.lng, beginInteraction]);

  return (
    <View style={styles.map}>
      {React.createElement('div', {
        ref: containerRef,
        style: mapCanvasStyle,
      })}

      <View style={styles.mapControls}>
        <TouchableOpacity style={styles.controlButton} onPress={() => zoomBy(1)}>
          <Feather name="plus" size={18} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={() => zoomBy(-1)}>
          <Feather name="minus" size={18} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.controlButton} onPress={recenter}>
          <Feather name="crosshair" size={17} color="#0B1220" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => setBasemap((mode) => (mode === 'satellite' ? 'topographic' : 'satellite'))}
        >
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
        {basemap === 'satellite' ? 'Esri imagery' : 'Esri topo'} | OSM + iNaturalist
      </Text>
    </View>
  );
});

export default NativeFishingMap;

const mapCanvasStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  touchAction: 'none',
};

const styles = StyleSheet.create({
  map: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0B1220', overflow: 'hidden' },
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
});
