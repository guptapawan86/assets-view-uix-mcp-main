# AEM Assets View UIX MCP

MCP (Model Context Protocol) server for building [AEM Assets View](https://developer.adobe.com/uix/docs/services/aem-assets-view/) UI extensions. It scaffolds App Builder projects, runs builds, analyzes structure, and exposes API documentation as MCP resources.

## MCP Tools

| Tool | Description |
|------|-------------|
| `init_extension` | Create browse or details extension boilerplate. Bundles the Agent Skill into the project. |
| `build_extension` | Run `npm install` and `aio app build`; returns instructions for local dev. |
| `analyze_extension` | Inspect project structure and suggest fixes. |

Customization is guided by the Agent Skill at `skills/aem-assets-extension/` (also bundled into generated projects at the same path). Use MCP resources such as `aem://api/assets-author` and `aem://docs/extension-points` when implementing features.

## Prerequisites

- Node.js 18+
- [Adobe I/O CLI](https://developer.adobe.com/app-builder/docs/overview/) (`npm install -g @adobe/aio-cli`)
- Adobe Developer Console project with App Builder enabled

## Quick Start

### 1. Build the MCP server

```bash
git clone <your-repo-url>
cd assets-view-uix-mcp
npm install
npm run build
```

### 2. Connect an MCP client

This server uses **stdio** transport. Any MCP-compatible client can connect — for example Claude Desktop, VS Code with an MCP extension, or other tools listed on [modelcontextprotocol.io](https://modelcontextprotocol.io/).

Use [mcp-config-example.json](./mcp-config-example.json) as a starting point. Adapt the JSON to your client’s config format and file location (each client documents where to register MCP servers).

```json
{
  "mcpServers": {
    "aem-assets-extension-generator": {
      "command": "node",
      "args": ["/absolute/path/to/assets-view-uix-mcp/dist/mcp-tools.js"]
    }
  }
}
```

Replace the path with your local clone. No API keys are required for the MCP tools.

### 3. Generate and build an extension

Using your MCP client:

1. Call `init_extension` with `extensionType` (`browse` or `details`) and `extensionName`.
2. Customize using the bundled Agent Skill (`skills/aem-assets-extension/SKILL.md`) and MCP resources.
3. Call `build_extension`, then run `aio app dev` in the extension project directory.

## Example Extension

This repo includes a customized **Details View** extension in [`dm-custom-domain-urls/`](./dm-custom-domain-urls/) that replaces the built-in Dynamic Media panel and rewrites delivery URLs to a configured domain.

Configure sample values in:

- `dm-custom-domain-urls/.env.example` — **committed as reference**; copy to `.env` locally and set your bucket/domain (`.env` is never committed)
- `dm-custom-domain-urls/src/aem-assets-details-1/web-src/src/components/Constants.js` — client-side defaults

Bucket format: `delivery-p{programId}-e{environmentId}` (sample IDs like `p12345` / `e67890` are placeholders).

## Generated Project Structure

Boilerplate from `init_extension`:

```
my-extension/
├── package.json
├── app.config.yaml
├── extension-manifest.json
├── AGENTS.md
├── skills/aem-assets-extension/SKILL.md
├── .eslintrc.js
├── jest.setup.js
├── hooks/post-deploy.js
└── src/aem-assets-{browse|details}-1/
    ├── ext.config.yaml
    ├── web-src/
    │   ├── index.html
    │   └── src/
    │       ├── index.js
    │       ├── config.json
    │       └── components/
    │           ├── App.js
    │           ├── ExtensionRegistration.js
    │           ├── Constants.js
    │           └── …
    └── actions/
        ├── utils.js
        └── generic/index.js
```

Customized projects may add side panels, modals, and web actions (see `dm-custom-domain-urls/`).

## CORS-safe API calls

Browser code cannot call AEM APIs directly. Use Adobe I/O Runtime web actions:

```
Browser (React)  →  I/O Action (server)  →  AEM API
```

1. Frontend gets auth via `guestConnection.host.auth.getIMSInfo()`.
2. Frontend calls the action URL from `config.json`.
3. The action forwards the request to AEM and returns the response.

## Development

```bash
npm run build      # Compile TypeScript → dist/
npm run start:mcp  # Run MCP server (stdio)
npm run dev:mcp    # MCP server with ts-node
npm test           # MCP server tests
```

Extension projects use Adobe I/O CLI:

```bash
aio app build
aio app dev
aio app deploy
```

## What to commit

| Commit | Ignore |
|--------|--------|
| `src/`, `skills/`, `mcp-config-example.json` | `dist/` (rebuild with `npm run build`) |
| `.env.example` | `.env` (secrets and runtime config) |
| Extension source under `dm-custom-domain-urls/src/` | `node_modules/`, `.aio`, `.parcel-cache` |

## Troubleshooting

| Issue | Solution |
|-------|----------|
| MCP server not found | Run `npm run build` and verify `dist/mcp-tools.js` exists |
| Adobe AIO CLI not found | `npm install -g @adobe/aio-cli` |
| Extension not loading in AEM | Call `build_extension`, then `aio app dev`; use `ext=` dev URL before `#` |
| CORS errors | Route AEM calls through I/O actions, not direct browser fetch |
| Cannot delete `dist/` | Fix permissions: `sudo chown -R $(whoami) dist` then remove |

## Documentation

- [AEM Assets View extensions](https://developer.adobe.com/uix/docs/services/aem-assets-view/)
- [Details View API](https://developer.adobe.com/uix/docs/services/aem-assets-view/api/details-view/)
- [AEM Assets Author API](https://developer.adobe.com/experience-manager/assets-author-api-docs/)
- [Adobe I/O Runtime](https://developer.adobe.com/runtime/docs/)
- [Model Context Protocol](https://modelcontextprotocol.io/)

## License

MIT
