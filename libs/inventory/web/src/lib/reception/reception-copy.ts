import { HttpErrorResponse } from '@angular/common/http';

/**
 * Todos los textos de la pantalla de ingreso, juntos para que suenen igual en todo el flujo.
 * Reglas: tuteo, botones que empiezan con un verbo, y los errores dicen qué pasó y qué hacer.
 */
export const COPY = {
  title: 'Ingreso de vehículos',

  modeTitle: '¿Cuántos vehículos vas a ingresar?',
  modeOne: 'Uno',
  modeOneHelp: 'Lo registras y subes su guía.',
  modeMany: 'Varios',
  modeManyHelp: 'Los registras uno por uno y subes la guía al final.',

  scanButton: 'Escanear VIN',
  scanHelp: 'QR o código de barras',
  typeLabel: 'O escribe el VIN',
  typePlaceholder: 'Últimos 6 o VIN completo',
  searchButton: 'Agregar',
  searching: 'Buscando…',
  tooShort: 'Escribe al menos 6 caracteres del VIN.',
  noResults: 'No encontramos ese VIN entre los vehículos por ingresar. Revisa que esté bien escrito o confirma que no lo hayan ingresado ya.',
  reviewBadge: 'VIN con observación',

  scannerTitle: 'Escanear VIN',
  scannerHint: 'Apunta al VIN',
  scannerHelp: 'Parabrisas o marco de la puerta',
  scannerTypeInstead: 'Escribir el VIN',
  cameraBlocked: 'No pudimos abrir la cámara. Permite el acceso en tu navegador o escribe el VIN.',
  cameraInsecure: 'La cámara solo funciona con una conexión segura (https). Escribe el VIN por ahora.',

  detailsTitle: 'Ingreso de',
  vehicleData: 'Datos del vehículo',
  whereTitle: '¿Dónde lo dejas?',
  locationLabel: 'Ubicación',
  locationPlaceholder: 'Elige una ubicación',
  boxLabel: 'Box (opcional)',
  boxPlaceholder: 'Sin box',
  mileageLabel: 'Kilometraje',
  mileageHelp: 'Solo números.',
  notesLabel: 'Observaciones (opcional)',
  notesPlaceholder: 'Ej. rayón leve en la puerta trasera',
  registerButton: 'Registrar ingreso',
  registering: 'Registrando…',
  changeVehicle: 'Cambiar de vehículo',
  noLocations: 'Esta bodega no tiene ubicaciones. Pide que las sincronicen e inténtalo de nuevo.',

  batchCount: (n: number) => (n === 1 ? '1 vehículo registrado' : `${n} vehículos registrados`),
  finishButton: 'Terminar',
  registeredToast: (tail: string) => `Registrado …${tail}. Escanea el siguiente.`,

  guideTitle: 'Guía de remisión',
  guideHelp: 'Es opcional. Si el vehículo llegó con guía, adjunta su foto o PDF y escribe el número.',
  guideFileButton: 'Tomar foto o elegir archivo',
  guideFileChange: 'Cambiar archivo',
  guideNumberLabel: 'Número de guía',
  guideNumberPlaceholder: 'Ej. T001-004582',
  guideFileNote: 'Por ahora el archivo solo se muestra aquí: se guarda el número de guía, no el archivo.',
  guideVehicles: (n: number) => (n === 1 ? 'Vehículo de esta guía' : `Vehículos de esta guía (${n})`),
  closeButton: 'Cerrar registro',
  closing: 'Cerrando…',
  addMore: 'Registrar otro VIN',

  doneTitle: 'Registro cerrado',
  doneText: (n: number) => (n === 1 ? 'El vehículo ya aparece en el inventario.' : `${n} vehículos ya aparecen en el inventario.`),
  newEntry: 'Nuevo ingreso',

  openTitle: (n: number) => (n === 1 ? 'Tienes 1 ingreso sin cerrar' : `Tienes ${n} ingresos sin cerrar`),
  openHelp: 'Ya los registraste, pero falta cerrar el ingreso para que aparezcan en el inventario.',
  openButton: 'Continuar ese ingreso',
  openLater: 'Ahora no',

  lengthWarning: (length: number) =>
    `Este VIN tiene ${length} caracteres y no 17. Puedes registrarlo igual: quedará con esta observación.`,
  warehouseMissing: (code: string) =>
    `Gestyx aún no tiene la bodega ${code}. Pide que sincronicen las bodegas e inténtalo de nuevo.`,

  errors: {
    network: 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
    generic: 'Algo salió mal y no se pudo completar. Inténtalo de nuevo.',
    taken: 'Otra persona ya registró este vehículo. Búscalo de nuevo para continuar.',
    load: 'No se pudieron cargar los datos. Revisa tu conexión e inténtalo de nuevo.',
  },
} as const;

