import { detectImageType } from './image-type';

describe('detectImageType', () => {
    it('reconoce webp y jpeg por su contenido', () => {
        expect(detectImageType(Buffer.from('RIFF0000WEBPVP8 '))?.mime).toBe('image/webp');
        expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    });

    it('rechaza lo demás aunque se haga pasar por imagen', () => {
        expect(detectImageType(Buffer.from('<svg onload=alert(1)></svg>'))).toBeNull();
    });
});
