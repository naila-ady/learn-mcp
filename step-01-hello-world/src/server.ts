import { McpServer } from '@modelcontextprotocol/server';
import { greet, greetInputSchema } from './tools/greet.js';
import { getTime, getTimeInputSchema } from './tools/get-time.js';

/**
 * Factory function that creates a fresh McpServer for each request.
 * This ensures no state is shared between requests.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: 'learn-mcp-step-01',
    version: '1.0.0',
  });

  // Register greet tool
  server.registerTool(
    'greet',
    {
      description: 'Greet someone by name',
      inputSchema: greetInputSchema,
    },
    async (input) => {
      return greet(input);
    }
  );

  // Register get_time tool
  server.registerTool(
    'get_time',
    {
      description: "Get the current time in a specific timezone (IANA format, e.g. 'Asia/Karachi')",
      inputSchema: getTimeInputSchema,
    },
    async (input) => {
      return getTime(input);
    }
  );

  return server;
}
