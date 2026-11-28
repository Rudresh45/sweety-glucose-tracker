import { createServer } from "node:http";
import { createApp } from "./app.js";
import { createPool } from "./config/database.js";
import { readConfig } from "./config/env.js";

const config = readConfig();
const db = createPool(config.databaseUrl);
const server = createServer(createApp({ db, config }));
server.once("error", (error) => {
  console.error("Sweety API could not start.", error.code ?? error.name);
  process.exitCode = 1;
  void db.end();
});
server.listen(config.port, config.host, () => {
  console.log(`Sweety API listening on ${config.host}:${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => void db.end()));
}
