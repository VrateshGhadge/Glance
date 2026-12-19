import express from "express";

const host = "127.0.0.1";
const port = 3001;
const app = express();

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.listen(port, host, (error) => {
  if (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`API listening on http://${host}:${port}`);
});
