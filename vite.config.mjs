import { attachRooms } from "./scripts/rooms.mjs";

function connect(server) {
  if (server.httpServer) attachRooms(server.httpServer);
}

export default {
  plugins: [
    {
      name: "pedal-rooms",
      configureServer: connect,
      configurePreviewServer: connect,
    },
  ],
};
