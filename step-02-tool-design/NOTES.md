# Notes

## Step 02 - Notes toolset (KV-backed)

- Replaced demo `greet`/`get_time` tools with `list_notes`, `get_note`, `create_note`, `delete_note`.
- Notes are stored in Workers KV binding `NOTES` (not Worker memory). Memory fails once deployed because Cloudflare runs many Worker isolates/copies and can restart them; in-memory data is per-isolate, not shared, and is lost on restart/eviction, so other requests/users would miss or lose notes.
- Newest-first listing uses keys `note:<invertedTimestamp>:<id>` and stores `title`, `tag`, `createdAt` as KV metadata, so `list_notes` lists without reading note bodies.
- `createMcpHandler` stays created once at module scope; tools read KV via `import { env } from "cloudflare:workers"`.
- `wrangler.toml` has a placeholder KV namespace id; replace it after creating the namespace.

KV namespace command (run by hand):
`npx wrangler kv namespace create learn-mcp-step-02-notes`
