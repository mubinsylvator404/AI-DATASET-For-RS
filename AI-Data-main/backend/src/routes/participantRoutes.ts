import { Router } from "express";
import * as c from "../controllers/participantController.js";
import { requireParticipant, saveLimiter, startLimiter } from "../middleware/index.js";

export const participantRoutes = Router()
  .get("/study", c.studyInfo)
  .post("/participants/start", startLimiter, c.start)
  .get("/participants/current", c.current)
  .post("/sessions/create", requireParticipant, saveLimiter, c.createSession)
  .get("/sessions/:sessionId", requireParticipant, c.getSession)
  .get("/sessions/:sessionId/questions", requireParticipant, c.getQuestions)
  .get("/sessions/:sessionId/progress", requireParticipant, c.getProgress)
  .post("/sessions/:sessionId/submit", requireParticipant, saveLimiter, c.submit)
  .post("/responses/save", requireParticipant, saveLimiter, c.saveResponse);
