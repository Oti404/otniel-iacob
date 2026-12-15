/**
 * Admin — portfolio content CRUD (profile, experience, hobbies, semesters, subjects).
 * Projects are not edited here: they live in the otnielcodes.com catalog (projects.json).
 * Mounted under /api/admin, JWT-gated in ./index.ts.
 *
 * Semesters: DELETE removes child Subjects first.
 */
import { Router, Request, Response } from 'express';
import { prisma } from '@monorepo/database';
import {
  profileSchema,
  experienceSchema,
  semesterSchema,
  subjectSchema,
  hobbySchema,
} from '@monorepo/shared';
import { parseBody, parseId } from '../../lib/request';
import { badRequest } from '../../lib/http-error';

const router = Router();

/** Semester ids are strings (e.g. "y1s1"), not integers. */
function semesterId(req: Request): string {
  const id = String(req.params['id']);
  if (!id || id.length > 50) throw badRequest('Invalid id');
  return id;
}

// ─── PROFILE ─────────────────────────────────────────────────────────────────

router.put('/profile', async (req: Request, res: Response) => {
  const d = parseBody(profileSchema, req.body);
  const profile = await prisma.profile.upsert({ where: { id: 1 }, update: d, create: d });
  res.json({ data: profile });
});

// ─── EXPERIENCE ──────────────────────────────────────────────────────────────

function experienceData(d: ReturnType<typeof experienceSchema.parse>) {
  return {
    company: d.company, role: d.role, tech: d.tech, type: d.type, order: d.order,
    description: d.description, startDate: new Date(d.startDate),
    endDate: d.endDate ? new Date(d.endDate) : null,
  };
}

router.post('/experience', async (req: Request, res: Response) => {
  const exp = await prisma.experience.create({ data: experienceData(parseBody(experienceSchema, req.body)) });
  res.status(201).json({ data: exp });
});

router.put('/experience/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  const exp = await prisma.experience.update({ where: { id }, data: experienceData(parseBody(experienceSchema, req.body)) });
  res.json({ data: exp });
});

router.delete('/experience/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  await prisma.experience.delete({ where: { id } });
  res.json({ data: { id } });
});

// ─── HOBBIES ─────────────────────────────────────────────────────────────────

router.post('/hobbies', async (req: Request, res: Response) => {
  const hobby = await prisma.hobby.create({ data: parseBody(hobbySchema, req.body) });
  res.status(201).json({ data: hobby });
});

router.put('/hobbies/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  const hobby = await prisma.hobby.update({ where: { id }, data: parseBody(hobbySchema, req.body) });
  res.json({ data: hobby });
});

router.delete('/hobbies/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  await prisma.hobby.delete({ where: { id } });
  res.json({ data: { id } });
});

// ─── SEMESTERS ───────────────────────────────────────────────────────────────

router.post('/semesters', async (req: Request, res: Response) => {
  const semester = await prisma.semester.create({ data: parseBody(semesterSchema, req.body) });
  res.status(201).json({ data: semester });
});

router.put('/semesters/:id', async (req: Request, res: Response) => {
  const id = semesterId(req);
  const semester = await prisma.semester.update({ where: { id }, data: parseBody(semesterSchema, req.body) });
  res.json({ data: semester });
});

router.delete('/semesters/:id', async (req: Request, res: Response) => {
  const id = semesterId(req);
  await prisma.$transaction([
    prisma.subject.deleteMany({ where: { semesterId: id } }),
    prisma.semester.delete({ where: { id } }),
  ]);
  res.json({ data: { id } });
});

// ─── SUBJECTS ────────────────────────────────────────────────────────────────

function subjectData(d: ReturnType<typeof subjectSchema.parse>) {
  return {
    code: d.code, name: d.name, passed: d.passed, credits: d.credits,
    semesterId: d.semesterId, docPath: d.docPath ?? null,
  };
}

// An unknown semesterId fails the foreign key → 400 via the error handler (P2003).
router.post('/subjects', async (req: Request, res: Response) => {
  const subject = await prisma.subject.create({ data: subjectData(parseBody(subjectSchema, req.body)) });
  res.status(201).json({ data: subject });
});

router.put('/subjects/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  const subject = await prisma.subject.update({ where: { id }, data: subjectData(parseBody(subjectSchema, req.body)) });
  res.json({ data: subject });
});

router.delete('/subjects/:id', async (req: Request, res: Response) => {
  const id = parseId(req);
  await prisma.subject.delete({ where: { id } });
  res.json({ data: { id } });
});

export default router;
