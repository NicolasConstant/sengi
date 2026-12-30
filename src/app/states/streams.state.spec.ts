import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideStore, Store } from '@ngxs/store';

import { AddStream, ReorderStreams, StreamElement, StreamTypeEnum, StreamsState, StreamsStateModel } from './streams.state';

describe('StreamsState', () => {
    let store: Store;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideStore([StreamsState])],
        });
        store = TestBed.inject(Store);
    });

    function createStream(name: string): StreamElement {
        return new StreamElement(StreamTypeEnum.tag, name, 'account-id', name.toLowerCase(), null, null, 'instance');
    }

    async function seedStreams(names: string[]): Promise<StreamElement[]> {
        const streams = names.map((name) => createStream(name));
        for (const stream of streams) {
            await firstValueFrom(store.dispatch([new AddStream(stream)]));
        }
        return streams;
    }

    it('reorders streams to match the provided order', async () => {
        const streams = await seedStreams(['first', 'second', 'third']);

        const reordered = [streams[2], streams[0], streams[1]];
        await firstValueFrom(store.dispatch([new ReorderStreams(reordered)]));

        const state = <StreamsStateModel>store.snapshot().streamsstatemodel;
        expect(state.streams.map((x) => x.name)).toEqual(['third', 'first', 'second']);
    });

    it('keeps the provided array unchanged and stores a new array reference', async () => {
        const streams = await seedStreams(['first', 'second']);

        const reordered = [streams[1], streams[0]];
        await firstValueFrom(store.dispatch([new ReorderStreams(reordered)]));

        const state = <StreamsStateModel>store.snapshot().streamsstatemodel;
        expect(reordered.map((x) => x.name)).toEqual(['second', 'first']);
        expect(state.streams).not.toBe(reordered);
    });
});
