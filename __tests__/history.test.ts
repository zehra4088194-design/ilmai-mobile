import { groupMessages } from '@/utils/history';
import type { MessageRow } from '@/types/api';

const row = (id: string, role: MessageRow['role'], meta: MessageRow['meta'] = null): MessageRow => ({ id, role, content: id, model: null, attachments: null, prompt_tokens: null, completion_tokens: null, cost_usd: null, meta, created_at: '' });

describe('groupMessages', () => {
  it('groups compare answers under their user message by meta.turn', () => {
    const g = groupMessages([row('u1', 'user'), row('a1', 'assistant', { turn: 'u1' }), row('a2', 'assistant', { turn: 'u1' }), row('u2', 'user'), row('a3', 'assistant', { turn: 'u2' })]);
    expect(g.map((x) => x.answers.map((a) => a.id))).toEqual([['a1', 'a2'], ['a3']]);
  });
  it('falls back to the latest user message when turn is missing', () => {
    expect(groupMessages([row('u1', 'user'), row('a1', 'assistant')])[0].answers).toHaveLength(1);
  });
  it('keeps generated quiz messages as their own history item', () => {
    const quiz = row('quiz-message', 'assistant', { kind: 'quiz', quiz_id: 'quiz-123' });
    const groups = groupMessages([quiz]);
    expect(groups).toHaveLength(1);
    expect(groups[0].quiz).toBe(quiz);
    expect(groups[0].answers).toEqual([]);
  });

});
