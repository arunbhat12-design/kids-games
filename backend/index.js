const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*', // For development
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3001;

// Basic Room Management
// Rooms structure: { roomId: { players: [{id, name, color}], gameType: 'ludo' | 'snakes' | ... } }
const rooms = {};

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Create or join a room
  socket.on('join_room', ({ roomId, playerName, gameType }) => {
    socket.join(roomId);
    
    if (!rooms[roomId]) {
      rooms[roomId] = {
        players: [],
        gameType: gameType,
        state: null // Will hold game-specific state
      };
    }
    
    const player = {
      id: socket.id,
      name: playerName || `Player ${rooms[roomId].players.length + 1}`
    };
    
    rooms[roomId].players.push(player);
    
    // Notify others in room
    io.to(roomId).emit('room_update', rooms[roomId]);
    console.log(`${playerName} joined room ${roomId}`);
  });

  socket.on('leave_room', (roomId) => {
    socket.leave(roomId);
    if (rooms[roomId]) {
      rooms[roomId].players = rooms[roomId].players.filter(p => p.id !== socket.id);
      io.to(roomId).emit('room_update', rooms[roomId]);
      
      // Clean up empty rooms
      if (rooms[roomId].players.length === 0) {
        delete rooms[roomId];
      }
    }
  });

  // Generic move handler - games will define their own move payload
  socket.on('make_move', ({ roomId, move }) => {
    socket.to(roomId).emit('receive_move', move);
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    // Find all rooms the user was in and remove them
    for (const roomId in rooms) {
      if (rooms[roomId].players.find(p => p.id === socket.id)) {
        rooms[roomId].players = rooms[roomId].players.filter(p => p.id !== socket.id);
        io.to(roomId).emit('room_update', rooms[roomId]);
        
        if (rooms[roomId].players.length === 0) {
          delete rooms[roomId];
        }
      }
    }
  });
});

app.get('/', (req, res) => {
  res.send('Kids Playzone Server is running');
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
