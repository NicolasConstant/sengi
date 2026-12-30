import { Component, OnInit, ElementRef, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Store } from '@ngxs/store';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CdkDragHandle } from '@angular/cdk/drag-drop';
import { faChevronLeft, faChevronRight, faTimes, faGripVertical } from '@fortawesome/free-solid-svg-icons';

import { StreamElement, RemoveStream, MoveStreamUp, MoveStreamDown, UpdateStream } from '../../../states/streams.state';

@Component({
    selector: 'app-stream-edition',
    templateUrl: './stream-edition.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./stream-edition.component.scss'],
    imports: [FormsModule, FaIconComponent, CdkDragHandle],
    host: { '(document:click)': 'clickout($event)' },
})
export class StreamEditionComponent implements OnInit {
    private readonly store = inject(Store);
    private eRef = inject(ElementRef);

    faChevronLeft = faChevronLeft;
    faChevronRight = faChevronRight;
    faTimes = faTimes;
    faGripVertical = faGripVertical;

    readonly hideBoosts = signal<boolean>(false);
    readonly hideReplies = signal<boolean>(false);
    readonly hideBots = signal<boolean>(false);

    private init: boolean;

    readonly streamElement = input<StreamElement>();
    readonly displayingNotifications = input<boolean>();

    public readonly closedEvent = output({ alias: 'closed' });

    clickout(event) {
        if (!this.init) return;

        if (!this.eRef.nativeElement.contains(event.target)) {
            this.closedEvent.emit(null);
        }
    }

    ngOnInit() {
        this.hideBoosts.set(this.streamElement().hideBoosts);
        this.hideReplies.set(this.streamElement().hideReplies);
        this.hideBots.set(this.streamElement().hideBots);

        setTimeout(() => {
            this.init = true;
        }, 0);
    }

    settingsChanged(): boolean {
        const streamElement = this.streamElement();
        streamElement.hideBoosts = this.hideBoosts();
        streamElement.hideReplies = this.hideReplies();
        streamElement.hideBots = this.hideBots();

        this.store.dispatch([new UpdateStream(streamElement)]);
        return false;
    }

    moveLeft(): boolean {
        this.store.dispatch([new MoveStreamUp(this.streamElement().id)]);
        return false;
    }

    moveRight(): boolean {
        this.store.dispatch([new MoveStreamDown(this.streamElement().id)]);
        return false;
    }

    delete(): boolean {
        this.store.dispatch([new RemoveStream(this.streamElement().id)]);
        return false;
    }
}
