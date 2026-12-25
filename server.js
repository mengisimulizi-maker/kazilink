/**
 * cPanel / Passenger startup file.
 *
 * cPanel "Setup Node.js App" can use this as the Application startup file.
 * It starts Next.js on the PORT provided by the environment.
 */
const { createServer } = require("http");
const next = require("next");

const port = parseInt(process.env.PORT || "3000", 10);
const host = process.env.HOSTNAME || "0.0.0.0";
const dev = false;
const app = next({ dev, hostname: host, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => {
    handle(req, res);
  }).listen(port, host, () => {
    console.log(`KaziLink ready on http://${host}:${port}`);
  });
});
