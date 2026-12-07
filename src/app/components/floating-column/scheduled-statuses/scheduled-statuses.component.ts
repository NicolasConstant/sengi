import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { ScheduledStatusService, ScheduledStatusNotification } from '../../../services/scheduled-status.service';
import { ScheduledStatus } from '../../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../../states/accounts.state';
import { ScheduledStatusComponent } from './scheduled-status/scheduled-status.component';

@Component({
    selector: 'app-scheduled-statuses',
    templateUrl: './scheduled-statuses.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./scheduled-statuses.component.scss'],
    imports: [ScheduledStatusComponent]
})
export class ScheduledStatusesComponent implements OnInit, OnDestroy {
    private readonly scheduledStatusService = inject(ScheduledStatusService);

    private statusSub: Subscription;
    readonly scheduledStatuses = signal<ScheduledStatusWrapper[]>([]);

    ngOnInit() {
        this.statusSub = this.scheduledStatusService.scheduledStatuses.subscribe((value: ScheduledStatusNotification[]) => {
            this.scheduledStatuses.update(arr => {
                const wrappers = [];
                value.forEach(notification => {
                    notification.statuses.forEach(status => {
                        let wrapper = new ScheduledStatusWrapper(notification.account, status);
                        wrappers.push(wrapper);
                    });
                });
                return wrappers;
            });

            this.sortStatuses();
        });
    }

    ngOnDestroy(): void {
        if (this.statusSub) this.statusSub.unsubscribe();
    }

    private sortStatuses() {
        this.scheduledStatuses.update(arr => {
            const copy = [...arr];
            copy.sort((x, y) => new Date(x.status.scheduled_at).getTime() - new Date(y.status.scheduled_at).getTime());
            return copy;
        });
    }

    statusRescheduled() {
        this.sortStatuses();
    }
}

class ScheduledStatusWrapper {
    constructor(
        public readonly account: AccountInfo,
        public status: ScheduledStatus) {
    }
}
