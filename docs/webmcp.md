# Bury a project from your browser

1. Open [Vibe Graveyard](https://vibegraveyard.rip/) in a browser with a WebMCP-capable assistant. You can also start from the burial form or a memorial.
2. Ask your assistant to use `bury_project`. For example, “Bury my calendar app Someday. Cause of death was scheduling conflicts. The epitaph is ‘We'll find a time next week.’”
3. Review the exact details in the browser's confirmation dialog. Confirm only if you're ready for all of them to go public. Cancelling sends nothing.

You don't need to install a server or sign in. If your assistant can't see the tool, try the [regular form](https://vibegraveyard.rip/submit) or [connect a remote MCP client](mcp.md). The tool uses the same [input fields](mcp.md#tool-input) and moderation as the other submission methods. It leaves any draft on the page untouched.

Approved burials return a memorial link and a certificate link. Pending burials are already in the moderation queue. If a connection drops, check the graveyard before trying again. For a long inscription that may get cut off in a dialog, the tool asks you to review and submit it on the full form.

## Development

The site uses the [WebMCP imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api) in top-level public pages that expose `document.modelContext.registerTool`. Navigating to admin unregisters the tool. The tool advertises a consequential action and requires browser confirmation even when an agent skips its own approval step.

Run `node --test tests/webmcp.test.mjs` for isolated registration, validation, confirmation and submission tests. To inspect discovery without submitting, use `await document.modelContext.getTools()` in the console of a supporting browser on a public page. Look for `bury_project`, then navigate to admin and check that it's gone.
