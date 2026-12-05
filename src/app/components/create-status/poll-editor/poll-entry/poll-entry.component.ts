import { Component, OnInit, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { faTimes } from "@fortawesome/free-solid-svg-icons";

@Component({
    standalone: false,
    selector: 'app-poll-entry',
    templateUrl: './poll-entry.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./poll-entry.component.scss']
})
export class PollEntryComponent implements OnInit {
    faTimes = faTimes;

    @Input() entry: PollEntry;

    @Output() removeEvent = new EventEmitter<void>();
    @Output() toogleMultiEvent = new EventEmitter<void>();

    constructor() { }

    ngOnInit() {
    }

    remove(): boolean { 
        this.removeEvent.next();
        return false;
    }

    toogleMulti(): boolean {
        this.toogleMultiEvent.next();
        return false;
    }

}

export class PollEntry {
    constructor(public id: number, public isMulti: boolean) {        
    }
    
    public label: string;
}