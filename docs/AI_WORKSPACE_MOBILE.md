# Native AI Workspace (mobile)

Native client for the backend's persistent per-conversation E2B workspace (`ilmai.online` → `src/app/api/workspaces/**`, `docs/AI_WORKSPACE.md`). It uses the same sandbox, files, checkpoints and agent as the website; there is no mobile-only backend.

## Entry and access
- Chat header → terminal icon → `/workspace/[conversationId]`. Needs an existing conversation (no orphan workspaces).
- Visibility follows `GET /api/features` key `ai_workspace`: `active` opens, `locked_plan` → plans, `coming_soon` → message, absent → no entry. The backend flag is OFF by default; the app never enables it.

## Code map
`src/types/workspace.ts` types · `src/utils/ndjson.ts` NDJSON parser · `src/services/api/index.ts` `workspaceApi` (all calls, Bearer via `ApiClient`) · `src/features/workspace/`: `sessions.ts` (WorkspaceSession / AgentSession / TerminalSession / EditorSession), `workspaceLogic.ts` (pure reducers), `WorkspaceScreen.tsx` + `AiTab/TerminalTab/FilesTab/EditorTab/PreviewTab`.

## Behaviour
- Open = read-only `GET by-conversation`; `POST` (idempotent) only for paused/expired (auto) or a user tap (none/error/deleted). One in-flight POST is shared. Polls `GET /workspaces/:id` while creating/resuming/restoring.
- Tabs stay mounted; closing the screen never deletes/stops the sandbox. Manual checkpoint + last-checkpoint time + usage sheet.
- Agent: `POST /agent {prompt, model, requestId}` NDJSON; default model `auto`, one model per request; transcript restored from conversation messages with `meta.kind = 'workspace_agent'` (filtered out of the normal chat timeline). Tool calls are not persisted by the backend, so restored turns show prompt + final answer.
- Terminal: streamed runner, not a PTY (each command is a fresh shell; working-folder field). stdout/stderr/exit code, background, stdin, Ctrl+C, kill, cancel.
- Files/Editor/Preview as described in the task; save uses the backend `version` check (409 → reload/overwrite). Preview URL appears only after the backend confirms the port is listening; WebView (https only) with external-browser fallback.

## Not verified
Live E2B behaviour and on-device UX were not tested (no production credentials/device). Backend notes: preview URL is an unsigned capability URL; the web chat timeline does not filter `workspace_agent` rows (mobile does).
