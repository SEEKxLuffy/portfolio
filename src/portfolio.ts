export const siteTitle = "Manish Tamang | Frontend Developer";
export const siteDescription = "Manish Tamang's developer portfolio, selected projects, and professional experience.";

export interface Profile {
  id: number;
  name: string;
  job_title: string | null;
  introduction: string | null;
  bio: string | null;
  career_objective: string | null;
  location: string | null;
  availability: string | null;
  email: string | null;
  phone: string | null;
  github: string | null;
  linkedin: string | null;
  image: string | null;
}

export interface Media {
  id: number;
  label: string;
  alt: string;
  caption: string;
  mime_type: string;
  byte_size: number;
  created_at: string;
  referenced?: boolean;
}

export interface CaseStudy {
  overview?: string;
  requirements?: string;
  challenge?: string;
  solution?: string;
  implementation?: string;
  architecture?: string;
  technicalChallenges?: string;
  outcomes?: string;
  lessons?: string;
  contributions?: { title: string; description: string }[];
  flow?: string[];
  gallery?: { id: number; alt?: string; caption?: string }[];
}

export interface Project {
  id: number;
  slug: string;
  title: string;
  description: string;
  tech: string | null;
  github: string | null;
  live: string | null;
  category: string | null;
  status: string | null;
  duration: string | null;
  role: string | null;
  featured: boolean;
  published: boolean;
  display_order: number;
  thumbnail_id: number | null;
  thumbnail_alt: string | null;
  case_study: CaseStudy;
}

export interface Skill {
  id: number;
  name: string;
  category: string | null;
  level: string | null;
  display_order: number;
}
export interface Experience {
  id: number;
  job_title: string;
  company: string;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  employment_type: string | null;
  location: string | null;
  technologies: string | null;
  achievements: string | null;
}
export interface Education {
  id: number;
  degree: string;
  institution: string;
  start_year: string | null;
  end_year: string | null;
  description: string | null;
}
export interface Certification {
  id: number;
  name: string;
  issuer: string;
  issue_date: string | null;
  credential_url: string | null;
  description: string | null;
  display_order: number;
}
export interface SiteSettings {
  site_name: string | null;
  footer_text: string | null;
  show_featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
  social_image_id: number | null;
  favicon_id: number | null;
  resume_id: number | null;
  resume_updated_at?: string | null;
}
export interface SiteContent {
  profile: Profile | null;
  settings: SiteSettings | null;
  projects: Project[];
  skills: Skill[];
  experience: Experience[];
  education: Education[];
  interests: { id: number; name: string; description: string | null }[];
  certifications: Certification[];
}

export function publishedProjects(projects: Project[]) {
  return projects.filter((project) => project.published).sort(
    (a, b) => Number(b.featured) - Number(a.featured) || a.display_order - b.display_order || b.id - a.id,
  );
}

export function tags(value: string | null | undefined) {
  return [...new Set((value ?? "").split(",").map((tag) => tag.trim()).filter(Boolean))];
}

export function externalUrl(value: string | null | undefined, base?: string) {
  if (!value || (base === undefined && !/^https?:\/\//i.test(value))) return undefined;

  try {
    const url = new URL(value, base);
    if ((url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return undefined;
  }
}

export function monthYear(date: string | null) {
  if (!date) return "";
  const parsed = new Date(date);
  if (!Number.isFinite(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" }).format(parsed);
}
