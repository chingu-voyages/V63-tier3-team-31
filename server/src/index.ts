import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { db } from "./db/index.js";

const app = createApp(db, { secureCookies: env.isProduction });

app.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`);
});
