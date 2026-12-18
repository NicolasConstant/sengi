import { Component, Input, ChangeDetectionStrategy, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUserPlus, faUserClock, faCheck, faTimes, faTruckMoving } from '@fortawesome/free-solid-svg-icons';

import { NotificationWrapper } from '../notifications.component';
import { ToolsService } from '../../../../../services/tools.service';
import { Account } from '../../../../../services/models/mastodon.interfaces';
import { BrowseBase } from '../../../../../components/common/browse-base';
import { MastodonWrapperService } from '../../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../../services/notification.service';
import { StatusComponent } from '../../../../stream/status/status.component';
import { AccountEmojiPipe } from '../../../../../pipes/account-emoji.pipe';

@Component({
    selector: 'app-notification',
    templateUrl: './notification.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./notification.component.scss'],
    imports: [FaIconComponent, StatusComponent, AccountEmojiPipe],
})
export class NotificationComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly notificationsService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly toolsService = inject(ToolsService);

    faUserPlus = faUserPlus;
    faUserClock = faUserClock;
    faCheck = faCheck;
    faTimes = faTimes;
    faTruckMoving = faTruckMoving;

    @Input() notification: NotificationWrapper;

    ngOnInit() {}

    ngOnDestroy() {}

    openAccount(account: Account): boolean {
        const accountName = this.toolsService.getAccountFullHandle(account);
        this.browseAccountEvent.emit(accountName);
        return false;
    }

    openUrl(url: string): boolean {
        window.open(url, '_blank');
        return false;
    }

    readonly followRequestWorking = signal<boolean>(false);
    readonly followRequestProcessed = signal<boolean>(false);
    acceptFollowRequest(): boolean {
        if (this.followRequestWorking) return false;
        this.followRequestWorking.set(true);

        this.mastodonService
            .authorizeFollowRequest(this.notification.provider, this.notification.notification.account.id)
            .then((res) => {
                this.followRequestProcessed.set(true);
            })
            .catch((err) => {
                this.notificationsService.notifyHttpError(err, this.notification.provider);
            })
            .then((res) => {
                this.followRequestWorking.set(false);
            });

        return false;
    }

    refuseFollowRequest(): boolean {
        if (this.followRequestWorking) return false;
        this.followRequestWorking.set(true);

        this.mastodonService
            .rejectFollowRequest(this.notification.provider, this.notification.notification.account.id)
            .then((res) => {
                this.followRequestProcessed.set(true);
            })
            .catch((err) => {
                this.notificationsService.notifyHttpError(err, this.notification.provider);
            })
            .then((res) => {
                this.followRequestWorking.set(false);
            });

        return false;
    }
}
