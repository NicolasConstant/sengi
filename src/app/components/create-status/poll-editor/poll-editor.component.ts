import { Component, OnInit, SimpleChanges, ChangeDetectionStrategy, input, signal, OnChanges } from '@angular/core';
import { faPlus } from '@fortawesome/free-solid-svg-icons';

import { PollEntry, PollEntryComponent } from './poll-entry/poll-entry.component';
import { PollParameters } from '../../../services/mastodon.service';
import { Poll } from '../../../services/models/mastodon.interfaces';
import { FormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

@Component({
    selector: 'app-poll-editor',
    templateUrl: './poll-editor.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./poll-editor.component.scss'],
    imports: [PollEntryComponent, FormsModule, FaIconComponent],
})
export class PollEditorComponent implements OnInit, OnChanges {
    faPlus = faPlus;

    private entryUuid: number = 0;
    readonly entries = signal<PollEntry[]>([]);
    readonly delayChoice = signal<Delay[]>([]);
    readonly selectedId = signal<string | undefined>(undefined);
    private multiSelected: boolean;

    readonly oldPoll = input<Poll>();

    constructor() {
        this.entries.update((arr) => [...arr, new PollEntry(this.getEntryUuid(), this.multiSelected)]);
        this.entries.update((arr) => [...arr, new PollEntry(this.getEntryUuid(), this.multiSelected)]);

        this.delayChoice.update((arr) => [...arr, new Delay(60 * 5, '5 minutes')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 30, '30 minutes')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60, '1 hour')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 6, '6 hours')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 24, '1 day')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 24 * 3, '3 days')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 24 * 7, '7 days')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 24 * 15, '15 days')]);
        this.delayChoice.update((arr) => [...arr, new Delay(60 * 60 * 24 * 30, '30 days')]);

        this.selectedId.set(this.delayChoice()[4].id);
    }

    ngOnInit() {}

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['oldPoll']) {
            this.loadPollParameters(this.oldPoll());
        }
    }

    private getEntryUuid(): number {
        this.entryUuid++;
        return this.entryUuid;
    }

    addEntry(): boolean {
        this.entries.update((arr) => [...arr, new PollEntry(this.getEntryUuid(), this.multiSelected)]);
        return false;
    }

    removeElement(entry: PollEntry) {
        this.entries.update((entries) => entries.filter((x) => x.id != entry.id));
    }

    toogleMulti() {
        this.multiSelected = !this.multiSelected;
        this.entries.update((arr) => arr.map((x) => ({ ...x, isMulti: this.multiSelected })));
    }

    getPollParameters(): PollParameters {
        const params = new PollParameters();
        params.expires_in = this.delayChoice().find((x) => x.id === this.selectedId()).delayInSeconds;
        params.multiple = this.multiSelected;
        params.options = this.entries().map((x) => x.label);
        params.hide_totals = false;
        return params;
    }

    private loadPollParameters(poll: Poll) {
        if (!this.oldPoll()) return;

        const isMulti = poll.multiple;

        this.entries.set([]);
        for (const o of poll.options) {
            const entry = new PollEntry(this.getEntryUuid(), isMulti);
            entry.label = o.title;
            this.entries.update((arr) => [...arr, entry]);
        }
    }
}

class Delay {
    constructor(
        public delayInSeconds: number,
        public label: string,
    ) {
        this.id = delayInSeconds.toString();
    }

    id: string;
}
