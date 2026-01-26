---
plan: 001
type: execute
wave: 1
depends_on: []
files_modified:
  - .devcontainer/devcontainer.json
autonomous: true

must_haves:
  truths:
    - "VS Code detects and offers to reopen in container"
    - "Container has all tools needed for development (Bun, pnpm, wrangler)"
    - "Port forwarding works for Vite (5173) and Wrangler (8787)"
  artifacts:
    - path: ".devcontainer/devcontainer.json"
      provides: "Dev container configuration"
      min_lines: 20
  key_links: []
---

<objective>
Create a devcontainer configuration for the StorageOrganizer project.

Purpose: Enable consistent development environment across machines using VS Code Dev Containers.
Output: A `.devcontainer/devcontainer.json` that configures Bun, pnpm, Wrangler CLI, and appropriate VS Code extensions.
</objective>

<context>
Project stack:
- Runtime: Bun (for backend via Wrangler)
- Package manager: pnpm
- Backend: Hono on Cloudflare Workers (wrangler dev)
- Frontend: Vue 3 + Vite (vite --host)
- Database: D1 (SQLite via Drizzle)
- Storage: R2, KV
- Language: TypeScript throughout

Key ports:
- 5173: Vite dev server
- 8787: Wrangler dev server
</context>

<tasks>

<task type="auto">
  <name>Task 1: Create devcontainer.json</name>
  <files>.devcontainer/devcontainer.json</files>
  <action>
Create `.devcontainer/devcontainer.json` with:

1. Base image: Use `mcr.microsoft.com/devcontainers/typescript-node:22` (Node 22 LTS base)

2. Features to install:
   - Bun: `ghcr.io/devcontainers/features/bun:1`
   - pnpm via corepack (postCreateCommand)

3. VS Code extensions:
   - Vue.volar (Vue language support)
   - dbaeumer.vscode-eslint
   - esbenp.prettier-vscode
   - bradlc.vscode-tailwindcss (Vuetify uses similar utility patterns)
   - PKief.material-icon-theme
   - ZixuanChen.vitest-explorer (for future testing)

4. Port forwarding:
   - 5173 (Vite)
   - 8787 (Wrangler)

5. postCreateCommand: `corepack enable && pnpm install`

6. customizations.vscode.settings:
   - Set editor.formatOnSave: true
   - Set editor.defaultFormatter for typescript/vue files

Do NOT include:
- Docker Compose (not needed for this simple setup)
- Dockerfile (use features instead)
- Database containers (using Cloudflare D1 local emulation via wrangler)
  </action>
  <verify>
    - File exists at `.devcontainer/devcontainer.json`
    - JSON is valid: `cat .devcontainer/devcontainer.json | jq .`
    - Contains required keys: image, features, customizations, forwardPorts, postCreateCommand
  </verify>
  <done>
    - devcontainer.json created with Bun feature, pnpm setup, Vue/TS extensions, and port forwarding for 5173/8787
  </done>
</task>

</tasks>

<verification>
- [ ] `.devcontainer/devcontainer.json` exists and is valid JSON
- [ ] Configuration includes Bun feature
- [ ] Configuration includes pnpm setup via postCreateCommand
- [ ] Ports 5173 and 8787 are forwarded
- [ ] Vue and TypeScript extensions are included
</verification>

<success_criteria>
A complete devcontainer.json that will allow opening the project in a containerized VS Code environment with all necessary tooling pre-configured.
</success_criteria>

<output>
After completion, report that devcontainer is ready for use.
</output>
