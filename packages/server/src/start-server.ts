import { serve, type ServerType } from '@hono/node-server';
import type { AddressInfo } from 'node:net';

interface ServerOptions {
  name: string;
  fetch: (request: Request) => Response | Promise<Response>;
  port: number;
  onShutdown?: () => Promise<void>;
}

interface RunningServer {
  port: number;
  stop: () => Promise<void>;
}

/** On SIGTERM (sent by Cloud Run) or Ctrl+C, lets requests in progress finish before stopping. */
export async function startServer(options: ServerOptions): Promise<RunningServer> {
  const { name, fetch, port, onShutdown } = options;
  const { server, address } = await listen(fetch, port);
  console.log(`${name} listening on http://localhost:${address.port}`);

  let stopping: Promise<void> | undefined;
  const onSignal = () => void stop();
  const stop = () => {
    stopping ??= shutDown();
    return stopping;
  };

  async function shutDown(): Promise<void> {
    process.off('SIGTERM', onSignal);
    process.off('SIGINT', onSignal);
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    await onShutdown?.();
    console.log(`${name} stopped`);
  }

  process.once('SIGTERM', onSignal);
  process.once('SIGINT', onSignal);
  return { port: address.port, stop };
}

function listen(
  fetch: ServerOptions['fetch'],
  port: number,
): Promise<{ server: ServerType; address: AddressInfo }> {
  return new Promise((resolve) => {
    const server = serve({ fetch, port }, (address) => {
      resolve({ server, address });
    });
  });
}
