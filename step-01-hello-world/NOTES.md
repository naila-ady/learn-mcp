# Step 01: Hello World - Notes

## Live MCP URL

https://learn-mcp-step-01.nailaadnan.workers.dev/mcp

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

After deployment, Wrangler shows your public URL, for example `https://learn-mcp-step-01.nailaadnan.workers.dev`

Your MCP endpoint is at: `[your-worker-url]/mcp`

---

## Connecting to AI Clients

### Claude (claude.ai or Claude Desktop)

1. Go to **Customize → Connectors**
2. Click **Add Connector**
3. Enter your deployed `/mcp` URL
4. Name it "Step 01 Hello World"
5. Save and enable it

**Test prompt:** "Can you greet me? My name is SIR ZIA"

### ChatGPT (Custom MCP Server)

1. Open ChatGPT
2. Click your profile → **Settings → ChatGPT Plugins**
3. Enable developer mode if not already enabled
4. Add custom MCP server with your `/mcp` URL
5. Test with `@` to call the tools

**Test prompt:** "What time is it in Karachi?" (should call `get_time`)

---

## Practice Questions

Practice: 1 _, 2 _, 3 _, 4 _, 5 _, 6 _, 7 _, 8 _, 9 _, 10 _

---

## What the Code Does

### Architecture

- **Entry point** (`src/index.ts`): Worker fetch handler routes `/mcp` to the MCP handler
- **MCP handler**: Created once at module level using `createMcpHandler` with a factory function
- **Factory pattern** (`src/server.ts`): The `createServer` function builds a fresh `McpServer` for every request, so no state is shared between users
- **Tools**: Two tools are registered:
  - `greet`: Takes a required `name` string, returns a friendly greeting
  - `get_time`: Takes an optional IANA `timezone`, returns the current time in that zone

### Why Stateless Matters

The test suite proves that 20 concurrent requests with different names each get their own correct response. If the `McpServer` were created at module level instead of inside the factory, concurrent requests would share one server instance and mix up their data.

---

## Screenshots

**Adding the custom connector "Nailaadnan MCP"**

![Adding connector](images/claude1.png)

**Claude calling both tools and greeting SIR ZIA**

![Claude calling tools](images/claude.png)

**ChatGPT calling greet and get_time**

![ChatGPT calling tools](images/chatgpt.png)
---

## Submission

- [✔️] Code pushed to fork
- [✔️] Tagged `step-01-done` and pushed
- [✔️] Submitted through the [form](https://forms.gle/u1m8F7UjDJxk3J9M6)

---

## Reflection

**What I learned:** Claude Code created the TypeScript files and tools, and I learned how they work. I ran Wrangler and npm commands, deployed to Cloudflare, added it as a custom connector, and used both tools successfully.

**What was hard and how I got past it:** I hit 429 and API errors and ran out of tokens quickly. I fixed it by using short prompts, starting new sessions, switching between modes, and checking my usage.

**What I will learn next on my own:** I will learn more about tool design and the other features of Cloudflare Workers.