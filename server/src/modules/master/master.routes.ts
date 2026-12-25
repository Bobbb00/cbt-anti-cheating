import { Router } from "express";

import { MasterController } from "./master.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";

const masterRouter = Router();

masterRouter.use(authenticate, requireRole("ADMIN"));

masterRouter.post("/class", MasterController.createClass);
masterRouter.post("/class/bulk", MasterController.bulkCreateClasses);
masterRouter.post("/subject", MasterController.createSubject);
masterRouter.post("/subject/bulk", MasterController.bulkCreateSubjects);
masterRouter.post("/user", MasterController.createUser);
masterRouter.post("/user/bulk", MasterController.bulkCreateUsers);
masterRouter.get("/class", MasterController.getClass);
masterRouter.get("/subject", MasterController.getSubject);
masterRouter.get("/user", MasterController.getUser);

export default masterRouter;
