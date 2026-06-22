/**
 * AEM Assets View Extension Generator - MCP Tools
 *
 * Provides 3 workflow-oriented tools:
 * 1. init_extension - Create boilerplate project (bundles Agent Skill)
 * 2. analyze_extension - Debug and inspect
 * 3. build_extension - Build extension (npm install + aio app build)
 *
 * Customization: Use the AEM extension Agent Skill (bundled by init_extension).
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema
} from '@modelcontextprotocol/sdk/types.js';
import { initExtension } from './generators/initGenerator';
import { analyzeExtension, getProjectSummary } from './generators/projectAnalyzer';
import { AioExecutor } from './utils/aio-executor';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config();

// ============================================================================
// Server Setup
// ============================================================================

const server = new Server(
  {
    name: 'aem-assets-view-extension-generator',
    version: '2.0.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

// ============================================================================
// MCP Resources - API Documentation
// ============================================================================

const RESOURCES = {
  'aem://api/assets-author': {
    name: 'AEM Assets Author API',
    description: 'AEM Assets Author API — endpoints, paths, auth, response shapes. FETCH THIS before writing web actions that call AEM APIs (metadata, assets, renditions, relations). Source: https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-author/stable/openapi.yaml',
    mimeType: 'text/markdown',
    content: `# AEM Assets Author API

**Source**: [OpenAPI spec](https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-author/stable/openapi.yaml?branch=prod)

## Base URL
\`https://{aem-host}/adobe/assets\`

## Authentication
All requests require:
- \`Authorization: Bearer {access_token}\`
- \`X-Api-Key: {api_key}\`
- \`x-gw-ims-org-id: {ims_org}\` (when using \`require-adobe-auth: true\`)

**Important:** Do NOT hardcode the API key. Get it from the host:
- Frontend: \`const apiKey = await guestConnection.host.auth.getApiKey();\` — pass it to your web action
- Web action: Use the \`apiKey\` from the request params in the \`X-Api-Key\` header

## Key Endpoints

### Get Asset Metadata
\`\`\`
GET /adobe/assets/{assetId}/metadata
\`\`\`

### Update Asset Metadata
\`\`\`
PATCH /adobe/assets/{assetId}/metadata
Content-Type: application/json-patch+json
\`\`\`

### Delete Asset
\`\`\`
DELETE /adobe/assets/{assetId}
\`\`\`

### List Folder Contents
\`\`\`
GET /adobe/assets/{folderId}/children
\`\`\`

## Response Format

The API wraps many responses in a \`value\` property:
\`\`\`json
{
  "value": {
    "assetId": "urn:aaid:aem:...",
    "repositoryMetadata": { ... },
    "assetMetadata": { ... }
  }
}
\`\`\`

**Parsing in web actions:** Read \`data.value\` when present; otherwise use the top-level object:
\`\`\`javascript
const data = await response.json();
const metadata = data.value ?? data;
\`\`\`

**Frontend handling:** When the web action returns \`{ statusCode, body }\`, the actual payload may be in \`body\`. Check for \`assetMetadata\`, \`repositoryMetadata\`, or \`assetId\` in the payload to confirm valid metadata. Handle empty or error responses (e.g. "No metadata returned") by validating the structure before rendering.

**OpenAPI reference**: https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-author/stable/openapi.yaml?branch=prod

**See also:** \`aem://api/assets-delivery\` for Dynamic Media / delivery URLs (renditions, image transforms, video manifests, delivery-tier metadata).
`
  },
  'aem://api/assets-delivery': {
    name: 'AEM Assets Delivery API (Dynamic Media)',
    description: 'AEM Assets Delivery / Dynamic Media OpenAPI — delivery URLs, image transforms, renditions, smart crops, presets, video manifests, delivery search. FETCH THIS when building public or optimized asset URLs, not repository authoring. Source: https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-delivery/stable/openapi.yaml',
    mimeType: 'text/markdown',
    content: `# AEM Assets Delivery API (Dynamic Media)

**Source**: [OpenAPI spec](https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-delivery/stable/openapi.yaml?branch=prod)

## Base URL

Per the spec, requests target the **delivery** host (bucket subdomain), not the generic author hostname:

\`https://{bucket}.adobeaemcloud.com/adobe/assets\`

- \`{bucket}\` is the environment bucket (e.g. \`author-p12345-e123456\` as described in the OpenAPI \`servers\` variable).

Paths below are relative to \`/adobe/assets\` (e.g. full image URL: \`https://{bucket}.adobeaemcloud.com/adobe/assets/{assetId}/as/{seoName}.jpg?width=800\`).

## Authentication

Many operations allow **anonymous** access (\`security: []\`) or optional **Bearer** token. Some endpoints (e.g. listing image presets) require Bearer only. Use the same IMS bearer and org patterns as other Adobe APIs when the operation requires auth; consult the spec per operation.

## Browser Access / CORS

Unlike AEM Author APIs, many Dynamic Media delivery endpoints are intended for direct browser consumption and are commonly CORS-accessible for public delivery use cases.

- Direct frontend calls are generally fine for public/anonymous delivery operations (for example URL-based image/video delivery).
- Prefer a web action proxy when you need to hide tenant details, enforce policy, centralize caching, or attach auth for protected endpoints.
- If an operation requires Bearer auth, use the web action pattern unless you explicitly accept exposing the call pattern in the client.

**Extensions:** Prefer constructing delivery URLs or proxying through a web action when you need consistent auth, caching, policy enforcement, or to avoid exposing tenant details in the client.

## Key Endpoints (summary)

### Web-optimized image (full control)

\`\`\`
GET /adobe/assets/{assetId}/as/{seoName}.{format}?width=&height=&quality=&smartcrop=&crop=&preset=...
\`\`\`

- \`seoName\` is for SEO-friendly URLs; transformations are query-driven (width, height, quality, smartcrop, blur, sharpen, layers, fit, etc.). See the OpenAPI **Query Parameters** on this operation.

### Web-optimized image (defaults)

\`\`\`
GET /adobe/assets/{assetId}
\`\`\`

Convenience over \`/as/{seoName}.{format}\` with documented defaults (format/quality/width per spec).

### Original binary

\`\`\`
GET /adobe/assets/{assetId}/original/as/{seoName}
\`\`\`

### Named renditions

\`\`\`
GET /adobe/assets/{assetId}/renditions/{renditionName}/as/{seoName}
GET /adobe/assets/{assetId}/renditions
\`\`\`

### Smart crops & presets

\`\`\`
GET /adobe/assets/{assetId}/smartCrops
GET /adobe/assets/imagePresets
\`\`\`

### Video

\`\`\`
GET /adobe/assets/{assetId}/play
GET /adobe/assets/{assetId}/manifest.{format}
\`\`\`

### Delivery-tier metadata & search

\`\`\`
GET /adobe/assets/{assetId}/metadata
POST /adobe/assets/search
\`\`\`

Delivery \`/metadata\` describes **delivered** metadata shape (ETag-aware); for **authoring** metadata patches use \`aem://api/assets-author\`.

### Collections, archives, link shares

The spec also includes **Collections**, **Archives**, and related job/status paths under \`/adobe/assets/...\`. Use the OpenAPI for full request bodies and pagination (\`cursor\`, \`limit\`).

### Deprecated

\`GET /adobe/assets/deliver/{assetId}/{seoName}\` is deprecated in favor of \`/original/as/{seoName}\`.

## Relationship to Author API

| Concern | Resource |
|--------|----------|
| PATCH metadata, delete asset, folder children, repository CRUD | \`aem://api/assets-author\` |
| Public or optimized URLs, transforms, renditions, DM playback, delivery search | \`aem://api/assets-delivery\` (this doc) |

**OpenAPI reference**: https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-delivery/stable/openapi.yaml?branch=prod
`
  },
  'aem://docs/extension-points': {
    name: 'AEM Extension Points',
    description: 'Documentation for browse and details extension points',
    mimeType: 'text/markdown',
    content: `# AEM Assets View Extension Points

## Browse Extension (aem/assets/browse/1)

Used for: Action bars, filters, bulk actions, header menu in the asset browser.

### Required methods by namespace (host registration)

The host validates required methods when an extension loads. Namespace requirements depend on which host hook loads the extension.

| Namespace | Required methods | Optional methods |
|-----------|------------------|------------------|
| \`actionBar\` | \`getActions\`, \`getHiddenBuiltInActions\`, \`overrideBuiltInAction\` | — |
| \`quickActions\` | \`getHiddenBuiltInActions\`, \`overrideBuiltInAction\` | — |
| \`headerMenu\` | *(none)* | \`getButtons\`, \`getHiddenButtonIds\`, \`overrideButton\` |

**actionBar + quickActions are coupled:** The Browse extension point includes both. 
 An extension loaded for the action bar must implement **all five methods** across both namespaces (even if only one namespace is used at runtime). 
 Stub unused methods (return \`[]\` or \`false\`).

**headerMenu is separate:** \`headerMenu\` can be registered with zero required methods—omit the namespace or include only the methods you need.

### actionBar Methods
- \`actionBar.getActions({ context, resourceSelection })\` - Return custom buttons
- \`actionBar.getHiddenBuiltInActions({ context, resourceSelection })\` - Hide default buttons
- \`actionBar.overrideBuiltInAction({ actionId, context, resourceSelection })\` - Override default behavior

### quickActions Methods
- \`quickActions.getHiddenBuiltInActions({ context, resource })\` - Hide quick actions
- \`quickActions.overrideBuiltInAction({ actionId, context, resource })\` - Override quick actions

### headerMenu Methods (top-right of browse screens)
- \`headerMenu.getButtons({ context, resource })\` - Return custom header buttons. \`resource\` is undefined for trash/search/recent; for "assets" context has \`{ id, path }\`
- \`headerMenu.getHiddenButtonIds({ context, resource })\` - Return array of built-in button IDs to hide
- \`headerMenu.overrideButton({ buttonId, context, resource })\` - Return \`true\` to skip built-in handler, \`false\` to use it

### Button Descriptor (actionBar / headerMenu)
\`\`\`javascript
{
  id: 'my-action',
  label: 'My Action',
  icon: 'Edit', // Spectrum workflow icon name
  variant: 'primary' | 'secondary' | 'accent' | 'negative',
  onClick: async () => { /* action */ }
}
\`\`\`

## Details Extension (aem/assets/details/1)

Used for: Side panels, metadata editors, custom views, hiding built-in detail-rail panels, and replacing built-in panel content with extension-hosted UI.

### Required methods by namespace (host registration)

| Namespace | Required for registration | Optional methods |
|-----------|---------------------------|------------------|
| \`detailSidePanel\` | \`getPanels\` | \`getHiddenBuiltInPanels\`, \`overrideBuiltInPanel\` |
| \`headerMenu\` | *(none)* | \`getButtons\`, \`getHiddenButtonIds\`, \`overrideButton\` |

**detailSidePanel:** Only \`getPanels\` is required at load. Implement \`getHiddenBuiltInPanels\` / \`overrideBuiltInPanel\` only when hiding or replacing built-in rail panels.

**headerMenu is separate:** Zero required methods—omit the namespace or include only the methods you need (same optional API as browse \`headerMenu\`).

### detailSidePanel Methods
- \`detailSidePanel.getPanels({ resource })\` — **Required for registration.** Return custom panels for the details view rail. \`resource\`: \`{ id: string, path: string }\` for the asset being viewed.
- \`detailSidePanel.getHiddenBuiltInPanels({ resource })\` — **Optional.** Return an array of **built-in** panel IDs to hide (same \`resource\` shape). Example IDs: \`dynamicmedia\`, \`duplicateAssets\` (host-defined; not every ID exists in every tenant).
- \`detailSidePanel.overrideBuiltInPanel({ panelId, resource })\` — **Optional.** Called once per built-in panel at render time. Return a **replacement panel descriptor** to load extension content instead of the default, or \`null\` to keep the built-in panel. Example \`panelId\`: \`properties\`.

### headerMenu Methods (details view)
- \`headerMenu.getButtons({ resource })\` — **Optional.** Return custom header buttons for the asset details screen.
- \`headerMenu.getHiddenButtonIds({ resource })\` — **Optional.** Return built-in button IDs to hide.
- \`headerMenu.overrideButton({ buttonId, resource })\` — **Optional.** Return \`true\` to skip built-in handler, \`false\` to use it.

### Panel descriptor (\`getPanels\`)
\`\`\`javascript
{
  id: 'extension-panel',           // Required: unique within this extension
  title: 'Extension Panel',          // Required: panel title
  icon: 'Extension',                 // Required: React Spectrum workflow icon name
  tooltip: 'Extension tooltip',      // Required: icon tooltip
  contentUrl: '/#extension-panel',   // Required: panel content URL
  reloadOnThemeChange: true          // Optional: reload when theme changes (default: false)
}
\`\`\`

### Replacement descriptor (\`overrideBuiltInPanel\`)
\`contentUrl\` is required. Optional: \`reloadOnThemeChange\`, \`title\` (override the tab/panel label for that \`panelId\`). Omit fields you do not want to change; the host supplies default chrome for the built-in slot.
\`\`\`javascript
{
  contentUrl: '/#custom-properties', // Required
  reloadOnThemeChange: true,          // Optional
  title: 'My Extension Panel'        // Optional: panel/tab title
}
\`\`\`

Reference: https://developer.adobe.com/uix/docs/services/aem-assets-view/
`
  },
  'aem://docs/init-decision-criteria': {
    name: 'init_extension: Decision Criteria',
    description: 'Decision guide for init_extension — when to use browse vs details, how to derive extensionName',
    mimeType: 'text/markdown',
    content: `# init_extension: Decision Criteria

Use this guide when the user wants to create a new AEM Assets View extension. Call \`init_extension\` with the correct \`extensionType\` and \`extensionName\` derived from user intent.

## extensionType: When to use "browse"

| User intent | Examples |
|-------------|----------|
| Toolbar/action bar buttons | "Add a button", "hide the delete button", "custom action in the browser" |
| Header menu buttons | "Button in top-right", "header menu", "add button to header" |
| Filters | "Add a filter", "filter by type", "search/filter UI" |
| Bulk actions | "Bulk export", "select multiple assets", "batch operations" |
| Quick actions (card hover) | "Add quick action on hover", "right-click menu" |

**Keywords**: action bar, toolbar, header menu, button in browser, top-right button, hide/show built-in actions, bulk, filter, quick action, card actions

**Namespace**: \`aem-assets-browse-1\`

## extensionType: When to use "details"

| User intent | Examples |
|-------------|----------|
| Side panels | "Side panel", "panel when viewing asset", "metadata panel" |
| Metadata editors | "Edit metadata", "custom metadata view", "asset properties" |
| Custom views when viewing an asset | "When I click an asset", "asset details view", "custom tab" |

**Keywords**: side panel, metadata panel, asset details, when viewing asset, properties panel, inspector

**Namespace**: \`aem-assets-details-1\`

## extensionName rules

- **Format**: kebab-case only (lowercase, hyphen-separated)
- **Valid**: \`show-metadata\`, \`bulk-export\`, \`hide-delete\`, \`asset-metadata-panel\`
- **Invalid**: \`showMetadata\`, \`BulkExport\`, \`show_metadata\`, \`my extension\`

Derive from the main feature: "Add a metadata panel" → \`metadata-panel\`, "Bulk export assets" → \`bulk-export\`.

## Quick reference

| User says | extensionType | extensionName |
|-----------|---------------|---------------|
| "Add a button to export" | browse | export-button |
| "Header menu button" / "Button in top-right" | browse | header-action |
| "Side panel with metadata" | details | metadata-panel |
| "Hide the delete button" | browse | hide-delete |
| "Bulk download selected" | browse | bulk-download |
`
  },
  'aem://docs/guest-connection': {
    name: 'Guest Connection API',
    description: 'guestConnection.host methods for extension integration',
    mimeType: 'text/markdown',
    content: `# Guest Connection API

## Getting Started
\`\`\`javascript
import { register, attach } from '@adobe/uix-guest';

// For extension registration
const guestConnection = await register({ id: 'extension-id', methods: {...} });

// For modal/dialog attachment
const guestConnection = await attach({ id: 'extension-id' });
\`\`\`

## Host APIs (guestConnection.host.*)

### Authentication
\`\`\`javascript
const { accessToken, imsOrg } = await guestConnection.host.auth.getIMSInfo();
const apiKey = await guestConnection.host.auth.getApiKey();  // Required for AEM API calls — pass to web action
\`\`\`

### Calling web actions with \`require-adobe-auth: true\`

Adobe I/O Runtime expects these headers on **all** frontend requests to such actions:
- \`Authorization: Bearer \${accessToken}\` — get from \`host.auth.getIMSInfo()\`
- \`x-gw-ims-org-id: \${imsOrg}\` — get from \`host.auth.getIMSInfo()\`

Without both, requests fail with "missing authorization header" or "missing x-gw-ims-org-id header".

\`\`\`javascript
const { accessToken, imsOrg } = await connection.host.auth.getIMSInfo();
const response = await fetch(actionUrl, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': \`Bearer \${accessToken}\`,
    'x-gw-ims-org-id': imsOrg
  },
  body: JSON.stringify({ aemHost, assetId, apiKey, imsOrg })
});
\`\`\`

### Discovery
\`\`\`javascript
const aemHost = await guestConnection.host.discovery.getAemHost();
\`\`\`

### Toast Notifications
\`\`\`javascript
guestConnection.host.toast.display({
  variant: 'positive' | 'negative' | 'info',
  message: 'Your message'
});
\`\`\`

### Modal Dialogs
\`\`\`javascript
// Open modal
guestConnection.host.modal.openDialog({
  title: 'Dialog Title',
  contentUrl: '/#/modal-route',
  type: 'modal',
  size: 'S' | 'M' | 'L',
  payload: { /* data to pass */ }
});

// Get payload in modal
const payload = await guestConnection.host.modal.getPayload();

// Close modal
guestConnection.host.modal.closeDialog();
\`\`\`

### Theme
\`\`\`javascript
const { colorScheme } = await guestConnection.host.theme.getThemeInfo();
\`\`\`

### Navigation
\`\`\`javascript
guestConnection.host.router.navigateToAssetDetails({ assetPath: '/content/dam/...' });
\`\`\`
`
  },
  'aem://docs/best-practices': {
    name: 'AEM Extension Best Practices',
    description: 'Patterns and anti-patterns for CORS, authentication, and error handling in AEM Assets View extensions. FETCH when writing or fixing web actions, auth, or error handling.',
    mimeType: 'text/markdown',
    content: `# AEM Extension Best Practices

Patterns and anti-patterns for CORS, authentication, and error handling. See also: \`aem://docs/guest-connection\` for host API details, \`aem://api/assets-author\` for AEM authoring APIs, \`aem://api/assets-delivery\` for Dynamic Media / delivery URLs and transforms.

## CORS

- For **AEM Author APIs**, do not call AEM directly from the browser; use Adobe I/O Actions (web actions) to avoid CORS/auth issues.
- **Exception:** Many Dynamic Media delivery endpoints (\`aem://api/assets-delivery\`) can be called directly from the browser for public delivery scenarios.
- Default pattern for privileged/protected operations: Frontend → fetch(actionUrl) with auth params → I/O Action → AEM API. See \`aem://docs/guest-connection\` for passing tokens and \`getAemHost()\`.

## Authentication

- Use \`guestConnection.host.auth.getIMSInfo()\` for \`accessToken\` and \`imsOrg\`.
- Pass bearer tokens and \`imsOrg\` via I/O Action **params** (or headers from frontend); do not expose tokens from browser to AEM directly — the **web action** should call AEM with the token.
- Use \`require-adobe-auth: true\` in \`ext.config.yaml\` for actions that call AEM APIs needing Adobe auth. Frontend must then send \`Authorization: Bearer \${accessToken}\` and \`x-gw-ims-org-id: \${imsOrg}\` on every request to that action.
- Get \`apiKey\` via \`host.auth.getApiKey()\` and pass to the web action for the \`X-Api-Key\` header when calling AEM.

## Error Handling

- Wrap \`fetch\` / API calls in **try/catch** in both frontend and web actions.
- In I/O Actions, use \`errorResponse(statusCode, message)\` (from project utils) for consistent error responses.
- Surface user-facing errors in modals/panels or toasts (e.g. \`host.toast.display({ variant: 'negative', message })\`), not silent failures.
- Handle **missing or invalid auth** explicitly: check for \`accessToken\` / \`apiKey\` before calling AEM; return a clear error (e.g. 401) instead of failing with a generic message.
`
  }
};

