import dotenv from "dotenv";
import { createApp } from "./app";
import { createDatabase } from "./db";
import { verifyStagingConfiguration } from "./deployment";
import { createStorage } from "./storage";

dotenv.config({ quiet: true });
verifyStagingConfiguration(process.env);
const database = createDatabase(process.env);
const app = createApp(database, createStorage(process.env));
const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, "0.0.0.0", () => {
  console.log("Portfolio API listening on port " + port);
});
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => server.close(() => { void database.end(); }));
}
