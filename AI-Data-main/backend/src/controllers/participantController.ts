import type { Request, Response } from "express";
import { Session } from "../models/index.js";
import {
  PARTICIPANT_COOKIE, cookieOptions, findParticipant,
} from "../middleware/index.js";
import * as participation from "../services/participation.js";
import { getSettings } from "../services/settings.js";
import { saveResponseSchema, startSchema } from "../validators/index.js";

const RESUME_DAYS = 30;

function sessionView(session: Awaited<ReturnType<typeof participation.requireSession>>) {
  return {
    sessionId: session.sessionId,
    status: session.status,
    totalQuestions: session.totalQuestions,
    completedQuestions: session.completedQuestions,
    startedAt: session.startedAt,
    submittedAt: session.submittedAt,
    submissionReference: session.submissionReference ?? null,
  };
}

/** Public facts for the landing and privacy pages. */
export async function studyInfo(_req: Request, res: Response) {
  const settings = await getSettings();
  res.json({
    questionsPerSession: settings.questionsPerSession,
    contactDetails: settings.contactDetails,
    retentionPolicy: settings.retentionPolicy,
  });
}

export async function start(req: Request, res: Response) {
  const input = startSchema.parse(req.body);
  if (!input.startFresh) {
    // A double click or a retry gets the same participant back instead of a second one.
    const known = await findParticipant(req);
    const session = known && (await Session.findOne({ participantId: known._id }).lean());
    if (known && session?.status !== "completed") {
      return void res.json({ participantCode: known.participantCode, resumed: true });
    }
  }
  const { participant, token } = await participation.createParticipant(input);
  res.cookie(PARTICIPANT_COOKIE, token, cookieOptions(RESUME_DAYS * 86_400_000));
  res.status(201).json({ participantCode: participant.participantCode, resumed: false });
}

/** Who this browser is, if anyone. Lets the site offer "Continue where you left off". */
export async function current(req: Request, res: Response) {
  const participant = await findParticipant(req);
  const session = participant && (await Session.findOne({ participantId: participant._id }).lean());
  res.json({
    participantCode: participant?.participantCode ?? null,
    preferredLanguage: participant?.preferredLanguage ?? null,
    session: session ? sessionView(session as never) : null,
  });
}

export async function createSession(_req: Request, res: Response) {
  const session = await participation.createSession(res.locals.participant!);
  res.status(201).json({ session: sessionView(session) });
}

const load = (req: Request, res: Response) =>
  participation.requireSession(res.locals.participant!, String(req.params.sessionId));

export async function getSession(req: Request, res: Response) {
  res.json({ session: sessionView(await load(req, res)), participantCode: res.locals.participant!.participantCode });
}

export async function getQuestions(req: Request, res: Response) {
  const session = await load(req, res);
  res.json({ session: sessionView(session), questions: await participation.listQuestions(session) });
}

export async function getProgress(req: Request, res: Response) {
  const s = await load(req, res);
  res.json({
    totalQuestions: s.totalQuestions,
    completedQuestions: s.completedQuestions,
    percent: Math.round((s.completedQuestions / s.totalQuestions) * 100),
    status: s.status,
    lastActivityAt: s.lastActivityAt,
  });
}

export async function saveResponse(req: Request, res: Response) {
  res.json(await participation.saveResponse(res.locals.participant!, saveResponseSchema.parse(req.body)));
}

export async function submit(req: Request, res: Response) {
  res.json(await participation.submitSession(res.locals.participant!, String(req.params.sessionId)));
}
