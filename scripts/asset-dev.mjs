process.env.EMBER_ASSET_TOOLS = '1';
const { createServer } = await import('vite');
const server = await createServer();
await server.listen();
server.printUrls();
console.log('Asset tools: http://localhost:1420/__living-core (expand VA02). Active workshop assets are preserved.');
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,async () => { await server.close(); process.exit(0); });