// ============================================================================
// Tool Definitions
// ============================================================================

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'init_extension',
        description: 'Initialize a new AEM Assets View extension project with boilerplate structure. First step in the extension workflow. Returns: projectPath, files list, structure info, and a nextStep hint. The result includes a "Next Step" section—apply customization using the AEM extension Agent Skill (bundled in the project at skills/aem-assets-extension/SKILL.md), then call build_extension. Workflow: init_extension → customize via skill → build_extension → (analyze_extension if debugging). When deriving extensionType and extensionName from user intent, use aem://docs/init-decision-criteria. When customizing web actions that call AEM APIs, fetch aem://api/assets-author and aem://docs/best-practices. For Dynamic Media, delivery URLs, image presets, or renditions, also fetch aem://api/assets-delivery.',
        inputSchema: {
          type: 'object',
          properties: {
            extensionType: {
              type: 'string',
              enum: ['browse', 'details'],
              description: 'Extension type. Use "browse" for action bar/filter extensions, "details" for side panel extensions.'
            },
            extensionName: {
              type: 'string',
              description: 'Name in kebab-case (e.g., "show-metadata", "bulk-export")'
            },
            outputDirectory: {
              type: 'string',
              description: 'Directory to create project in. Defaults to current directory.'
            }
          },
          required: ['extensionType', 'extensionName']
        }
      },
      {
        name: 'analyze_extension',
        description: 'Analyze an extension project to understand its structure, identify issues, and provide debugging context. Use when something is not working as expected. Returns: project structure, API calls, potential issues, suggested fixes, and a nextStep hint. The result includes a "Next Step" section—typically recommends applying fixes using the AEM assets extension skill, or build_extension to retest after changes. Workflow position: call after build_extension when debugging, or when the user reports an issue. **Resources**: Fetch aem://api/assets-author when diagnosing AEM authoring API issues (metadata, assets, 404s, etc.). Fetch aem://api/assets-delivery for delivery URLs, transforms, video manifests, or image presets. Fetch aem://docs/best-practices when suggesting fixes for CORS, auth, or error handling.',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Path to extension project'
            },
            issue: {
              type: 'string',
              description: 'Optional. Specific issue to investigate (e.g., "modal shows wrong data")'
            }
          },
          required: ['projectPath']
        }
      },
      {
        name: 'build_extension',
        description: 'Build an AEM extension (npm install + aio app build). Use this tool—do not default to npm commands. Returns build output and instructions for running aio app dev in terminal. The Adobe I/O CLI (aio) is required. After build succeeds, run aio app dev in terminal to start the dev server. If issues occur, call analyze_extension. Prefer this tool over running npm install or aio app build manually.',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Path to extension project'
            },
            skipInstall: {
              type: 'boolean',
              description: 'Skip npm install if dependencies already installed. Default: false'
            },
            forceBuild: {
              type: 'boolean',
              description: 'Force rebuild with --force-build flag. Default: false'
            }
          },
          required: ['projectPath']
        }
      }
    ]
  };
});

