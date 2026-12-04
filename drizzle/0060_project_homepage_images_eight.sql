ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "homepage_image_key" text;--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_homepage_project_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.pinned_at IS NOT NULL AND NEW.published THEN
    PERFORM pg_advisory_xact_lock(hashtext('ameenfolio_pinned_projects_limit'));
    IF (
      SELECT count(*)
      FROM projects
      WHERE pinned_at IS NOT NULL
        AND published = true
        AND id <> NEW.id
    ) >= 8 THEN
      RAISE EXCEPTION 'No more than eight projects may be pinned to the homepage'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
