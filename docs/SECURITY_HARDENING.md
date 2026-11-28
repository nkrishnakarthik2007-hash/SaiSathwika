# Sai Sathwika — RPC execute privilege hardening

Review date: 2026-11-29

## Finding

The live Supabase security advisor flags three SECURITY DEFINER RPC signatures as callable by the `anon` role:

- `public.assign_owner_delivery(uuid)`
- `public.place_order(jsonb, uuid, text, text)`
- `public.validate_coupon(text, numeric)`

A read-only inspection of the current function definitions confirmed that all three check `auth.uid()`; `assign_owner_delivery` also checks an active admin/owner role. No unauthenticated data-access exploit was confirmed.

The grant audit showed an additional `PUBLIC` EXECUTE grant on `assign_owner_delivery(uuid)`. The other two flagged signatures have explicit `anon` grants. This is unnecessary exposure because the functions already require an authenticated identity.

## Proposed migration

`supabase/migrations/20261129000000_restrict_anon_rpc_execute.sql`:

- Revokes `PUBLIC` and `anon` execution on `assign_owner_delivery(uuid)`.
- Revokes `anon` execution on the four-argument `place_order` overload and `validate_coupon`.
- Explicitly retains `authenticated` and `service_role` execution.

Function bodies, RLS policies, table data, checkout behavior and payment settings are unchanged.

## Verification

`supabase/tests/rpc_execute_privileges.sql` asserts that anon cannot execute the three signatures and that authenticated/service_role retain execution.

Run it only against a local or dedicated test database after applying the migration:

```powershell
supabase test db
```

The migration has **not** been applied to production. CI cannot prove live grant behavior until the migration is run against a test database. Review function callers and the generated SQL before applying it anywhere.

## Production safety

- No live database grants or rows were changed.
- No ordering or payment settings were changed.
- The migration does not enable or disable order acceptance.
