import { createServer } from "node:http";
import { createApp } from "./app.js";
import { createPool } from "./config/database.js";
import { readConfig } from "./config/env.js";
import { openReportCache } from "./services/reportCache.js";

const config = readConfig();
const db = createPool(config.databaseUrl);
const reportCache = openReportCache(config);
const server = createServer(createApp({ db, config, reportCache }));

function closeConnections() {
  reportCache?.close();
  return db.end();
}

server.once("error", (error) => {
  console.error("Sweety API could not start.", error.code ?? error.name);
  process.exitCode = 1;
  void closeConnections();
});
server.listen(config.port, config.host, () => {
  console.log(`Sweety API listening on ${config.host}:${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => void closeConnections()));
}
