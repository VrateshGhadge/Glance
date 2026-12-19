import express from "express";
import { createApiRouter } from "./routes/api.ts";
import { loadServiceUsage } from "./services/service-usage.ts";

const host = process.env.PORT ? "0.0.0.0" : "127.0.0.1";
const port = Number(process.env.PORT ?? 3001);
const app = express();

const dataset = await loadServiceUsage();
app.use("/api", createApiRouter(dataset));

app.listen(port, host, (error) => {
  if (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`API listening on http://${host}:${port}`);
});
