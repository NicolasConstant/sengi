import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, Input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { provideStore, Store } from '@ngxs/store';

import { StreamsMainDisplayComponent } from './streams-main-display.component';
import { StreamComponent } from '../../components/stream/stream.component';
import { NavigationService } from '../../services/navigation.service';
import { AddStream, StreamElement, StreamTypeEnum, StreamsState, StreamsStateModel } from '../../states/streams.state';

@Component({
    selector: 'app-stream',
    template: '',
})
class StreamStubComponent {
    @Input() streamElement: StreamElement;
}

describe('StreamsMainDisplayComponent', () => {
    let component: StreamsMainDisplayComponent;
    let fixture: ComponentFixture<StreamsMainDisplayComponent>;
    let store: Store;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            providers: [provideStore([StreamsState]), NavigationService],
        }).overrideComponent(StreamsMainDisplayComponent, {
            remove: { imports: [StreamComponent] },
            add: { imports: [StreamStubComponent] },
        });

        fixture = TestBed.createComponent(StreamsMainDisplayComponent);
        component = fixture.componentInstance;
        store = TestBed.inject(Store);
        fixture.detectChanges();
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

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('exposes a stream element reference for each column', async () => {
        await seedStreams(['first', 'second']);
        fixture.detectChanges();
        await new Promise((resolve) => setTimeout(resolve));

        expect(component.streamsElementRef().length).toBe(2);
    });

    it('reorders the streams when dropping a column at a new position', async () => {
        const streams = await seedStreams(['first', 'second', 'third']);

        const container = { data: streams };
        const event = {
            previousContainer: container,
            container: container,
            previousIndex: 0,
            currentIndex: 2,
        };
        component.onDrop(<any>event);
        await new Promise((resolve) => setTimeout(resolve));

        const state = <StreamsStateModel>store.snapshot().streamsstatemodel;
        expect(state.streams.map((x) => x.name)).toEqual(['second', 'third', 'first']);
    });

    it('keeps the stream order when the column is dropped at its original position', async () => {
        const streams = await seedStreams(['first', 'second']);

        const container = { data: streams };
        const event = {
            previousContainer: container,
            container: container,
            previousIndex: 0,
            currentIndex: 0,
        };
        component.onDrop(<any>event);
        await new Promise((resolve) => setTimeout(resolve));

        const state = <StreamsStateModel>store.snapshot().streamsstatemodel;
        expect(state.streams.map((x) => x.name)).toEqual(['first', 'second']);
    });

    it('does not dispatch when the drop comes from another container', async () => {
        const streams = await seedStreams(['first', 'second']);

        const event = {
            previousContainer: { data: streams },
            container: { data: [...streams] },
            previousIndex: 0,
            currentIndex: 1,
        };
        component.onDrop(<any>event);
        await new Promise((resolve) => setTimeout(resolve));

        const state = <StreamsStateModel>store.snapshot().streamsstatemodel;
        expect(state.streams.map((x) => x.name)).toEqual(['first', 'second']);
    });
});
