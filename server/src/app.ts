// TODO: Konfigurasi Express middlewares, CORS, JSON parser, routes (/api/v1/...), & error middleware
import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { errorHandler } from "./middlewares/error.middleware";
import authRouter from "./modules/auth/auth.routes";
import masterRouter from "./modules/master/master.routes";
import examsRouter from "./modules/exams/exams.routes";
import sessionRouter from "./modules/sessions/sessions.routes";
import proctorRouter from "./modules/proctor/proctor.routes";
import helmet from "helmet";


export const app = express();

app.use(helmet());
app.use(cors({origin: env.clientUrl, credentials: true}));
app.use(express.json({ limit: "1mb"}));
app.use(express.urlencoded({extended:true}));

app.get("/api/v1/health", (_req, res) => {
    res.json({success: true, message: "CBT Server is running"})
});

// auth
app.use("/api/v1/auth", authRouter);

// master
app.use("/api/v1/master", masterRouter);

// exam
app.use("/api/v1/exams", examsRouter);

// session
app.use("/api/v1/sessions", sessionRouter);

// proctor
app.use("/api/v1/proctor", proctorRouter);

// error handler
app.use(errorHandler);