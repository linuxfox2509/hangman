const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

function gen6() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const players = new Map(); // playerId -> socket.id
const lobbies = new Map(); // lobbyId -> { host, players, word, guessed, masked, attemptsLeft, status }

io.on("connection", (socket) => {
  let playerId;
  do {
    playerId = gen6();
  } while (players.has(playerId));
  players.set(playerId, socket.id);
  socket.data.playerId = playerId;
  socket.emit("registered", { playerId });

  socket.on("disconnect", () => {
    players.delete(socket.data.playerId);
    for (const [lobbyId, lobby] of lobbies.entries()) {
      lobby.players.delete(socket.data.playerId);
      if (lobby.players.size === 0) lobbies.delete(lobbyId);
    }
  });

  socket.on("create_lobby", () => {
    const lobbyId = gen6();
    lobbies.set(lobbyId, {
      host: socket.data.playerId,
      players: new Set([socket.data.playerId]),
      word: null,
      guessed: new Set(),
      masked: "",
      attemptsLeft: 7,
      status: "waiting",
    });
    socket.join(lobbyId);
    socket.emit("lobby_created", { lobbyId });
  });

  socket.on("join_lobby", ({ lobbyId }) => {
    const lobby = lobbies.get(lobbyId);
    if (!lobby) return socket.emit("error_msg", "Lobby existiert nicht!");
    if (lobby.players.size >= 2) return socket.emit("error_msg", "Lobby ist voll!");
    lobby.players.add(socket.data.playerId);
    socket.join(lobbyId);
    io.to(lobbyId).emit("player_joined", { lobbyId });
  });

  socket.on("set_word", ({ lobbyId, word }) => {
    const lobby = lobbies.get(lobbyId);
    if (!lobby || lobby.host !== socket.data.playerId) return;
    lobby.word = word.toUpperCase();
    lobby.guessed.clear();
    lobby.attemptsLeft = 7;
    lobby.masked = maskWord(lobby.word, lobby.guessed);
    lobby.status = "playing";
    io.to(lobbyId).emit("game_update", {
      maskedWord: lobby.masked,
      attemptsLeft: lobby.attemptsLeft,
    });
  });

  socket.on("guess", ({ lobbyId, letter }) => {
    const lobby = lobbies.get(lobbyId);
    if (!lobby || lobby.status !== "playing") return;
    letter = letter.toUpperCase();
    if (lobby.guessed.has(letter)) return;
    lobby.guessed.add(letter);
    if (!lobby.word.includes(letter)) lobby.attemptsLeft--;
    lobby.masked = maskWord(lobby.word, lobby.guessed);
    if (!lobby.masked.includes("_")) {
      lobby.status = "finished";
      io.to(lobbyId).emit("game_over", { result: "win", word: lobby.word });
    } else if (lobby.attemptsLeft <= 0) {
      lobby.status = "finished";
      io.to(lobbyId).emit("game_over", { result: "lose", word: lobby.word });
    } else {
      io.to(lobbyId).emit("game_update", {
        maskedWord: lobby.masked,
        attemptsLeft: lobby.attemptsLeft,
      });
    }
  });
});

function maskWord(word, guessed) {
  return word
    .split("")
    .map((ch) => (/[A-ZÄÖÜ]/.test(ch) ? (guessed.has(ch) ? ch : "_") : ch))
    .join("");
}

const PORT = 3000;
server.listen(PORT, () => console.log(`✅ Hangman läuft auf http://localhost:${PORT}`));
