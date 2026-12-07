import { Component, OnInit, Input, ChangeDetectionStrategy, output } from '@angular/core';
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-poll-entry',
    templateUrl: './poll-entry.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./poll-entry.component.scss'],
    imports: [FaIconComponent, FormsModule]
})
export class PollEntryComponent implements OnInit {
    faTimes = faTimes;

    @Input() entry: PollEntry;

    readonly removeEvent = output<void>();
    readonly toogleMultiEvent = output<void>();

    constructor() { }

    ngOnInit() {
    }

    remove(): boolean { 
        this.removeEvent.emit();
        return false;
    }

    toogleMulti(): boolean {
        this.toogleMultiEvent.emit();
        return false;
    }

}

export class PollEntry {
    constructor(public id: number, public isMulti: boolean) {        
    }
    
    public label: string;
}