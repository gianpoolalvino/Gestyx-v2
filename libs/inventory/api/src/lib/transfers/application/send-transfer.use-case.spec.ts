import { TransferError } from './transfer-error';
import { SendTransferUseCase } from './send-transfer.use-case';
import { FakeTransferStore } from './transfer-fixtures.spec-helper';

const setup = () => {
    const store = new FakeTransferStore();
    return { store, useCase: new SendTransferUseCase(store.repository) };
};
const rejectsWith = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(TransferError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('SendTransferUseCase', () => {
    it('envía: el vehículo ya queda en la ubicación destino, con el box elegido, y deja su evento', async () => {
        const { store, useCase } = setup();
        const result = await useCase.execute({ vehicleId: 'v1', toLocationId: 'l2', toBoxId: 'b2', carrier: ' TRANSLADAMOS ', driver: 'Juan', truckPlate: 'abc123', notes: ' frágil ', sentByEmail: 'ana@x.com' });

        expect(result.id).toBe('t1');
        expect(store.vehicles.get('v1')).toMatchObject({ locationId: 'l2', boxId: 'b2' });
        expect(store.transfer('t1')).toMatchObject({ status: 'in_transit', fromLocationId: 'l1', fromBoxId: 'b1', toLocationId: 'l2', toBoxId: 'b2', carrier: 'TRANSLADAMOS', driver: 'Juan', truckPlate: 'ABC123', notes: 'frágil', sentByEmail: 'ana@x.com' });
        expect(store.events).toHaveLength(1);
        expect(store.events[0]).toMatchObject({ vehicleId: 'v1', type: 'transfer_sent', actorEmail: 'ana@x.com', fromLocationId: 'l1', toLocationId: 'l2', fromBoxId: 'b1', toBoxId: 'b2', transferId: 't1' });
    });

    it('sin box de destino, el vehículo queda sin box (el anterior era de otra ubicación)', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ vehicleId: 'v1', toLocationId: 'l2' });
        expect(store.vehicles.get('v1')).toMatchObject({ locationId: 'l2', boxId: null });
        expect(store.transfer('t1')).toMatchObject({ toBoxId: null, carrier: null, driver: null, truckPlate: null, notes: null });
    });

    it('un traslado nuevo cierra como «superseded» el que seguía sin confirmar', async () => {
        const { store, useCase } = setup();
        await useCase.execute({ vehicleId: 'v1', toLocationId: 'l2' });
        await useCase.execute({ vehicleId: 'v1', toLocationId: 'l1' });
        expect(store.transfer('t1').status).toBe('superseded');
        expect(store.transfer('t2').status).toBe('in_transit');
        expect(store.vehicles.get('v1')?.locationId).toBe('l1');
    });

    it('rechaza sin escribir nada: misma ubicación, otra bodega, box ajeno, tanda abierta, sin ubicación', async () => {
        const { store, useCase } = setup();
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l1' }), 'same_location');
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l9' }), 'location_not_in_warehouse');
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l2', toBoxId: 'b1' }), 'box_not_in_location');
        store.openReceptions.add('v1');
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l2' }), 'reception_open');
        store.openReceptions.clear();
        store.vehicles.set('v1', { id: 'v1', warehouseId: 'w1', locationId: null, boxId: null });
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l2' }), 'vehicle_without_location');
        expect(store.transfers.size).toBe(0);
        expect(store.events).toEqual([]);
    });

    it('lo que no existe: vehículo, ubicación o box', async () => {
        const { useCase } = setup();
        await rejectsWith(useCase.execute({ vehicleId: 'nope', toLocationId: 'l2' }), 'vehicle_not_found');
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'nope' }), 'location_not_found');
        await rejectsWith(useCase.execute({ vehicleId: 'v1', toLocationId: 'l2', toBoxId: 'nope' }), 'box_not_found');
    });

    it('si falla a mitad (el diario), se deshace todo', async () => {
        const { store } = setup();
        const original = store.repository.transaction;
        const failing = new SendTransferUseCase({
            ...store.repository,
            transaction: (work) => original((uow) => work({ ...uow, recordVehicleEvent: async () => { throw new Error('falló el diario'); } })),
        });
        await expect(failing.execute({ vehicleId: 'v1', toLocationId: 'l2' })).rejects.toThrow('falló el diario');
        expect(store.vehicles.get('v1')).toMatchObject({ locationId: 'l1', boxId: 'b1' });
        expect(store.transfers.size).toBe(0);
    });
});
