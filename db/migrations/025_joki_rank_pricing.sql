ALTER TABLE joki_requests
  ADD COLUMN start_division integer,
  ADD COLUMN start_stars integer,
  ADD COLUMN price_breakdown jsonb;

UPDATE joki_services AS s SET price_per_star_rp = v.price, minimum_stars = v.minimum, updated_at = now()
FROM (VALUES
  ('master', 4000, 3),
  ('grandmaster', 6000, 5),
  ('epic', 7000, 5),
  ('legend', 9000, 5),
  ('mythic', 25000, 3),
  ('mythical-honor', 27000, 3),
  ('mythical-glory', 30000, 3),
  ('mythical-immortal', 33000, 3)
) AS v(slug, price, minimum) WHERE s.slug = v.slug;
