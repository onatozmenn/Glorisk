import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, GeoJSON, MapContainer, Marker, Polyline, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet';
import { divIcon, svg as createSvgRenderer } from 'leaflet';
import { Globe2, LocateFixed } from 'lucide-react';

import { useI18n } from '../i18n.jsx';
import {
  escapeHtml,
  hasCoordinates,
  isMarkerTabbable,
  layoutMarkerPositions,
  mapTooltipHtml,
  mapTooltipText,
  missingPolygonMarkers,
} from '../lib/mapData.js';
import {
  HYDRO_LABELS,
  countryLabelBox,
  labelAnchorsFromGeometry,
  layoutCountryLabels,
  layoutHydroLabels,
  visibleLabelBounds,
} from '../lib/mapLabels.js';

const BASEMAPS = {
  dark: {
    // Esri's dark-gray canvas, base + reference: keyless, unlike CARTO's
    // basemaps which now watermark every tile without an API key.
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
  },
  // Turkish maps cannot use the English-embedded dark canvas; a label-free
  // dark hillshade keeps the surface quiet while localized labels sit on top.
  hillshade: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade_Dark/MapServer/tile/{z}/{y}/{x}',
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

function computeMarkerStyle(iso3, { byId, selectedId, bandFilter }, hovered = false) {
  const country = byId.get(iso3);
  const hasScore = country && country.score !== null;
  const dimmed = bandFilter !== 'all' && (!hasScore || country.band?.id !== bandFilter);
  const isSelected = selectedId === iso3;
  const baseRadius = isSelected ? 5.5 : 3.6;

  return {
    radius: hovered ? baseRadius + (isSelected ? 0.8 : 1.2) : baseRadius,
    fillColor: hasScore ? country.band.color : NO_DATA_COLOR,
    fillOpacity: dimmed ? 0.16 : hasScore ? 0.96 : 0.55,
    color: isSelected || hovered ? '#ffffff' : 'rgba(9, 9, 11, 0.92)',
    weight: isSelected ? 2 : hovered ? 1.5 : 0.9,
    opacity: dimmed ? 0.3 : 1,
  };
}

/**
 * Dedicated panes: microstate markers above the choropleth canvas, localized
 * country labels above both, and the optional Esri reference labels on top.
 * Creating panes is idempotent and runs before the layers mount.
 */
function MapPanes() {
  const map = useMap();
  if (!map.getPane('microstates')) {
    const pane = map.createPane('microstates');
    pane.style.zIndex = '420';
  }
  if (!map.getPane('country-labels')) {
    const pane = map.createPane('country-labels');
    pane.style.zIndex = '448';
    pane.style.pointerEvents = 'none';
    pane.setAttribute('aria-hidden', 'true');
  }
  if (!map.getPane('labels')) {
    const pane = map.createPane('labels');
    pane.style.zIndex = '450';
    pane.style.pointerEvents = 'none';
  }
  return null;
}

/**
 * Localized country labels for maps whose basemap reference tiles are in the
 * wrong language (Turkish). Names come from the same i18n country resolver as
 * the panels and tooltips, and are greedily decluttered so selected and larger
 * countries win at low zoom while more labels appear as the map zooms in.
 */
function CountryLabels({ byId, anchors, selectedId, bottomInset = 0 }) {
  const { countryName } = useI18n();
  const map = useMap();
  const [view, setView] = useState(() => {
    const pixel = map.getPixelBounds();
    return {
      zoom: map.getZoom(),
      bounds: { minX: pixel.min.x, minY: pixel.min.y, maxX: pixel.max.x, maxY: pixel.max.y },
    };
  });

  useEffect(() => {
    const update = () => {
      const pixel = map.getPixelBounds();
      setView({
        zoom: map.getZoom(),
        bounds: { minX: pixel.min.x, minY: pixel.min.y, maxX: pixel.max.x, maxY: pixel.max.y },
      });
    };
    update();
    map.on('zoomend', update);
    map.on('moveend', update);
    return () => {
      map.off('zoomend', update);
      map.off('moveend', update);
    };
  }, [map]);

  const entries = useMemo(() => {
    const list = [];
    for (const country of byId.values()) {
      const anchor = anchors.get(country.id);
      if (!anchor && !hasCoordinates(country)) continue;
      const latitude = anchor ? anchor.latitude : country.latitude;
      const longitude = anchor ? anchor.longitude : country.longitude;
      list.push({
        id: country.id,
        label: countryName(country),
        latitude,
        longitude,
        area: anchor?.area ?? 0,
      });
    }
    return list;
  }, [byId, anchors, countryName]);

  const layoutBounds = useMemo(
    () => visibleLabelBounds(view.bounds, bottomInset),
    [view.bounds, bottomInset],
  );
  // Labels only occupy the strip above the mobile detail sheet, so nothing is
  // rendered behind the panel and hidden boxes never consume collision space.
  const compactView = layoutBounds.maxX - layoutBounds.minX < 480;
  const { placed, waters } = useMemo(() => {
    if (!compactView) {
      const countryPlaced = layoutCountryLabels(entries, view.zoom, { selectedId, bounds: layoutBounds });
      const waterPlaced = layoutHydroLabels(HYDRO_LABELS, view.zoom, { bounds: layoutBounds, occupied: countryPlaced });
      return { placed: countryPlaced, waters: waterPlaced };
    }
    // Narrow maps (phones): reserve the core Turkish seas first, protecting
    // the selected country label, then let country labels fill the gaps.
    const selectedEntry = selectedId ? entries.find((entry) => entry.id === selectedId) : null;
    const selectedBox = selectedEntry ? countryLabelBox(selectedEntry, view.zoom) : null;
    const core = layoutHydroLabels(
      HYDRO_LABELS.filter((entry) => entry.compactCore),
      view.zoom,
      { bounds: layoutBounds, occupied: selectedBox ? [selectedBox] : [], compact: true },
    );
    const countryPlaced = layoutCountryLabels(entries, view.zoom, {
      selectedId,
      bounds: layoutBounds,
      occupied: core,
    });
    const extra = layoutHydroLabels(
      HYDRO_LABELS.filter((entry) => !entry.compactCore),
      view.zoom,
      { bounds: layoutBounds, occupied: [...countryPlaced, ...core], compact: true },
    );
    return { placed: countryPlaced, waters: [...core, ...extra] };
  }, [entries, view.zoom, layoutBounds, selectedId, compactView]);

  return (
    <>
      {waters.map((label) => {
        const icon = divIcon({
          className: `glorisk-water-label${label.kind === 'ocean' ? ' is-ocean' : ''}`,
          html: `<span>${escapeHtml(label.label)}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        return (
          <Marker
            key={label.id}
            position={[label.latitude, label.longitude]}
            icon={icon}
            pane="country-labels"
            interactive={false}
            keyboard={false}
          />
        );
      })}
      {placed.map((label) => {
        const classes = `glorisk-country-label${label.selected ? ' is-selected' : ''}${label.micro ? ' is-micro' : ''}`;
        const icon = divIcon({
          className: classes,
          html: `<span>${escapeHtml(label.label)}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        return (
          <Marker
            key={label.id}
            position={[label.latitude, label.longitude]}
            icon={icon}
            pane="country-labels"
            interactive={false}
            keyboard={false}
            zIndexOffset={label.selected ? 1000 : 0}
          />
        );
      })}
    </>
  );
}

/**
 * One microstate SVG marker. Beyond mouse events, the Leaflet path element is
 * exposed as a keyboard-focusable button: Tab reaches it, focus opens the
 * tooltip and enlarges the marker, and Enter/Space selects the country.
 */
function MicrostateMarker({
  id,
  center,
  radius,
  pathOptions,
  tooltipText,
  ariaLabel,
  selected,
  tabbable,
  renderer,
  onSelect,
  onHover,
  onLeave,
  onFocusChange,
}) {
  const markerRef = useRef(null);

  useEffect(() => {
    const layer = markerRef.current;
    const element = layer?.getElement?.();
    if (!element) return undefined;
    if (!tabbable && document.activeElement === element) element.blur();
    element.setAttribute('tabindex', tabbable ? '0' : '-1');
    if (tabbable) element.removeAttribute('aria-hidden');
    else element.setAttribute('aria-hidden', 'true');
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', ariaLabel);
    if (selected) element.setAttribute('aria-current', 'true');
    else element.removeAttribute('aria-current');
    const handleFocus = () => {
      onHover(id);
      onFocusChange(id, true);
      layer.openTooltip?.();
    };
    const handleBlur = () => {
      onLeave(id);
      onFocusChange(id, false);
      layer.closeTooltip?.();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        event.stopPropagation();
        onSelect(id);
      }
    };
    element.addEventListener('focus', handleFocus);
    element.addEventListener('blur', handleBlur);
    element.addEventListener('keydown', handleKeyDown);
    return () => {
      element.removeEventListener('focus', handleFocus);
      element.removeEventListener('blur', handleBlur);
      element.removeEventListener('keydown', handleKeyDown);
    };
  }, [id, ariaLabel, selected, tabbable, onSelect, onHover, onLeave, onFocusChange]);

  return (
    <CircleMarker
      ref={markerRef}
      center={center}
      radius={radius}
      className={`microstate-marker microstate-${id}`}
      pathOptions={pathOptions}
      pane="microstates"
      renderer={renderer}
      eventHandlers={{
        click: () => onSelect(id),
        mouseover: () => onHover(id),
        mouseout: () => onLeave(id),
      }}
    >
      <Tooltip direction="top" offset={[0, -4]} opacity={1} className="glorisk-tooltip" sticky>
        <strong>{tooltipText.name}</strong>
        <span>{tooltipText.meta}</span>
      </Tooltip>
    </CircleMarker>
  );
}

/**
 * Clickable microstate markers with collision-aware layout. At low zoom,
 * markers that would overlap are fanned apart in screen pixels with hairlines
 * back to their true coordinates; as the map zooms in they settle onto their
 * real positions. SVG is used in its own pane (not the shared canvas) so each
 * marker, and not an empty canvas above the choropleth, receives pointer events.
 */
function MicrostateMarkers({ markers, byId, selectedId, bandFilter, bottomInset = 0, onSelect, renderer }) {
  const { copy, countryName, bandLabel } = useI18n();
  const map = useMap();
  const [view, setView] = useState(() => {
    const pixel = map.getPixelBounds();
    return {
      zoom: map.getZoom(),
      bounds: { minX: pixel.min.x, minY: pixel.min.y, maxX: pixel.max.x, maxY: pixel.max.y },
    };
  });
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const handleHover = useCallback((id) => setHoveredId(id), []);
  const handleLeave = useCallback(
    (id) => setHoveredId((current) => (current === id ? null : current)),
    [],
  );
  const handleFocusChange = useCallback((id, focused) => {
    setFocusedId((current) => (focused ? id : current === id ? null : current));
  }, []);

  useEffect(() => {
    const update = () => {
      const pixel = map.getPixelBounds();
      setView({
        zoom: map.getZoom(),
        bounds: { minX: pixel.min.x, minY: pixel.min.y, maxX: pixel.max.x, maxY: pixel.max.y },
      });
    };
    const onZoomEnd = () => {
      update();
      setHoveredId(null);
    };
    map.on('zoomend', onZoomEnd);
    map.on('moveend', update);
    return () => {
      map.off('zoomend', onZoomEnd);
      map.off('moveend', update);
    };
  }, [map]);

  const layout = useMemo(() => layoutMarkerPositions(markers, view.zoom), [markers, view.zoom]);

  return (
    <>
      {layout.filter((position) => position.displaced).map((position) => (
        <Polyline
          key={`leg-${position.id}`}
          positions={[[position.anchorLatitude, position.anchorLongitude], [position.latitude, position.longitude]]}
          interactive={false}
          pathOptions={{ color: '#a1a1aa', weight: 0.75, opacity: 0.38 }}
        />
      ))}
      {layout.map((position) => {
        const country = byId.get(position.id);
        if (!country) return null;
        const hovered = hoveredId === position.id;
        const { radius, ...pathOptions } = computeMarkerStyle(position.id, { byId, selectedId, bandFilter }, hovered);
        const selected = selectedId === position.id;
        // Offscreen markers (and markers behind the mobile detail sheet) leave
        // the tab order and are hidden from assistive tech until panned in.
        // Only the selected marker that currently holds keyboard focus stays
        // tabbable across the fly-to / sheet transition; an unfocused selected
        // marker that leaves the viewport is removed from the tab order too.
        const tabbable = isMarkerTabbable(position, view.bounds, view.zoom, {
          margin: 4,
          bottomInset,
          selected,
          focused: focusedId === position.id,
        });
        const tooltipText = mapTooltipText(country, null, {
          countryName,
          bandLabel,
          noData: copy.country.noData,
        });
        return (
          <MicrostateMarker
            key={position.id}
            id={position.id}
            center={[position.latitude, position.longitude]}
            radius={radius}
            pathOptions={pathOptions}
            tooltipText={tooltipText}
            ariaLabel={copy.map.markerAria(tooltipText.name, tooltipText.meta)}
            selected={selected}
            tabbable={tabbable}
            renderer={renderer}
            onSelect={onSelect}
            onHover={handleHover}
            onLeave={handleLeave}
            onFocusChange={handleFocusChange}
          />
        );
      })}
    </>
  );
}

export default function MapView({ geometry, byId, selectedId, bandFilter, basemap, bottomInset = 0, bottomSheetOpen = false, onSelect }) {
  const { copy, countryName, bandLabel, language } = useI18n();
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const bottomInsetRef = useRef(bottomInset);
  bottomInsetRef.current = bottomInset;
  const focusedRef = useRef({ id: null, inset: null });
  // MapContainer renders its children only once Leaflet is ready, so the layer
  // is not available during the parent's first round of effects.
  const [layerReady, setLayerReady] = useState(false);
  const markerRenderer = useMemo(() => createSvgRenderer({ pane: 'microstates', padding: 0.5 }), []);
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
  const labelAnchors = useMemo(
    () => (language === 'tr' && geometry ? labelAnchorsFromGeometry(geometry) : null),
    [language, geometry],
  );

  const attachLayer = useCallback((layer) => {
    layerRef.current = layer;
    setLayerReady(Boolean(layer));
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
  }, [byId, selectedId, bandFilter, onSelect, copy.country.noData, countryName, bandLabel, tooltipFor]);

  const focusCountry = useCallback((iso3, inset = bottomInsetRef.current ?? 0) => {
    const map = mapRef.current;
    if (!map || !iso3) return false;
    const covered = inset > 0;
    const duration = prefersReducedMotion() ? 0 : 1.1;
    // When the mobile sheet covers the lower 68% of the map, asymmetric
    // padding makes Leaflet centre the target in the visible strip above it.
    const paddingTopLeft = [covered ? 28 : 60, covered ? 32 : 60];
    const paddingBottomRight = [covered ? 28 : 60, inset + (covered ? 20 : 60)];
    let bounds = null;
    layerRef.current?.eachLayer((layer) => {
      if (layer.feature?.id === iso3 && typeof layer.getBounds === 'function') bounds = layer.getBounds();
    });
    if (bounds?.isValid?.()) {
      map.flyToBounds(bounds, { paddingTopLeft, paddingBottomRight, maxZoom: 5, duration });
      return true;
    }
    // Microstates have no polygon: fly to their World Bank / OSM coordinates.
    const country = latest.current.byId.get(iso3);
    if (hasCoordinates(country)) {
      const point = [country.latitude, country.longitude];
      map.flyToBounds([point, point], {
        paddingTopLeft,
        paddingBottomRight,
        maxZoom: Math.max(map.getZoom(), 4),
        duration,
      });
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!selectedId) {
      focusedRef.current = { id: null, inset: null };
      return;
    }
    if (!layerReady) return;
    // Wait for the actual sheet measurement before flying on mobile.
    if (bottomSheetOpen && !(bottomInset > 0)) return;
    const inset = bottomSheetOpen ? bottomInset : 0;
    const previous = focusedRef.current;
    if (previous.id === selectedId) {
      // Opening a dialog hides the sheet without changing the selection; do
      // not refly behind it. A changed measured inset means rotation/resize
      // while the sheet is visible, so recentre for the new visible strip.
      if (!bottomSheetOpen || previous.inset === inset) return;
    }
    focusedRef.current = { id: selectedId, inset };
    focusCountry(selectedId, inset);
  }, [selectedId, layerReady, bottomInset, bottomSheetOpen, focusCountry]);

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

  const selectedCountry = selectedId ? byId.get(selectedId) : null;
  const canFocusSelected = Boolean(
    selectedCountry && (polygonIds.has(selectedId) || hasCoordinates(selectedCountry)),
  );

  const resetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo(WORLD_CENTER, WORLD_ZOOM, { duration: prefersReducedMotion() ? 0 : 0.8 });
  };

  const localizedDarkBase = language === 'tr' && basemap === 'dark';
  const tiles = localizedDarkBase ? BASEMAPS.hillshade : BASEMAPS[basemap] ?? BASEMAPS.dark;
  const attribution = localizedDarkBase
    ? `${copy.map.tiles} &copy; Esri &mdash; ${copy.map.source}: Esri, Vantor, Airbus DS, USGS, NGA, NASA, CGIAR, N Robinson, NCEAS, NLS, OS, NMA, Geodatastyrelsen, Rijkswaterstaat, GSA, Geoland, FEMA, Intermap, and the GIS User Community`
    : basemap === 'satellite'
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
        <TileLayer
          key={localizedDarkBase ? 'hillshade' : basemap}
          url={tiles.url}
          attribution={attribution}
          className={localizedDarkBase ? 'glorisk-hillshade-base' : undefined}
        />
        {geometry && (
          <GeoJSON
            ref={attachLayer}
            data={geometry}
            style={(feature) => computePolygonStyle(feature.id, { byId, selectedId, bandFilter })}
            onEachFeature={onEachFeature}
          />
        )}
        {markers.length > 0 && (
          <MicrostateMarkers
            markers={markers}
            byId={byId}
            selectedId={selectedId}
            bandFilter={bandFilter}
            bottomInset={bottomInset}
            onSelect={onSelect}
            renderer={markerRenderer}
          />
        )}
        {language !== 'tr' && <TileLayer url={tiles.labels} pane="labels" />}
        {language === 'tr' && labelAnchors && (
          <CountryLabels byId={byId} anchors={labelAnchors} selectedId={selectedId} bottomInset={bottomInset} />
        )}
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
