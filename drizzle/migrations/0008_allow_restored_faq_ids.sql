ALTER POLICY "Visitors can record validated site events" ON public.site_events TO anon, authenticated WITH CHECK (
(session_id ~ '^(anon|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$')
AND event_type = ANY (ARRAY['page_view','view_item','add_to_cart','begin_checkout','engaged','faq_open','returns_info_click','contact_click','variant_change']::text[])
AND (path IS NULL OR (char_length(path) >= 1 AND char_length(path) <= 500 AND path LIKE '/%'))
AND (referrer IS NULL OR char_length(referrer) <= 253)
AND (device IS NULL OR device = ANY (ARRAY['mobile','tablet','desktop','unknown']::text[]))
AND (country IS NULL OR country ~ '^[A-Z0-9]{2}$')
AND (locale IS NULL OR locale = ANY (ARRAY['nl','en','fr']::text[]))
AND (item_name IS NULL OR char_length(item_name) <= 200)
AND (value IS NULL OR (value >= 0 AND value <= 1000000))
AND (question_id IS NULL OR question_id = ANY (ARRAY['mounting','charging','daylight','delivery','damage','returns','in-the-box','drilling','activation','batteries']::text[]))
AND (gclid IS NULL OR char_length(gclid) BETWEEN 1 AND 512)
);