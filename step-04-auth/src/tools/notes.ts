import { env } from 'cloudflare:workers';
import { z } from 'zod';

export const NOTE_TAGS = ['work', 'personal', 'follow-up', 'other'] as const;
export type NoteTag = (typeof NOTE_TAGS)[number];

export interface NoteMeta {
  title: string;
  tag: NoteTag;
  createdAt: string;
}

export interface Note extends NoteMeta {
  id: string;
  body: string;
}

interface NoteRecord extends Note {
  key: string;
}

export type ToolResult = {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent: Record<string, unknown>;
  isError?: true;
};

function textResult(text: string, structuredContent: Record<string, unknown>): ToolResult {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent,
  };
}

function errorResult(text: string, structuredContent: Record<string, unknown>): ToolResult {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent,
    isError: true,
  };
}

function storageConfigError(): ToolResult {
  return errorResult(
    'Notes storage is not configured. Ask the server operator to bind the NOTES KV namespace, then try again.',
    { error: 'storage_not_configured' },
  );
}

function getNotesKv(): KVNamespace | null {
  const kv = (env as Env).NOTES;
  return kv ?? null;
}

function noteKey(createdAtMs: number, id: string): string {
  const inverted = String(9_999_999_999_999 - createdAtMs).padStart(13, '0');
  return `note:${inverted}:${id}`;
}

function parseNoteRecord(key: string, value: string): NoteRecord | null {
  try {
    const parsed = JSON.parse(value) as Partial<NoteRecord>;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.title !== 'string' ||
      typeof parsed.body !== 'string' ||
      typeof parsed.createdAt !== 'string' ||
      typeof parsed.tag !== 'string' ||
      !NOTE_TAGS.includes(parsed.tag as NoteTag)
    ) {
      return null;
    }
    return {
      key,
      id: parsed.id,
      title: parsed.title,
      body: parsed.body,
      tag: parsed.tag as NoteTag,
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}

function asMeta(meta: unknown): NoteMeta | null {
  if (!meta || typeof meta !== 'object') return null;
  const m = meta as Record<string, unknown>;
  if (
    typeof m.title !== 'string' ||
    typeof m.createdAt !== 'string' ||
    typeof m.tag !== 'string' ||
    !NOTE_TAGS.includes(m.tag as NoteTag)
  ) {
    return null;
  }
  return { title: m.title, tag: m.tag as NoteTag, createdAt: m.createdAt };
}

function safeHandler(
  action: string,
  fallbackMessage: string,
  fn: () => Promise<ToolResult>,
): Promise<ToolResult> {
  return fn().catch((err: unknown) => {
    console.error(`notes.${action} failed`, err);
    return errorResult(fallbackMessage, { error: 'internal_error', action });
  });
}

export interface NoteSummary extends NoteMeta {
  id: string;
}

export type ListNotesResult =
  | { ok: true; notes: NoteSummary[] }
  | { ok: false; error: ToolResult };

export async function listNoteSummaries(
  tag: 'all' | NoteTag = 'all',
  limit = 50,
): Promise<ListNotesResult> {
  const kv = getNotesKv();
  if (!kv) return { ok: false, error: storageConfigError() };

  const matches: NoteSummary[] = [];
  let cursor: string | undefined;
  let listComplete = false;

  while (matches.length < limit && !listComplete) {
    const page: KVNamespaceListResult<unknown, string> = await kv.list<NoteMeta>({
      prefix: 'note:',
      limit: 50,
      cursor,
    });
    for (const key of page.keys) {
      const id = key.name.split(':').slice(2).join(':');
      const meta = asMeta(key.metadata);
      if (!id || !meta) continue;
      if (tag !== 'all' && meta.tag !== tag) continue;
      matches.push({ id, ...meta });
      if (matches.length >= limit) break;
    }
    listComplete = page.list_complete;
    cursor = page.list_complete ? undefined : page.cursor;
  }

  return { ok: true, notes: matches };
}

export const listNotesInputSchema = z.object({
  tag: z
    .enum(['all', ...NOTE_TAGS])
    .default('all')
    .describe(
      "Filter notes by tag. Use 'all' (default) to return notes from every tag.",
    ),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10)
    .describe('Maximum number of notes to return (1-50). Default: 10.'),
});

export type ListNotesInput = z.infer<typeof listNotesInputSchema>;

export async function listNotes(input: ListNotesInput): Promise<ToolResult> {
  return safeHandler('list_notes', 'Something went wrong listing notes. Try again in a moment.', async () => {
    const result = await listNoteSummaries(input.tag, input.limit);
    if (!result.ok) return result.error;

    const wantedTag = input.tag;
    const matches = result.notes;
    const summary =
      matches.length === 0
        ? wantedTag === 'all'
          ? 'No notes found. Use create_note to add the first note.'
          : `No notes found for tag "${wantedTag}". Use tag "all" or create_note to add one.`
        : `Found ${matches.length} note${matches.length === 1 ? '' : 's'}${wantedTag === 'all' ? '' : ` with tag "${wantedTag}"`}.`;

    return textResult(`${summary}\n${JSON.stringify(matches, null, 2)}`, {
      notes: matches,
      count: matches.length,
      tag: wantedTag,
    });
  });
}

export const getNoteInputSchema = z.object({
  id: z
    .string()
    .min(1, 'Note id is required.')
    .max(64, 'Note id must be 64 characters or fewer.')
    .describe('The exact note id returned by list_notes or create_note.'),
});

