import type { TransferStatus, VehicleTransfer } from '@gestyx/contracts-inventory';
import { NewVehicleEvent } from '../../vehicles/vehicle-event';
import { NewTransfer, PendingTransfer, TransferRepository, TransferUnitOfWork, VehicleToTransfer } from './transfer.repository';

interface StoredTransfer extends NewTransfer {
    id: string;
    status: TransferStatus;
    receivedAt: Date | null;
    receivedByEmail: string | null;
    receiveNotes: string | null;
}

/** Una base de datos falsa en memoria. Si el trabajo falla, se deshace lo escrito (como una transacción). */
export class FakeTransferStore {
    vehicles = new Map<string, VehicleToTransfer>([['v1', { id: 'v1', warehouseId: 'w1', locationId: 'l1', boxId: 'b1' }]]);
    locations = new Map([
        ['l1', { id: 'l1', warehouseId: 'w1' }],
        ['l2', { id: 'l2', warehouseId: 'w1' }],
        ['l9', { id: 'l9', warehouseId: 'w2' }],
    ]);
    boxes = new Map([
        ['b1', { id: 'b1', locationId: 'l1' }],
        ['b2', { id: 'b2', locationId: 'l2' }],
    ]);
    openReceptions = new Set<string>();
    transfers = new Map<string, StoredTransfer>();
    events: NewVehicleEvent[] = [];
    private seq = 0;

    transfer(id: string): StoredTransfer {
        const found = this.transfers.get(id);
        if (!found) {
            throw new Error(`No hay traslado ${id}`);
        }
        return found;
    }

    readonly repository: TransferRepository = {
        list: async () => [],
        findOne: async (id) => (this.transfers.has(id) ? ({ id, status: this.transfer(id).status } as VehicleTransfer) : null),
        transaction: async <T>(work: (uow: TransferUnitOfWork) => Promise<T>): Promise<T> => {
            const before = {
                vehicles: new Map([...this.vehicles].map(([k, v]) => [k, { ...v }])),
                transfers: new Map([...this.transfers].map(([k, v]) => [k, { ...v }])),
                events: [...this.events],
            };
            try {
                return await work(this.uow);
            } catch (error) {
                Object.assign(this, before);
                throw error;
            }
        },
    };

    private readonly uow: TransferUnitOfWork = {
        lockVehicle: async (id) => {
            const vehicle = this.vehicles.get(id);
            return vehicle ? { ...vehicle } : null; // una copia, como la base de datos de verdad
        },
        hasOpenReception: async (id) => this.openReceptions.has(id),
        findLocation: async (id) => this.locations.get(id) ?? null,
        findBox: async (id) => this.boxes.get(id) ?? null,
        supersedePending: async (vehicleId) => {
            this.transfers.forEach((t) => {
                if (t.vehicleId === vehicleId && t.status === 'in_transit') {
                    t.status = 'superseded';
                }
            });
        },
        createTransfer: async (transfer) => {
            const id = `t${++this.seq}`;
            this.transfers.set(id, { ...transfer, id, status: 'in_transit', receivedAt: null, receivedByEmail: null, receiveNotes: null });
            return id;
        },
        moveVehicle: async (vehicleId, locationId, boxId) => {
            const vehicle = this.vehicles.get(vehicleId);
            if (vehicle) {
                vehicle.locationId = locationId;
                vehicle.boxId = boxId;
            }
        },
        lockTransfer: async (id): Promise<PendingTransfer | null> => {
            const t = this.transfers.get(id);
            return t ? { id: t.id, vehicleId: t.vehicleId, status: t.status, toLocationId: t.toLocationId, toBoxId: t.toBoxId } : null;
        },
        markReceived: async (id, receivedAt, receivedByEmail, receiveNotes) => {
            Object.assign(this.transfer(id), { status: 'received', receivedAt, receivedByEmail, receiveNotes });
        },
        recordVehicleEvent: async (event) => {
            this.events.push(event);
        },
    };
}
