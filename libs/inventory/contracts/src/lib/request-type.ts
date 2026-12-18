// Tipo de solicitud de vehículos (entrega, exhibición, taller...). Es un catálogo editable en Gestyx: cada tipo trae
// sus plazos para atender la solicitud y cuándo avisar si se atrasa.
export interface RequestType {
    id: string;
    /** Clave estable para el código (p. ej. `delivery`); no cambia aunque se renombre el tipo. */
    code: string;
    /** Nombre para mostrar (p. ej. «Entrega»). */
    name: string;
    /** Días que se tienen para atender la solicitud. */
    dueDays: number;
    /** A partir de qué día se avisa por primera vez que se está atrasando. */
    firstAlertDays: number;
    /** A partir de qué día se da el aviso final. */
    finalAlertDays: number;
    isActive: boolean;
}
