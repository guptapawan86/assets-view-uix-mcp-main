---
name: aem-assets-extension
description: Guides customization of AEM Assets View extensions. Use when modifying browse or details extensions, adding action bars, side panels, modals, or web actions. References aem://api/assets-author, aem://docs/extension-points, aem://docs/guest-connection, aem://docs/best-practices. After init_extension or customization changes, always call build_extension before testing.
---

# AEM Assets Extension

## MCP Tool Workflow (Required)

**After init_extension or after applying customization changes:**

1. Call `build_extension` with the project path — do NOT run `npm run dev` or `npm install` manually.
2. `build_extension` runs `npm install` and `aio app build` for you.
3. For the dev server, follow the instructions returned by `build_extension` (run `aio app dev` in terminal as it instructs).

**Never:**
- Run `npm run dev` without first calling `build_extension`
- Run `npm install` manually — `build_extension` does it
- Suggest "npm run dev" in "How to run" — say "Call build_extension" instead

**Tool precedence:** Prefer `build_extension` over npm commands for build/setup.

## Common Mistakes

| Error | Cause | Fix |
|-------|-------|-----|
| `Failed to resolve 'react/jsx-dev-runtime'` | npm install not run | Call `build_extension` |
| Build fails, missing node_modules | Dependencies not installed | Call `build_extension` |
| AEM API auth fails, invalid API key | Hardcoded `X-Api-Key` | Use `host.auth.getApiKey()` and pass to web action |
| `missing authorization header` | Action has `require-adobe-auth: true` but Bearer not sent | Send `Authorization: \`Bearer ${accessToken}\`` in fetch headers; get `accessToken` from `host.auth.getIMSInfo()` |
| `missing x-gw-ims-org-id header` | Action has `require-adobe-auth: true` but header not sent | Pass `imsOrg` from frontend in fetch headers; web action uses it for AEM API call |

## How to Run (Output Template)

When generating a plan or summary, the "How to run" section must say:

1. **Build**: Call `build_extension` with projectPath (the extension folder).
2. **Dev server**: After build_extension succeeds, run `aio app dev` in terminal.
3. **Deploy**: Use `aio app deploy` when ready.

Do NOT say "npm run dev" as the first step — use `build_extension`.

---

## AEM Code Patterns

### Web Actions (CORS-free AEM API calls)

Never call AEM APIs directly from the browser (CORS). Create server-side web actions.

**Before writing or editing web action code**, fetch `aem://api/assets-author` to get correct endpoints, paths, and response shapes.

```
src/aem-assets-{browse|details}-1/actions/{actionName}/index.js
```

- Use `getBearerToken` from `params.__ow_headers?.authorization`
- **API key**: Accept `apiKey` from params (frontend passes `guestConnection.host.auth.getApiKey()`). Use in `X-Api-Key` header — never hardcode
- **Authorization Bearer**: When `require-adobe-auth: true`, Adobe I/O Runtime requires `Authorization: Bearer {accessToken}` on the frontend's fetch request. Without it, requests fail with "missing authorization header". Get `accessToken` from `host.auth.getIMSInfo()`.
- **imsOrg / x-gw-ims-org-id**: Adobe I/O Runtime expects the `x-gw-ims-org-id` header on **all** requests to actions with `require-adobe-auth: true`. The frontend must send it. Get `imsOrg` from `host.auth.getIMSInfo()`, include `'x-gw-ims-org-id': imsOrg` in fetch headers. The web action accepts `imsOrg` from params and uses it in the `x-gw-ims-org-id` header when calling AEM APIs.
- Return `errorResponse(statusCode, message)` on failure
- Register in `ext.config.yaml` under `actions`. Use `require-adobe-auth: false` by default; set `require-adobe-auth: true` only when the action must call AEM APIs that need Adobe auth.

### guestConnection (Frontend)

```javascript
import { register, attach } from '@adobe/uix-guest';

const guestConnection = await register({ id: 'extension-id', methods: {...} });
// or for modals: await attach({ id: 'extension-id' })

const { accessToken, imsOrg } = await guestConnection.host.auth.getIMSInfo();  // imsOrg required when require-adobe-auth: true
const apiKey = await guestConnection.host.auth.getApiKey();  // Pass to web action for X-Api-Key header
const aemHost = await guestConnection.host.discovery.getAemHost();
guestConnection.host.modal.openDialog({ title, contentUrl, payload });
guestConnection.host.toast.display({ variant: 'positive'|'negative'|'info', message });
```

### ext.config.yaml

```yaml
actions: actions
web: web-src
runtimeManifest:
  packages:
    aem-assets-{browse|details}-1:
      actions:
        myAction:
          function: actions/myAction/index.js
          web: 'yes'
          runtime: 'nodejs:18'
          annotations:
            require-adobe-auth: false   # default; set true when action must call AEM APIs needing Adobe auth
```

