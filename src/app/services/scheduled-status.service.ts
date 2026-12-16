import { Injectable, inject } from '@angular/core';
import { Store } from '@ngxs/store';
import { BehaviorSubject } from 'rxjs';

import { MastodonWrapperService } from './mastodon-wrapper.service';
import { AccountInfo } from '../states/accounts.state';
import { ScheduledStatus } from './models/mastodon.interfaces';
import { NotificationService } from './notification.service';

@Injectable({
    providedIn: 'root'
})
export class ScheduledStatusService {
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly store = inject(Store);

    scheduledStatuses = new BehaviorSubject<ScheduledStatusNotification[]>([]);

    constructor() {

        this.fetchScheduledStatus();
    }

    private fetchScheduledStatus() {
        const accounts = this.store.snapshot().registeredaccounts.accounts;
        const promises: Promise<any>[] = [];

        accounts.forEach((account: AccountInfo) => {
            const promise = this.getStatusFromAccount(account);
            promises.push(promise);
        });

        Promise.all(promises)
            .then(() => {
                setTimeout(() => {
                    this.fetchScheduledStatus();
                }, 130 * 1000);
            });
    }

    private getStatusFromAccount(account: AccountInfo): Promise<any> {
        return this.mastodonService.getScheduledStatuses(account)
            .then((statuses: ScheduledStatus[]) => {
                if (statuses) {
                    this.processStatuses(account, statuses);
                }
            })
            .catch(err => {
                //this.notificationService.notifyHttpError(err, account);
            });
    }

    private processStatuses(account: AccountInfo, statuses: ScheduledStatus[]) {
        let previousStatuses: ScheduledStatus[] = [];
        const notification = this.scheduledStatuses.value.find(x => x.account.id === account.id);
        if (notification) {
            previousStatuses = notification.statuses;
        }

        let uniques: string[] = [];
        if (statuses && previousStatuses) {
            uniques = [...new Set([...statuses, ...previousStatuses].map(x => x.id))];
        }

        if (uniques.length !== previousStatuses.length) {
            const currentStatuses = new ScheduledStatusNotification(account, statuses);

            const otherNotifications = this.scheduledStatuses.value.filter(x => x.account.id !== account.id);
            const currentNotifications = [...otherNotifications, currentStatuses];

            this.scheduledStatuses.next(currentNotifications);
        }
    }

    statusAdded(account: AccountInfo) {
        this.getStatusFromAccount(account);
    }

    removeStatus(account: AccountInfo, statusId: string) {
        const notification = this.scheduledStatuses.value.find(x => x.account.id === account.id);
        notification.statuses = notification.statuses.filter(x => x.id !== statusId);

        const otherNotifications = this.scheduledStatuses.value.filter(x => x.account.id !== account.id);
        const currentNotifications = [...otherNotifications, notification];
        this.scheduledStatuses.next(currentNotifications);
    }
}

export class ScheduledStatusNotification {
    constructor(
        public readonly account: AccountInfo,
        public statuses: ScheduledStatus[]) {
    }
}
