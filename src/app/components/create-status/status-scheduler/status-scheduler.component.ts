import { Component, OnInit, Input, ElementRef, ChangeDetectionStrategy, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { faCalendarAlt } from '@fortawesome/free-regular-svg-icons';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

@Component({
    selector: 'app-status-scheduler',
    templateUrl: './status-scheduler.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./status-scheduler.component.scss'],
    imports: [FormsModule, FaIconComponent]
})
export class StatusSchedulerComponent implements OnInit {
    faCalendarAlt = faCalendarAlt;
    min = new Date();

    @Input() scheduledDate: string;
    readonly schedulerInput = viewChild<ElementRef<HTMLInputElement>>('schedulerInput');

    constructor() { }

    ngOnInit() {
    }

    get minDate(): string {
        return this.formatDate(this.min);
    }

    openScheduler(): boolean {
        const input = this.schedulerInput().nativeElement;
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
