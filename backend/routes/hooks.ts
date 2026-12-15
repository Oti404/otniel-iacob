/**
 * Machine-to-machine hooks. Mounted under /api/hooks with its own rate limit.
 *
 * POST /projects-refresh — called by the otnielcodes.com deploy workflow once the new
 * projects.json is live, so the portfolio picks up changes without waiting for the
 * 1h cache. Auth: `Authorization: Bearer <PROJECTS_REFRESH_SECRET>`.
 */
import { Router, Request, Response } from 'express';
import { createHash, timingSafeEqual } from 'crypto';
import { refreshProjects } from '../services/projects-source';
import { HttpError, serviceUnavailable } from '../lib/http-error';

const router = Router();

/** Hash both sides first so the comparison is constant-time and length-independent. */
function sameSecret(given: string, expected: string): boolean {
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

router.post('/projects-refresh', async (req: Request, res: Response) => {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !sameSecret(token, process.env.PROJECTS_REFRESH_SECRET!)) {
    throw new HttpError(401, 'Unauthorized');
  }

  try {
    const count = await refreshProjects();
    res.json({ data: { projects: count } });
  } catch (err) {
    console.error('[hooks] projects refresh failed:', (err as Error).message);
    throw serviceUnavailable('Catalog could not be fetched; previous copy kept');
  }
});

export default router;
