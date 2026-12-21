# Bury a project from your browser

1. Open the [burial guide](https://vibegraveyard.rip/submit?via=mcp) in a browser with a WebMCP-capable assistant. “WebMCP is ready” means the page registered the tool. Only a compatible assistant can use it. If registration fails, the guide shows the [remote MCP setup](mcp.md) first.
2. Ask your assistant to use `bury_project`. For example, “Bury my calendar app Someday. Cause of death was scheduling conflicts. The epitaph is ‘We'll find a time next week.’”
3. Review the exact details in the browser's confirmation dialog. Confirm only if you're ready for all of them to go public. Cancelling sends nothing.

You don't need to install a server or sign in. If your assistant can't see the tool, try the [regular form](https://vibegraveyard.rip/submit) or [connect a remote MCP client](mcp.md). The tool uses the same [input fields](mcp.md#tool-input) and moderation as the other submission methods. It leaves any draft on the page untouched.

Approved burials return a memorial link and a certificate link. Pending burials are already in the moderation queue. If a connection drops, check the graveyard before trying again. For a long inscription that may get cut off in a dialog, the tool asks you to review and submit it on the full form.

## Development

Public HTML responses on `https://vibegraveyard.rip` send the two public
`Origin-Trial` tokens from [webmcp-trials.ts](../src/server/webmcp-trials.ts).
They do not cover subdomains. The browser still needs a compatible assistant.

- Renew the [Edge registration](https://developer.microsoft.com/en-us/microsoft-edge/origin-trials/trials/0b76fe60-b266-458e-a285-04e375c0c31a) before February 4, 2027.
- The [Chrome trial](https://developer.chrome.com/origintrials/#/view_trial/4163014905550602241) ends May 24, 2027.

Replace renewed tokens and their expiry dates together, rebuild, and redeploy.
Verify the public response header and check the trial status in browser DevTools.

The site uses the [WebMCP imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api) in top-level public pages that expose `document.modelContext.registerTool`. Navigating to admin unregisters the tool. The tool advertises a consequential action and requires browser confirmation even when an agent skips its own approval step.

Run `node --test tests/webmcp.test.mjs` for isolated registration, validation, confirmation and submission tests. To inspect discovery without submitting, use `await document.modelContext.getTools()` in the console of a supporting browser on a public page. Look for `bury_project`, then navigate to admin and check that it's gone.
