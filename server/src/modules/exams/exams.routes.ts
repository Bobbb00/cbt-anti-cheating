import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { ExamController } from "./exams.controller";

const examsRouter = Router();

examsRouter.use(authenticate);

examsRouter.get("/", requireRole("ADMIN", "GURU", "SISWA"), ExamController.getExams);
examsRouter.get("/:examId/questions", requireRole("ADMIN", "GURU"), ExamController.getExamQuestion);

examsRouter.post("/", requireRole("ADMIN", "GURU"), ExamController.createExam);
examsRouter.post("/:examId/questions", requireRole("ADMIN", "GURU"), ExamController.addQuestion);

examsRouter.patch("/:examId/refresh-token", requireRole("ADMIN", "GURU"), ExamController.refreshToken);

export default examsRouter;