# NKK Maps

NKK Maps is the reusable mapping layer being developed alongside Sai Sathwika. The first integration target is the existing customer delivery-location picker.

## Non-negotiable compatibility requirements

- Preserve the current customer address form, saved-address flow, coordinate fields, and delivery-radius checks.
- Preserve the existing Capacitor application ID and signing/update pipeline.
- Keep map search and map rendering behind reusable modules so the same capabilities can later be consumed by a standalone NKK Maps Android app.
- Do not scrape Google Maps, Bing Maps, or other providers. Only ingest data and imagery under terms that permit the intended use.
- Keep provider attribution visible on every map view.

## Storage and performance rules

- The installed Sai Sathwika app must not bundle regional map datasets, offline tile archives, or a local geocoder database.
- MapLibre and the map picker are loaded only when a map screen is opened; do not initialize map rendering during app startup or checkout.
- The online map is viewport-first: request only tiles needed for the current view and zoom level. Avoid prefetching whole states or countries.
- Keep on-device map cache bounded. The initial product target is a configurable 50 MB default cache, with a hard 100 MB ceiling for automatically managed cache. These are design targets to validate on Android, not claims about current MapLibre cache behavior.
- Evict least-recently-used cached tiles when the limit is reached. Never evict customer addresses, app data, or user-created saved places as part of map-cache cleanup.
- Offline regions are opt-in, user-selected, separately sized downloads. Show estimated download size and available storage before downloading; provide a delete control per region.
- Do not keep a full India POI/building dataset on the phone. Search should use a remote/self-hosted endpoint or a small, explicitly downloaded regional index.
- Use compressed vector tiles and simplify geometry by zoom level. Do not ship raw OSM PBF, GeoParquet, or source GeoJSON inside the mobile app.
- Keep map data and rendering work isolated from checkout/payment flows; cancel obsolete searches and avoid background location polling.
- Do not introduce a paid cloud dependency. Self-hosted services are optional for operators; public development endpoints must not be treated as unlimited production infrastructure.

## Current baseline

- React + TypeScript + Vite + Capacitor.
- MapLibre GL JS is already installed and used by `src/MapPicker.tsx`.
- The current map style is OpenFreeMap Liberty.
- The current geocoder is Photon.
- Device location is handled by `@capacitor/geolocation`.
- The selected point is returned to the existing checkout/profile flow as latitude and longitude.

## Stage 1 — delivery search reliability

The existing picker requested only one Photon result (`limit=1`) and immediately selected it. This made ambiguous place names and multiple nearby matches difficult to resolve.

The Stage 1 patch changes the picker to:
- request up to eight Photon candidates;
- show a selectable result list with locality context;
- place numbered candidate markers on the map;
- fit the map to the candidate extent;
- keep the existing draggable green delivery pin and confirmation callback;
- ignore stale search responses when a newer search has started.

## Target architecture

| Layer | Initial choice | Responsibility |
|---|---|---|
| Rendering | MapLibre GL JS; MapLibre Native for standalone Android | Map canvas, styles, overlays, camera and markers |
| Base vector data | OpenStreetMap + Overture Maps | Roads, buildings, addresses and places |
| Geocoding | Photon, with a self-hosted deployment planned | Forward search and autocomplete |
| Spatial database | PostgreSQL + PostGIS | Normalized features, deduplication and spatial queries |
| Tile serving | Martin / PMTiles | Vector tile delivery and static regional extracts |
| Routing | Valhalla | Routes, distance and ETA |
| Imagery | Separately licensed satellite/aerial provider | Satellite and hybrid layers |
| Bulk ingestion | OSM PBF, GeoParquet, GeoJSON, CSV and GeoPackage pipelines | Region-based imports and updates |

## Data quality and provenance

Every imported feature should retain:
- source dataset and source feature identifier;
- source release/version or extraction timestamp;
- original attribution/licence metadata;
- geometry and coordinate reference system;
- import timestamp and validation status.

Deduplication must not erase provenance. Conflicting names, addresses or geometries should be retained as source observations until a deterministic merge policy is defined. User-submitted business locations should be marked as user-contributed and verified separately.

## Licensing and operational safeguards

- OpenStreetMap data is ODbL-licensed and requires appropriate attribution; database redistribution may trigger share-alike obligations.
- Overture dataset components have their own stated terms and attribution requirements; check each release's terms before redistributing derived datasets.
- Satellite imagery and hosted tile services must be used according to provider terms. Do not assume that a public tile endpoint is an unlimited production service.
- Do not copy Google Maps or Bing Maps tiles, business listings, or coordinate databases into NKK Maps.
- Do not commit API keys, service-role keys, private data exports, or customer address datasets.

## Next stages

1. Validate Stage 1 on Android and web, including ambiguous place names, empty results, slow responses and offline/network failures.
2. Extract geocoding and map-provider configuration into reusable `src/lib/maps` modules.
3. Add a map-style switcher (standard / satellite / hybrid) only after a properly licensed imagery source is configured.
4. Build the standalone NKK Maps application shell without changing Sai Sathwika's package ID.
5. Add a regional bulk-import pipeline and PostGIS schema with provenance, duplicate review and spatial indexes.
6. Add routing and offline regional packages.

## Acceptance checks for the delivery picker

- Search can display multiple candidates for an ambiguous query.
- Selecting a candidate moves the green pin to its exact returned coordinates.
- Dragging the green pin still updates the confirmed coordinates.
- Confirm still calls the existing `onConfirm({ latitude, longitude })` contract.
- Existing saved-address and checkout flows continue to receive the same coordinate shape.
- Attribution remains visible.
