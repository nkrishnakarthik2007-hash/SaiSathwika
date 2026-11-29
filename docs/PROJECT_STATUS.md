# Sai Sathwika — Project Status

Last reviewed: 2026-11-29

## Live Supabase snapshot

- Supabase project status: `ACTIVE_HEALTHY`; health advisor returned no health lints.
- Products: 0; categories: 7; brands: 3.
- Orders: 0; cart rows: 0; customer addresses: 0; profiles: 2.
- Diagnostics rows exist, but their contents were not inspected or copied into this public status file.
- Store name, address and latitude/longitude are configured in `store_settings`; actual address and coordinates are intentionally not included here.
- Delivery radius: 2 km; free delivery: enabled; delivery fee: ₹0.
- **Current live `accepting_orders` value is `true`.** This differs from the previous 2026-11-27 snapshot (`false`). No products, customer addresses or orders currently exist. This review did not change the setting. Confirm the store's readiness and manually turn ordering off if the store is not ready to accept orders.
- Current checkout uses cash on delivery. No online payment provider is configured.

## Android and current main-branch build

- Latest main commit observed: `b573187531fd0849cd4f0c4780845980275c4891` (2026-11-28), improving customer delivery-location selection and map-picker behavior.
- Main build [run 46173104718](https://github.com/nkrishnakarthik2007-hash/SaiSathwika/actions/runs/46173104718) passed web/Android build, permanent signing, APK/AAB packaging and signature audit.
- Latest published release observed: [v0.1.241](https://github.com/nkrishnakarthik2007-hash/SaiSathwika/releases/tag/v0.1.241), marked **prerelease**. It includes a signed APK (about 6.4 MB) and AAB (about 6.2 MB).
- A successful CI build is not a physical Android device test. No OAuth, cart, checkout or update installation was verified on the user's phone.
- The updater reads the first GitHub release and does not filter prereleases. Decide whether the production updater should use stable-only releases or an explicit beta channel before broader distribution.

## Storefront and Windows admin

- The repository has no GitHub Pages deployment enabled.
- The Vercel project/storefront could not be inspected because the connected Vercel team requires user authorization. Its production domain and live deployment remain unverified.
- The Tauri Windows admin companion exists in source, but no verified Windows installer workflow or published MSI/NSIS asset was found. Its configured frontend URL points to the repository's GitHub Pages address, which is not enabled.
- Google OAuth and Android callback code exist. Cart persistence and order RPCs are implemented, but live end-to-end behavior still needs controlled web and physical-device testing.
- The checkout RPC validates authentication, store acceptance, saved address ownership, delivery distance, product availability and stock. The only configured payment method is cash on delivery.

## Security and privacy

- Draft PR #5: https://github.com/nkrishnakarthik2007-hash/SaiSathwika/pull/5
- PR #5 keeps diagnostics local by default and adds explicit customer opt-in before syncing. Both its latest validation and web-build workflow runs passed. No production deployment or database change occurred.
- Main still contains the old automatic diagnostics flush behavior until PR #5 is reviewed, merged and released. Existing uploaded diagnostic rows were not inspected or deleted.
- Security advisor: leaked-password protection disabled; three anon-callable SECURITY DEFINER RPC signatures and ten authenticated-callable SECURITY DEFINER signatures are flagged. The inspected anon-callable functions check `auth.uid()`; `assign_owner_delivery` also checks an active admin/owner role. This is not a confirmed unauthenticated data-access exploit, but excess execute grants should be narrowed.
- Performance advisor: 9 unindexed foreign keys, 14 RLS auth-initplan warnings, 8 unused indexes and 10 multiple-permissive-policy findings. Review query plans and policy intent before modifying RLS/indexes.
- Draft PR #17 prepares a migration to remove unnecessary `anon`/`PUBLIC` execute privileges while preserving authenticated and service-role access. Its SQL assertions have not yet been run against a local Supabase database, and the migration has not been applied to production.
- No customer-facing free-text feedback form exists yet. Do not send customer complaints to public GitHub issues; choose a private support destination before implementation.

## Exact next steps

1. Confirm whether live order acceptance should remain enabled. Products and addresses are currently empty; this review did not change the live flag.
2. Authorize Vercel team access and verify the actual storefront domain/deployment.
3. Add real products, images, variants, prices and stock; verify the store pin and delivery radius in a real delivery test.
4. Review PR #5 and test diagnostics opt-in/out on web and Android before merging.
5. Review the separate RPC execute-privilege migration; run it only after reviewing the PR and migration plan.
6. Test Google OAuth, Android callback, cart restore, delivery checks, COD checkout and updater installation on a physical device.
7. Decide stable-only versus beta update policy; keep online payment unconfigured until a provider is explicitly selected.

## Review handoff

- No production deployment, release, database migration, payment setup or live data mutation was performed during this review.
- Never expose customer addresses, coordinates, phone numbers, diagnostic text, tokens or secrets in public documentation.

## Daily review — 2026-11-30

### Current live store snapshot
- Supabase project is `ACTIVE_HEALTHY`; health advisor returned no health lints.
- Aggregate rows: products 0, categories 7, brands 3, orders 0, cart items 0, customer addresses 0, profiles 2, diagnostics 40. Diagnostic contents were not inspected.
- Store location fields are configured; actual address and coordinates are intentionally not recorded here.
- Live settings read-only check: `accepting_orders=true`, delivery radius 2 km, free delivery enabled, delivery fee ₹0. No setting was changed. With no products or customer addresses, the store is not ready for real orders. The owner should manually disable order acceptance if the store is not ready.
- COD is the only configured payment method; no online gateway is configured.
- The last 24-hour aggregate log query returned no rows with `log_attributes.level` equal to error/fatal/critical. This does not replace end-to-end testing.

### Latest source and release
- Latest observed main commit: `b573187531fd0849cd4f0c4780845980275c4891` (2026-11-28), improving customer delivery-location selection and map-pin address handling.
- Main Android build [run 46173104718](https://github.com/nkrishnakarthik2007-hash/SaiSathwika/actions/runs/46173104718) passed. Latest observed release is prerelease [v0.1.241](https://github.com/nkrishnakarthik2007-hash/SaiSathwika/releases/tag/v0.1.241), with APK and AAB assets. No physical-device installation or OAuth/cart/checkout test was performed.
- The updater in `src/App.tsx` requests only the first GitHub release (`per_page=1`) and uses it without filtering `draft` or `prerelease`. Stable-only versus beta-channel behavior remains a product decision; do not silently change the channel.
- Source contains Google OAuth PKCE callback handling, local/cloud cart synchronization and the `place_order` RPC call. These are not verified end-to-end on web or a physical phone.
- Windows Tauri companion remains source-only: no verified MSI/NSIS workflow or published installer. Its configured frontend URL points to this repository's GitHub Pages, which is not enabled.
- Vercel inspection returned 403 for team scope `nkrishnakarthiks-projects`; storefront domain and live deployment remain unverified pending team authorization.

### Security, diagnostics and performance
- PR #5 keeps diagnostics local until explicit opt-in; its validation/web-build checks passed. Main still has the prior automatic-flush code until the PR is reviewed, merged and released.
- PR #17 prepares least-privilege RPC execute grants. Its SQL assertions have not been run against a local Supabase database and no migration was applied.
- Security advisor: one RLS-enabled table without a policy, 3 anon-callable and 10 authenticated-callable SECURITY DEFINER function findings, and leaked-password protection disabled. These are review findings, not proof of an unauthenticated exploit.
- Performance advisor: 9 unindexed foreign keys, 14 RLS auth-initplan warnings, 8 unused indexes and 10 multiple-permissive-policy warnings. Review query plans and policy intent before changes.
- No customer-facing private feedback form exists. Do not send customer complaints or diagnostics to public GitHub issues.
- The last 24-hour aggregate log query returned no error/fatal/critical rows for the selected level field; diagnostic record contents were not inspected.

### Exact next steps
1. Confirm store readiness and manually turn off `accepting_orders` if not ready; do not rely on this review to change it.
2. Authorize Vercel team access and verify the storefront deployment.
3. Add products, stock, images and variants; verify delivery pin/radius with a real test.
4. Review PR #5 and test consent opt-in/out on web and Android.
5. Review PR #17 and run its SQL privilege assertions in a local test database before considering any deployment.
6. Choose stable-only or beta updater behavior.
7. Test Google OAuth, cart restore, COD checkout and update installation on a physical Android device.
