import type { MessageRow } from '@/types/api';

/** One user message + every model's answer to it (web: components/chat/types.ts#groupMessages). */
export type Group = { key: string; user?: MessageRow; answers: MessageRow[]; quiz?: MessageRow };

export function groupMessages(rows: MessageRow[]): Group[] {
  const out: Group[] = [];
  const byTurn = new Map<string, Group>();
  for (const m of rows) {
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
