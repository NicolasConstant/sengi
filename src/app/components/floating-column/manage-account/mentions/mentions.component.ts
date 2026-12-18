import { Component, Input, ChangeDetectionStrategy, inject, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';

import { AccountWrapper } from '../../../../models/account.models';
import { UserNotificationService, UserNotification } from '../../../../services/user-notification.service';
import { StatusWrapper } from '../../../../models/common.model';
import { Status, Notification } from '../../../../services/models/mastodon.interfaces';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../services/notification.service';
import { ToolsService } from '../../../../services/tools.service';
import { TimelineBase } from '../../../../components/common/timeline-base';
import { StatusComponent } from '../../../stream/status/status.component';
import { WaitingAnimationComponent } from '../../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-mentions',
    templateUrl: '../../../stream/stream-statuses/stream-statuses.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../../../stream/stream-statuses/stream-statuses.component.scss', './mentions.component.scss'],
    imports: [StatusComponent, WaitingAnimationComponent],
})
export class MentionsComponent extends TimelineBase implements OnInit, OnDestroy {
    protected readonly toolsService: ToolsService;
    protected readonly notificationService: NotificationService;
    protected readonly userNotificationService = inject(UserNotificationService);
    protected readonly mastodonService: MastodonWrapperService;

    private lastId: string;
    private _account: AccountWrapper;

    @Input('account')
    set accountWrapper(acc: AccountWrapper) {
        this._account = acc;
        this.account = acc.info;
        this.loadMentions();
    }
    get accountWrapper(): AccountWrapper {
        return this._account;
    }

    private userNotificationServiceSub: Subscription;

    constructor() {
        const toolsService = inject(ToolsService);
        const notificationService = inject(NotificationService);
        const mastodonService = inject(MastodonWrapperService);

        super(toolsService, notificationService, mastodonService);

        this.toolsService = toolsService;
        this.notificationService = notificationService;
        this.mastodonService = mastodonService;
    }

    ngOnInit() {
        this.isLoading.set(false);
    }

    ngOnDestroy(): void {
        if (this.userNotificationServiceSub) {
            this.userNotificationServiceSub.unsubscribe();
        }
    }

    private loadMentions() {
        if (this.userNotificationServiceSub) {
            this.userNotificationServiceSub.unsubscribe();
        }

        this.statuses.set([]);
        this.userNotificationService.markMentionsAsRead(this.account);

        this.userNotificationServiceSub = this.userNotificationService.userNotifications.subscribe(
            (userNotifications: UserNotification[]) => {
                this.processNewMentions(userNotifications);
                if (this.statuses().length < 20) this.scrolledToBottom();
            },
        );
    }

    private processNewMentions(userNotifications: UserNotification[]) {
        const userNotification = userNotifications.find((x) => x.account.id === this.account.id);
        if (!userNotification) return;

        if (userNotification.mentions) {
            const orderedMentions = [...userNotification.mentions.map((x) => x.status)].reverse();
            for (const m of orderedMentions) {
                if (m && !this.statuses().find((x) => x.status.id === m.id)) {
                    const cwPolicy = this.toolsService.checkContentWarning(m);
                    const statusWrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
                    this.statuses.update((arr) => [statusWrapper, ...arr]);
                }
            }
        }
        this.lastId = userNotification.lastMentionsId;
        this.userNotificationService.markMentionsAsRead(this.account);
    }

    protected getNextStatuses(): Promise<Status[]> {
        return this.mastodonService
            .getNotifications(this.account, ['follow', 'favourite', 'reblog', 'poll', 'move', 'update'], this.lastId)
            .then((result: Notification[]) => {
                const statuses = result.map((x) => x.status);

                this.lastId = result[result.length - 1].id;

                return statuses;
            });
    }

    protected scrolledToTop() {}

    protected statusProcessOnGoToTop() {}
}
