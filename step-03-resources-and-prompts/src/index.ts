import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer, resourceListNotifier } from './server.js';

/**
 * Create the MCP handler ONCE at module level.
 * The handler uses a factory function to create a fresh server per request.
 */
const mcpHandler = createMcpHandler(createServer, {
  legacy: 'stateless',
});

resourceListNotifier.notifyChanged = () => {
  mcpHandler.notify.resourcesChanged();
};

/**
 * Worker entry point
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Route /mcp to the MCP handler
    if (url.pathname === '/mcp') {
      return mcpHandler.fetch(request);
    }

    // All other paths return 404
    return new Response('Not Found', { status: 404 });
  },
};
