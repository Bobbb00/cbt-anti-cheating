// TODO: Entry point HTTP Server + Socket.io attachment
import { app } from "./app.js";
import { prisma } from "./config/database";
import { env } from "./config/env.js";
import http from "http";

const PORT = Number(env.port);
const httpServer = http.createServer(app);
httpServer.listen(env.port, () => {
    console.log(`Server Berjalan di http://localhost:${PORT}`);
});

process.on("SIGINT", async () => {
    console.log("\nMematikan server dengan aman...");
    await prisma.$disconnect();
    httpServer.close(() => {
        console.log(`Server resmi ditutup.`)
        process.exit(0);
    })
})