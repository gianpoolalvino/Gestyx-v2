import { TransferError } from './transfer-error';
import { ReceiveTransferUseCase } from './receive-transfer.use-case';
import { SendTransferUseCase } from './send-transfer.use-case';
import { FakeTransferStore } from './transfer-fixtures.spec-helper';

const setup = async () => {
    const store = new FakeTransferStore();
    await new SendTransferUseCase(store.repository).execute({ vehicleId: 'v1', toLocationId: 'l2', toBoxId: 'b2' });
    store.events.length = 0;
    return { store, useCase: new ReceiveTransferUseCase(store.repository) };
};
const rejectsWith = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(TransferError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('ReceiveTransferUseCase', () => {
    it('confirma la recepción y deja su evento', async () => {
        const { store, useCase } = await setup();
        await useCase.execute({ transferId: 't1', notes: ' todo bien ', receivedByEmail: 'luis@x.com' });
        expect(store.transfer('t1')).toMatchObject({ status: 'received', receivedByEmail: 'luis@x.com', receiveNotes: 'todo bien' });
        expect(store.transfer('t1').receivedAt).toBeInstanceOf(Date);
        expect(store.events).toHaveLength(1);
        expect(store.events[0]).toMatchObject({ vehicleId: 'v1', type: 'transfer_received', actorEmail: 'luis@x.com', toLocationId: 'l2', toBoxId: 'b2', transferId: 't1', notes: 'todo bien' });
        expect(store.vehicles.get('v1')).toMatchObject({ locationId: 'l2', boxId: 'b2' }); // recibir no mueve al vehículo
    });

    it('no se puede recibir dos veces', async () => {
        const { store, useCase } = await setup();
        await useCase.execute({ transferId: 't1' });
        await rejectsWith(useCase.execute({ transferId: 't1' }), 'transfer_not_pending');
        expect(store.events).toHaveLength(1);
    });

    it('un traslado reemplazado por otro ya no se puede recibir', async () => {
        const { store, useCase } = await setup();
        await new SendTransferUseCase(store.repository).execute({ vehicleId: 'v1', toLocationId: 'l1' });
        await rejectsWith(useCase.execute({ transferId: 't1' }), 'transfer_not_pending');
        await useCase.execute({ transferId: 't2' });
        expect(store.transfer('t2').status).toBe('received');
    });

    it('uno que no existe: transfer_not_found', async () => {
        const { useCase } = await setup();
        await rejectsWith(useCase.execute({ transferId: 'nope' }), 'transfer_not_found');
    });
});
