import { describe, it, expect } from 'vitest';
import worker from '../src/index.js';

interface JSONRPCResponse {
  jsonrpc: string;
  id: string;
  result?: {
    content: Array<{ type: string; text: string }>;
    isError?: boolean;
  };
  error?: {
    code: number;
    message: string;
  };
}

async function parseSSEResponse(response: Response): Promise<JSONRPCResponse> {
  const text = await response.text();

  // SSE format: data: {...}\n\n
  const lines = text.split('\n');
  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const jsonStr = line.substring(6); // Remove "data: " prefix
      return JSON.parse(jsonStr);
    }
  }

  throw new Error('No data line found in SSE response');
}

describe('MCP Server', () => {
  it('handles concurrent greet requests without shared state', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `Person${i}`);

    // Create concurrent MCP tools/call requests
    const requests = names.map((name) => {
      const request = new Request('http://localhost/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/event-stream',
          'Host': 'localhost',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: name,
          method: 'tools/call',
          params: {
            name: 'greet',
            arguments: { name },
          },
        }),
      });

      return worker.fetch(request, {} as Env, {} as ExecutionContext);
    });

    // Execute all requests concurrently
    const responses = await Promise.all(requests);

    // Verify each response contains its own name
    for (let i = 0; i < responses.length; i++) {
      const response = responses[i];
      expect(response.status).toBe(200);

      const body = await parseSSEResponse(response);
      const text = body.result?.content[0]?.text || '';

      // Each response should contain its own unique name
      expect(text).toContain(names[i]);

      // Verify no cross-contamination by checking the response matches the expected greeting
      expect(text).toBe(`Hello, ${names[i]}! Welcome to your first MCP server.`);
    }
  });

  it('returns 404 for non-MCP paths', async () => {
    const request = new Request('http://localhost/not-mcp');
    const response = await worker.fetch(request, {} as Env, {} as ExecutionContext);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Not Found');
  });

  it('validates greet tool input', async () => {
    const request = new Request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'Host': 'localhost',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'test',
        method: 'tools/call',
        params: {
          name: 'greet',
          arguments: { name: '' }, // Empty name should fail validation
        },
      }),
    });

    const response = await worker.fetch(request, {} as Env, {} as ExecutionContext);
    const body = await parseSSEResponse(response);

    // MCP SDK returns validation errors as results with isError: true
    expect(body.result?.isError).toBe(true);
    const errorText = body.result?.content[0]?.text || '';
    expect(errorText).toContain('validation error');
  });

  it('handles get_time tool with timezone', async () => {
    const request = new Request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'Host': 'localhost',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'test',
        method: 'tools/call',
        params: {
          name: 'get_time',
          arguments: { timezone: 'Asia/Karachi' },
        },
      }),
    });

    const response = await worker.fetch(request, {} as Env, {} as ExecutionContext);
    expect(response.status).toBe(200);

    const body = await parseSSEResponse(response);
    const text = body.result?.content[0]?.text || '';

    expect(text).toContain('Asia/Karachi');
  });
});
