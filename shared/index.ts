// ─── HEALTH ──────────────────────────────────────────────────────────────────

export interface HealthStatus {
  status: string;
  message: string;
  database: string;
  timestamp: string;
}

// ─── AUTH ────────────────────────────────────────────────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
}

// ─── CONTENT ─────────────────────────────────────────────────────────────────

export interface Profile {
  id: number;
  name: string;
  role: string;
  description: string;
  headline?: string | null;
  quote?: string | null;
  quoteAuthor?: string | null;
  photo: string;
  avatar: string;
  cvPdf: string;
  location: string;
  email: string;
  linkedin: string;
  github: string;
}

// Projects are not stored here. The single source is the catalog file on otnielcodes.com
// (repo Oti404/otnielcodes.com, src/assets/projects.json); the backend reads it, validates it
// with `catalogProjectSchema` and serves it normalised as `Project[]` on GET /api/projects.

export type ProjectStatus = 'live' | 'beta' | 'wip' | 'completed' | 'archived';

export interface ProjectContributor {
  name: string;
  url: string | null;
}

/** A catalog project as served by GET /api/projects (defaults filled in, image URL absolute). */
export interface Project {
  /** Stable slug, unique. */
  name: string;
  title: string;
  /** One or two sentences. */
  description: string;
  /** "What I built" bullet points; may be empty. */
  details: string[];
  /** Ordered by importance. */
  technologies: string[];
  liveUrl: string | null;
  repoUrl: string | null;
  image: string | null;
  status: ProjectStatus;
  award: string | null;
  /** "YYYY-MM" */
  startDate: string | null;
  /** "YYYY-MM"; null with a startDate means ongoing. */
  endDate: string | null;
  contributors: ProjectContributor[];
}

export type ExperienceType = 'job' | 'education' | 'event';

export interface Experience {
  id: number;
  company: string;
  role: string;
  startDate: string;
  endDate?: string | null;
  description: string[];
  tech: string;
  type: ExperienceType;
  order: number;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  passed: boolean;
  credits: number;
  docPath?: string | null;
  semesterId: string;
}

export interface Semester {
  id: string;
  name: string;
  order: number;
  subjects: Subject[];
}

export interface Hobby {
  id: number;
  name: string;
  description: string;
  icon: string;
  link: string;
  order: number;
}

// ─── ADVENTURES ──────────────────────────────────────────────────────────────

export type MediaType = 'IMAGE' | 'VIDEO' | 'YOUTUBE';
export type SubscriptionType = 'GLOBAL' | 'CHRONICLE';

export interface PassageMedia {
  id: number;
  passageId: number;
  url: string;
  cloudinaryId?: string | null;
  type: MediaType;
  order: number;
  caption?: string | null;
}

export interface Passage {
  id: number;
  chronicleId: number;
  title: string;
  content?: string | null;
  order: number;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  media: PassageMedia[];
}

export interface Chronicle {
  id: number;
  title: string;
  description?: string | null;
  coverImage?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  passages?: Passage[];
}

// ─── SUBSCRIBERS ─────────────────────────────────────────────────────────────

export interface GoogleSubscriber {
  id: number;
  googleId: string;
  email: string;
  name: string;
  picture?: string | null;
  createdAt: string;
}

export interface Subscription {
  id: number;
  subscriberId: number;
  type: SubscriptionType;
  chronicleId?: number | null;
  createdAt: string;
}

export interface PushSubscription {
  id: number;
  subscriberId: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: string;
}

export interface SubscriberTokenPayload {
  sub: string;
  email: string;
}

// ─── API RESPONSES ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

// ─── SCHEMAS ─────────────────────────────────────────────────────────────────

export * from './schemas';
