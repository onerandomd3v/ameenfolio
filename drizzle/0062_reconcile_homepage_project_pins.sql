WITH ranked_pins AS (
  SELECT id, row_number() OVER (ORDER BY pinned_at DESC, id) AS position
  FROM projects
  WHERE pinned_at IS NOT NULL AND published = true
)
UPDATE projects
SET pinned_at = NULL
FROM ranked_pins
WHERE projects.id = ranked_pins.id AND ranked_pins.position > 8;
