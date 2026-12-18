import { preview } from "astro";
export default async function setup() {
  const server = await preview({
    server: { host: "127.0.0.1", port: 4388 },
    logLevel: "error",
  });
  return () => server.stop();
}
