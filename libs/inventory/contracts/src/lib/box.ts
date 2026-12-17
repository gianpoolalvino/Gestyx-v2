// Box: lugar interno dentro de una ubicación (una ubicación tiene varios box). Se crea y se edita en Gestyx;
// no existe en el DMS, por eso la sincronización nunca lo toca.
export interface Box {
    id: string;
    /** Ubicación a la que pertenece. */
    locationId: string;
    /** Nombre del box, único dentro de su ubicación. */
    name: string;
    isActive: boolean;
}
