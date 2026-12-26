import { WebSocketServer, WebSocket } from "ws";
import { isCode, readName, seats } from "../src/invite.mjs";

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
  // On a slow line positions may be skipped; who is in the room may not.
  const send = (client, data) => {
    if (
      client.readyState === WebSocket.OPEN &&
      (!Array.isArray(data) || client.bufferedAmount < 8192)
    )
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
        const hello = parse(raw);
        id = hello?.room;
        if (typeof id !== "string" || !isCode(id)) return client.close(1008);
        clearTimeout(timeout);
        const existing = rooms.get(id);
        if (existing?.riders.size >= seats) return client.close(4001, "Full");
        // Every room opens by day, and has one hour for everybody.
        room = existing ?? { riders: new Set(), night: false };
        const taken = new Set([...room.riders].map((r) => r.seat));
        client.seat = 0;
        while (taken.has(client.seat)) client.seat++;
        client.name = readName(hello.name);
        send(client, {
          type: "joined",
          seat: client.seat,
          night: room.night,
          riders: [...room.riders].map(({ seat, name }) => ({ seat, name })),
        });
        for (const other of room.riders) {
          if (other.last) send(client, [other.seat, ...other.last]);
          send(other, { type: "rider", seat: client.seat, name: client.name });
        }
        rooms.set(id, room);
        room.riders.add(client);
        return;
      }
      const data = parse(raw);
      if (typeof data?.name === "string") {
        client.name = readName(data.name);
        for (const other of room.riders)
          if (other !== client)
            send(other, {
              type: "rider",
              seat: client.seat,
              name: client.name,
            });
        return;
      }
      if (typeof data?.night === "boolean") {
        // The one who asked hears it too, so everybody keeps the same order.
        room.night = data.night;
        for (const rider of room.riders)
          send(rider, { type: "hour", night: room.night });
        return;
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
      for (const other of room.riders)
        if (other !== client) send(other, [client.seat, ...data]);
    });
    client.on("close", () => {
      clearTimeout(timeout);
      if (!room) return;
      room.riders.delete(client);
      if (!room.riders.size) rooms.delete(id);
      for (const other of room.riders)
        send(other, { type: "left", seat: client.seat });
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

function parse(raw) {
  try {
    return JSON.parse(raw.toString());
  } catch {
    return undefined;
  }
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
