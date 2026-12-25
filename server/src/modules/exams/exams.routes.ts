import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { ExamController } from "./exams.controller";

const examsRouter = Router();

examsRouter.use(authenticate);

examsRouter.get("/", requireRole("ADMIN", "GURU", "SISWA"), ExamController.getExams);
examsRouter.get("/subjects", requireRole("ADMIN", "GURU"), ExamController.getSubjects);
examsRouter.get("/classes", requireRole("ADMIN", "GURU"), ExamController.getClasses);
examsRouter.get("/:examId/questions", requireRole("ADMIN", "GURU"), ExamController.getExamQuestion);

examsRouter.post("/", requireRole("ADMIN", "GURU"), ExamController.createExam);
examsRouter.post("/:examId/questions", requireRole("ADMIN", "GURU"), ExamController.addQuestion);
examsRouter.post("/:examId/questions/bulk", requireRole("ADMIN", "GURU"), ExamController.addQuestionsBulk);

examsRouter.patch("/:examId/refresh-token", requireRole("ADMIN", "GURU"), ExamController.refreshToken);

examsRouter.delete("/:examId", requireRole("ADMIN", "GURU"), ExamController.deleteExam);
examsRouter.delete("/:examId/questions/:questionId", requireRole("ADMIN", "GURU"), ExamController.deleteQuestion);

export default examsRouter;