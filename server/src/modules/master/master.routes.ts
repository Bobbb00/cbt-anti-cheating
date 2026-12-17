import { Router } from "express";

import { MasterController } from "./master.controller";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";

const masterRoutes = Router();

masterRoutes.use(authenticate, requireRole("ADMIN"));

masterRoutes.post("/class", MasterController.createClass);
masterRoutes.post("/subject", MasterController.createSubject);
masterRoutes.post("/user", MasterController.createUser);
masterRoutes.get("/class", MasterController.getClass);
masterRoutes.get("/subject", MasterController.getSubject);
masterRoutes.get("/user", MasterController.getUser);

export default masterRoutes;