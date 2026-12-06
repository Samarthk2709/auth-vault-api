import http from "node:http";
import { createApp } from "./app.js";

const flag = process.env.INVARIANT_FLAG ?? "CANTINA_FLAG_dev";
const port = Number(process.env.PORT ?? 3000);

http.createServer(createApp({ flag })).listen(port, "0.0.0.0", () => {
  console.log(`TenantVault listening on :${port}`);
});
