import express from "express";
import { Server } from "socket.io";
import { Participant, Poll, Vote } from "./types";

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
const polls: Poll[] = [];
const votes: Vote[] = [];
const deadlines = new Map<number, number>();
const timers = new Map<number, NodeJS.Timeout>();
let nextPollId = 1;

function membersOf(room: string): string[] {
  return [...participants.values()]
    .filter((participant) => participant.room === room && online.has(participant.pseudo))
    .map((participant) => participant.pseudo);
}

function lastPollOf(room: string): Poll | null {
  return [...polls].reverse().find((poll) => poll.room === room) ?? null;
}

function choiceOf(poll: Poll | null, pseudo: string): string | null {
  if (!poll) return null;
  return votes.find((vote) => vote.pollId === poll.id && vote.pseudo === pseudo)?.choice ?? null;
}

function resultsOf(poll: Poll): Record<string, number> {
  const results: Record<string, number> = {};
  for (const choice of poll.choices) results[choice] = 0;
  for (const vote of votes) {
    if (vote.pollId === poll.id) results[vote.choice]++;
  }
  return results;
}

function roomState(room: string) {
  const poll = lastPollOf(room);
  return {
    room,
    poll,
    results: poll ? resultsOf(poll) : {},
    endsAt: poll ? deadlines.get(poll.id) ?? null : null,
  };
}

function sendAdminState() {
  admin.emit(
    "rooms:state",
    rooms.map((room) => roomState(room))
  );
}

function closePoll(poll: Poll) {
  poll.open = false;
  clearTimeout(timers.get(poll.id));
  timers.delete(poll.id);
  deadlines.delete(poll.id);
  io.to(poll.room).emit("poll:closed", roomState(poll.room));
  sendAdminState();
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
    socket.emit("room:state", { ...roomState(room), myChoice: choiceOf(lastPollOf(room), pseudo) });
  }

  socket.emit("rooms", rooms);
  if (participant.room) enterRoom(participant.room);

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

  socket.on("vote", ({ pollId, choice }: { pollId: number; choice: string }, ack: (reply: Reply) => void) => {
    const poll = polls.find((p) => p.id === pollId);
    if (!poll) return ack({ ok: false, error: "Sondage introuvable" });
    if (!poll.open) return ack({ ok: false, error: "Sondage clos" });
    if (participant.room !== poll.room) {
      return ack({ ok: false, error: "Vous n'êtes pas dans la salle de ce sondage" });
    }
    if (!poll.choices.includes(choice)) return ack({ ok: false, error: "Choix inconnu" });
    if (choiceOf(poll, pseudo) !== null) return ack({ ok: false, error: "Vote déjà fait" });
    votes.push({ pollId: poll.id, pseudo, choice });
    ack({ ok: true });
    io.to(poll.room).emit("results", { pollId: poll.id, results: resultsOf(poll) });
    sendAdminState();
  });

  socket.on("disconnect", () => {
    online.delete(pseudo);
    if (participant.room) io.to(participant.room).emit("room:members", membersOf(participant.room));
  });
});

admin.use((socket, next) => {
  const token: unknown = socket.handshake.auth.token;
  if (!token || token !== process.env.ADMIN_TOKEN) {
    return next(new Error("Token animateur invalide"));
  }
  next();
});

admin.on("connection", (socket) => {
  sendAdminState();

  socket.on(
    "poll:open",
    (
      { room, question, choices, duration }: { room: string; question: string; choices: string[]; duration: number },
      ack: (reply: Reply) => void
    ) => {
      if (!rooms.includes(room)) return ack({ ok: false, error: "Salle inconnue" });
      if (typeof question !== "string" || question.trim() === "") {
        return ack({ ok: false, error: "La question est vide" });
      }
      if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
        return ack({ ok: false, error: "Il faut entre 2 et 4 choix" });
      }
      if (choices.some((choice) => typeof choice !== "string" || choice.trim() === "")) {
        return ack({ ok: false, error: "Un choix est vide" });
      }
      if (new Set(choices).size !== choices.length) {
        return ack({ ok: false, error: "Deux choix sont identiques" });
      }
      if (duration && (!Number.isInteger(duration) || duration < 1)) {
        return ack({ ok: false, error: "La durée doit être un nombre entier de secondes" });
      }
      if (polls.some((poll) => poll.room === room && poll.open)) {
        return ack({ ok: false, error: "Un sondage est déjà ouvert dans cette salle" });
      }
      const poll: Poll = { id: nextPollId++, room, question: question.trim(), choices, open: true };
      polls.push(poll);
      if (duration) {
        deadlines.set(poll.id, Date.now() + duration * 1000);
        timers.set(poll.id, setTimeout(() => closePoll(poll), duration * 1000));
      }
      io.to(room).emit("poll:opened", roomState(room));
      ack({ ok: true });
      sendAdminState();
    }
  );

  socket.on("poll:close", (room: string, ack: (reply: Reply) => void) => {
    const poll = polls.find((p) => p.room === room && p.open);
    if (!poll) return ack({ ok: false, error: "Aucun sondage ouvert dans cette salle" });
    closePoll(poll);
    ack({ ok: true });
  });
});
