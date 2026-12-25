import { Request, Response,NextFunction } from "express";
import { MasterService } from "./master.service";
import {
    bulkCreateClassSchema,
    bulkCreateSubjectSchema,
    bulkCreateUserSchema,
    createClassSchema,
    createSubjectSchema,
    createUserSchema,
} from "../../validation/master.validation";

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

    static async bulkCreateClasses(req: Request, res: Response, next: NextFunction) {
        try {
            const payload = bulkCreateClassSchema.parse(req.body);
            const data = await MasterService.bulkCreateClasses(payload);
            res.status(201).json({
                success: true,
                message: `${data.count} kelas berhasil diimport`,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async bulkCreateSubjects(req: Request, res: Response, next: NextFunction) {
        try {
            const payload = bulkCreateSubjectSchema.parse(req.body);
            const data = await MasterService.bulkCreateSubjects(payload);
            res.status(201).json({
                success: true,
                message: `${data.count} mata pelajaran berhasil diimport`,
                data,
            });
        } catch (error) {
            next(error);
        }
    }

    static async bulkCreateUsers(req: Request, res: Response, next: NextFunction) {
        try {
            const payload = bulkCreateUserSchema.parse(req.body);
            const data = await MasterService.bulkCreateUsers(payload);
            res.status(201).json({
                success: true,
                message: `${data.count} pengguna berhasil diimport`,
                data,
            });
        } catch (error) {
            next(error);
        }
    }
}