// ============================================================================
// Resource Handlers
// ============================================================================

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: Object.entries(RESOURCES).map(([uri, resource]) => ({
      uri,
      name: resource.name,
      description: resource.description,
      mimeType: resource.mimeType
    }))
  };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;
  const resource = RESOURCES[uri as keyof typeof RESOURCES];
  
  if (!resource) {
    throw new Error(`Resource not found: ${uri}`);
  }
  
  return {
    contents: [{
      uri,
      mimeType: resource.mimeType,
      text: resource.content
    }]
  };
});

// ============================================================================
// Tool Handlers
// ============================================================================

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case 'init_extension':
      return handleInitExtension(args as {
        extensionType: 'browse' | 'details';
        extensionName: string;
        outputDirectory?: string;
      });

    case 'analyze_extension':
      return handleAnalyzeExtension(args as {
        projectPath: string;
        issue?: string;
      });

    case 'build_extension':
      return handleBuildExtension(args as {
        projectPath: string;
        skipInstall?: boolean;
        forceBuild?: boolean;
      });

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
});

// ============================================================================
// Tool Implementations
// ============================================================================

function isDirectoryEmpty(dirPath: string): boolean {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
    return false;
  }
  const entries = fs.readdirSync(dirPath);
  return entries.length === 0;
}

