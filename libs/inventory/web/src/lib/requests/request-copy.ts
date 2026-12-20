/** Textos de la pantalla de solicitudes de vehículos. */
export const REQUEST_COPY = {
  newTitle: 'Nueva solicitud de vehículos',
  newSubtitle: 'Pide uno o varios vehículos para una ubicación. Quien los atiende los irá pasando de paso.',

  typeTitle: '1. ¿Para qué es?',
  typeDays: (days: number) => (days === 1 ? 'Se atiende en 1 día' : `Se atiende en ${days} días`),
  noTypes: 'No hay tipos de solicitud disponibles.',

  destinationTitle: '2. ¿A dónde van?',
  destinationLabel: 'Ubicación de destino',
  destinationPlaceholder: 'Elige una ubicación',
  destinationHint: 'Las ubicaciones están agrupadas por bodega.',
  dateLabel: 'Fecha en que los necesitas',
  dateHint: 'No puede ser anterior a hoy.',
  dateInvalid: 'La fecha no puede ser anterior a hoy.',

  vehiclesTitle: '3. ¿Qué vehículos?',
  vehiclesEmpty: 'Todavía no has agregado vehículos. Busca o escanea el VIN para empezar.',
  vehiclesCount: (n: number) => (n === 1 ? '1 vehículo' : `${n} vehículos`),
  addAnother: 'Agregar otro vehículo',
  remove: 'Quitar',
  removeAria: (vin: string) => `Quitar ${vin} de la solicitud`,
  alreadyAdded: (vin: string) => `${vin} ya está en la lista.`,
  added: (vin: string) => `${vin} agregado.`,
  limitReached: (max: number) => `Llegaste al máximo de ${max} vehículos por solicitud. Si necesitas más, crea otra solicitud.`,
  atDestination: (place: string) => `Ya está en ${place}`,
  atDestinationHelp: 'Quita los vehículos que ya están en la ubicación de destino para poder enviar.',
  noLocation: 'Sin ubicación',

  commentLabel: 'Comentario (opcional)',
  commentPlaceholder: 'Para qué cliente o qué hay que tener en cuenta',

  send: 'Enviar solicitud',
  sending: 'Enviando…',
  missingType: 'Elige para qué es la solicitud.',
  missingDestination: 'Elige la ubicación de destino.',
  missingVehicles: 'Agrega al menos un vehículo.',
  sentTitle: (number: number) => `Solicitud N° ${number} enviada`,
  sentSummary: (type: string, count: number, place: string) => `${type} · ${count === 1 ? '1 vehículo' : `${count} vehículos`} hacia ${place}`,
  sentDue: (date: string) => `Debe atenderse antes del ${date}.`,
  another: 'Crear otra solicitud',

  loading: 'Cargando…',
  loadFailed: 'No se pudieron cargar los datos. Revisa tu conexión e inténtalo de nuevo.',
  retry: 'Reintentar',
};
