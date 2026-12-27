import rateLimit from "express-rate-limit";

export const sessionLimit = rateLimit({
    windowMs: 60 * 1000,
    max: 15,
})