/**
 * El texto de un error de la API. La API ya responde en español y para personas (por ejemplo «Gestyx aún no tiene
 * la bodega…»), así que se muestra tal cual; si no hay conexión o no hay mensaje, uno genérico.
 */
export function receptionErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return COPY.errors.network;
    }
    const message = (error.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }
  return COPY.errors.generic;
}

/** Textos de la lista de ingresos; el registro dentro del panel usa `COPY`. */
export const LIST_COPY = {
  title: 'Ingreso de vehículos',
  subtitle: 'Registra los vehículos que llegan a la bodega y sigue lo que ya se recibió.',
  newEntry: 'Nuevo ingreso',
  newEntryPanel: 'Nuevo ingreso',
  refresh: 'Actualizar',
  updatedAt: (time: string) => `Actualizado ${time}`,
  inProgressChip: (count: number) => (count === 1 ? '1 en registro' : `${count} en registro`),

  cardReceivedToday: 'Ingresos hoy',
  cardReceivedTodayHint: 'Recibidos desde las 00:00',
  cardInProgress: 'En registro',
  cardInProgressHint: 'Registros sin cerrar',
  cardPending: 'Por ingresar',
  cardPendingHint: 'Llegadas del DMS sin recibir',
  cardReview: 'Con observación',
  cardReviewHint: 'VIN que no mide 17 caracteres',

  searchPlaceholder: 'VIN, placa o modelo',
  brandPlaceholder: 'Marca',
  brandsSelected: '{0} marcas',
  warehousePlaceholder: 'Bodega',
  warehousesSelected: '{0} bodegas',
  filtersButton: 'Filtros',
  statusPlaceholder: 'Estado',
  datePlaceholder: 'Rango de fechas',
  today: 'Hoy',
  activeFilters: 'Filtros activos',
  resetAll: 'Restablecer todo',

  colVin: 'VIN',
  colWhen: 'Ingreso · hora',
  colModel: 'Marca y modelo',
  colColor: 'Color',
  colPlace: 'Ubicación',
  colStatus: 'Estado',
  colActions: 'Acciones',
  viewVehicle: 'Ver vehículo',
  copyVin: 'Copiar VIN',
  copied: 'Copiado',

  emptyTitle: 'No hay ingresos con estos filtros',
  emptyHelp: 'Cambia el rango de fechas o restablece los filtros. Si acaba de llegar un vehículo, usa «Nuevo ingreso».',
  pageReport: '{first}–{last} de {totalRecords}',
  limitNotice: (limit: number) => `Hay más de ${limit} ingresos en este rango y solo mostramos los más recientes. Acota las fechas o usa los filtros para ver el resto.`,
  loadError: 'No pudimos cargar los ingresos. Revisa tu conexión e inténtalo de nuevo.',
} as const;

