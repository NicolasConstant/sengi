import { Component, OnInit, Input, ChangeDetectionStrategy, inject, input, output, viewChild, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

import { AccountInfo } from '../../../../states/accounts.state';
import { ScheduledStatus } from '../../../../services/models/mastodon.interfaces';
import { ToolsService } from '../../../../services/tools.service';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../services/notification.service';
import { ScheduledStatusService } from '../../../../services/scheduled-status.service';
import { StatusSchedulerComponent } from '../../../../components/create-status/status-scheduler/status-scheduler.component';
//import { StatusSchedulerComponent as StatusSchedulerComponent_1 } from '../../../create-status/status-scheduler/status-scheduler.component';
import { WaitingAnimationComponent } from '../../../waiting-animation/waiting-animation.component';


@Component({
    selector: 'app-scheduled-status',
    templateUrl: './scheduled-status.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./scheduled-status.component.scss'],
    imports: [WaitingAnimationComponent, DatePipe] //StatusSchedulerComponent_1 //TODO: check this
})
export class ScheduledStatusComponent implements OnInit {
    private readonly scheduledStatusService = inject(ScheduledStatusService);
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly toolsService = inject(ToolsService);

    deleting: boolean = false;
    readonly rescheduling = signal<boolean>(false);
    readonly isLoading = signal<boolean>(false);

    readonly statusScheduler = viewChild(StatusSchedulerComponent);

    readonly avatar = signal<string | undefined>(undefined);
    readonly account = input<AccountInfo>();
    @Input() status: ScheduledStatus;
    readonly rescheduledEvent = output<void>();

    ngOnInit() {
        this.toolsService.getAvatar(this.account())
            .then((avatar: string) => {
                this.avatar.set(avatar);
            });
    }

    delete(): boolean {
        this.deleting = !this.deleting;
        return false;
    }

    cancelDeletion(): boolean {
        this.deleting = false;
        return false;
    }

    confirmDeletion(): boolean {
        if(this.isLoading()) return false;
        this.isLoading.set(true);

        this.mastodonService.deleteScheduledStatus(this.account(), this.status.id)
            .then(() => {
                this.scheduledStatusService.removeStatus(this.account(), this.status.id);
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account());
            })
            .then(() => {
                this.isLoading.set(false);
            });
        return false;
    }

    reschedule(): boolean {
        this.rescheduling.set(!this.rescheduling());
        return false;
    }

    cancelReschedule(): boolean {
        this.rescheduling.set(false);
        return false;
    }

    confirmReschedule(): boolean {
        if(this.isLoading()) return false;
        this.isLoading.set(true);

        let scheduledTime = this.statusScheduler().getScheduledDate();
        this.mastodonService.changeScheduledStatus(this.account(), this.status.id, scheduledTime)
            .then(() => {
                this.status.scheduled_at = scheduledTime;
                this.rescheduling.set(false);
                this.rescheduledEvent.emit();
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account());
            })
            .then(() => {
                this.isLoading.set(false);
            });
        return false;
    }
}