async function handleInitExtension(args: {
  extensionType: 'browse' | 'details';
  extensionName: string;
  outputDirectory?: string;
}) {
  const { extensionType, extensionName, outputDirectory = '.' } = args;

  if (!extensionType || !extensionName) {
    throw new Error('extensionType and extensionName are required');
  }

  const targetDir = path.resolve(outputDirectory);
  const useCurrentDir = isDirectoryEmpty(targetDir);

  const result = initExtension({
    extensionType,
    extensionName,
    outputDirectory,
    projectPathOverride: useCurrentDir ? targetDir : undefined
  });

  // Bundle Agent Skill into generated project
  const skillPath = path.join(__dirname, '..', 'skills', 'aem-assets-extension', 'SKILL.md');
  if (fs.existsSync(skillPath)) {
    result.files['skills/aem-assets-extension/SKILL.md'] =
      fs.readFileSync(skillPath, 'utf-8');
  }

  if (!result.success) {
    return {
      content: [{
        type: 'text',
        text: `❌ **Failed to initialize extension**\n\nError: ${result.error}`
      }]
    };
  }

  // Write files to disk
  const writtenFiles: string[] = [];
  const writeErrors: string[] = [];

  for (const [filePath, content] of Object.entries(result.files)) {
    const fullPath = path.join(result.projectPath, filePath);
    const dirPath = path.dirname(fullPath);

    try {
      // Create directory if it doesn't exist
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
      
      // Write the file
      fs.writeFileSync(fullPath, content, 'utf-8');

      // Post-deploy hook must be executable for Adobe I/O CLI
      if (filePath === 'hooks/post-deploy.js') {
        fs.chmodSync(fullPath, 0o755);
      }

      writtenFiles.push(filePath);
    } catch (error) {
      writeErrors.push(`${filePath}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Check for write errors
  if (writeErrors.length > 0) {
    return {
      content: [{
        type: 'text',
        text: `⚠️ **Extension Initialized with Errors**

## Project Path
\`${result.projectPath}\`

## Files Written Successfully (${writtenFiles.length})
${writtenFiles.map(f => `- ✅ \`${f}\``).join('\n')}

## Files Failed to Write (${writeErrors.length})
${writeErrors.map(e => `- ❌ ${e}`).join('\n')}

## Next Step
Fix the write errors and try again, or manually create the failed files.
`
      }]
    };
  }

  // Format file list
  const filesList = writtenFiles.map(f => `- \`${f}\``).join('\n');

  return {
    content: [{
      type: 'text',
      text: `✅ **Extension Initialized and Saved Successfully**

## Project Details
- **Path**: \`${result.projectPath}\`
- **Type**: ${extensionType} extension
- **Extension Directory**: \`${result.structure.extensionDir}\`

## Files Written to Disk (${writtenFiles.length} files)
${filesList}

## Next Step
${result.nextStep}

---

## Quick Reference
- **Customize**: Apply changes using the AEM assets extension skill (\`skills/aem-assets-extension/SKILL.md\`)
- **Analyze**: \`analyze_extension({ projectPath: "${result.projectPath}" })\`
- **Build**: \`build_extension({ projectPath: "${result.projectPath}" })\`
`
    }]
  };
}

