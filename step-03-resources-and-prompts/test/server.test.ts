import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import worker from '../src/index.js';

interface ToolResult {
  content?: Array<{ type: string; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

interface JSONRPCResponse {
  jsonrpc: string;
  id: string | number | null;
  result?: ToolResult & {
    tools?: Array<Record<string, unknown>>;
    resources?: Array<Record<string, unknown>>;
    resourceTemplates?: Array<Record<string, unknown>>;
    contents?: Array<Record<string, unknown>>;
    prompts?: Array<Record<string, unknown>>;
    messages?: Array<Record<string, unknown>>;
  };
  error?: { code: number; message: string };
}

async function parseSSEResponse(response: Response): Promise<JSONRPCResponse> {
  const text = await response.text();
  for (const line of text.split('\n')) {
    if (line.startsWith('data: ')) {
      return JSON.parse(line.slice(6));
    }
  }
  throw new Error(`No data line found in SSE response: ${text}`);
}

async function rpc(method: string, params: Record<string, unknown> = {}, id: string | number = 1): Promise<JSONRPCResponse> {
  const request = new Request('http://localhost/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Host: 'localhost',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const response = await worker.fetch(request, env as unknown as Env, {} as ExecutionContext);
  expect(response.status).toBe(200);
  return parseSSEResponse(response);
}

async function callTool(name: string, args: Record<string, unknown>, id: string | number = 1): Promise<JSONRPCResponse> {
  return rpc('tools/call', { name, arguments: args }, id);
}

async function listTools(): Promise<JSONRPCResponse> {
  return rpc('tools/list', {}, 99);
}

describe('Notes MCP server', () => {
  beforeEach(async () => {
    const keys = await env.NOTES.list();
    await Promise.all(keys.keys.map((k: { name: string }) => env.NOTES.delete(k.name)));
  });

  it('returns 404 for non-MCP paths', async () => {
    const request = new Request('http://localhost/not-mcp');
    const response = await worker.fetch(request, env as unknown as Env, {} as ExecutionContext);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Not Found');
  });

  it('registers the four notes tools with annotations', async () => {
    const body = await listTools();
    const tools = body.result?.tools ?? [];
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual(['create_note', 'delete_note', 'get_note', 'list_notes']);

    const byName = Object.fromEntries(tools.map((t) => [String(t.name), t]));
    expect((byName.list_notes.annotations as Record<string, unknown>).readOnlyHint).toBe(true);
    expect((byName.get_note.annotations as Record<string, unknown>).readOnlyHint).toBe(true);
    expect((byName.delete_note.annotations as Record<string, unknown>).destructiveHint).toBe(true);
    expect((byName.delete_note.annotations as Record<string, unknown>).readOnlyHint).toBe(false);
  });

  it('creates a note and returns it via get_note', async () => {
    const created = await callTool('create_note', {
      title: 'Call Ali',
      body: 'Called Ali at Karachi Foods, wants a price list on Friday.',
      tag: 'follow-up',
    });
    expect(created.result?.isError).not.toBe(true);
    const note = (created.result?.structuredContent?.note ?? {}) as Record<string, unknown>;
    expect(note.title).toBe('Call Ali');
    expect(note.tag).toBe('follow-up');
    expect(typeof note.id).toBe('string');

    const fetched = await callTool('get_note', { id: note.id as string });
    expect(fetched.result?.isError).not.toBe(true);
    const fetchedNote = (fetched.result?.structuredContent?.note ?? {}) as Record<string, unknown>;
    expect(fetchedNote.body).toContain('Karachi Foods');
    expect(fetched.result?.content?.[0]?.text).toContain('Call Ali');
  });

  it('lists notes newest-first and stores metadata for listing', async () => {
    await callTool('create_note', { title: 'First', body: 'oldest', tag: 'work' }, 1);
    await new Promise((r) => setTimeout(r, 5));
    await callTool('create_note', { title: 'Second', body: 'newest', tag: 'personal' }, 2);

    const listed = await callTool('list_notes', { tag: 'all', limit: 10 });
    const notes = (listed.result?.structuredContent?.notes ?? []) as Array<Record<string, unknown>>;
    expect(notes.map((n) => n.title)).toEqual(['Second', 'First']);
    expect(notes[0].tag).toBe('personal');
    expect(notes[0].createdAt).toBeTruthy();

    const raw = await env.NOTES.list({ prefix: 'note:' });
    expect(raw.keys.length).toBe(2);
    const meta = raw.keys[0].metadata as Record<string, unknown>;
    expect(meta.title).toBeTruthy();
    expect(meta.tag).toBeTruthy();
    expect(meta.createdAt).toBeTruthy();
  });

  it('filters list_notes by tag', async () => {
    await callTool('create_note', { title: 'Work note', body: 'a', tag: 'work' }, 1);
    await callTool('create_note', { title: 'Personal note', body: 'b', tag: 'personal' }, 2);

    const listed = await callTool('list_notes', { tag: 'work', limit: 10 });
    const notes = (listed.result?.structuredContent?.notes ?? []) as Array<Record<string, unknown>>;
    expect(notes).toHaveLength(1);
    expect(notes[0].title).toBe('Work note');
  });

  it('returns a recoverable error when a note is missing', async () => {
    const result = await callTool('get_note', { id: 'missing-id' });
    expect(result.result?.isError).toBe(true);
    const text = result.result?.content?.[0]?.text ?? '';
    expect(text).toContain('missing-id');
    expect(text.toLowerCase()).toContain('list_notes');
  });

  it('deletes a note and then reports it missing', async () => {
    const created = await callTool('create_note', {
      title: 'Temp',
      body: 'delete me',
      tag: 'other',
    });
    const id = ((created.result?.structuredContent?.note ?? {}) as Record<string, unknown>).id as string;

    const deleted = await callTool('delete_note', { id });
    expect(deleted.result?.isError).not.toBe(true);
    expect(deleted.result?.structuredContent?.deleted).toBe(true);

    const after = await callTool('get_note', { id });
    expect(after.result?.isError).toBe(true);
  });

  it('returns a validation error for invalid input', async () => {
    const result = await callTool('create_note', { title: '', body: 'x', tag: 'work' });
    expect(result.result?.isError).toBe(true);
    const text = result.result?.content?.[0]?.text ?? '';
    expect(text.toLowerCase()).toContain('error');
  });

  it('returns a clear error for corrupt stored note data', async () => {
    await env.NOTES.put('note:9999999999999:broken-id', '{"bad":', {
      metadata: { title: 'Broken', tag: 'work', createdAt: '2026-01-01T00:00:00.000Z' },
    });

    const result = await callTool('get_note', { id: 'broken-id' });
    expect(result.result?.isError).toBe(true);
    const text = result.result?.content?.[0]?.text ?? '';
    expect(text).toContain('broken-id');
    expect(text.toLowerCase()).toContain('corrupt');
    expect(text.toLowerCase()).not.toContain('not found');
    expect(result.result?.structuredContent?.error).toBe('note_corrupt');
  });

  it('lists and reads notes as resources', async () => {
    const created = await callTool('create_note', {
      title: 'Resource note',
      body: 'Body for resource read.',
      tag: 'work',
    });
    const note = (created.result?.structuredContent?.note ?? {}) as Record<string, unknown>;
    const id = note.id as string;

    const listed = await rpc('resources/list', {}, 20);
    const resources = (listed.result?.resources ?? []) as Array<Record<string, unknown>>;
    const match = resources.find((r) => r.uri === `note://${id}`);
    expect(match).toBeTruthy();
    expect(match?.name).toBe('Resource note');

    const read = await rpc('resources/read', { uri: `note://${id}` }, 21);
    const contents = (read.result?.contents ?? []) as Array<Record<string, unknown>>;
    expect(contents[0]?.uri).toBe(`note://${id}`);
    expect(String(contents[0]?.text)).toContain('Body for resource read.');
  });

  it('exposes the summarize_notes prompt with tag argument', async () => {
    const prompts = await rpc('prompts/list', {}, 30);
    const list = (prompts.result?.prompts ?? []) as Array<Record<string, unknown>>;
    expect(list.map((p) => p.name)).toContain('summarize_notes');

    const got = await rpc('prompts/get', { name: 'summarize_notes', arguments: { tag: 'follow-up' } }, 31);
    const messages = (got.result?.messages ?? []) as Array<Record<string, unknown>>;
    expect(messages.length).toBeGreaterThan(0);
    const text = String((messages[0]?.content as Record<string, unknown>)?.text ?? '');
    expect(text.toLowerCase()).toContain('follow-up');
    expect(text).toContain('list_notes');
    expect(text).toContain('note://{id}');
  });
});
