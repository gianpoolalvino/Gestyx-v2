import { checkRequestTypeTerms } from './request-type-terms';

const terms = (dueDays: number, firstAlertDays: number, finalAlertDays: number) => ({ dueDays, firstAlertDays, finalAlertDays });

describe('checkRequestTypeTerms', () => {
    it('acepta los plazos que ya se usan hoy', () => {
        // entrega, exhibición, marketing, canje (los de la base anterior)
        for (const t of [terms(5, 3, 4), terms(3, 1, 2), terms(2, 1, 1), terms(5, 2, 4)]) {
            expect(checkRequestTypeTerms(t)).toBeNull();
        }
    });
    it('los avisos pueden ser 0 y coincidir entre sí o con el plazo', () => {
        expect(checkRequestTypeTerms(terms(1, 0, 0))).toBeNull();
        expect(checkRequestTypeTerms(terms(3, 3, 3))).toBeNull();
    });
    it('el plazo va de 1 a 365', () => {
        expect(checkRequestTypeTerms(terms(0, 0, 0))).toMatch(/entre 1 y 365/);
        expect(checkRequestTypeTerms(terms(366, 1, 2))).toMatch(/entre 1 y 365/);
        expect(checkRequestTypeTerms(terms(365, 1, 2))).toBeNull();
    });
    it('el primer aviso no puede ir después del final, ni el final después del plazo', () => {
        expect(checkRequestTypeTerms(terms(5, 4, 3))).toMatch(/primer aviso/);
        expect(checkRequestTypeTerms(terms(3, 1, 4))).toMatch(/aviso final/);
    });
    it('no admite negativos ni decimales', () => {
        expect(checkRequestTypeTerms(terms(5, -1, 2))).toMatch(/negativos/);
        expect(checkRequestTypeTerms(terms(5, 1.5, 2))).toMatch(/enteros/);
        expect(checkRequestTypeTerms(terms(Number.NaN, 1, 2))).toMatch(/enteros/);
    });
});
