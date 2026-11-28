# NKK Maps — storage and performance budget

This document sets product constraints for NKK Maps and its Sai Sathwika integration. The objective is a useful map without turning the mobile app into a large offline atlas.

## Mobile storage budget

| Item | Target |
|---|---:|
| Bundled regional map data | 0 MB |
| Bundled satellite imagery | 0 MB |
| Automatically managed map cache | 50 MB default |
| Maximum automatic map cache | 100 MB |
| Offline regional downloads | 0 MB until the user opts in |
| Full India search/building database on device | Not allowed |

The 50 MB default and 100 MB ceiling are engineering targets. They must be measured on supported Android devices and enforced by the chosen storage/cache implementation before being advertised as guaranteed limits.

## Runtime rules

1. Do not create a map instance until the map screen is opened.
2. Do not load map code or map data on the app's initial screen if the user has not opened a map.
3. Request tiles for the visible viewport only. Do not pre-download surrounding districts or states by default.
4. Keep map rendering and geocoding separate from checkout, payment, and customer-address persistence.
5. Debounce search, cancel stale requests, and avoid repeated location polling.
6. Prefer vector tiles, which can render multiple zoom levels from compact feature data. Simplify geometry at lower zoom levels.
7. Keep network responses and cached tile data separate from customer records.

## Offline maps

Offline maps are optional and region-based:
- The user explicitly selects an area and zoom range.
- Show the estimated download size before starting.
- Require confirmation when the download is large or device storage is low.
- Store each region as a separately removable package.
- Never download all of India by default.
- Do not bundle offline packages in the normal app installer or app update.

## Data pipeline and server storage

Large source datasets (OSM PBF, GeoParquet, GeoJSON, GeoPackage) belong on an operator-managed computer or server, not in the mobile app. Generate regional vector tiles and publish only the tiles needed by clients. Keep source data, import staging files, indexes, and backups outside the Android application.

NKK Maps must not require a paid cloud account. A self-hosted deployment can run on a user's own machine or server. If a public endpoint is used for a demo, its usage limits and availability must be respected; it is not a promise of free production hosting.

## Acceptance tests before release

- Fresh install contains no regional map archive or imagery package.
- Opening the app without opening a map does not initialize MapLibre.
- Opening the map downloads only visible-area tiles.
- Repeatedly panning and zooming does not cause unbounded cache growth.
- Cache cleanup stays within the configured limit and does not touch customer data.
- Checkout remains usable while map search is slow or unavailable.
- Offline packages are never downloaded without explicit user action.
- The Android app size and cache size are measured on a real device and recorded in release notes.
