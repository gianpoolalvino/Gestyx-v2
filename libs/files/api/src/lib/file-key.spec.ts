import { buildFileKey } from './file-key';

const base = { prefix: 'gestyx', folder: ['ingresosvin', 'TEST0000000000001'], id: 'abc', at: new Date('2026-12-31T15:04:05.123Z'), timeZone: 'America/Bogota', suffix: 1, extension: 'webp' as const };

describe('buildFileKey', () => {
    it('arma la ruta con la hora local', () => {
        expect(buildFileKey(base)).toBe('gestyx/ingresosvin/TEST0000000000001/abc-20261231-100405-1.webp');
    });

    it('no deja que las carpetas ni el prefijo se salgan de su sitio', () => {
        expect(buildFileKey({ ...base, prefix: '../gestyx/', folder: ['guiasvin', '../T001-45'], suffix: undefined, extension: 'pdf' })).toBe('gestyx/guiasvin/T001-45/abc-20261231-100405.pdf');
        expect(() => buildFileKey({ ...base, folder: ['ingresosvin', '../'] })).toThrow();
    });
});