/** Textos de la pantalla completa «Nuevo ingreso vehicular» (por pasos); lo que se repite del flujo usa `COPY`. */
export const ENTRY_COPY = {
  title: 'Nuevo ingreso vehicular',
  back: 'Volver a ingresos',
  backToVehicles: 'Volver a vehículos',
  cancel: 'Cancelar',
  stepOf: (step: number, total: number) => `Paso ${step} de ${total}`,
  steps: ['Vehículos', 'Datos', 'Confirmar'],

  vehiclesTitle: 'Agrega los vehículos que llegaron',
  vehiclesHelp: 'Escanea el QR o escribe el VIN. Después completas los datos de cada uno.',
  queueTitle: (n: number) => `En esta tanda (${n})`,
  queueEmpty: 'Aún no agregaste vehículos.',
  queueEmptyHint: 'Escanea el primero para empezar.',
  needOneVehicle: 'Agrega al menos un vehículo para continuar',
  vehiclesReady: (n: number) => (n === 1 ? '1 vehículo listo para continuar' : `${n} vehículos listos para continuar`),
  added: (tail: string) => `Agregado …${tail}. Escanea el siguiente o continúa.`,
  addedBadge: 'Agregado',
  addButton: 'Agregar',
  removeFromBatch: 'Quitar de la tanda',
  continueButton: (n: number) => (n === 1 ? 'Continuar con 1 vehículo' : `Continuar con ${n} vehículos`),
  continueSaved: 'Ir a confirmar',
  continueEmpty: 'Continuar',

  vehicleCard: 'Vehículo',
  brand: 'Marca',
  model: 'Modelo',
  yearColor: 'Año · color',
  warehouse: 'Bodega asignada',
  placeCard: 'Recepción y ubicación',
  tabChecklist: 'Checklist de ingreso',
  tabPhotos: 'Fotos del vehículo',
  photoCount: (n: number, total: number) => `${n}/${total}`,
  photosHelp: 'Toma o elige una foto por cada lado del vehículo.',
  photosNotSaved: 'Por ahora las fotos solo se ven aquí: todavía no se guardan. Se guardarán cuando esté listo el servicio de archivos.',
  photoEmpty: 'Sin foto',
  photoTake: 'Tomar foto',
  photoChange: 'Cambiar',
  photoRemove: 'Quitar foto',
  tabNotes: 'Observaciones',
  previousTab: 'Anterior',
  nextTab: (name: string) => `Siguiente: ${name}`,
  tabShort: { checklist: 'Checklist', photos: 'Fotos', notes: 'Observaciones' },
  removeThisVehicle: 'Quitar este vehículo',
  hintPickLocation: 'Elige una ubicación para poder guardar este vehículo.',
  hintNoLocations: 'Esta bodega no tiene ubicaciones en Gestyx, así que este vehículo no se puede guardar ahora. Quítalo de la tanda o pide que sincronicen las ubicaciones.',
  hintSkipToConfirm: 'Si no puedes completarlo, ve a confirmar con los que ya guardaste.',
  pendingLeft: (n: number) =>
    n === 1
      ? 'Queda 1 vehículo sin guardar: no se incluirá en este registro. Vuelve a vehículos si quieres completarlo.'
      : `Quedan ${n} vehículos sin guardar: no se incluirán en este registro. Vuelve a vehículos si quieres completarlos.`,
  checklistSummary: (done: number, total: number) => `Opcional · ${done} de ${total} llegaron`,
  allArrived: 'Todo llegó',
  clearAll: 'Limpiar',
  photosSummary: (done: number, total: number) => `Opcional · ${done} de ${total} vistas`,
  uploadMany: 'Subir varias a la vez',
  photoTakeOrUpload: '+ Tomar o subir',
  detailTitle: (n: number) => (n === 1 ? 'Fotos de detalle · 1 foto' : `Fotos de detalle · ${n} fotos`),
  detailHelp: 'Daños, accesorios faltantes o tablero con kilometraje',
  detailAdd: '+ Agregar foto',
  detailRemove: 'Quitar foto de detalle',
  saveOnly: 'Guardar',
  footerChecklist: (pos: number, total: number, n: number, of: number) => `Vehículo ${pos} de ${total} · checklist ${n}/${of}`,
  footerPhotos: (pos: number, total: number, n: number, of: number) => `Vehículo ${pos} de ${total} · ${n} de ${of} fotos`,
  footerNotes: (pos: number, total: number) => `Vehículo ${pos} de ${total}`,
  backVehicles: 'Vehículos',
  checklistYes: 'Sí',
  checklistNo: 'No',
  keysLabel: 'Llaves',
  keysCopies: 'copias',
  keysCopiesInvalid: 'Escribe un número de 0 a 20.',
  otherAccessories: 'Otros accesorios',
  otherAccessoriesPlaceholder: 'Especificar accesorios adicionales…',
  notesHelp: 'Cualquier detalle que quieras dejar anotado de este vehículo.',

  stripSaved: 'Guardado',
  stripCurrent: 'En curso',
  stripPending: 'Pendiente',

  saveNext: (position: number, total: number) => `Guardar y siguiente (${position}/${total})`,
  saveFinish: 'Guardar y terminar',
  saving: 'Guardando…',

  confirmTitle: 'Revisa y cierra el registro',
  confirmHelp: 'Al cerrar, los vehículos aparecen en el inventario.',
  confirmEmpty: 'No hay vehículos guardados para cerrar.',
  guideCardTitle: 'Guía de remisión (opcional)',
  guideCardHelp: 'Una sola guía para todos los vehículos de esta tanda. Adjunta su foto o PDF y escribe el número.',
  guideReading: (percent: number) => `Leyendo la guía… ${percent}%`,
  guideNoVinsRead: 'No se encontró ningún VIN en la foto. Prueba con otra más nítida o agrégalos abajo.',
  guideReadFailed: 'No se pudo leer la guía. Agrega los VIN a mano.',
  guidePdfNote: 'Los PDF aún no se leen solos. Escribe o escanea los VIN que trae la guía.',
  guideVinsTitle: 'VIN de la guía',
  guideVinInputLabel: 'Agregar un VIN de la guía',
  guideVinInvalid: 'Un VIN tiene entre 16 y 18 letras y números.',
  guideVinAdd: 'Agregar',
  guideVinRemove: 'Quitar de la guía',
  guideCount: (found: number, total: number) => `${found} de ${total} de la tanda`,
  guideVinOk: 'Está en la tanda',
  guideVinExtra: 'No está en la tanda',
  guideVinMissing: 'Falta en la guía',
  guideSuggest: (expected: string) => `¿Es ${expected}?`,
  guideSuggestUse: 'Corregir',
  guideRemoveFile: 'Quitar archivo',
  guideMismatchTitle: 'Los VIN de la guía no son los de la tanda',
  guideMismatchExtra: (n: number) => (n === 1 ? 'La guía trae 1 VIN que no está en la tanda. Quítalo si es un error de lectura, o agrega ese vehículo a la tanda.' : `La guía trae ${n} VIN que no están en la tanda. Quítalos si son errores de lectura, o agrega esos vehículos a la tanda.`),
  guideMismatchMissing: (n: number) => (n === 1 ? 'Falta 1 VIN de la tanda en la guía. Agrégalo si sí figura en ella.' : `Faltan ${n} VIN de la tanda en la guía. Agrégalos si sí figuran en ella.`),
  guideMatchOk: 'Los VIN de la guía coinciden con la tanda.',
  inGuide: 'En la guía',
  notInGuide: 'No figura en la guía',
  closeBlocked: 'Para cerrar, corrige los VIN de la guía o quita el archivo de la guía.',
  guideAppliesTo: (n: number) => (n === 1 ? 'Se vincula al vehículo guardado.' : `Se vincula a los ${n} vehículos guardados.`),
  addAnother: 'Agregar otro vehículo',
  closeButton: 'Cerrar registro',
  backToList: 'Ver ingresos',
} as const;

