export interface ImageType {
    mime: 'image/webp' | 'image/jpeg';
}

/** Reconoce la imagen por sus primeros bytes; no se confía en el nombre ni en el Content-Type que manda el cliente. */
export function detectImageType(data: Buffer): ImageType | null {
    if (data.length > 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
        return { mime: 'image/webp' };
    }
    if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
        return { mime: 'image/jpeg' };
    }
    return null;
}
