# AEM Assets View Extension — Agent Guidelines

Instructions for AI agents when working in this AEM Assets View extension project.

## MCP Workflow

- Use the **AEM Assets View Extension Generator** MCP tools for extension development.
- **Follow the `nextStep` hint** returned in tool results to continue the workflow.
- Recommended flow: `init_extension` → customize via Agent Skill (`skills/aem-assets-extension/SKILL.md`) → `build_extension` → `analyze_extension` (if debugging).

## Building & Running

- **Use the `build_extension` MCP tool** to build and run this extension.
- **Do not use `npm run dev` or `npm run build` directly.** The Adobe I/O CLI is required for correct integration.
- `aio app dev` — Local development (actions run in simulator).
- `aio app run` — Deploy actions to Adobe I/O Runtime and test with live endpoints.
- `aio app deploy` — Full deployment.

## Project Structure

- `src/aem-assets-*-1/web-src/` — React front-end (Spectrum UI, UIX Guest).
- `src/aem-assets-*-1/actions/` — Adobe I/O Runtime actions.
- `app.config.yaml`, `ext.config.yaml` — Extension configuration.
