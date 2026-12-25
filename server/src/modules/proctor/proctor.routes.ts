import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { ProctorController } from "./proctor.controller";

const proctorRouter = Router();

proctorRouter.use(authenticate, requireRole("ADMIN", "GURU"));

proctorRouter.get("/exams/:examId/monitoring", ProctorController.getMonitoring);
proctorRouter.patch("/sessions/:sessionId/unlock", ProctorController.unlockSession);
proctorRouter.patch("/sessions/:sessionId/reset-login", ProctorController.resetLogin);
proctorRouter.post("/sessions/:sessionId/force-submit", ProctorController.forceSubmit);

export default proctorRouter;
