import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GeoJSON, MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet';
import { circleMarker, svg as createSvgRenderer } from 'leaflet';
import { Globe2, LocateFixed } from 'lucide-react';

import { useI18n } from '../i18n.jsx';
import { hasCoordinates, mapTooltipHtml, markerGeometryFor, missingPolygonMarkers } from '../lib/mapData.js';

const BASEMAPS = {
  dark: {
    // Esri's dark-gray canvas, base + reference: keyless, unlike CARTO's
    // basemaps which now watermark every tile without an API key.
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
};

const WORLD_CENTER = [25, 10];
const WORLD_ZOOM = 2;
const NO_DATA_COLOR = '#3f3f46';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function computePolygonStyle(iso3, { byId, selectedId, bandFilter }) {
  const country = byId.get(iso3);
  const hasScore = country && country.score !== null;
  const dimmed = bandFilter !== 'all' && (!hasScore || country.band?.id !== bandFilter);
  const isSelected = selectedId === iso3;

  return {
    fillColor: hasScore ? country.band.color : NO_DATA_COLOR,
    fillOpacity: dimmed ? 0.08 : hasScore ? 0.75 : 0.25,
    color: isSelected ? '#ffffff' : 'rgba(9, 9, 11, 0.85)',
    weight: isSelected ? 2.5 : 0.6,
    opacity: dimmed ? 0.25 : 1,
  };
}

function computeMarkerStyle(iso3, { byId, selectedId, bandFilter }) {
  const country = byId.get(iso3);
  const hasScore = country && country.score !== null;
  const dimmed = bandFilter !== 'all' && (!hasScore || country.band?.id !== bandFilter);
  const isSelected = selectedId === iso3;

  return {
    radius: isSelected ? 5.5 : 3.6,
    fillColor: hasScore ? country.band.color : NO_DATA_COLOR,
    fillOpacity: dimmed ? 0.16 : hasScore ? 0.96 : 0.55,
    color: isSelected ? '#ffffff' : 'rgba(9, 9, 11, 0.92)',
    weight: isSelected ? 2 : 0.9,
    opacity: dimmed ? 0.3 : 1,
  };
}

/**
 * Dedicated panes: microstate markers above the choropleth canvas, place names
 * above both. Creating panes is idempotent and runs before the layers mount.
 */
function MapPanes() {
  const map = useMap();
  if (!map.getPane('microstates')) {
    const pane = map.createPane('microstates');
    pane.style.zIndex = '420';
  }
  if (!map.getPane('labels')) {
    const pane = map.createPane('labels');
    pane.style.zIndex = '450';
    pane.style.pointerEvents = 'none';
  }
  return null;
}

export default function MapView({ geometry, byId, selectedId, bandFilter, basemap, onSelect }) {
  const { copy, countryName, bandLabel, language } = useI18n();
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const markerLayerRef = useRef(null);
  const markerRendererRef = useRef(null);
  // MapContainer renders its children only once Leaflet is ready, so the layer
  // is not available during the parent's first round of effects.
  const [layerReady, setLayerReady] = useState(false);
  // Leaflet event handlers are bound once, so they read the latest props from
  // here rather than from a stale closure.
  const latest = useRef({
    byId,
    selectedId,
    bandFilter,
    onSelect,
    countryName,
    bandLabel,
    noData: copy.country.noData,
  });

  const polygonIds = useMemo(
    () => new Set((geometry?.features ?? []).map((feature) => feature.id)),
    [geometry],
  );
  const markers = useMemo(
    () => missingPolygonMarkers([...byId.values()], polygonIds),
    [byId, polygonIds],
  );
  const markerGeometry = useMemo(() => markerGeometryFor(markers), [markers]);

  const attachLayer = useCallback((layer) => {
    layerRef.current = layer;
    setLayerReady(Boolean(layer));
  }, []);

  const attachMarkerLayer = useCallback((layer) => {
    markerLayerRef.current = layer;
  }, []);

  const tooltipFor = useCallback((iso3, feature) => {
    const state = latest.current;
    return mapTooltipHtml(state.byId.get(iso3), feature, {
      countryName: state.countryName,
      bandLabel: state.bandLabel,
      noData: state.noData,
    });
  }, []);

  useEffect(() => {
    latest.current = { byId, selectedId, bandFilter, onSelect, countryName, bandLabel, noData: copy.country.noData };
    layerRef.current?.eachLayer((layer) => {
      const iso3 = layer.feature?.id;
      layer.setStyle(computePolygonStyle(iso3, latest.current));
      layer.setTooltipContent(tooltipFor(iso3, layer.feature));
    });
    markerLayerRef.current?.eachLayer((layer) => {
      const iso3 = layer.feature?.id;
      layer.setStyle(computeMarkerStyle(iso3, latest.current));
      layer.setTooltipContent(tooltipFor(iso3, layer.feature));
    });
  }, [byId, selectedId, bandFilter, onSelect, copy.country.noData, countryName, bandLabel, tooltipFor]);

  const focusCountry = useCallback((iso3) => {
    const map = mapRef.current;
    if (!map || !iso3) return false;
    let bounds = null;
    layerRef.current?.eachLayer((layer) => {
      if (layer.feature?.id === iso3 && typeof layer.getBounds === 'function') bounds = layer.getBounds();
    });
    if (bounds?.isValid?.()) {
      map.flyToBounds(bounds, {
        padding: [60, 60],
        maxZoom: 5,
        duration: prefersReducedMotion() ? 0 : 1.1,
      });
      return true;
    }
    // Microstates have no polygon: fly to their World Bank coordinates.
    const country = latest.current.byId.get(iso3);
    if (hasCoordinates(country)) {
      map.flyTo([country.latitude, country.longitude], Math.max(map.getZoom(), 4), {
        duration: prefersReducedMotion() ? 0 : 1.1,
      });
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!selectedId || !layerReady) return;
    focusCountry(selectedId);
  }, [selectedId, layerReady, focusCountry]);

  const onEachFeature = useCallback((feature, layer) => {
    layer.bindTooltip(tooltipFor(feature.id, feature), {
      sticky: true,
      direction: 'top',
      className: 'glorisk-tooltip',
      opacity: 1,
    });
    layer.on({
      mouseover: (event) => {
        event.target.setStyle({ weight: 2, color: '#ffffff' });
        event.target.bringToFront();
      },
      mouseout: (event) => event.target.setStyle(computePolygonStyle(event.target.feature?.id, latest.current)),
      click: (event) => {
        const iso3 = event.target.feature?.id;
        if (latest.current.byId.has(iso3)) latest.current.onSelect(iso3);
      },
    });
  }, [tooltipFor]);

  const pointToLayer = useCallback((feature, latlng) => {
    // Markers use SVG in their own pane: canvas is one hit-test surface, so a
    // second canvas above the choropleth would swallow polygon hover events.
    // SVG only captures pointer events on the drawn circles themselves.
    if (!markerRendererRef.current) {
      markerRendererRef.current = createSvgRenderer({ pane: 'microstates', padding: 0.5 });
    }
    return circleMarker(latlng, {
      ...computeMarkerStyle(feature.id, latest.current),
      pane: 'microstates',
      renderer: markerRendererRef.current,
    });
  }, []);

  const onEachMarker = useCallback((feature, layer) => {
    layer.bindTooltip(tooltipFor(feature.id, feature), {
      sticky: true,
      direction: 'top',
      offset: [0, -4],
      className: 'glorisk-tooltip',
      opacity: 1,
    });
    layer.on({
      mouseover: (event) => {
        const base = computeMarkerStyle(event.target.feature?.id, latest.current);
        event.target.setStyle({ ...base, radius: base.radius + 1.3, weight: 1.5, color: '#ffffff' });
        event.target.bringToFront();
      },
      mouseout: (event) => event.target.setStyle(computeMarkerStyle(event.target.feature?.id, latest.current)),
      click: (event) => {
        const iso3 = event.target.feature?.id;
        if (latest.current.byId.has(iso3)) latest.current.onSelect(iso3);
      },
    });
  }, [tooltipFor]);

  const selectedCountry = selectedId ? byId.get(selectedId) : null;
  const canFocusSelected = Boolean(
    selectedCountry && (polygonIds.has(selectedId) || hasCoordinates(selectedCountry)),
  );

  const resetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo(WORLD_CENTER, WORLD_ZOOM, { duration: prefersReducedMotion() ? 0 : 0.8 });
  };

  const tiles = BASEMAPS[basemap] ?? BASEMAPS.dark;
  const attribution = basemap === 'satellite'
    ? `${copy.map.tiles} &copy; Esri &mdash; ${copy.map.source}: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community`
    : `${copy.map.tiles} &copy; Esri &mdash; ${copy.map.source}: Esri, HERE, Garmin, OpenStreetMap contributors, and the GIS User Community`;

  return (
    <div className="relative h-full w-full">
      <MapContainer
        ref={mapRef}
        center={WORLD_CENTER}
        zoom={WORLD_ZOOM}
        minZoom={WORLD_ZOOM}
        maxZoom={7}
        worldCopyJump
        zoomControl={false}
        preferCanvas
        maxBounds={[[-85, -190], [85, 190]]}
        maxBoundsViscosity={0.8}
        style={{ height: '100%', width: '100%', background: '#09090b' }}
      >
        <MapPanes />
        <TileLayer url={tiles.url} attribution={attribution} />
        {geometry && (
          <GeoJSON
            ref={attachLayer}
            data={geometry}
            style={(feature) => computePolygonStyle(feature.id, { byId, selectedId, bandFilter })}
            onEachFeature={onEachFeature}
          />
        )}
        {markers.length > 0 && (
          <GeoJSON
            ref={attachMarkerLayer}
            data={markerGeometry}
            pointToLayer={pointToLayer}
            onEachFeature={onEachMarker}
          />
        )}
        {language !== 'tr' && <TileLayer url={tiles.labels} pane="labels" />}
        <ZoomControl position="bottomright" zoomInTitle={copy.map.zoomIn} zoomOutTitle={copy.map.zoomOut} />
      </MapContainer>

      <div className="absolute right-3 top-3 z-[1000] flex flex-col overflow-hidden rounded-lg border border-border bg-background/90 backdrop-blur-md">
        <button
          type="button"
          onClick={() => selectedId && focusCountry(selectedId)}
          disabled={!canFocusSelected}
          aria-label={copy.map.centerSelected}
          title={canFocusSelected ? copy.map.centerSelected : copy.map.centerSelectedHint}
          className="flex size-7 items-center justify-center border-b border-border text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
        >
          <LocateFixed className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label={copy.map.resetView}
          title={copy.map.resetView}
          className="flex size-7 items-center justify-center text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <Globe2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
