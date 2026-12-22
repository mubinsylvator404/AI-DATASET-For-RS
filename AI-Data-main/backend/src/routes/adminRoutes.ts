import { Router, json } from "express";
import * as c from "../controllers/adminController.js";
import { adminLimiter, loginLimiter, requireAdmin } from "../middleware/index.js";

/** Files up to 3 MB, which grow by a third as base64. Mounted before the small limit used everywhere else. */
export const importRoute = Router().post("/admin/import", adminLimiter, requireAdmin, json({ limit: "4300kb" }), c.importCsv);

export const adminRoutes = Router()
  .post("/login", loginLimiter, c.login)
  .post("/logout", c.logout)
  // Everything below needs a signed-in administrator.
  .use(adminLimiter, requireAdmin)
  .get("/me", c.me)
  .get("/dashboard", c.dashboard)
  .get("/analytics", c.analyticsCharts)
  .get("/questions", c.listQuestions)
  .post("/questions", c.createQuestion)
  .get("/questions/:id", c.getQuestion)
  .put("/questions/:id", c.updateQuestion)
  .delete("/questions/:id", c.deleteQuestion)
  .get("/responses", c.listResponses)
  .get("/responses/:id", c.getResponse)
  .get("/participants", c.listParticipants)
  .get("/export/csv", c.exportCsv)
  .get("/export/json", c.exportJson)
  .get("/settings", c.readSettings)
  .put("/settings", c.updateSettings);
