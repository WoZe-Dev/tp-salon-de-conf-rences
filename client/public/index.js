const SERVER_URL = "http://localhost:3001";

const loginForm = document.querySelector("#login");
const pseudoInput = document.querySelector("#pseudo");
const loginError = document.querySelector("#login-error");
const appBox = document.querySelector("#app");
const statusText = document.querySelector("#status");

let socket = null;
let pseudo = "";

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  pseudo = pseudoInput.value.trim();
  loginError.textContent = "";
  connect();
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
}
