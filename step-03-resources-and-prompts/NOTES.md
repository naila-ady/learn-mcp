https://learn-mcp-step-03.nailaadnan.workers.dev/mcp

# Step 03: Resources and Prompts

## What I built
-My notes were saved in Workers KV, and my MCP server on Cloudflare reads and writes them. In step 3 I added resources (`note://{id}`) and one prompt (`summarize_notes`) on top of the four tools.
- **Resources:** every note is available at `note://{id}`, so I can attach it to a chat like a file.
- **Prompt:** `summarize_notes` (optional `tag`). I pick it from the `/` menu and it asks Claude to summarize my notes using the notes tools.
- **List-changed signal:**  the server sends it when a note is created or deleted so i created two more four notes and then added them in chat 

The four tools (create, list, get, delete) still work.

## Tool, resource or prompt?
 ** Now My server have:
| Feature | Type | Why |
|---|---|---|
| create_note, delete_note | Tool | They change data, and the model decides when to use them |
| list_notes, get_note | Tool | The model searches and reads notes while it answers |
| note://{id} | Resource | A note is fixed data with an address that I choose to attach |
| summarize_notes | Prompt | A task a person starts from the menu |

 
## Prompt
A prompt is a ready-made message I pick from the `/` menu. In this step i m happy that  I made one, `summarize_notes`. It asks Claude to summarize my notes, and I can give it a tag like `work`.

## Skill
A skill is a set of instructions the model loads by itself when a task needs it. I haven't built one yet. for this project i have already three skills in the repo forked.

## Screenshots

![Claude: note attached as a resource](images/claude.png)
![Claude: summarize_notes run from the / menu](images/claude2.png)
![ChatGPT: notes attachemnt](images/chatgpt.png)
![Chatgpt :summarize_notes](images/chatgpt2.png)
![MCP Inspector: Resources and Prompts tabs](images/MCP_inspector.png)


## Reflection
- **What i learned**:
-`npm run dev` wouldn't start because my Wrangler was too old for today's date. I updated Wrangler, but then it needed a newer Node, so I installed Node 24. After that everything worked.
-A tool is chosen by the model, a resource by me (adding notes), and a prompt by me from a menu.
- **what was hard** At the begining i was not getting clear what notes and notes id ,,how it will be done but later working with opencode along with a chat with claude.ai and chatgpt it was clear
- **What I will Learn Next** I want to understand why some apps show resources and prompts and others don't, and i have started working with MCP inspector will explore more of it.