/**
 * Public read-only routes — no authentication required.
 * GET /projects is not backed by the database: it serves the otnielcodes.com catalog.
 */
import { Router, Request, Response } from 'express';
import { prisma } from '@monorepo/database';
import { ApiResponse, Profile, Project, Experience, Semester, Hobby } from '@monorepo/shared';
import { getProjects } from '../services/projects-source';

const router = Router();

router.get('/profile', async (_req: Request, res: Response) => {
  try {
    const profile = await prisma.profile.findFirst();
    res.json({ data: profile ?? null });
  } catch (error) {
    console.error('[GET /profile]', error);
    res.status(500).json({ data: null, message: 'Internal server error' });
  }
});

router.get('/projects', async (_req: Request, res: Response) => {
  // Served from the otnielcodes.com catalog (see services/projects-source.ts).
  // Errors (503 when no copy is available) go to the global error handler.
  const response: ApiResponse<Project[]> = { data: await getProjects() };
  res.set('Cache-Control', 'public, max-age=60');
  res.json(response);
});

router.get('/experience', async (_req: Request, res: Response) => {
  try {
    const experiences = await prisma.experience.findMany({
      orderBy: { order: 'asc' },
    });
    const mapped = experiences.map((e) => ({
      ...e,
      startDate: e.startDate.toISOString(),
      endDate: e.endDate?.toISOString() ?? null,
      description: e.description as string[],
    }));
    const response: ApiResponse<Experience[]> = { data: mapped as Experience[] };
    res.json(response);
  } catch (error) {
    console.error('[GET /experience]', error);
    res.status(500).json({ data: [], message: 'Internal server error' });
  }
});

router.get('/semesters', async (_req: Request, res: Response) => {
  try {
    const semesters = await prisma.semester.findMany({
      orderBy: { order: 'asc' },
      include: { subjects: true },
    });
    const response: ApiResponse<Semester[]> = { data: semesters as Semester[] };
    res.json(response);
  } catch (error) {
    console.error('[GET /semesters]', error);
    res.status(500).json({ data: [], message: 'Internal server error' });
  }
});

router.get('/hobbies', async (_req: Request, res: Response) => {
  try {
    const hobbies = await prisma.hobby.findMany({ orderBy: { order: 'asc' } });
    const response: ApiResponse<Hobby[]> = { data: hobbies as Hobby[] };
    res.json(response);
  } catch (error) {
    console.error('[GET /hobbies]', error);
    res.status(500).json({ data: [], message: 'Internal server error' });
  }
});

export default router;
