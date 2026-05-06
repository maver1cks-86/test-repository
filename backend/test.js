const net = require('net');

const socket = net.createConnection(5432, '54.86.249.90');

socket.on('connect', () => {
  console.log('Connected!');
  socket.end();
});

socket.on('error', (err) => {
  console.error('Error:', err);
});
