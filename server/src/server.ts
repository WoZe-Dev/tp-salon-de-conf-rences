import express from "express";
import { Server } from "socket.io";
import { Participant } from "./types";

type Reply = { ok: boolean; error?: string };

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const server = app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

const io = new Server(server, {
  cors: { origin: "*" },
});
const admin = io.of("/admin");

const rooms = ["Salle 1", "Salle 2", "Salle 3"];
const participants = new Map<string, Participant>();
const online = new Map<string, string>();

function membersOf(room: string): string[] {
  return [...participants.values()]
    .filter((participant) => participant.room === room && online.has(participant.pseudo))
    .map((participant) => participant.pseudo);
}

function sendAdminState() {
  admin.emit(
    "rooms:state",
    rooms.map((room) => ({ room }))
  );
}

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

  function leaveRoom() {
    const room = participant.room;
    if (!room) return;
    socket.leave(room);
    participant.room = null;
    io.to(room).emit("room:members", membersOf(room));
  }

  function enterRoom(room: string) {
    participant.room = room;
    socket.join(room);
    io.to(room).emit("room:members", membersOf(room));
    socket.emit("room:state", { room });
  }

  socket.emit("rooms", rooms);

  socket.on("room:join", (room: string, ack: (reply: Reply) => void) => {
    if (!rooms.includes(room)) return ack({ ok: false, error: "Salle inconnue" });
    leaveRoom();
    enterRoom(room);
    ack({ ok: true });
  });

  socket.on("room:leave", (ack: (reply: Reply) => void) => {
    leaveRoom();
    ack({ ok: true });
  });

  socket.on("disconnect", () => {
    online.delete(pseudo);
    leaveRoom();
  });
});

admin.use((socket, next) => {
  const token: unknown = socket.handshake.auth.token;
  if (!token || token !== process.env.ADMIN_TOKEN) {
    return next(new Error("Token animateur invalide"));
  }
  next();
});

admin.on("connection", () => {
  sendAdminState();
});
