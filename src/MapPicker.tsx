import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArrowLeft, LocateFixed, Search, X, Copy, Check, MapPinned } from 'lucide-react';
import { getDeviceLocation } from './lib/location';

setWorkerUrl(workerUrl);

type Coordinates = { latitude: number; longitude: number };
type PlaceResult = { name: string; latitude: number; longitude: number; label: string };

function placeLabel(properties: Record<string, any>) {
  return [properties.name, properties.street, properties.district, properties.city, properties.state, properties.country]
    .filter((value, index, values): value is string => typeof value === 'string' && value.trim().length > 0 && values.indexOf(value) === index)
    .join(', ');
}

export default function MapPicker({ initial, initialSearch = '', onConfirm, onClose }: {
  initial?: Coordinates;
  initialSearch?: string;
  onConfirm: (point: Coordinates) => void;
  onClose: () => void;
}) {
  const startingPoint = initial ?? { latitude: 20.5937, longitude: 78.9629 };
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const point = useRef<Coordinates>(startingPoint);
  const [selected, setSelected] = useState<Coordinates>(startingPoint);
  const [hasSelectedLocation, setHasSelectedLocation] = useState(Boolean(initial));
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [placeName, setPlaceName] = useState('');
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  function movePin(next: Coordinates, zoom = 17) {
    point.current = next;
    setSelected(next);
    setHasSelectedLocation(true);
    marker.current?.setLngLat([next.longitude, next.latitude]);
    map.current?.flyTo({ center: [next.longitude, next.latitude], zoom, essential: true });
  }

  async function resolveNearbyPlace(next: Coordinates) {
    setResolving(true);
    try {
      const response = await fetch('https://photon.komoot.io/reverse?lat=' + next.latitude + '&lon=' + next.longitude + '&lang=en');
      if (!response.ok) throw new Error('Reverse lookup unavailable');
      const data = await response.json();
      const properties = data.features?.[0]?.properties;
      setPlaceName(properties ? placeLabel(properties) : 'No nearby address found — enter the address manually');
    } catch {
      setPlaceName('Address lookup unavailable — enter the address manually');
    } finally {
      setResolving(false);
    }
  }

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
      void resolveNearbyPlace(next);
    });
    instance.addControl(new NavigationControl({ showCompass: true }), 'bottom-right');
    return () => { marker.current?.remove(); instance.remove(); map.current = null; };
  }, []);

  async function findPlace(query = search) {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError('');
    setResults([]);
    try {
      const response = await fetch('https://photon.komoot.io/api/?limit=6&lang=en&lat=' + startingPoint.latitude + '&lon=' + startingPoint.longitude + '&q=' + encodeURIComponent(q));
      if (!response.ok) throw new Error('Search is temporarily unavailable. You can still move the pin manually.');
      const data = await response.json();
      const features = (data.features ?? []) as Array<{ geometry: { coordinates: [number, number] }; properties: Record<string, any> }>;
      const matches = features.map(feature => {
        const [longitude, latitude] = feature.geometry.coordinates;
        return { name: String(feature.properties.name ?? feature.properties.street ?? 'Unnamed place'), latitude, longitude, label: placeLabel(feature.properties) || 'Nearby place' };
      });
      if (!matches.length) throw new Error('No matching place found. Try a village, mandal, PIN code or nearby landmark.');
      setResults(matches);
      if (matches.length === 1) chooseResult(matches[0]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not search this place.');
    } finally {
      setSearching(false);
    }
  }

  function chooseResult(result: PlaceResult) {
    movePin({ latitude: result.latitude, longitude: result.longitude });
    setPlaceName(result.label);
    setResults([]);
    setError('Check the pin carefully. Search results may point to an area or street, not your exact house.');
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
      movePin(next);
      void resolveNearbyPlace(next);
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Could not get your location. Please try again.');
    }
  }

  return <div className="map-picker-backdrop" role="dialog" aria-modal="true" aria-label="Choose delivery location">
    <section className="map-picker">
      <header><button onClick={onClose} aria-label="Back"><ArrowLeft size={19}/></button><div><strong>Pin your delivery location</strong><small>Search a place, then move the pin to your exact doorstep</small></div><button onClick={onClose} aria-label="Close"><X size={19}/></button></header>
      <form className="map-search" onSubmit={e => { e.preventDefault(); void findPlace(); }}>
        <Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search village, street, PIN code or landmark"/><button disabled={searching}>{searching ? '...' : 'Search'}</button>
      </form>
      {results.length > 1 && <div className="map-search-results" role="listbox" aria-label="Matching places">
        {results.map((result, index) => <button type="button" key={result.latitude + '-' + result.longitude + '-' + index} onClick={() => chooseResult(result)}>
          <strong>{result.name}</strong><small>{result.label}</small>
        </button>)}
      </div>}
      <div className="map-picker-canvas" ref={container}/>
      {error && <p className="map-picker-error">{error}</p>}
      <div className="map-picker-bottom">
        <button className="map-locate" type="button" onClick={() => void locateMe()}><LocateFixed size={17}/> Use my location</button>
        <div className="map-pin-summary"><small><MapPinned size={13}/> SELECTED AREA {resolving ? '· LOOKING UP…' : ''}</small><span>{placeName || (hasSelectedLocation ? 'Exact pin selected — address details may need manual entry' : 'Search or use your location')}</span><span>{selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}</span><button type="button" onClick={() => { void navigator.clipboard?.writeText(selected.latitude.toFixed(6) + ', ' + selected.longitude.toFixed(6)).then(() => setCopied(true)).catch(() => setError('Could not copy coordinates.')); }}>{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? 'Copied' : 'Copy coordinates'}</button></div>
        <button className="map-confirm" type="button" disabled={!hasSelectedLocation} onClick={() => onConfirm(point.current)}>Confirm location</button>
      </div>
      <p className="map-attribution">Map data © OpenStreetMap contributors · Map tiles by OpenFreeMap · Powered by MapLibre. Search results may be incomplete; always verify the doorstep pin.</p>
    </section>
  </div>;
}
