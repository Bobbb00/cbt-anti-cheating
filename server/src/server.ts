// TODO: Entry point HTTP Server + Socket.io attachment
import { app } from "./app";
import { prisma } from "./config/database";
import { env } from "./config/env";
import http from "node:http";
import { initSocketServer } from "./sockets/socket.server";

const httpServer = http.createServer(app);
initSocketServer(httpServer);

httpServer.listen(env.port, () => {
    console.log(`Server Berjalan di http://localhost:${env.port}`);
});

process.on("SIGINT", async () => {
    console.log("\nMematikan server dengan aman...");
    await prisma.$disconnect();
    httpServer.close(() => {
        console.log(`Server resmi ditutup.`)
        process.exit(0);
    })
})