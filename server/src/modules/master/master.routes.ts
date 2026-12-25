import { Router } from "express";

import { MasterController } from "./master.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";

const masterRouter = Router();

masterRouter.use(authenticate, requireRole("ADMIN"));

masterRouter.post("/class", MasterController.createClass);
masterRouter.post("/subject", MasterController.createSubject);
masterRouter.post("/user", MasterController.createUser);
masterRouter.get("/class", MasterController.getClass);
masterRouter.get("/subject", MasterController.getSubject);
masterRouter.get("/user", MasterController.getUser);

export default masterRouter;