const SERVER_URL = "http://localhost:3001";

const statusText = document.querySelector("#status");

const socket = io(SERVER_URL);

socket.on("welcome", (text) => {
  statusText.textContent = text;
});
