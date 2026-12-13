BEGIN;

CREATE TABLE public.profile (
    id serial PRIMARY KEY,
    name varchar(255) NOT NULL,
    job_title varchar(255),
    bio text,
    email varchar(255),
    location varchar(255),
    github varchar(500),
    linkedin varchar(500),
    image text,
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
);

CREATE TABLE public.projects (
    id serial PRIMARY KEY,
    title varchar(255) NOT NULL,
    description text NOT NULL,
    tech text,
    github text,
    live text,
    created_at timestamp DEFAULT now()
);

CREATE TABLE public.education (
    id serial PRIMARY KEY,
    degree varchar(255) NOT NULL,
    institution varchar(255) NOT NULL,
    start_year varchar(20),
    end_year varchar(20),
    description text,
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
);

CREATE TABLE public.experience (
    id serial PRIMARY KEY,
    job_title varchar(255) NOT NULL,
    company varchar(255) NOT NULL,
    start_date date,
    end_date date,
    description text,
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
);

CREATE TABLE public.interests (
    id serial PRIMARY KEY,
    name varchar(255) NOT NULL,
    description text,
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
);

CREATE TABLE public.messages (
    id serial PRIMARY KEY,
    name varchar(255) NOT NULL,
    email varchar(255) NOT NULL,
    subject varchar(255),
    message text NOT NULL,
    is_read boolean DEFAULT false,
    created_at timestamp DEFAULT now()
);

CREATE TABLE public.skills (
    id serial PRIMARY KEY,
    name varchar(255) NOT NULL,
    category varchar(255),
    level varchar(100),
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now()
);

DO $$
DECLARE
    t text;
    seq text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'profile',
        'projects',
        'education',
        'experience',
        'interests',
        'messages',
        'skills'
    ]
    LOOP
        EXECUTE format(
            'ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t
        );

        EXECUTE format(
            'REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t
        );

        seq := pg_get_serial_sequence(
            format('public.%I', t), 'id'
        );

        IF seq IS NOT NULL THEN
            EXECUTE format(
                'REVOKE ALL ON SEQUENCE %s FROM PUBLIC, anon, authenticated', seq
            );
        END IF;
    END LOOP;
END $$;

COMMIT;
