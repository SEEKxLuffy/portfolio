-- Read-only. Runs before or after 001. The publication default shown for
-- legacy rows is what 001 would apply if the column has not been added yet.
BEGIN READ ONLY;

WITH seeds(slug, normalized) AS (
  VALUES ('palmora-resort', 'palmoraresort'), ('visionit-trade', 'visionittrade')
), projects AS (
  SELECT id, title, regexp_replace(lower(title), '[^a-z0-9]+', '', 'g') AS normalized,
    to_jsonb(p)->>'slug' AS slug,
    CASE WHEN to_jsonb(p) ? 'published' THEN (to_jsonb(p)->>'published')::boolean
         ELSE true END AS published
  FROM public.projects p
), candidates AS (
  SELECT seeds.slug AS seed_slug, projects.*,
    CASE WHEN projects.slug = seeds.slug AND projects.normalized NOT LIKE seeds.normalized || '%' THEN 'slug_conflict'
         WHEN projects.normalized = seeds.normalized THEN 'exact_title'
         WHEN projects.slug = seeds.slug THEN 'canonical_slug'
         ELSE 'prefix_only' END AS match_kind
  FROM seeds JOIN projects ON projects.slug = seeds.slug OR projects.normalized LIKE seeds.normalized || '%'
)
SELECT seeds.slug AS target_slug, count(c.id) AS match_count,
  CASE WHEN bool_or(c.match_kind = 'slug_conflict') THEN 'STOP: resolve canonical slug conflict'
       WHEN count(c.id) = 0 THEN 'INSERT'
       WHEN count(c.id) > 1 THEN 'STOP: choose one existing ID or approve a new record explicitly'
       WHEN bool_or(c.match_kind = 'prefix_only') THEN 'STOP: approve the prefix match explicitly'
       ELSE 'UPDATE the listed ID' END AS proposed_action,
  coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'current_slug', c.slug,
    'published', c.published, 'match', c.match_kind) ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL), '[]'::jsonb) AS candidates
FROM seeds LEFT JOIN candidates c ON c.seed_slug = seeds.slug
GROUP BY seeds.slug ORDER BY seeds.slug;

-- Existing privileges only. Compare the runtime role's actual grants with the
-- required release grants in DATABASE_MIGRATION_GUIDE.md.
SELECT current_user AS preview_role, r.rolname, r.rolcanlogin,
  has_schema_privilege(r.rolname, 'public', 'USAGE') AS schema_usage,
  has_table_privilege(r.rolname, 'public.projects', 'SELECT') AS projects_read,
  has_table_privilege(r.rolname, 'public.projects', 'INSERT') AS projects_insert,
  has_table_privilege(r.rolname, 'public.projects', 'UPDATE') AS projects_update,
  has_table_privilege(r.rolname, 'public.messages', 'SELECT') AS inbox_read,
  has_sequence_privilege(r.rolname, pg_get_serial_sequence('public.projects', 'id'), 'USAGE') AS project_sequence_usage
FROM pg_roles r
WHERE r.rolname IN (current_user, 'anon', 'authenticated', 'portfolio_v2_runtime', 'portfolio_legacy')
ORDER BY r.rolname;

SELECT c.relname AS table_name, pg_get_userbyid(c.relowner) AS table_owner, c.relrowsecurity AS rls
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN
  ('profile','projects','skills','experience','education','interests','messages','certifications','media','site_settings','audit_log','portfolio_migrations')
ORDER BY c.relname;

COMMIT;
