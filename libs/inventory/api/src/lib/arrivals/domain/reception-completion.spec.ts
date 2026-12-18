import { checkCompletion } from './reception-completion';

const open = (id: string) => ({ id, status: 'in_progress' as const });

describe('checkCompletion', () => {
    it('acepta recepciones que existen y siguen abiertas', () => {
        expect(checkCompletion(['a', 'b'], [open('a'), open('b')])).toBeNull();
    });

    it('rechaza si no se indicó ninguna', () => {
        expect(checkCompletion([], [])).toBe('no_receptions_selected');
    });

    it('rechaza si alguna no existe', () => {
        expect(checkCompletion(['a', 'b'], [open('a')])).toBe('reception_not_found');
    });

    it('rechaza si alguna ya estaba cerrada', () => {
        expect(checkCompletion(['a', 'b'], [open('a'), { id: 'b', status: 'completed' }])).toBe('reception_already_completed');
    });

    it('«no existe» gana sobre «ya cerrada»', () => {
        expect(checkCompletion(['a', 'b'], [{ id: 'a', status: 'completed' }])).toBe('reception_not_found');
    });
});
