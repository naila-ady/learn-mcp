import { env } from 'cloudflare:workers';

// Deliberately BAD tool design example (do not register).
// Problems: vague name/description, loose schema, no annotations, throws on failure.
export const badToolName = 'do_thing';

export const badInputSchema = {
  type: 'object',
  properties: {
    input: { type: 'string' },
  },
};

// `any` is intentional here to show an unvalidated, loosely typed input (bad design).
export async function doThing(args: any) {
  // `any` is intentional: bad example ignores the typed Env binding.
  const kv = (env as any).NOTES as KVNamespace;
  const value = await kv.get(String(args.input));
  if (!value) {
    throw new Error('bad');
  }
  return { content: [{ type: 'text', text: value }] };
}

