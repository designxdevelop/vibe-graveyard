# Bury a project with MCP

Add **Vibe Graveyard** to a remote MCP client using Streamable HTTP and
`https://vibegraveyard.rip/mcp`. Choose **No authentication**. Leave tool
approval on so you can review the inscription before it goes public.
The endpoint accepts same-origin browser requests and clients without an
Origin header. It has no admin tools.

Try asking your agent to draft a burial first.

> Write an epitaph for my unfinished calendar app, Someday. It died of
> scheduling conflicts. Show me the exact fields and wait for my approval
> before you call bury_project.

## Tool input

`bury_project` requires `name` (80 characters), `causeOfDeath` (120) and
`epitaph` (200). The numbers are maximum lengths. Optional details include
`birthDate` and `deathDate` in YYYY-MM-DD format, an HTTP(S) `url`, a
`techStack` array of strings, a nonnegative integer `starCount` and a
public `submittedBy` credit. Omit unknown fields and private information.

```json
{
  "name": "Someday",
  "causeOfDeath": "Scheduling conflicts",
  "epitaph": "We'll find a time next week.",
  "birthDate": "2026-04-01",
  "deathDate": "2026-04-01"
}
```

## After submission

The tool uses the website's submission limits and Jev moderation. Each
request can submit one project. A repeat submission may create a duplicate
in the review queue.

- **approved** means the grave is public. The result includes `memorialUrl`
  and `certificateUrl`.
- **pending** means a moderator needs to review the submission. No public
  link exists yet. Don't submit it again.
- **Tool error** means you should check the message before retrying. If
  the burial could not be confirmed, check the graveyard first.

## Local verification

Run `node --test tests/mcp.test.mjs` for isolated transport and tool tests.
With the [local Worker preview](../README.md) running, this read-only
request lists the available tool without creating a grave.

```sh
curl -i http://127.0.0.1:8787/mcp \
  -H 'Accept: application/json, text/event-stream' \
  -H 'Content-Type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```
