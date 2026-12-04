const SERVER_URL = "http://localhost:3001";

const loginForm = document.querySelector("#login");
const tokenInput = document.querySelector("#token");
const loginError = document.querySelector("#login-error");
const appBox = document.querySelector("#app");
const roomsBox = document.querySelector("#rooms");

let admin = null;

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  loginError.textContent = "";
  admin = io(`${SERVER_URL}/admin`, { auth: { token: tokenInput.value } });

  admin.on("connect", () => {
    loginForm.hidden = true;
    appBox.hidden = false;
  });

  admin.on("connect_error", (err) => {
    loginError.textContent = err.message;
  });

  admin.on("rooms:state", showRooms);
});

function showRooms(rooms) {
  roomsBox.innerHTML = "";
  for (const state of rooms) {
    const section = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = state.room;
    section.append(title);
    roomsBox.append(section);
  }
}