Add new actions under `actions:` with `function`, `web: 'yes'`, and `require-adobe-auth` as needed.

### config.json

`config.json` is **populated by aio commands** — do not edit it manually. The frontend reads action URLs from it.

- **`aio app build`** creates the structure but does not set the domain.
- **`aio app dev`**: Populates config.json with `https://localhost:9080` (or the port shown). Use for local development.
- **`aio app run`** / **`aio app deploy`**: Populate config.json with the cloud domain (e.g. `https://<workspace>.adobeio-static.net`) according to the workspace aio is logged into.

If you see invalid URLs in `config.json` (e.g. `undefined` in the domain), run `aio app dev` (local).

### API Key (Required for AEM API calls)

**Never hardcode** `X-Api-Key` or `aem-assets-frontend-1`. The API key is environment-specific.

**Frontend (SidePanel, Modal) — when calling web actions with `require-adobe-auth: true`:**
```javascript
const { accessToken, imsOrg } = await connection.host.auth.getIMSInfo();
const apiKey = await connection.host.auth.getApiKey();
// In fetch headers, include:
//   Authorization: `Bearer ${accessToken}`
//   'x-gw-ims-org-id': imsOrg
// Pass apiKey and imsOrg in the body for the web action to use
```

**Web action (index.js):**
```javascript
const { aemHost, assetId, apiKey, imsOrg } = params;
// Use apiKey in headers: 'X-Api-Key': apiKey
// Use imsOrg in headers: 'x-gw-ims-org-id': imsOrg when calling AEM APIs
```

---

## Local Development

1. **Build**: Call `build_extension`, then run `aio app dev` in terminal.
2. **Preview**: Open via Experience Cloud preview: `https://experience.adobe.com/?devMode=true#/apps/?localDevUrl=https://localhost:9080` (use the port shown by `aio app dev`).
3. **Certificate**: Accept the self-signed cert warning for `https://localhost` so the extension can load.
4. **Workspace**: Run `aio app use` and choose a workspace. Rebuild after changing workspace.

## MCP Resources (Required for AEM API calls)

**Always fetch `aem://api/assets-author`** before writing or debugging web actions that call AEM APIs (metadata, assets, renditions, relations, etc.). The resource is derived from the [Assets Author OpenAPI spec](https://api.redocly.com/registry/bundle/adobe-developers/AEM-assets-author/stable/openapi.yaml?branch=prod).

| Resource | When to fetch |
|----------|---------------|
| `aem://api/assets-author` | Before any web action that calls AEM APIs. Defines endpoints, paths, auth, and response shapes. |
| `aem://docs/extension-points` | When customizing actionBar, quickActions, headerMenu, detailSidePanel |
| `aem://docs/guest-connection` | When using host.auth, host.modal, host.toast, host.discovery |
| `aem://docs/best-practices` | When implementing or fixing CORS, auth, or error handling in web actions or frontend |

---

## Extension Point Quick Reference

### Browse: required vs optional methods (host registration)

The host validates **required** methods per namespace when an extension loads. Which namespaces are required depends on which host hook loads the extension—not on which methods you call at runtime.

| Namespace | Required methods | Optional methods |
|-----------|------------------|------------------|
| `actionBar` | `getActions`, `getHiddenBuiltInActions`, `overrideBuiltInAction` | — |
| `quickActions` | `getHiddenBuiltInActions`, `overrideBuiltInAction` | — |
| `headerMenu` | *(none)* | `getButtons`, `getHiddenButtonIds`, `overrideButton` |

**actionBar + quickActions are coupled:** An extension loaded for the action bar must implement **all five methods** across both namespaces (three under `actionBar`, two under `quickActions`), even if a given hook only invokes one namespace at runtime. Stub unused methods (e.g. return `[]` / `false`).

**headerMenu is separate:** `headerMenu` can be registered with **zero** required methods. Omit the namespace entirely, or include only the methods you need.

### Details (`aem/assets/details/1`): required vs optional methods (host registration)

| Namespace | Required for registration | Optional methods |
|-----------|---------------------------|------------------|
| `detailSidePanel` | `getPanels` | `getHiddenBuiltInPanels`, `overrideBuiltInPanel` |
| `headerMenu` | *(none)* | `getButtons`, `getHiddenButtonIds`, `overrideButton` |

**detailSidePanel:** Only `getPanels` is required when the extension loads. Add `getHiddenBuiltInPanels` / `overrideBuiltInPanel` only when hiding or replacing built-in rail panels.

**headerMenu is separate:** Same as browse — zero required methods. Omit the namespace or include only the methods you need.

**Side panel content:** Use `host.details.getCurrentResourceInfo()` in panel UI (e.g. generated `SidePanel` component).
