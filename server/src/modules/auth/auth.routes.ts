import { Router } from "express";
import { AuthController } from "./auth.controller";


// TODO: Auth routes
const authRouter = Router();

authRouter.post("/login", AuthController.login)

export default authRouter;
