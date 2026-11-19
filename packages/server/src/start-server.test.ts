import { describe, expect, it, vi } from 'vitest';
import { createApp } from './create-app.ts';
import { startServer } from './start-server.ts';

describe('startServer', () => {
  it('serves requests until stopped, then runs the shutdown hook', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const onShutdown = vi.fn(() => Promise.resolve());
    const server = await startServer({
      name: 'test-api',
      fetch: createApp().fetch,
      port: 0,
      onShutdown,
    });
    const url = `http://localhost:${server.port}/health`;

    expect((await fetch(url)).status).toBe(200);

    await server.stop();
    expect(onShutdown).toHaveBeenCalledOnce();
    await expect(fetch(url)).rejects.toThrow();
  });
});
