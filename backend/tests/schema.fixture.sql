CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE TABLE profile (
  id serial PRIMARY KEY, name varchar(255) NOT NULL, job_title varchar(255), bio text,
  email varchar(255), location varchar(255), github varchar(500), linkedin varchar(500), image text,
  created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
);
CREATE TABLE projects (
  id serial PRIMARY KEY, title varchar(255) NOT NULL, description text NOT NULL,
  tech text, github text, live text, created_at timestamp DEFAULT now()
);
CREATE TABLE education (
  id serial PRIMARY KEY, degree varchar(255) NOT NULL, institution varchar(255) NOT NULL,
  start_year varchar(20), end_year varchar(20), description text,
  created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
);
CREATE TABLE experience (
  id serial PRIMARY KEY, job_title varchar(255) NOT NULL, company varchar(255) NOT NULL,
  start_date date, end_date date, description text, created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
);
CREATE TABLE interests (
  id serial PRIMARY KEY, name varchar(255) NOT NULL, description text,
  created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
);
CREATE TABLE messages (
  id serial PRIMARY KEY, name varchar(255) NOT NULL, email varchar(255) NOT NULL,
  subject varchar(255), message text NOT NULL, is_read boolean DEFAULT false, created_at timestamp DEFAULT now()
);
CREATE TABLE skills (
  id serial PRIMARY KEY, name varchar(255) NOT NULL, category varchar(255), level varchar(100),
  created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
INSERT INTO profile (name, job_title, bio, email, location, github) VALUES
  ('Manish Tamang', 'Frontend Developer', 'Isolated portfolio fixture.', 'fixture@example.test', 'Kathmandu, Nepal', 'https://github.com/SEEKxLuffy');
INSERT INTO projects (title, description, tech) VALUES
  ('Palmora Resort', 'Existing public summary to preserve.', 'Laravel Blade'),
  ('OtakuVault', 'Supporting portfolio fixture.', 'Vue 3'),
  ('Developer Portfolio', 'Portfolio fixture.', 'Vue 3, TypeScript');
INSERT INTO experience (job_title, company, start_date, description) VALUES ('Test frontend role', 'Fixture company', '2024-01-01', 'Isolated test experience.');
INSERT INTO education (degree, institution, start_year, end_year) VALUES ('Test qualification', 'Fixture institution', '2020', '2024');
INSERT INTO skills (name, category) VALUES ('Vue 3', 'Frontend');
INSERT INTO interests (name) VALUES ('Accessible interfaces');
INSERT INTO messages (name, email, message) VALUES ('Fixture visitor', 'visitor@example.test', 'Fixture inbox message.');