export type GetNoteInput = z.infer<typeof getNoteInputSchema>;

type NoteLookup =
  | { ok: true; note: NoteRecord }
  | { ok: false; error: ToolResult }
  | { ok: false; notFound: true };

async function findNoteById(id: string): Promise<NoteLookup> {
  const kv = getNotesKv();
  if (!kv) return { ok: false, error: storageConfigError() };

  let cursor: string | undefined;
  let listComplete = false;
  while (!listComplete) {
    const page = await kv.list({ prefix: 'note:', limit: 50, cursor });
    for (const key of page.keys) {
      const keyId = key.name.split(':').slice(2).join(':');
      if (keyId !== id) continue;
      const value = await kv.get(key.name);
      if (value === null) return { ok: false, notFound: true };
      const parsed = parseNoteRecord(key.name, value);
      if (!parsed) {
        console.error('notes.corrupt_record', { id, key: key.name });
        return {
          ok: false,
          error: errorResult(
            `Note "${id}" could not be read because its stored data is corrupted. Use list_notes to confirm the id, then recreate the note with create_note or delete the corrupted note and try again.`,
            { error: 'note_corrupt', id },
          ),
        };
      }
      return { ok: true, note: parsed };
    }
    listComplete = page.list_complete;
    cursor = page.list_complete ? undefined : page.cursor;
  }
  return { ok: false, notFound: true };
}

export async function readNoteById(id: string): Promise<Note | null | { error: string }> {
  const lookup = await findNoteById(id);
  if (!lookup.ok) {
    if ('notFound' in lookup) return null;
    const msg = lookup.error.content[0]?.text ?? 'Note could not be read.';
    return { error: msg };
  }
  const { key: _key, ...note } = lookup.note;
  return note;
}

export async function getNote(input: GetNoteInput): Promise<ToolResult> {
  return safeHandler('get_note', 'Something went wrong reading the note. Try again, or use list_notes to confirm the note id.', async () => {
    const lookup = await findNoteById(input.id);
    if (!lookup.ok) {
      if ('notFound' in lookup) {
        return errorResult(
          `Note not found for id "${input.id}". Use list_notes to see available note ids, then retry get_note with an exact id.`,
          { error: 'note_not_found', id: input.id },
        );
      }
      return lookup.error;
    }

    const note = lookup.note;
    const summary = `Note "${note.title}" (${note.tag}, ${note.createdAt})`;
    return textResult(`${summary}\n${JSON.stringify({ id: note.id, title: note.title, body: note.body, tag: note.tag, createdAt: note.createdAt }, null, 2)}`, {
      note: { id: note.id, title: note.title, body: note.body, tag: note.tag, createdAt: note.createdAt },
    });
  });
}

export const createNoteInputSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required.')
    .max(120, 'Title must be 120 characters or fewer.')
    .describe('Short note title (1-120 characters), e.g. "Called Ali at Karachi Foods".'),
  body: z
    .string()
    .min(1, 'Body is required.')
    .max(2000, 'Body must be 2000 characters or fewer.')
    .describe('The note content (1-2000 characters) with the details to remember.'),
  tag: z
    .enum(NOTE_TAGS)
    .describe('Category for the note: work, personal, follow-up, or other.'),
});

export type CreateNoteInput = z.infer<typeof createNoteInputSchema>;

export async function createNote(input: CreateNoteInput): Promise<ToolResult> {
  return safeHandler('create_note', 'Something went wrong saving the note. Try again, or use list_notes to check whether it was saved.', async () => {
    const kv = getNotesKv();
    if (!kv) return storageConfigError();

    const createdAtMs = Date.now();
    const note: Note = {
      id: crypto.randomUUID(),
      title: input.title,
      body: input.body,
      tag: input.tag,
      createdAt: new Date(createdAtMs).toISOString(),
    };
    const key = noteKey(createdAtMs, note.id);
    const meta: NoteMeta = { title: note.title, tag: note.tag, createdAt: note.createdAt };
    await kv.put(key, JSON.stringify({ ...note, key }), { metadata: meta });

    return textResult(
      `Created note "${note.title}" (id: ${note.id}, tag: ${note.tag}).`,
      { note, created: true },
    );
  });
}

export const deleteNoteInputSchema = z.object({
  id: z
    .string()
    .min(1, 'Note id is required.')
    .max(64, 'Note id must be 64 characters or fewer.')
    .describe('The exact note id to delete (from list_notes or get_note).'),
});

export type DeleteNoteInput = z.infer<typeof deleteNoteInputSchema>;

export async function deleteNote(input: DeleteNoteInput): Promise<ToolResult> {
  return safeHandler('delete_note', 'Something went wrong deleting the note. Try again, or use list_notes to check whether it was deleted.', async () => {
    const lookup = await findNoteById(input.id);
    if (!lookup.ok) {
      if ('notFound' in lookup) {
        return errorResult(
          `Cannot delete: note not found for id "${input.id}". Use list_notes to see available note ids before deleting.`,
          { error: 'note_not_found', id: input.id, deleted: false },
        );
      }
      return lookup.error;
    }

    const kv = getNotesKv();
    if (!kv) return storageConfigError();

    await kv.delete(lookup.note.key);
    return textResult(`Deleted note "${lookup.note.title}" (id: ${lookup.note.id}).`, {
      deleted: true,
      id: lookup.note.id,
      title: lookup.note.title,
    });
  });
}
