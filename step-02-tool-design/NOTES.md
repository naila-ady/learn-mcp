https://learn-mcp-step-02.nailaadnan.workers.dev/mcp

# Step 02: Designing Good Tools

## What I built
- I asked opencode to replace the demo tools (`greet`, `get_time`) with four notes tools:   `list_notes`, `get_note`, `create_note`, `delete_note` in server.ts file inside tools folder.
- Notes are stored in Workers KV (binding `NOTES`, namespace `learn-mcp-step-02-notes`), not in the Worker's memory. 
- I kept my notes in cloudflare KV not inside the workers memory as it temporary.
- I asked the claude code to create the server handler once at the top of the file, and the tools read KV through `import { env } from "cloudflare:workers"`.
`list_notes` returns newest first because of timestamp.

## Errors
- If a  note is not found tool suggest model to use list_notes ,same for error now tool not crashes because error handling is done which return safe message.
- A corrupt stored note gets its own clear error by tool rather then  "not found".

## Bad vs good
- `src/tools/notes-bad-example.ts` is a deliberately bad tool (not registered). `TOOL-DESIGN-COMPARISON.md` explains why the good version is called correctly more often.

## Checks
- `npm run typecheck`: pass by claude code
- `npm test`: pass (9/9) by claude code
- Tested in Claude and ChatGPT: create, list, filter by tag, get, delete, not-found error.

## Screenshots
- '11 screenshorts of all tools called on both models claude.ai and chatgpt with same prompts
- `claude.png` and `chatgpt.png` show the model choosing the right notes tool ( 2  screenshorts exactly named as required).


### Claude SS Links
![Create note](images/claude.png)
![Create note 2](images/claude_create_notes2.png)
![List notes](images/claude_list_notes.png)
![Get note](images/claude_get_notes.png)
![Delete note](images/claude_delete_notes.png)
![Correct tool handling](images/claude_correct_tool_handling.png)

### ChatGPT
![Create note](images/chatgpt.png)
![Create note 2](images/chatgpt_create_notes2.png)
![List notes](images/chatgpt_list_notes.png)
![Delete and correct handling](images/chatgpt_delete_and_correct_handling.png)

### server_URL
![Step 2 URL](images/step2url.png)


## Reflection
** What I learned:
-The model picks tools only from their names, descriptions and schemas.
-Learned how to run wrangler command and create KV inside cloudFlare and keeping notes there.
- Added custom connector, pasted the same prompts in both models and got the accurate answer
---  
** What was hard and how I got past it:
- Understanding KV ,the Worker's memory ,annotations,error handling ,zod Enum and comaprison was confusing at first. Then reading prompt from the repo giving it to claude to explain first difficult words then pasting the prompt same in claude code getting it answered and worked 
- Finding what happened where in which file. 
---
**What I will learn next on my own: 
The typescript function written in diferent files on priority bases.