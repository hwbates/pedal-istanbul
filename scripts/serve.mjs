import { createServer } from "node:http";
import sirv from "sirv";
import { attachRooms } from "./rooms.mjs";

const server = createServer(sirv("dist", { etag: true }));
attachRooms(server);
server.listen(Number(process.env.PORT || 3000), () =>
  console.log("Pedal İstanbul", server.address()),
);
