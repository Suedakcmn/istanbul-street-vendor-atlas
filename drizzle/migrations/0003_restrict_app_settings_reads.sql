DROP POLICY IF EXISTS app_settings_read ON public.app_settings;
REVOKE SELECT ON TABLE public.app_settings FROM anon, authenticated;
COMMENT ON TABLE public.app_settings IS 'Internal application configuration. Read through trusted server-side functions only; no direct access for anon or authenticated roles.';