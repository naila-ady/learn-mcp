import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  createNote,
  createNoteInputSchema,
  deleteNote,
  deleteNoteInputSchema,
  getNote,
  getNoteInputSchema,
  listNoteSummaries,
  listNotes,
  listNotesInputSchema,
  readNoteById,
  type NoteTag,
} from './tools/notes.js';

export const resourceListNotifier = {
  notifyChanged: () => {},
};

/**
 * Factory function that creates a fresh McpServer for each request.
 * This ensures no MCP protocol state is shared between requests.
 * Note data is stored in Workers KV (NOTES), not in Worker memory.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: 'learn-mcp-step-04',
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
    async (input) => {
      const result = await createNote(input);
      if (!result.isError) resourceListNotifier.notifyChanged();
      return result;
    },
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
    async (input) => {
      const result = await deleteNote(input);
      if (!result.isError) resourceListNotifier.notifyChanged();
      return result;
    },
  );

  server.registerResource(
    'note',
    new ResourceTemplate('note://{id}', {
      list: async () => {
        const result = await listNoteSummaries('all', 100);
        if (!result.ok) return { resources: [] };
        return {
          resources: result.notes.map((note) => ({
            uri: `note://${note.id}`,
            name: note.title,
            description: `${note.tag} note created ${note.createdAt}`,
            mimeType: 'text/plain',
          })),
        };
      },
    }),
    {
      title: 'Note',
      description:
        'A saved note. Use resources/list to discover notes and resources/read to attach a note by its note://{id} URI.',
      mimeType: 'text/plain',
    },
    async (uri, variables) => {
      const rawId = variables.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;
      if (!id) {
        throw new Error('Missing note id in resource URI. Use a URI like note://<id>.');
      }
      const note = await readNoteById(id);
      if (note === null) {
        throw new Error(`Note not found for id "${id}". Use resources/list or list_notes to see available notes.`);
      }
      if ('error' in note) {
        throw new Error(note.error);
      }
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'text/plain',
            text: `Title: ${note.title}\nTag: ${note.tag}\nCreated: ${note.createdAt}\nId: ${note.id}\n\n${note.body}`,
          },
        ],
      };
    },
  );

  server.registerPrompt(
    'summarize_notes',
    {
      title: 'Summarize notes',
      description:
        'Create a summary of saved notes. Optionally provide a tag (work, personal, follow-up, other) to summarize only that category.',
      argsSchema: z.object({
        tag: z
          .string()
          .optional()
          .describe('Optional tag filter: work, personal, follow-up, other, or all. Leave empty for all notes.'),
      }),
    },
    async ({ tag }) => {
      const allowed = ['all', 'work', 'personal', 'follow-up', 'other'];
      const normalized = (tag ?? 'all').trim().toLowerCase();
      const selectedTag = allowed.includes(normalized) ? (normalized as 'all' | NoteTag) : 'all';
      const scope = selectedTag === 'all' ? 'all notes' : `notes tagged "${selectedTag}"`;

      return {
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text:
                `Summarize ${scope} for the user.\n\n` +
                `Use the notes MCP server to gather the data:\n` +
                `- Call the list_notes tool (tag "${selectedTag}", limit 50) to find relevant notes.\n` +
                `- For notes that need full detail, read them with the get_note tool or read the note://{id} resource.\n` +
                `- Do not invent notes or details that are not in the tool/resource results.\n\n` +
                `Return a short summary with key points, action items/follow-ups, and which notes you used.`,
            },
          },
        ],
      };
    },
  );

  return server;
}
