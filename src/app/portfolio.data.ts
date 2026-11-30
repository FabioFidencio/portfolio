export type Language = 'en' | 'pt-BR';
export type NavSection =
  | 'work'
  | 'skills'
  | 'engineering'
  | 'analytics'
  | 'design'
  | 'experience';
export type SkillCategory = 'framework' | 'language' | 'craft' | 'quality' | 'data' | 'ai';
export type SkillFilter = 'all' | SkillCategory;
export type SpecimenTab = 'foundations' | 'components' | 'motion';

export interface NavItem {
  id: NavSection;
  label: string;
}

export interface Project {
  id: string;
  name: string;
  subtitle: string;
  type: string;
  year: string;
  role: string;
  summary: string;
  challenge: string;
  approach: string[];
  results: { value: string; label: string }[];
  stack: string[];
  url: string;
}

export interface ApproachExample {
  section: NavSection;
  label: string;
  title: string;
  body: string;
  linkLabel: string;
}

export interface Skill {
  name: string;
  detail: string;
  category: SkillCategory;
  level: number;
}

export interface SkillFilterOption {
  id: SkillFilter;
  label: string;
}

export interface ExperienceRow {
  period: string;
  role: string;
  org: string;
  current?: boolean;
  summary: string;
  points: string[];
  tags: string[];
}

export interface Swatch {
  name: string;
  hex: string;
}

export interface DeployRow {
  name: string;
  meta: string;
  status: string;
}

/* --------------------------------------------------------------------------
 * EDIT ME: personal details. Translated copy lives in translations.ts.
 * ----------------------------------------------------------------------- */
export const profile = {
  name: 'Fábio Fidencio',
  shortName: 'Fábio',
  initials: 'FF',
  email: 'fabio.augusto.az@gmail.com',
  github: 'https://github.com/FabioFidencio',
  linkedin: 'https://www.linkedin.com/in/fabio-fidencio/',
};

/* -----------------------------------------------------------------------
 * EDIT ME: résumé download. Drop the PDF in public/resume/ (or paste a
 * hosted URL) and update the file name used for the download.
 * ----------------------------------------------------------------------- */
export const resume = {
  href: 'resume/fabio-fidencio-resume.pdf',
  fileName: 'Fabio-Fidencio-Resume.pdf',
};

export const chartBars = [42, 58, 50, 74, 66, 82, 71];
