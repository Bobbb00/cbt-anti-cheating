import { Request, Response,NextFunction } from "express";
import { MasterService } from "./master.service";
import { createClassSchema, createSubjectSchema, createUserSchema } from "../../validation/master.validation";

export class MasterController {
    static async createClass(req: Request, res:Response, next: NextFunction) {
        try {
            const create = createClassSchema.parse(req.body);
            const result = await MasterService.createClass(create);
            res.status(201).json({
                success: true,
                message: "Success",
                data: result,
            }) 
        } catch(error) {
            next(error)
        }
    }

    static async getClass(_req: Request, res: Response, next: NextFunction) {
        try {
            const result = await MasterService.getClasses();
            res.status(200).json({
                success: true,
                message: "Success",
                data: result,
            });
        } catch(error) {
            next(error);
        }
    }

    static async createSubject(req: Request, res: Response, next: NextFunction) {
        try {
            const subject = createSubjectSchema.parse(req.body);
            const result = await MasterService.createSubject(subject);
            res.status(201).json({
                success: true,
                message: "Success",
                data: result,
            });
        } catch(error) {
            next(error);
        }
    }

    static async getSubject(_req: Request, res: Response, next: NextFunction) {
        try {
            const result = await MasterService.getSubjects();
            res.status(200).json({
                success: true,
                message: "Success",
                data: result,
            });
        } catch(error) {
            next(error);
        }
    }

    static async createUser(req: Request, res: Response, next: NextFunction) {
        try {
            const user = createUserSchema.parse(req.body);
            const result = await MasterService.createUser(user);
            res.status(201).json({
                success: true,
                message: "Success",
                data: result
            })
        } catch(error) {
            next(error);
        }
    }

    static async getUser(_req: Request, res: Response, next: NextFunction) {
        try{
            const result = await MasterService.getUser();
            res.status(200).json({
                success: true,
                message: "Success",
                data: result,
            })
        } catch(error) {
            next(error);
        }
    }
}