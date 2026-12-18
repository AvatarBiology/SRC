import { preview } from "vite";
export default async function setup() {
  const server = await preview({
    preview: { port: 4167, host: "127.0.0.1", strictPort: true },
  });
  return async () => {
    await server.close();
  };
}
