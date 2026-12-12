revoke execute on function public.session_validity_minutes() from public, anon, authenticated;
grant execute on function public.session_validity_minutes() to service_role;