-- Run after applying 20261129000000_restrict_anon_rpc_execute.sql in a local/test database.
begin;

do $$
begin
  if has_function_privilege('anon', 'public.assign_owner_delivery(uuid)', 'EXECUTE') then
    raise exception 'anon must not execute assign_owner_delivery(uuid)';
  end if;
  if has_function_privilege('anon', 'public.place_order(jsonb, uuid, text, text)', 'EXECUTE') then
    raise exception 'anon must not execute the four-argument place_order overload';
  end if;
  if has_function_privilege('anon', 'public.validate_coupon(text, numeric)', 'EXECUTE') then
    raise exception 'anon must not execute validate_coupon(text, numeric)';
  end if;

  if not has_function_privilege('authenticated', 'public.assign_owner_delivery(uuid)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.place_order(jsonb, uuid, text, text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.validate_coupon(text, numeric)', 'EXECUTE') then
    raise exception 'authenticated role must retain the required RPC execute privileges';
  end if;

  if not has_function_privilege('service_role', 'public.assign_owner_delivery(uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.place_order(jsonb, uuid, text, text)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.validate_coupon(text, numeric)', 'EXECUTE') then
    raise exception 'service_role must retain the required RPC execute privileges';
  end if;
end;
$$;

rollback;
