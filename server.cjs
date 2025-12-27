const jsonServer = require("json-server");

const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

// Disable disk writes (in-memory only)
router.db.write = () => true;

server.use(middlewares);
server.use(jsonServer.bodyParser);
server.use(router);

server.listen(3001, () => {
  console.log("JSON Server running in MEMORY mode on port 3001");
});
