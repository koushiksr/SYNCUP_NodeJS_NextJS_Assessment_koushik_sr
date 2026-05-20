/**
 * lib/socket.js
 * Holds the Socket.IO server instance so it can be imported from
 * anywhere (API route helpers, server.js) without circular deps.
 */

let _io = null;

function setIO(io) {
  _io = io;
}

function getIO() {
  if (!_io) throw new Error("[Socket] io not initialised — call setIO first");
  return _io;
}

/**
 * Safely emit to all connected clients.
 * Won't throw if io isn't ready yet (early boot race).
 */
function broadcast(event, payload) {
  try {
    getIO().emit(event, payload);
  } catch (_) {
    // io not ready — skip
  }
}

module.exports = { setIO, getIO, broadcast };
