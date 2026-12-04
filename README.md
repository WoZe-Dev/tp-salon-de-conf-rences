# tp-salon-de-conf-rences

Dépôt : https://github.com/WoZe-Dev/tp-salon-de-conf-rences.git

## Lancement

1. `git clone https://github.com/WoZe-Dev/tp-salon-de-conf-rences.git`
2. `cd tp-salon-de-conf-rences`
3. `docker compose up --build -d`
4. Participants : http://localhost:3000
5. Animateur : http://localhost:3000/animateur.html

Token de test de l'animateur : `animateur-secret` (variable `ADMIN_TOKEN`, voir `.env.example`)

## Exigences et bonus

Terminés : F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, B1, B2

Non terminés : B3, B4

## Événements socket.io

Namespace `/` (participants, connexion avec `auth: { pseudo }`) :

- `connect_error` : serveur vers participant, `"Pseudo absent ou vide"` ou `"Pseudo déjà pris"`
- `rooms` : serveur vers participant, liste des salles `string[]`
- `room:join` : participant vers serveur, `room`, réponse `{ ok, error }`
- `room:leave` : participant vers serveur, réponse `{ ok }`
- `room:members` : serveur vers la salle, pseudos présents `string[]`
- `room:state` : serveur vers participant, `{ room, poll, results, endsAt, myChoice }`
- `poll:opened` : serveur vers la salle, `{ room, poll, results, endsAt }`
- `vote` : participant vers serveur, `{ pollId, choice }`, réponse `{ ok, error }`
- `results` : serveur vers la salle, `{ pollId, results }`
- `poll:closed` : serveur vers la salle, `{ room, poll, results, endsAt }`

Namespace `/admin` (animateur, connexion avec `auth: { token }`) :

- `connect_error` : serveur vers animateur, `"Token animateur invalide"`
- `rooms:state` : serveur vers animateur, `[{ room, poll, results, endsAt }]`
- `poll:open` : animateur vers serveur, `{ room, question, choices, duration }`, réponse `{ ok, error }`
- `poll:close` : animateur vers serveur, `room`, réponse `{ ok, error }`
