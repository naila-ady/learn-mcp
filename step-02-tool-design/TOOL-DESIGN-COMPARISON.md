# Bad vs good tool design (`get_note`)

This folder keeps the real notes tools in `src/tools/notes.ts` and a deliberately bad example in `src/tools/notes-bad-example.ts` (`do_thing`). The bad version is not registered.

| Area | Bad: `do_thing` | Good: `get_note` | Why the good one gets picked |
| --- | --- | --- | --- |
| Name | `do_thing` is vague. | `get_note` names the action and object. | The model matches user words ("get/show/open note") to the tool name. |
| Description | Missing/vague; says nothing about when to use it or alternatives. | Says what it does, when to use it, and to call `list_notes` first if id is unknown. | The description is the selection contract; clear boundaries prevent wrong or missed calls. |
| Input schema | Loose (`input` string, optional, no limits). | Tight (`id` required, string, 1-64 chars, described). | Valid/complete calls are easier to form; bad calls fail early and clearly. |
| Annotations | None. | `readOnlyHint: true`, `destructiveHint: false` (idempotent, closed-world). | Hosts can auto-approve safe reads; the tool’s risk is explicit. |
| Output | Raw/unstructured text only. | Structured content + short human-readable summary. | Model/user get readable text; clients get reliable fields. |
| Errors | Throws opaque `"bad"`. | `isError: true` with actionable message (names id, suggests `list_notes`); corrupt data reported as corrupt. | The model can recover instead of guessing or stalling. |

Result: `get_note` is discoverable, safe to call, easy to call correctly, and easy to recover from when it fails. `do_thing` forces the model to guess.
