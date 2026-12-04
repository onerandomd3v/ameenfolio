CREATE OR REPLACE FUNCTION enforce_pinned_post_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.pinned_at IS NOT NULL AND NEW.published THEN
    PERFORM pg_advisory_xact_lock(hashtext('ameenfolio_pinned_posts_limit'));
    IF (
      SELECT count(*)
      FROM posts
      WHERE pinned_at IS NOT NULL
        AND published = true
        AND id <> NEW.id
    ) >= 6 THEN
      RAISE EXCEPTION 'No more than six posts may be pinned to the homepage'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
