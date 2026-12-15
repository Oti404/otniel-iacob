/**
 * Projects come from the catalog on otnielcodes.com (src/assets/projects.json in
 * Oti404/otnielcodes.com), not from this database. Fetched server-side because that
 * file is served without CORS headers.
 *
 *  - cached in memory for CACHE_TTL_MS; POST /api/hooks/projects-refresh forces a reload
 *  - each entry is validated on its own: a broken entry is logged and skipped
 *  - if the catalog is unreachable or invalid, the last good copy keeps being served;
 *    with no copy at all the request fails with 503
 *  - concurrent callers share one in-flight fetch
 */
import { catalogProjectSchema, CatalogProject, Project } from '@monorepo/shared';
import { serviceUnavailable } from '../lib/http-error';

const SOURCE_URL = process.env.PROJECTS_SOURCE_URL ?? 'https://otnielcodes.com/assets/projects.json';
const CACHE_TTL_MS = 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;
const MAX_BYTES = 512 * 1024;

let cache: { projects: Project[]; fetchedAt: number } | null = null;
let inFlight: Promise<Project[]> | null = null;

/** Catalog projects shown on the portfolio, in catalog order. */
export async function getProjects(): Promise<Project[]> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache.projects;
  try {
    return await load();
  } catch (err) {
    console.error('[projects-source] catalog fetch failed:', (err as Error).message);
    if (cache) return cache.projects;
    throw serviceUnavailable('Projects are temporarily unavailable');
  }
}

/** Reloads the catalog now. Throws if it can't be fetched; the old copy stays in place. */
export async function refreshProjects(): Promise<number> {
  return (await load()).length;
}

function load(): Promise<Project[]> {
  inFlight ??= fetchCatalog()
    .then((projects) => {
      cache = { projects, fetchedAt: Date.now() };
      return projects;
    })
    .finally(() => { inFlight = null; });
  return inFlight;
}

async function fetchCatalog(): Promise<Project[]> {
  const res = await fetch(SOURCE_URL, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const body = await res.text();
  if (body.length > MAX_BYTES) throw new Error(`catalog larger than ${MAX_BYTES} bytes`);

  const raw: unknown = JSON.parse(body);
  if (!Array.isArray(raw)) throw new Error('catalog is not an array');

  const projects: Project[] = [];
  const seen = new Set<string>();
  raw.forEach((entry, i) => {
    const parsed = catalogProjectSchema.safeParse(entry);
    if (!parsed.success) {
      console.warn(`[projects-source] skipping entry ${i}:`, parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; '));
      return;
    }
    const p = parsed.data;
    if (p.portfolio === false || seen.has(p.name)) return;
    seen.add(p.name);
    projects.push(toProject(p));
  });

  // An empty result from a non-empty file means something is badly wrong — keep the old copy.
  if (raw.length > 0 && projects.length === 0) throw new Error('no valid portfolio entries in catalog');
  return projects;
}

function toProject(p: CatalogProject): Project {
  return {
    name: p.name,
    title: p.title || p.name,
    description: p.description,
    details: p.details ?? [],
    technologies: p.technologies,
    liveUrl: p.liveUrl ?? null,
    repoUrl: p.repoUrl ?? null,
    // Relative image paths are relative to the catalog site, not to this one.
    image: p.image ? new URL(p.image, SOURCE_URL).href : null,
    status: p.status ?? 'completed',
    award: p.award ?? null,
    startDate: p.startDate ?? null,
    endDate: p.endDate ?? null,
    contributors: (p.contributors ?? []).map((c) => ({ name: c.name, url: c.url ?? null })),
  };
}
