/** Todo el texto de la pantalla «Cambio de box», en un solo lugar. */
export const BOX_COPY = {
  title: 'Cambio de box',
  subtitle: 'Mueve un vehículo a otro box de su misma ubicación.',

  scanButton: 'Escanear VIN',
  scanHelp: 'Apunta al código del parabrisas o de la puerta',
  typeLabel: 'O escribe el VIN (basta con los últimos 6 caracteres)',
  typePlaceholder: 'Ej. 000004',
  searchButton: 'Buscar',
  searching: 'Buscando…',
  tooShort: 'Escribe al menos 6 caracteres del VIN.',
  notFound: 'No encontramos ese vehículo en el inventario. Si acaba de llegar, primero hay que terminar su ingreso.',
  searchFailed: 'No se pudo buscar. Revisa tu conexión e inténtalo de nuevo.',
  pickOne: (n: number) => `Hay ${n} vehículos con ese código: elige el que buscas.`,

  currentBox: 'Box actual',
  location: 'Ubicación',
  noBox: 'Sin box',
  changeVehicle: 'Buscar otro vehículo',

  destination: 'Mover a',
  current: 'Actual',
  noLocation: 'Este vehículo todavía no tiene una ubicación en Gestyx, así que no se le puede asignar un box.',
  noBoxesInLocation: 'Esta ubicación no tiene boxes activos. Créalos en «Bodegas y ubicaciones».',
  boxesFailed: 'No se pudieron cargar los boxes de la ubicación.',
  loadingBoxes: 'Cargando boxes…',
  retry: 'Reintentar',

  move: (name: string) => `Mover a ${name}`,
  moveToNone: 'Quitar el box',
  pickDestination: 'Elige el box de destino',
  saving: 'Moviendo…',
  moved: (vin: string, from: string, to: string) => `${vin} pasó de ${from} a ${to}.`,
  another: 'Mover otro vehículo',
  seeVehicle: 'Ver historial',
} as const;
