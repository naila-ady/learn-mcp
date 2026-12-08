# Step 01: Hello World - Notes

## Live MCP URL

**[TODO: Add your deployed /mcp URL here after deployment]**

Example: `https://learn-mcp-step-01.your-subdomain.workers.dev/mcp`

---

## How to Run, Test, and Deploy

### Local Development

```bash
# Install dependencies
npm install

# Run type checking
npm run typecheck

# Run tests
npm test

# Start local development server
npm run dev
```

The local server runs at `http://localhost:8787/mcp`

### Testing with MCP Inspector

1. With the local server running, open the MCP Inspector at: https://inspector.modelcontextprotocol.io/
2. Connect to: `http://localhost:8787/mcp`
3. Click "List Tools" to see `greet` and `get_time`
4. Test each tool with sample inputs

### Deploy to Cloudflare

```bash
# First time: login to Cloudflare
npx wrangler login

# Deploy the Worker
npm run deploy
```

After deployment, Wrangler will show your public URL (e.g., `https://learn-mcp-step-01.your-subdomain.workers.dev`)

Your MCP endpoint is at: `[your-worker-url]/mcp`

---

## Connecting to AI Clients

### Claude (claude.ai or Claude Desktop)

1. Go to **Customize → Connectors** (in claude.ai or Claude Desktop settings)
2. Click **Add Connector**
3. Enter your deployed `/mcp` URL
4. Name it "Step 01 Hello World"
5. Save and enable it

**Test prompt:** "Can you greet me? My name is [your name]"

### ChatGPT (Custom MCP Server)

1. Open ChatGPT
2. Click your profile → **Settings → ChatGPT Plugins**
3. Enable developer mode if not already enabled
4. Add custom MCP server with your `/mcp` URL
5. Test with `@` to call the tools

**Test prompt:** "What time is it in Lahore?" (should call `get_time`)

---

## Practice Questions

**[TODO: Answer the 10 practice questions from README.md without AI or looking at your code]**

Practice: 1 _, 2 _, 3 _, 4 _, 5 _, 6 _, 7 _, 8 _, 9 _, 10 _

**After answering, check the answers in the README and mark yourself.**

---

## What the Code Does

### Architecture

- **Entry point** (`src/index.ts`): Worker fetch handler routes `/mcp` to the MCP handler
- **MCP handler**: Created once at module level using `createMcpHandler` with a factory function
- **Factory pattern** (`src/server.ts`): The `createServer` function builds a fresh `McpServer` for every request, ensuring no state is shared between users
- **Tools**: Two tools are registered:
  - `greet`: Takes a required `name` string, returns a friendly greeting
  - `get_time`: Takes an optional IANA `timezone`, returns the current time in that zone

### Why Stateless Matters

The test suite proves that 20 concurrent requests with different names each get their own correct response. If the `McpServer` were created at module level instead of inside the factory, concurrent requests would share the same server instance and mix up their data.

---

## Reflection

**[TODO: Write in your own words, not AI-generated]**

### What I learned

[What did you understand about MCP servers, Workers, or the stateless pattern?]

### What was hard and how I got past it

[What challenges did you face? How did you debug or solve them?]

### What I will learn next on my own

[What topic from this step do you want to explore deeper? Tool design? Workers? TypeScript?]

---

## Screenshots

**[TODO: Add screenshots showing the model calling tools]**

- `claude.png` - Claude calling the `greet` tool
- `chatgpt.png` - ChatGPT calling `get_time`

---

## Submission

- [ ] Code pushed to fork
- [ ] Tagged `step-01-done` and pushed
- [ ] Submitted through the [form](https://forms.gle/u1m8F7UjDJxk3J9M6)
