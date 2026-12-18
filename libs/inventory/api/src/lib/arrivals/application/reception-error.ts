import { CompletionRejection } from '../domain/reception-completion';
import { ReceptionRejection } from '../domain/reception-rules';

/** Por qué no se pudo registrar la recepción: un rechazo de las reglas, o algo que no existe o ya existe. */
export type ReceptionErrorCode =
    | ReceptionRejection
    | CompletionRejection
    | 'arrival_not_found'
    | 'location_not_found'
    | 'box_not_found'
    /** El checklist trae claves que no existen o valores fuera de rango. */
    | 'invalid_checklist'
    /** Se pidió corregir una recepción sin indicar nada que corregir. */
    | 'nothing_to_update'
    /** Los VIN que dice la guía no son exactamente los de la tanda que se cierra. */
    | 'guide_vins_mismatch'
    /** Ya hay un vehículo con ese VIN (no debería pasar si todo entra por el buzón, pero se comprueba). */
    | 'vehicle_already_exists'
    /** La base de datos rechazó la recepción por duplicada (la última defensa: un UNIQUE). */
    | 'duplicate_reception';

/** El mensaje para la persona y el código HTTP los decide quien llama (la API). */
export class ReceptionError extends Error {
    constructor(readonly code: ReceptionErrorCode) {
        super(code);
        this.name = 'ReceptionError';
    }
}
