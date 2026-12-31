import { Component, OnInit, OnDestroy, ElementRef, ChangeDetectionStrategy, inject, viewChildren, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Observable, Subscription } from 'rxjs';
import { Select, Store } from '@ngxs/store';
import { CdkDragDrop, moveItemInArray, CdkDropList, CdkDrag, CdkDragPreview, CdkDragPlaceholder } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import scrollIntoView from 'smooth-scroll-into-view-if-needed';

import { StreamElement, ReorderStreams } from '../../states/streams.state';
import { NavigationService } from '../../services/navigation.service';
import { StreamComponent } from '../../components/stream/stream.component';

@Component({
    selector: 'app-streams-main-display',
    templateUrl: './streams-main-display.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./streams-main-display.component.scss'],
    imports: [StreamComponent, AsyncPipe, CdkDropList, CdkDrag, CdkDragPreview, CdkDragPlaceholder, CdkScrollable],
})
export class StreamsMainDisplayComponent implements OnInit, OnDestroy {
    private readonly navigationService = inject(NavigationService);
    private readonly store = inject(Store);

    private readonly streamComponents = viewChildren(StreamComponent);
    @Select((state) => state.streamsstatemodel.streams) streamElements$: Observable<StreamElement[]>;
    private columnSelectedSub: Subscription;

    protected readonly openEditionStreamId = signal<string | null>(null);

    ngOnInit() {
        this.columnSelectedSub = this.navigationService.columnSelectedSubject.subscribe((columnIndex: number) => {
            this.focusOnColumn(columnIndex);
        });
    }

    ngOnDestroy(): void {
        this.columnSelectedSub.unsubscribe();
    }

    public readonly streamsElementRef = viewChildren('stream', { read: ElementRef });
    private focusOnColumn(columnIndex: number): void {
        if (columnIndex > -1) {
            setTimeout(() => {
                const element = this.streamsElementRef()[columnIndex].nativeElement;
                //element.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });

                const scrolling = <Promise<any>>(<any>scrollIntoView(element, { behavior: 'smooth', block: 'nearest', inline: 'start' }));
                scrolling.then(() => {
                    this.streamComponents()[columnIndex].focus();
                });
            }, 0);
        }
    }

    onEditionPanelChanged(stream: StreamElement, isOpen: boolean): void {
        if (isOpen) {
            this.openEditionStreamId.set(stream.id);
        } else if (this.openEditionStreamId() === stream.id) {
            this.openEditionStreamId.set(null);
        }
    }

    onDrop(event: CdkDragDrop<StreamElement[]>) {
        if (event.previousContainer === event.container) {
            const streams = [...event.container.data];
            moveItemInArray(streams, event.previousIndex, event.currentIndex);
            this.store.dispatch([new ReorderStreams(streams)]);
        }
    }
}