/** Textos de la pantalla de un ingreso (el vehículo, su checklist, su guía y su historial). */
export const DETAIL_COPY = {
  back: 'Volver a ingresos',
  loading: 'Cargando el ingreso…',
  notFound: 'No encontramos este ingreso. Puede que ya no exista.',
  retry: 'Reintentar',
  statusInProgress: 'En registro',
  statusCompleted: 'Registrado',
  entered: (when: string, by: string | null) => `Ingresado el ${when}${by ? ` por ${by}` : ''}`,
  copyVin: 'Copiar VIN',
  copied: 'Copiado',

  photosCard: 'Fotos',
  photosNone: 'Este ingreso no tiene fotos',

  vehicleCard: 'Vehículo',
  brand: 'Marca',
  model: 'Modelo',
  year: 'Año',
  color: 'Color',
  plate: 'Placa',
  engine: 'Motor',

  receptionCard: 'Recepción',
  warehouse: 'Bodega',
  location: 'Ubicación',
  box: 'Box',
  noBoxValue: 'Sin box',
  notRecorded: 'Sin registrar',
  mileage: 'Kilometraje',
  receivedAt: 'Fecha de recepción',
  receivedBy: 'Recibido por',
  none: '—',

  guideCard: 'Guía de remisión',
  noGuide: 'Este vehículo no tiene guía asociada.',
  guideNumber: 'N.º de guía',
  guideVehicles: (n: number) => (n === 1 ? 'Vino con 1 vehículo' : `Vino con ${n} vehículos`),
  guideThisOne: 'Este vehículo',
  guideOpen: 'Ver ingreso',
  guideFileMissing: 'Sin archivo de guía adjunto',
  guideFile: 'Archivo',

  checklistCard: 'Checklist de ingreso',
  checklistNone: 'No se llenó el checklist (es opcional).',
  checklistSummary: (n: number, total: number) => `${n} de ${total} presentes`,
  checklistMissing: 'Faltante',
  checklistArrived: 'Presente',
  keysSummary: (n: number) => (n === 1 ? '1 llave' : `${n} llaves`),
  missingSummary: (names: string[]) => `Falta: ${names.join(', ')}`,
  allPresent: 'No falta nada',
  keysName: 'Llaves',
  otherAccessories: 'Otros accesorios',

  notesCard: 'Observaciones',

  mileageLabel: 'Kilometraje',
  mileageInvalid: 'Solo números, sin puntos ni letras.',
  edit: 'Corregir datos',
  editTitle: 'Corregir datos del ingreso',
  editHelp: 'Puedes corregir el kilometraje, las observaciones y el checklist. Queda anotado en el historial.',
  editSave: 'Guardar cambios',
  editSaving: 'Guardando…',
  editCancel: 'Cancelar',
  editDone: 'Datos corregidos',
  completeChecklist: 'Completar ahora',
  eventEdited: 'Datos corregidos',

  historyCard: 'Historial',
  eventReceived: (place: string) => `Recibido en ${place}`,
  eventBox: (from: string, to: string) => `Box: ${from} → ${to}`,
  eventTransferSent: (from: string, to: string) => `Traslado: ${from} → ${to}`,
  eventTransferReceived: (to: string) => `Recepción confirmada en ${to}`,
  noBox: 'sin box',
  by: (who: string) => `por ${who}`,
  historyChecklist: (n: number, total: number, missing: string[]) => `Checklist: ${n} de ${total} presentes${missing.length > 0 ? ` · falta ${missing.join(', ')}` : ''}`,
  historyGuide: (number: string) => `Guía ${number} vinculada`,
  historyClosed: 'Registro cerrado',
} as const;
