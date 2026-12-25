import { createServer } from "node:http";
import { attachRooms } from "./rooms.mjs";

const server = createServer((req, res) => {
  if (req.url !== "/health" && req.url !== "/") res.statusCode = 404;
  res.setHeader("Content-Type", "text/plain");
  res.end(
    res.statusCode === 200 ? "Pedal Istanbul relay ready\n" : "Not found\n",
  );
});
attachRooms(server);
server.on("upgrade", (req, socket) => {
  if (req.url !== "/ride") socket.destroy();
});
server.listen(Number(process.env.PORT || 3000), "0.0.0.0");
