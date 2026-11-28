ALTER TABLE public.site_events ADD COLUMN IF NOT EXISTS question_id text, ADD COLUMN IF NOT EXISTS gclid text;
COMMENT ON COLUMN public.site_events.question_id IS 'Stable FAQ identifier; no free-text visitor input.';
COMMENT ON COLUMN public.site_events.gclid IS 'Stored ad click ID, recorded only with existing granted advertising consent.';