async function handleAnalyzeExtension(args: {
  projectPath: string;
  issue?: string;
}) {
  const { projectPath, issue } = args;

  if (!projectPath) {
    throw new Error('projectPath is required');
  }

  const result = await analyzeExtension({ projectPath, issue });
  const summary = getProjectSummary(result);

  // Add file contents section if relevant
  let fileContentsSection = '';
  if (Object.keys(result.fileContents).length > 0) {
    fileContentsSection = '\n## Key File Contents\n\n';
    for (const [filePath, content] of Object.entries(result.fileContents)) {
      // Truncate long files
      const truncatedContent = content.length > 2000 
        ? content.substring(0, 2000) + '\n... (truncated)'
        : content;
      fileContentsSection += `### ${filePath}\n\`\`\`${getFileLanguage(filePath)}\n${truncatedContent}\n\`\`\`\n\n`;
    }
  }

  return {
    content: [{
      type: 'text',
      text: `${result.success ? '✅' : '❌'} **Project Analysis**

${summary}
${fileContentsSection}

## Quick Reference
- **Fix issues**: Apply fixes using the AEM assets extension skill (\`skills/aem-assets-extension/SKILL.md\`)
- **Build project**: \`build_extension({ projectPath: "${projectPath}" })\`
`
    }]
  };
}

