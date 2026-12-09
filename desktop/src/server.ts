/**
 * Vestavěný herní server desktopové appky: stejný Colyseus server jako online (server/src/app.ts)
 * a k tomu servíruje sestavenou hru (client/dist). Hrát jde sám proti počítači bez internetu
 * a kamarádi ve stejné síti (Wi-Fi) se připojí v prohlížeči na http://<IP počítače>:<port>.
 */
import express from "express";
import { listen } from "colyseus";
import { createGameServer } from "../../server/src/app.ts";

export async function startServer(port: number, clientDir: string): Promise<void> {
  const server = createGameServer({
    express: (app) => { app.use(express.static(clientDir)); },
  });
  await listen(server, port);
}
