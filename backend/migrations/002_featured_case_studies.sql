BEGIN;
SET LOCAL lock_timeout = '5s';

-- An operator may populate this same-session temporary table before running
-- this file. No row means automatic matching only by an unambiguous identity.
CREATE TEMP TABLE IF NOT EXISTS portfolio_seed_resolution (
  slug text PRIMARY KEY CHECK (slug IN ('palmora-resort', 'visionit-trade')),
  project_id integer UNIQUE
);

-- The registry prevents a later rerun from recreating deliberately deleted projects.
DO $$
DECLARE
  candidate record;
  chosen_id integer;
  candidate_count integer;
  exact_id integer;
  slug_owner integer;
  title_key text;
BEGIN
  PERFORM pg_advisory_xact_lock(248718);
  IF EXISTS (SELECT FROM public.portfolio_migrations WHERE version = '002_featured_case_studies') THEN RETURN; END IF;
  LOCK TABLE public.projects IN SHARE ROW EXCLUSIVE MODE;
  FOR candidate IN SELECT * FROM (VALUES
    ('palmora-resort', 'Palmora Resort', 'A resort website that connects room discovery and reservations with the staff tools used to manage availability.', 'Laravel Blade, Tailwind CSS, Alpine.js, Filament, MySQL', 'Hospitality · Booking and operations', 'Guest-facing frontend and reservation administration', '{"challenge":"Guests need to see what kind of room they are choosing and whether it is available. Staff need to manage individual rooms and reservations behind the same booking flow.","contributions":[{"title":"Room discovery","description":"I worked on responsive room category pages, corrected the room exploration cards, and improved room galleries and individual room previews."},{"title":"Availability and booking","description":"I worked on the room availability and reservation calendar and improved how room assignments appear in the booking confirmation."},{"title":"Reservation administration","description":"I organized the Filament admin around reservation management and worked on physical room inventory so staff could manage rooms separately from room categories."}],"implementation":"We separated room categories from individual rooms. Guests browse the category and its amenities, while reservations and staff workflows can refer to a specific room.","flow":["Explore room categories","Check availability","Manage reservation"]}', 0),
    ('visionit-trade', 'VisionIT Trade', 'A service platform that connects public booking requests with customer, employee, and admin workflows.', 'Vue 3, TypeScript, Vuetify, Laravel, REST APIs', 'Business operations · Service management', 'Service booking, employee workflows, and admin interfaces', '{"challenge":"A service request starts with a customer, but the team needs to track it as it moves through booking, assignment, and field work. Each person needs a different view of the same request.","contributions":[{"title":"Service booking","description":"I worked on the public booking flow, improved form feedback and booking receipts, and built an admin view for managing service requests."},{"title":"Employee workflows","description":"I worked on job and schedule views and on attendance screens for office locations, the attendance register, and employee reports."},{"title":"Admin and field coordination","description":"I contributed to the admin review interface for support tickets, including tracking field visits and reviewing material issuance and returns."}],"implementation":"The public form, employee workspace, and admin dashboard share a service workflow. The customer sees booking feedback, employees see assigned work, and admins see the information needed to manage requests and review progress.","flow":["Request a service","Manage the booking","Review field work"]}', 10)
  ) AS seed(slug, title, description, tech, category, role, case_study, display_order) LOOP
    title_key := regexp_replace(lower(candidate.title), '[^a-z0-9]+', '', 'g');
    SELECT id INTO slug_owner FROM public.projects WHERE slug = candidate.slug;
    SELECT project_id INTO chosen_id FROM pg_temp.portfolio_seed_resolution WHERE slug = candidate.slug;
    IF FOUND THEN
      IF chosen_id IS NOT NULL AND NOT EXISTS (SELECT FROM public.projects WHERE id = chosen_id) THEN
        RAISE EXCEPTION 'Unknown project selected for %', candidate.slug;
      END IF;
    ELSE
      IF slug_owner IS NOT NULL AND NOT EXISTS (
        SELECT FROM public.projects WHERE id = slug_owner
        AND regexp_replace(lower(title), '[^a-z0-9]+', '', 'g') LIKE title_key || '%'
      ) THEN
        RAISE EXCEPTION 'Canonical slug conflict for %; review before importing', candidate.slug;
      END IF;
      SELECT count(*), min(id) FILTER (
        WHERE slug = candidate.slug OR regexp_replace(lower(title), '[^a-z0-9]+', '', 'g') = title_key
      )
      INTO candidate_count, exact_id
      FROM public.projects WHERE slug = candidate.slug OR regexp_replace(lower(title), '[^a-z0-9]+', '', 'g') LIKE title_key || '%';
      IF candidate_count > 1 OR (candidate_count = 1 AND exact_id IS NULL) THEN
        RAISE EXCEPTION 'Ambiguous project match for %; run the preview and choose a project explicitly', candidate.slug;
      END IF;
      chosen_id := exact_id;
    END IF;
    IF slug_owner IS NOT NULL AND slug_owner IS DISTINCT FROM chosen_id THEN
      RAISE EXCEPTION 'Canonical slug conflict for %; review before importing', candidate.slug;
    END IF;
    IF chosen_id IS NULL THEN
      INSERT INTO public.projects (slug, title, description, tech, category, role, case_study, display_order, published, featured)
      VALUES (candidate.slug, candidate.title, candidate.description, candidate.tech, candidate.category, candidate.role, candidate.case_study::jsonb, candidate.display_order, true, true);
    ELSE
      UPDATE public.projects AS existing
      SET slug = candidate.slug,
          category = coalesce(existing.category, candidate.category),
          role = coalesce(existing.role, candidate.role),
          case_study = candidate.case_study::jsonb || coalesce(existing.case_study, '{}'::jsonb),
          featured = true,
          display_order = candidate.display_order
      WHERE id = chosen_id;
    END IF;
  END LOOP;
  UPDATE public.projects SET display_order = 20
  WHERE display_order = 100 AND regexp_replace(lower(title), '[^a-z0-9]+', '', 'g')
    IN ('portfolio', 'developerportfolio', 'personaldeveloperportfolio', 'personalportfoliocms');

  UPDATE public.profile SET introduction =
    'I build responsive web apps with Vue and TypeScript, from resort booking pages to service dashboards.'
  WHERE introduction IS NULL AND lower(trim(name)) = 'manish tamang';

  INSERT INTO public.portfolio_migrations (version) VALUES ('002_featured_case_studies');
END $$;

COMMIT;
