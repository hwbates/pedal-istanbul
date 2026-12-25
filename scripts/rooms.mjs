import { WebSocketServer, WebSocket } from "ws";
import { isCode } from "../src/invite.mjs";

// Room IDs arrive in the first message so they don't end up in HTTP access logs.
export function attachRooms(server) {
  const ws = new WebSocketServer({ noServer: true, maxPayload: 256 });
  const rooms = new Map();
  function upgrade(req, socket, head) {
    if (req.url !== "/ride") return;
    if (req.headers.origin && !originAllowed(req)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    ws.handleUpgrade(req, socket, head, (client) =>
      ws.emit("connection", client),
    );
  }
  server.on("upgrade", upgrade);
  const send = (client, data) => {
    if (client.readyState === WebSocket.OPEN && client.bufferedAmount < 8192)
      client.send(JSON.stringify(data));
  };
  ws.on("connection", (client) => {
    let id,
      room,
      start = Date.now(),
      messages = 0;
    const timeout = setTimeout(() => client.close(1008), 5000);
    client.alive = true;
    client.on("pong", () => (client.alive = true));
    client.on("error", () => client.terminate());
    client.on("message", (raw, binary) => {
      if (Date.now() - start > 1000) {
        start = Date.now();
        messages = 0;
      }
      if (binary || ++messages > 50) return client.close(1008);
      if (!room) {
        id = raw.toString();
        if (!isCode(id)) return client.close(1008);
        clearTimeout(timeout);
        const existing = rooms.get(id);
        if (existing?.size >= 2) return client.close(4001, "Full");
        room = existing ?? new Set();
        rooms.set(id, room);
        room.add(client);
        send(client, { type: "joined", second: room.size === 2 });
        for (const other of room)
          if (other !== client && other.last) send(client, other.last);
        return;
      }
      let data;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return client.close(1008);
      }
      if (
        !Array.isArray(data) ||
        // A bicycle sends four numbers; a cat its height and coat as well,
        // and somebody on foot the coat 0.
        (data.length !== 4 && data.length !== 6) ||
        !data.every(Number.isFinite) ||
        Math.abs(data[0]) > 750 ||
        Math.abs(data[1]) > 750 ||
        Math.abs(data[2]) > 1e6 ||
        Math.abs(data[3]) > 25 ||
        (data.length === 6 &&
          (Math.abs(data[4]) > 200 || ![0, 1, 2, 3].includes(data[5])))
      )
        return client.close(1008);
      client.last = data;
      for (const other of room) if (other !== client) send(other, data);
    });
    client.on("close", () => {
      clearTimeout(timeout);
      if (!room) return;
      room.delete(client);
      if (!room.size) rooms.delete(id);
      else for (const other of room) send(other, { type: "left" });
    });
  });
  const heartbeat = setInterval(() => {
    for (const client of ws.clients) {
      if (!client.alive) {
        client.terminate();
        continue;
      }
      client.alive = false;
      client.ping();
    }
  }, 20000);
  heartbeat.unref();
  server.once("close", () => {
    clearInterval(heartbeat);
    ws.close();
  });
}

function originAllowed(req) {
  try {
    const origin = new URL(req.headers.origin);
    return (
      origin.host === req.headers.host ||
      origin.origin === process.env.RIDE_ORIGIN
    );
  } catch {
    return false;
  }
}
