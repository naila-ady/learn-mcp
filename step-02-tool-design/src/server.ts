import { McpServer } from '@modelcontextprotocol/server';
import {
  createNote,
  createNoteInputSchema,
  deleteNote,
  deleteNoteInputSchema,
  getNote,
  getNoteInputSchema,
  listNotes,
  listNotesInputSchema,
} from './tools/notes.js';

/**
 * Factory function that creates a fresh McpServer for each request.
 * This ensures no MCP protocol state is shared between requests.
 * Note data is stored in Workers KV (NOTES), not in Worker memory.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: 'learn-mcp-step-02',
    version: '1.0.0',
  });

  server.registerTool(
    'list_notes',
    {
      title: 'List notes',
      description:
        'List saved notes for the user. Use this when the user wants to browse, review, or find existing notes (optionally filtered by tag). Returns note ids, titles, tags, and created dates; use get_note to fetch the full body of a specific note.',
      inputSchema: listNotesInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => listNotes(input),
  );

  server.registerTool(
    'get_note',
    {
      title: 'Get note',
      description:
        'Fetch the full content of one note by its exact id. Use this when the user asks to read, open, or inspect a specific note. If the id is unknown, call list_notes first to find valid ids.',
      inputSchema: getNoteInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => getNote(input),
  );

  server.registerTool(
    'create_note',
    {
      title: 'Create note',
      description:
        'Create and save a new note. Use this when the user asks to save, record, jot down, or remember something as a note. Requires a title, body, and tag.',
      inputSchema: createNoteInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (input) => createNote(input),
  );

  server.registerTool(
    'delete_note',
    {
      title: 'Delete note',
      description:
        'Permanently delete a note by its exact id. Use this only when the user clearly asks to delete or remove a specific note. If the id is unknown, call list_notes first; consider confirming with the user before deleting.',
      inputSchema: deleteNoteInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => deleteNote(input),
  );

  return server;
}
