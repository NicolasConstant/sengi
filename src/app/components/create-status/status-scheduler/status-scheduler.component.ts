import { Component, OnInit, Input, ViewChild, ElementRef, ChangeDetectionStrategy } from '@angular/core';
import { faCalendarAlt } from "@fortawesome/free-regular-svg-icons";

@Component({
    standalone: false,
    selector: 'app-status-scheduler',
    templateUrl: './status-scheduler.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./status-scheduler.component.scss']
})
export class StatusSchedulerComponent implements OnInit {
    faCalendarAlt = faCalendarAlt;
    min = new Date();

    @Input() scheduledDate: string;
    @ViewChild('schedulerInput') schedulerInput: ElementRef<HTMLInputElement>;

    constructor() { }

    ngOnInit() {
    }

    get minDate(): string {
        return this.formatDate(this.min);
    }

    openScheduler(): boolean {
        const input = this.schedulerInput.nativeElement;
        if (typeof (input as any).showPicker === 'function') {
            try {
                (input as any).showPicker();
            } catch (err) {
                input.focus();
            }
        } else {
            input.focus();
        }
        return false;
    }

    getScheduledDate(): string {
        try {
            return new Date(this.scheduledDate).toISOString();
        } catch(err){
            return null;
        }
    }

    private formatDate(date: Date): string {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }
}
