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

let socket = null;
let pseudo = "";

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
  });
});

function connect() {
  socket = io(SERVER_URL, { auth: { pseudo } });

  socket.on("connect", () => {
    loginForm.hidden = true;
    appBox.hidden = false;
    statusText.textContent = `Connecté : ${pseudo}`;
  });

  socket.on("connect_error", (err) => {
    loginError.textContent = err.message;
  });

  socket.on("disconnect", () => {
    statusText.textContent = "Connexion perdue, reconnexion...";
  });

  socket.on("rooms", (rooms) => {
    roomsBox.innerHTML = "";
    for (const room of rooms) {
      const button = document.createElement("button");
      button.textContent = room;
      button.onclick = () => joinRoom(room);
      roomsBox.append(button);
    }
  });

  socket.on("room:state", (state) => {
    currentRoom.textContent = state.room;
  });

  socket.on("room:members", (members) => {
    membersList.innerHTML = "";
    for (const member of members) {
      const li = document.createElement("li");
      li.textContent = member;
      membersList.append(li);
    }
  });
}

function joinRoom(room) {
  socket.emit("room:join", room, (reply) => {
    roomInfo.textContent = reply.ok ? "" : `Refusé : ${reply.error}`;
  });
}
