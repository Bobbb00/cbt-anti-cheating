import { Router } from "express";
import { AuthController } from "./auth.controller";
import { apiLimit } from "../../middlewares/auth.middleware";


// TODO: Auth routes
const authRouter = Router();

authRouter.post("/login", apiLimit, AuthController.login)

export default authRouter;
