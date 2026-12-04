import express from "express";
import { Server } from "socket.io";
import { Participant } from "./types";

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

const io = new Server(server, {
  cors: { origin: "*" },
});

const participants = new Map<string, Participant>();
const online = new Map<string, string>();

io.use((socket, next) => {
  const pseudo: unknown = socket.handshake.auth.pseudo;
  if (typeof pseudo !== "string" || pseudo.trim() === "") {
    return next(new Error("Pseudo absent ou vide"));
  }
  if (online.has(pseudo.trim())) {
    return next(new Error("Pseudo déjà pris"));
  }
  next();
});

io.on("connection", (socket) => {
  const pseudo = String(socket.handshake.auth.pseudo).trim();
  const participant: Participant = participants.get(pseudo) ?? { pseudo, room: null };
  participants.set(pseudo, participant);
  online.set(pseudo, socket.id);

  socket.on("disconnect", () => {
    online.delete(pseudo);
  });
});
