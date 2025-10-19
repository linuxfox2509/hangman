const socket = io();
let myId = null;
let currentLobby = null;

const el = (id) => document.getElementById(id);

socket.on("registered", ({ playerId }) => {
  myId = playerId;
  el("playerId").textContent = playerId;
});

el("createLobby").addEventListener("click", () => {
  socket.emit("create_lobby");
});

socket.on("lobby_created", ({ lobbyId }) => {
  currentLobby = lobbyId;
  el("lobbyId").textContent = lobbyId;
  el("setupArea").classList.remove("hidden");
  alert(`Lobby ${lobbyId} erstellt! Öffne zweiten Tab und gib diese ID ein.`);
});

el("joinLobby").addEventListener("click", () => {
  const lobbyId = el("lobbyInput").value.trim();
  if (!lobbyId) return alert("Bitte Lobby-ID eingeben!");
  currentLobby = lobbyId;
  socket.emit("join_lobby", { lobbyId });
});

socket.on("player_joined", ({ lobbyId }) => {
  if (currentLobby === lobbyId) {
    el("game").classList.remove("hidden");
    alert("Spieler beigetreten! Host kann jetzt das Wort festlegen.");
  }
});

el("setWord").addEventListener("click", () => {
  const word = el("wordInput").value.trim();
  if (!word) return alert("Bitte ein Wort eingeben!");
  socket.emit("set_word", { lobbyId: currentLobby, word });
  el("setupArea").classList.add("hidden");
  el("game").classList.remove("hidden");
});

el("guess").addEventListener("click", () => {
  const letter = el("letter").value.trim();
  if (!letter) return;
  socket.emit("guess", { lobbyId: currentLobby, letter });
  el("letter").value = "";
});

socket.on("game_update", ({ maskedWord, attemptsLeft }) => {
  el("wordArea").textContent = maskedWord.split("").join(" ");
  el("attempts").textContent = attemptsLeft;
});

socket.on("game_over", ({ result, word }) => {
  alert(result === "win" ? `🎉 Gewonnen! Das Wort war ${word}` : `💀 Verloren! Das Wort war ${word}`);
});

socket.on("error_msg", (msg) => alert(msg));
