import type { MessageRow } from '@/types/api';

/** One user message + every model's answer to it (web: components/chat/types.ts#groupMessages). */
export type Group = { key: string; user?: MessageRow; answers: MessageRow[]; quiz?: MessageRow };

/** The backend stamps `meta.kind = 'workspace_agent'` on AI Workspace prompts and answers; they live in the same conversation but belong to the Workspace screen. */
export const WORKSPACE_KIND = 'workspace_agent';

export function groupMessages(rows: MessageRow[]): Group[] {
  const out: Group[] = [];
  const byTurn = new Map<string, Group>();
  for (const m of rows) {
    if (m.meta?.kind === WORKSPACE_KIND) continue; // never show workspace agent messages in the normal chat timeline
    if (m.role === 'user') {
      const g: Group = { key: m.id, user: m, answers: [] };
      out.push(g);
      byTurn.set(m.id, g);
    } else if (m.meta?.kind === 'quiz') {
      out.push({ key: m.id, answers: [], quiz: m });
    } else {
      const turn = m.meta?.turn;
      const g = (turn && byTurn.get(turn)) || [...out].reverse().find((x) => x.user);
      if (g) g.answers.push(m); else out.push({ key: m.id, answers: [m] });
    }
  }
  return out;
}
