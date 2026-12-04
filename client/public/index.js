const SERVER_URL = "http://localhost:3001";

const loginForm = document.querySelector("#login");
const pseudoInput = document.querySelector("#pseudo");
const loginError = document.querySelector("#login-error");
const appBox = document.querySelector("#app");
const statusText = document.querySelector("#status");
const roomsBox = document.querySelector("#rooms");
const leaveButton = document.querySelector("#leave");
const roomInfo = document.querySelector("#room-info");
const currentRoom = document.querySelector("#current-room");
const membersList = document.querySelector("#members");
const pollBox = document.querySelector("#poll");
const questionTitle = document.querySelector("#question");
const timerText = document.querySelector("#timer");
const choicesBox = document.querySelector("#choices");
const voteInfo = document.querySelector("#vote-info");
const resultsList = document.querySelector("#results");

let socket = null;
let pseudo = "";
let wasConnected = false;
let currentPoll = null;
let myChoice = null;
let countdown = null;

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  pseudo = pseudoInput.value.trim();
  loginError.textContent = "";
  connect();
});

leaveButton.addEventListener("click", () => {
  socket.emit("room:leave", () => {
    currentRoom.textContent = "aucune";
    membersList.innerHTML = "";
    showPoll({ poll: null });
  });
});

function connect() {
  socket = io(SERVER_URL, { auth: { pseudo } });

  socket.on("connect", () => {
    wasConnected = true;
    loginForm.hidden = true;
    appBox.hidden = false;
    statusText.textContent = `Connecté : ${pseudo}`;
  });

  socket.on("connect_error", (err) => {
    if (!wasConnected) {
      loginError.textContent = err.message;
      return;
    }
    statusText.textContent = "Reconnexion...";
    if (err.message === "Pseudo déjà pris") setTimeout(connect, 2000);
  });

  socket.on("disconnect", () => {
    statusText.textContent = "Connexion perdue, reconnexion...";
  });

  socket.on("rooms", (rooms) => {
    roomsBox.innerHTML = "";
    for (const room of rooms) {
      const button = document.createElement("button");
      button.className = "btn btn-outline-primary me-2 mb-2";
      button.textContent = room;
      button.onclick = () => joinRoom(room);
      roomsBox.append(button);
    }
  });

  socket.on("room:state", (state) => {
    currentRoom.textContent = state.room;
    myChoice = state.myChoice;
    showPoll(state);
  });

  socket.on("room:members", (members) => {
    membersList.innerHTML = "";
    for (const member of members) {
      const li = document.createElement("li");
      li.className = "list-group-item";
      li.textContent = member;
      membersList.append(li);
    }
  });

  socket.on("poll:opened", (state) => {
    myChoice = null;
    showPoll(state);
  });

  socket.on("poll:closed", showPoll);

  socket.on("results", ({ pollId, results }) => {
    if (currentPoll && currentPoll.id === pollId) showResults(results);
  });
}

function joinRoom(room) {
  socket.emit("room:join", room, (reply) => {
    roomInfo.textContent = reply.ok ? "" : `Refusé : ${reply.error}`;
  });
}

function showPoll(state) {
  currentPoll = state.poll;
  clearInterval(countdown);
  timerText.textContent = "";
  pollBox.hidden = !currentPoll;
  if (!currentPoll) return;
  questionTitle.textContent = currentPoll.open
    ? currentPoll.question
    : `${currentPoll.question} (sondage clos, résultats finaux)`;
  choicesBox.innerHTML = "";
  for (const choice of currentPoll.choices) {
    const button = document.createElement("button");
    button.className = "btn btn-primary me-2";
    button.textContent = choice;
    button.onclick = () => vote(choice);
    choicesBox.append(button);
  }
  voteInfo.textContent = myChoice ? `Vous avez voté : ${myChoice}` : "";
  showResults(state.results);
  if (state.endsAt) {
    showTimer(state.endsAt);
    countdown = setInterval(() => showTimer(state.endsAt), 1000);
  }
}

function showTimer(endsAt) {
  const seconds = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  timerText.textContent = `Temps restant : ${seconds} s`;
}

function vote(choice) {
  socket.emit("vote", { pollId: currentPoll.id, choice }, (reply) => {
    if (reply.ok) {
      myChoice = choice;
      voteInfo.textContent = `Vote accepté : ${choice}`;
    } else {
      voteInfo.textContent = `Vote refusé : ${reply.error}`;
    }
  });
}

function showResults(results) {
  resultsList.innerHTML = "";
  for (const [choice, count] of Object.entries(results)) {
    const li = document.createElement("li");
    li.className = "list-group-item";
    li.textContent = `${choice} : ${count}`;
    resultsList.append(li);
  }
}
