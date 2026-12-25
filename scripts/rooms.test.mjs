import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
import { attachRooms } from "./rooms.mjs";

async function setup(t) {
  const server = createServer();
  attachRooms(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const clients = [];
  t.after(() => {
    for (const ws of clients) ws.terminate();
    server.close();
  });
  return async (id, closeCode) => {
    const ws = new WebSocket(
      "ws://127.0.0.1:" + server.address().port + "/ride",
    );
    clients.push(ws);
    await once(ws, "open");
    ws.send(id);
    if (closeCode) assert.equal((await once(ws, "close"))[0], closeCode);
    return ws;
  };
}
const read = async (ws) =>
  JSON.parse((await once(ws, "message"))[0].toString());
test(
  "rooms exchange snapshots, limit capacity, release seats and isolate other rides",
  { timeout: 5000 },
  async (t) => {
    const open = await setup(t),
      id = "a".repeat(32);
    const a = await open(id);
    assert.deepEqual(await read(a), { type: "joined", second: false });
    a.send("[1,2,3,4]");
    const other = await open("b".repeat(32));
    assert.equal((await read(other)).second, false);
    const extra = [];
    other.on("message", (data) => extra.push(data));
    const b = await open(id);
    const events = [];
    b.on("message", (raw) => events.push(JSON.parse(raw.toString())));
    await open(id, 4001);
    assert.deepEqual(events, [{ type: "joined", second: true }, [1, 2, 3, 4]]);
    b.send("[2,3,4,5]");
    assert.deepEqual(await read(a), [2, 3, 4, 5]);
    b.close();
    assert.deepEqual(await read(a), { type: "left" });
    const next = await open(id);
    assert.equal((await read(next)).second, true);
    assert.deepEqual(extra, []);
  },
);
test(
  "bad room and invalid position do not enter a ride",
  { timeout: 5000 },
  async (t) => {
    const open = await setup(t);
    await open("bad", 1008);
    const a = await open("c".repeat(32));
    await read(a);
    a.send("[0,0,0,null]");
    assert.equal((await once(a, "close"))[0], 1008);
  },
);
