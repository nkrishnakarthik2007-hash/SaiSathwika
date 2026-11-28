import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, LngLatBounds, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArrowLeft, LocateFixed, Search, X, Copy, Check, MapPinned, MapPin } from 'lucide-react';
import { getDeviceLocation } from './lib/location';

setWorkerUrl(workerUrl);

type Coordinates = { latitude: number; longitude: number };
type PlaceResult = {
  id: string;
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
};

const SEARCH_LIMIT = 8;

function getPlaceName(properties: Record<string, unknown>) {
  const name = [properties.name, properties.street, properties.housenumber]
    .filter(value => typeof value === 'string' && value.trim())
    .join(' ');
  return name || 'Unnamed location';
}

function getPlaceDetail(properties: Record<string, unknown>) {
  return [properties.housenumber, properties.street, properties.district, properties.city, properties.state, properties.country]
    .filter((value, index, values) => typeof value === 'string' && value.trim() && values.indexOf(value) === index)
    .join(', ');
}

export default function MapPicker({ initial, initialSearch = '', onConfirm, onClose }: {
  initial?: Coordinates;
  initialSearch?: string;
  onConfirm: (point: Coordinates, resolvedAddress?: string) => void;
  onClose: () => void;
}) {
  const startingPoint = initial ?? { latitude: 20.5937, longitude: 78.9629 };
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const resultMarkers = useRef<Marker[]>([]);
  const point = useRef<Coordinates>(startingPoint);
  const searchSequence = useRef(0);
  const [selected, setSelected] = useState<Coordinates>(startingPoint);
  const [hasSelectedLocation, setHasSelectedLocation] = useState(Boolean(initial));
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [resolvingAddress, setResolvingAddress] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const instance = new MapLibreMap({
      container: container.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [startingPoint.longitude, startingPoint.latitude],
      zoom: initial ? 16 : 5,
      attributionControl: { compact: true },
    });
    map.current = instance;
    marker.current = new Marker({ color: '#087c34', draggable: true })
      .setLngLat([startingPoint.longitude, startingPoint.latitude]).addTo(instance);
    marker.current.on('dragend', () => {
      const pos = marker.current!.getLngLat();
      const next = { latitude: pos.lat, longitude: pos.lng };
      point.current = next;
      setSelected(next);
      setHasSelectedLocation(true);
    });
    instance.addControl(new NavigationControl({ showCompass: true }), 'bottom-right');
    return () => {
      searchSequence.current += 1;
      resultMarkers.current.forEach(item => item.remove());
      resultMarkers.current = [];
      marker.current?.remove();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hasSelectedLocation) { setResolvedAddress(''); return; }
    const controller = new AbortController();
    let active = true;
    setResolvingAddress(true);
    const timer = window.setTimeout(async () => {
      try {
        const url = new URL('https://photon.komoot.io/reverse');
        url.searchParams.set('lat', String(selected.latitude));
        url.searchParams.set('lon', String(selected.longitude));
        url.searchParams.set('lang', 'en');
        const response = await fetch(url.toString(), { signal: controller.signal, headers: { Accept: 'application/geo+json' } });
        if (!response.ok) throw new Error('Address lookup unavailable');
        const data = await response.json();
        const properties = data.features?.[0]?.properties ?? {};
        const label = [properties.housenumber, properties.street, properties.name, properties.suburb, properties.district, properties.city, properties.state, properties.postcode]
          .filter((value, index, values) => typeof value === 'string' && value.trim() && values.indexOf(value) === index)
          .join(', ');
        if (active) setResolvedAddress(label);
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) setResolvedAddress('');
      } finally {
        if (active) setResolvingAddress(false);
      }
    }, 350);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [selected.latitude, selected.longitude, hasSelectedLocation]);

  function clearResultMarkers() {
    resultMarkers.current.forEach(item => item.remove());
    resultMarkers.current = [];
  }

  function selectPlace(place: PlaceResult) {
    const next = { latitude: place.latitude, longitude: place.longitude };
    point.current = next;
    setSelected(next);
    setHasSelectedLocation(true);
    setResultsOpen(false);
    marker.current?.setLngLat([place.longitude, place.latitude]);
    map.current?.flyTo({ center: [place.longitude, place.latitude], zoom: 17, essential: true });
  }

  async function findPlace(query = search) {
    const q = query.trim();
    if (!q) return;
    const sequence = ++searchSequence.current;
    setSearching(true);
    setError('');
    setResults([]);
    setResultsOpen(false);
    clearResultMarkers();
    try {
      // Request several candidates instead of silently accepting only the first match.
      const url = new URL('https://photon.komoot.io/api/');
      url.searchParams.set('limit', String(SEARCH_LIMIT));
      url.searchParams.set('lang', 'en');
      url.searchParams.set('q', q);
      const response = await fetch(url.toString(), { headers: { Accept: 'application/geo+json' } });
      if (!response.ok) throw new Error('Search is temporarily unavailable. Please try again.');
      const data = await response.json();
      if (sequence !== searchSequence.current) return;
      const features = Array.isArray(data.features) ? data.features : [];
      const candidates: PlaceResult[] = features.flatMap((feature: any, index: number) => {
        const coordinates = feature?.geometry?.coordinates;
        const longitude = Number(coordinates?.[0]);
        const latitude = Number(coordinates?.[1]);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return [];
        const properties = feature.properties ?? {};
        return [{
          id: String(feature.properties?.osm_id ?? feature.properties?.place_id ?? index) + '-' + index,
          name: getPlaceName(properties),
          detail: getPlaceDetail(properties),
          latitude,
          longitude,
        }];
      });
      setResults(candidates);
      setResultsOpen(candidates.length > 0);
      if (!candidates.length) throw new Error('No matching places found. Try a street, shop name, area or nearby landmark.');

      const bounds = candidates.reduce(
        (current, place) => current.extend([place.longitude, place.latitude]),
        new (await import('maplibre-gl')).LngLatBounds(
          [candidates[0].longitude, candidates[0].latitude],
          [candidates[0].longitude, candidates[0].latitude],
        ),
      );
      candidates.forEach((place, index) => {
        const element = document.createElement('div');
        element.setAttribute('aria-label', place.name);
        element.title = place.name;
        element.style.width = '27px';
        element.style.height = '27px';
        element.style.borderRadius = '50%';
        element.style.border = '2px solid white';
        element.style.background = '#2563eb';
        element.style.boxShadow = '0 2px 8px rgba(0,0,0,.28)';
        element.style.display = 'grid';
        element.style.placeItems = 'center';
        element.style.color = 'white';
        element.style.fontSize = '11px';
        element.style.fontWeight = '700';
        element.textContent = String(index + 1);
        const resultMarker = new Marker({ element, anchor: 'center' })
          .setLngLat([place.longitude, place.latitude])
          .addTo(map.current!);
        resultMarkers.current.push(resultMarker);
      });
      if (candidates.length === 1) selectPlace(candidates[0]);
      else map.current?.fitBounds(bounds, { padding: 72, maxZoom: 15, duration: 700 });
    } catch (e) {
      if (sequence === searchSequence.current) {
        setError(e instanceof Error ? e.message : 'Could not search this place.');
      }
    } finally {
      if (sequence === searchSequence.current) setSearching(false);
    }
  }

  useEffect(() => {
    if (!initialSearch.trim()) return;
    setSearch(initialSearch);
    void findPlace(initialSearch);
  }, []);

  async function locateMe() {
    setError('');
    try {
      const next = await getDeviceLocation();
      point.current = next;
      setSelected(next);
      setHasSelectedLocation(true);
      marker.current?.setLngLat([next.longitude, next.latitude]);
      map.current?.flyTo({ center: [next.longitude, next.latitude], zoom: 17, essential: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not get your location. Please try again.');
    }
  }

  return <div className="map-picker-backdrop" role="dialog" aria-modal="true" aria-label="Choose delivery location">
    <section className="map-picker">
      <header><button onClick={onClose} aria-label="Back"><ArrowLeft size={19}/></button><div><strong>Pin your delivery location</strong><small>Search your address, then choose the correct result or move the pin</small></div><button onClick={onClose} aria-label="Close"><X size={19}/></button></header>
      <form className="map-search" onSubmit={e => { e.preventDefault(); void findPlace(); }}>
        <Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search area, street, shop or landmark"/><button disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
      </form>
      {resultsOpen && results.length > 0 && <div role="listbox" aria-label="Matching places" style={{ position: 'relative', zIndex: 20, flex: '0 0 auto', maxHeight: 190, overflowY: 'auto', margin: '0 14px 10px', background: '#fff', color: '#17211b', border: '1px solid #e5ebe5', borderRadius: 12, boxShadow: '0 5px 18px rgba(0,0,0,.12)' }}>
        {results.map((place, index) => <button key={place.id} type="button" role="option" aria-selected={selected.latitude === place.latitude && selected.longitude === place.longitude} onClick={() => selectPlace(place)} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left', padding: '11px 14px', border: 0, borderBottom: '1px solid #edf0ed', background: 'transparent', color: 'inherit', cursor: 'pointer' }}>
          <span style={{ width: 26, height: 26, flex: '0 0 26px', borderRadius: 99, background: '#eaf1ff', color: '#2458bd', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 12 }}>{index + 1}</span>
          <span style={{ minWidth: 0, display: 'grid', gap: 3 }}><strong style={{ fontSize: 13 }}>{place.name}</strong><small style={{ fontSize: 11, color: '#68746c' }}>{place.detail || place.latitude.toFixed(5) + ', ' + place.longitude.toFixed(5)}</small></span>
        </button>)}
      </div>}
      <div className="map-picker-canvas" ref={container}/>
      {hasSelectedLocation && <div className="map-reverse-address" aria-live="polite"><strong>{resolvingAddress ? 'Finding nearby address…' : resolvedAddress ? 'Address near selected pin' : 'Exact pin selected'}</strong><span>{resolvedAddress || (resolvingAddress ? 'Checking available map address details' : 'No mapped street address found. You can still enter your house and street details manually.')}</span></div>}
      {error && <p className="map-picker-error">{error}</p>}
      <div className="map-picker-bottom"><button className="map-locate" type="button" onClick={() => void locateMe()}><LocateFixed size={17}/> Use my location</button><div className="map-pin-summary"><small><MapPinned size={13}/> PINNED LOCATION</small><span>{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</span><button type="button" onClick={() => { void navigator.clipboard?.writeText(selected.latitude.toFixed(6) + ', ' + selected.longitude.toFixed(6)).then(() => setCopied(true)).catch(() => setError('Could not copy coordinates.')); }}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? 'Copied' : 'Copy coordinates'}</button></div><button className="map-confirm" type="button" disabled={!hasSelectedLocation} onClick={() => onConfirm(point.current, resolvedAddress || undefined)}>Confirm location</button></div>
      <p className="map-attribution">Check that the pin matches your address. GPS is optional. · © OpenStreetMap contributors · Maps by OpenFreeMap · Powered by MapLibre</p>
    </section>
  </div>;
}
