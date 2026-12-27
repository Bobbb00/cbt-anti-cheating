import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { SessionController } from "./sessions.controller";
import { sessionLimit } from "../../middlewares/session.middleware";

const sessionRouter = Router();

sessionRouter.use(authenticate, requireRole("SISWA"));

sessionRouter.post("/start",sessionLimit, SessionController.startSession);
sessionRouter.post("/:sessionId/submit", SessionController.submitSession);

sessionRouter.put("/:sessionId/answers", SessionController.saveAnswer);

export default sessionRouter;