const SERVER_URL = "http://localhost:3001";

const loginForm = document.querySelector("#login");
const tokenInput = document.querySelector("#token");
const loginError = document.querySelector("#login-error");
const appBox = document.querySelector("#app");
const openForm = document.querySelector("#open-form");
const pollRoom = document.querySelector("#poll-room");
const questionInput = document.querySelector("#question");
const durationInput = document.querySelector("#duration");
const pollInfo = document.querySelector("#poll-info");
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

openForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const choices = [...document.querySelectorAll(".choice")]
    .map((input) => input.value.trim())
    .filter((choice) => choice !== "");
  const poll = {
    room: pollRoom.value,
    question: questionInput.value,
    choices,
    duration: Number(durationInput.value),
  };
  admin.emit("poll:open", poll, (reply) => {
    pollInfo.textContent = reply.ok ? `Sondage ouvert dans ${poll.room}` : `Refusé : ${reply.error}`;
  });
});

function closePoll(room) {
  admin.emit("poll:close", room, (reply) => {
    pollInfo.textContent = reply.ok ? `Sondage clos dans ${room}` : `Refusé : ${reply.error}`;
  });
}

function showRooms(rooms) {
  if (pollRoom.options.length === 0) {
    for (const state of rooms) pollRoom.add(new Option(state.room, state.room));
  }

  roomsBox.innerHTML = "";
  for (const state of rooms) {
    const section = document.createElement("div");
    section.className = "col-md-4";
    const card = document.createElement("div");
    card.className = "card card-body h-100";
    section.append(card);

    const title = document.createElement("h3");
    title.className = "h5";
    title.textContent = state.room;
    card.append(title);

    if (state.poll) {
      const question = document.createElement("p");
      question.textContent = `${state.poll.question} (${state.poll.open ? "ouvert" : "clos"})`;
      card.append(question);

      const list = document.createElement("ul");
      list.className = "list-group mb-3";
      for (const [choice, count] of Object.entries(state.results)) {
        const li = document.createElement("li");
        li.className = "list-group-item";
        li.textContent = `${choice} : ${count}`;
        list.append(li);
      }
      card.append(list);

      if (state.poll.open) {
        const button = document.createElement("button");
        button.className = "btn btn-danger btn-sm align-self-start";
        button.textContent = "Clore le sondage";
        button.onclick = () => closePoll(state.room);
        card.append(button);
      }
    }

    roomsBox.append(section);
  }
}
