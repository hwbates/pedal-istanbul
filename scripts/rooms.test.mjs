import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
import { attachRooms } from "./rooms.mjs";
import { isCode, makeCode, readCode, readName } from "../src/invite.mjs";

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
  return async (room, closeCode, name = "") => {
    const ws = new WebSocket(
      "ws://127.0.0.1:" + server.address().port + "/ride",
    );
    clients.push(ws);
    await once(ws, "open");
    ws.heard = [];
    ws.on("message", (raw) => ws.heard.push(JSON.parse(raw.toString())));
    ws.send(JSON.stringify({ room, name }));
    if (closeCode) assert.equal((await once(ws, "close"))[0], closeCode);
    return ws;
  };
}
/** The next message, also when it is here already. */
const read = async (ws) => {
  if (!ws.heard.length) await once(ws, "message");
  return ws.heard.shift();
};
test(
  "rooms seat four, tell who is who, release seats and isolate other rides",
  { timeout: 5000 },
  async (t) => {
    const open = await setup(t),
      id = makeCode();
    const a = await open(id, 0, " Elif\n ");
    assert.deepEqual(await read(a), {
      type: "joined",
      seat: 0,
      night: false,
      riders: [],
    });
    a.send("[1,2,3,4]");
    const other = await open("b".repeat(32));
    assert.deepEqual((await read(other)).riders, []);
    const b = await open(id, 0, "Can");
    assert.deepEqual(await read(b), {
      type: "joined",
      seat: 1,
      night: false,
      riders: [{ seat: 0, name: "Elif" }],
    });
    assert.deepEqual(await read(b), [0, 1, 2, 3, 4]);
    assert.deepEqual(await read(a), { type: "rider", seat: 1, name: "Can" });
    const c = await open(id);
    assert.equal((await read(c)).seat, 2);
    const d = await open(id);
    const joined = await read(d);
    assert.equal(joined.seat, 3);
    assert.equal(joined.riders.length, 3);
    await open(id, 4001);
    await read(d);
    b.send("[2,3,4,5]");
    for (const ws of [c, d]) {
      let last;
      do last = await read(ws);
      while (!Array.isArray(last) || last[0] !== 1);
      assert.deepEqual(last, [1, 2, 3, 4, 5]);
    }
    a.heard.length = 0;
    b.close();
    assert.deepEqual(await read(a), { type: "left", seat: 1 });
    // The empty seat goes to the next one.
    assert.equal((await read(await open(id))).seat, 1);
    assert.deepEqual(other.heard, []);
  },
);
test(
  "a room has one hour, starts by day, and names can change",
  { timeout: 5000 },
  async (t) => {
    const open = await setup(t),
      id = makeCode();
    const a = await open(id, 0, "Elif");
    await read(a);
    const b = await open(id);
    await read(b);
    await read(a);
    a.send('{"night":true}');
    for (const ws of [a, b])
      assert.deepEqual(await read(ws), { type: "hour", night: true });
    assert.equal((await read(await open(id))).night, true);
    assert.equal((await read(b)).type, "rider");
    a.send('{"name":"Çok uzun bir isim"}');
    assert.deepEqual(await read(b), {
      type: "rider",
      seat: 0,
      name: "Çok uzun bir",
    });
    assert.equal(readName("\u202e  Ayşe\u0000  Nur "), "Ayşe Nur");
    assert.equal(readName(null), "");
  },
);
test(
  "bad room and invalid position do not enter a ride",
  { timeout: 5000 },
  async (t) => {
    const open = await setup(t);
    await open("bad", 1008);
    await open("KOD01", 1008);
    await open(undefined, 1008);
    const a = await open("c".repeat(32));
    await read(a);
    a.send("[1,2,0,1,35.2,2]");
    const b = await open("c".repeat(32));
    await read(b);
    assert.deepEqual(await read(b), [0, 1, 2, 0, 1, 35.2, 2]);
    b.send("[1,2,0,1,35.2,9]");
    assert.equal((await once(b, "close"))[0], 1008);
    a.send("[0,0,0,null]");
    assert.equal((await once(a, "close"))[0], 1008);
  },
);

test("room codes are short, unambiguous and forgiving to type", () => {
  for (let i = 0; i < 500; i++) {
    const code = makeCode();
    assert.match(code, /^[A-HJKMNP-Z2-9]{5}$/);
    assert.ok(isCode(code));
    assert.equal(readCode(` ${code.toLowerCase()} `), code);
    assert.equal(readCode(`http://localhost:3000/?lite#oda=${code}`), code);
  }
  assert.ok(isCode(readCode("#oda=" + "a1".repeat(16))));
  for (const bad of ["", "ABCD", "ABCDEF", "ABCD0", "AB*DE"])
    assert.ok(!isCode(readCode(bad)), bad);
});