function validateExtensionDirectory(projectPath: string): boolean {
  const appConfigPath = path.join(projectPath, 'app.config.yaml');
  const appConfigYmlPath = path.join(projectPath, 'app.config.yml');
  return fs.existsSync(appConfigPath) || fs.existsSync(appConfigYmlPath);
}

function runNpmInstall(cwd: string): Promise<{ success: boolean; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('npm', ['install'], {
      cwd,
      env: { ...process.env, CI: 'true' },
      shell: process.platform === 'win32',
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (d) => { stdout += d.toString(); });
    child.stderr?.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => {
      resolve({ success: code === 0, stdout: stdout.trim(), stderr: stderr.trim() });
    });
    child.on('error', (err) => {
      resolve({ success: false, stdout: '', stderr: err.message });
    });
  });
}

async function handleBuildExtension(args: {
  projectPath: string;
  skipInstall?: boolean;
  forceBuild?: boolean;
}) {
  const { projectPath, skipInstall = false, forceBuild = false } = args;

  if (!projectPath) {
    throw new Error('projectPath is required');
  }

  // Verify project exists
  if (!fs.existsSync(projectPath)) {
    return {
      content: [{
        type: 'text',
        text: `❌ **Project Not Found**

The project directory does not exist: \`${projectPath}\`

**Next Steps**:
1. Verify the path is correct
2. Create a new project: \`init_extension({ extensionType: "browse", extensionName: "my-extension" })\`
`
      }]
    };
  }

  // Validate it's an AEM extension
  if (!validateExtensionDirectory(projectPath)) {
    return {
      content: [{
        type: 'text',
        text: `❌ **Invalid Extension Directory**

\`${projectPath}\` does not appear to be a valid AEM Assets View extension. Ensure \`app.config.yaml\` exists.

**Next Steps**:
1. Verify the path points to an extension created by \`init_extension\`
2. Create a new project: \`init_extension({ extensionType: "browse", extensionName: "my-extension" })\`
`
      }]
    };
  }

  // Check if aio CLI is installed
  const isAioInstalled = await AioExecutor.checkAioInstalled();
  if (!isAioInstalled) {
    return {
      content: [{
        type: 'text',
        text: `❌ **Adobe I/O CLI Not Installed**

The \`aio\` command is not available. Install it first:

\`\`\`bash
npm install -g @adobe/aio-cli
\`\`\`

Then run \`build_extension\` again with projectPath: \`${projectPath}\`
`
      }]
    };
  }

  // Run npm install (if not skipped)
  let installOutput = '';
  if (!skipInstall) {
    const installResult = await runNpmInstall(projectPath);
    if (!installResult.success) {
      return {
        content: [{
          type: 'text',
          text: `❌ **npm install Failed**

\`\`\`
${installResult.stderr || installResult.stdout || 'Unknown error'}
\`\`\`

**Next Step**: Call \`analyze_extension({ projectPath: "${projectPath}", issue: "npm install failed" })\`
`
        }]
      };
    }
    installOutput = installResult.stdout;
  }

  // Run aio app build
  const buildArgs = ['app', 'build'];
  if (forceBuild) {
    buildArgs.push('--force-build');
  }
  const buildResult = await AioExecutor.executeCommand(buildArgs, {
    cwd: projectPath,
    timeout: 300000, // 5 minutes
  });

  if (!buildResult.success) {
    const friendlyError = AioExecutor.formatError(buildResult);
    return {
      content: [{
        type: 'text',
        text: `❌ **Build Failed**

${friendlyError}

**Build output**:
\`\`\`
${buildResult.stderr || buildResult.stdout}
\`\`\`

**Next Step**: Call \`analyze_extension({ projectPath: "${projectPath}", issue: "build failed" })\`
`
      }]
    };
  }

  // Build succeeded - return instructions for aio app dev (long-running)
  return {
    content: [{
      type: 'text',
      text: `✅ **Build Successful**

## Project
\`${projectPath}\`

## What Was Done
${!skipInstall ? '- **npm install** — Dependencies installed\n' : ''}- **aio app build** — Extension built successfully

## Next Step: Start Development Server

\`aio app dev\` is long-running. Run it in your terminal:

\`\`\`bash
cd ${projectPath}
aio app dev
\`\`\`

- The extension will be available at the local URL shown in the terminal
- Open AEM Assets View and your extension should appear
- Code changes will hot-reload automatically

**Next Step**: Call \`analyze_extension({ projectPath: "${projectPath}" })\` if you encounter issues.

## Quick Reference
- **Make changes**: Apply using the AEM assets extension skill (\`skills/aem-assets-extension/SKILL.md\`)
- **Debug**: \`analyze_extension({ projectPath: "${projectPath}" })\`
`
    }]
  };
}

// ============================================================================
// Utilities
// ============================================================================

function getFileLanguage(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'js':
    case 'jsx':
      return 'javascript';
    case 'ts':
    case 'tsx':
      return 'typescript';
    case 'json':
      return 'json';
    case 'yaml':
    case 'yml':
      return 'yaml';
    case 'html':
      return 'html';
    case 'css':
      return 'css';
    case 'md':
      return 'markdown';
    default:
      return 'text';
  }
}

// ============================================================================
// Main Entry Point
// ============================================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('AEM Assets View Extension Generator MCP server v2.0 running on stdio');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
