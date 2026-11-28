-- Reduce the exposed execution surface for RPCs that already require an authenticated user.
-- Keep authenticated and service_role access explicit; do not change function bodies.
begin;

revoke execute on function public.assign_owner_delivery(uuid) from public, anon;
revoke execute on function public.place_order(jsonb, uuid, text, text) from anon;
revoke execute on function public.validate_coupon(text, numeric) from anon;

grant execute on function public.assign_owner_delivery(uuid) to authenticated, service_role;
grant execute on function public.place_order(jsonb, uuid, text, text) to authenticated, service_role;
grant execute on function public.validate_coupon(text, numeric) to authenticated, service_role;

commit;
