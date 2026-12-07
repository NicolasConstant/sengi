import { Component, Input, ElementRef, ChangeDetectionStrategy, inject, viewChild, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { AccountWrapper } from '../../../../models/account.models';
import { UserNotificationService, UserNotification } from '../../../../services/user-notification.service';
import { StatusWrapper } from '../../../../models/common.model';
import { Notification, Account } from '../../../../services/models/mastodon.interfaces';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../services/notification.service';
import { AccountInfo } from '../../../../states/accounts.state';
import { ToolsService } from '../../../../services/tools.service';
import { BrowseBase } from '../../../../components/common/browse-base';
import { scrollToTopAnimated } from '../../../../tools/scroll.tools';
import { NotificationComponent } from './notification/notification.component';
import { WaitingAnimationComponent } from '../../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-notifications',
    templateUrl: './notifications.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./notifications.component.scss'],
    imports: [NotificationComponent, WaitingAnimationComponent]
})
export class NotificationsComponent extends BrowseBase {
    private readonly toolsService = inject(ToolsService);
    private readonly notificationService = inject(NotificationService);
    private readonly userNotificationService = inject(UserNotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);

    readonly notifications = signal<NotificationWrapper[]>([]);
    private isProcessingInfiniteScroll: boolean;
    readonly isLoading = signal<boolean>(false);

    @Input('account')
    set account(acc: AccountWrapper) {
        this._account = acc;
        this.loadNotifications();
    }
    get account(): AccountWrapper {
        return this._account;
    }

    public readonly statustream = viewChild<ElementRef>('statusstream');

    private maxReached = false;
    private _account: AccountWrapper;
    private userNotificationServiceSub: Subscription;
    private lastId: string;

    ngOnInit() {
    }

    ngOnDestroy(): void {
        if (this.userNotificationServiceSub) {
            this.userNotificationServiceSub.unsubscribe();
        }
    }

    private loadNotifications() {
        if (this.userNotificationServiceSub) {
            this.userNotificationServiceSub.unsubscribe();
        }

        this.notifications.set([]);
        this.userNotificationService.markNotificationAsRead(this.account.info);

        this.userNotificationServiceSub = this.userNotificationService.userNotifications.subscribe((userNotifications: UserNotification[]) => {
            this.processNewNotifications(userNotifications);
            if (this.notifications().length < 20) this.scrolledToBottom();
        });
    }

    private processNewNotifications(userNotifications: UserNotification[]) {
        const userNotification = userNotifications.find(x => x.account.id === this.account.info.id);
        if (userNotification && userNotification.notifications) {
            let orderedNotifications = [...userNotification.notifications].reverse();
            for (let n of orderedNotifications) {
                let cwPolicy = this.toolsService.checkContentWarning(n.status);
                const notificationWrapper = new NotificationWrapper(n, this.account.info, cwPolicy.applyCw, cwPolicy.hide);
                if (!this.notifications().find(x => x.wrapperId === notificationWrapper.wrapperId)) {
                    this.notifications.update(arr => {
                        const copy = [...arr];
                        copy.unshift(notificationWrapper);
                        return copy;
                    });
                }
            }
        }
        this.lastId = userNotification.lastNotificationsId;
        this.userNotificationService.markNotificationAsRead(this.account.info);
    }


    onScroll() {
        var element = this.statustream().nativeElement as HTMLElement;
        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;

        if (atBottom && !this.isProcessingInfiniteScroll) {
            this.scrolledToBottom();
        }
    }

    private scrolledErrorOccured = false;
    private scrolledToBottom() {
        if (this.isLoading() || this.maxReached || this.notifications().length === 0 || this.scrolledErrorOccured) return;

        this.isLoading.set(true);
        this.isProcessingInfiniteScroll = true;

        this.mastodonService.getNotifications(this.account.info, ['mention'], this.lastId)
            .then((notifications: Notification[]) => {
                if (notifications.length === 0) {
                    this.maxReached = true;
                    return;
                }

                for (const s of notifications) {
                    let cwPolicy = this.toolsService.checkContentWarning(s.status);
                    const wrapper = new NotificationWrapper(s, this.account.info, cwPolicy.applyCw, cwPolicy.hide);
                    if (!this.notifications().find(x => x.wrapperId === wrapper.wrapperId)) {
                        this.notifications.update(arr => {
                            const copy = [...arr];
                            copy.push(wrapper);
                            return copy;
                        });
                    }
                }

                this.lastId = notifications[notifications.length - 1].id;
            })
            .catch(err => {
                this.scrolledErrorOccured = true;
                setTimeout(() => {
                    this.scrolledErrorOccured = false;
                }, 5000);
                
                this.notificationService.notifyHttpError(err, this.account.info);
            })
            .then(() => {
                this.isLoading.set(false);
                this.isProcessingInfiniteScroll = false;
            });
    }

    applyGoToTop(): boolean {
        const stream = this.statustream().nativeElement as HTMLElement;
        setTimeout(() => {
            scrollToTopAnimated(stream);
        }, 0);
        return false;
    }
}

export class NotificationWrapper {
    constructor(notification: Notification, provider: AccountInfo, applyCw: boolean, hideStatus: boolean) {
        this.type = notification.type;
        switch (this.type) {
            case 'mention':
            case 'reblog':
            case 'favourite':
            case 'poll':
            case 'update':
                this.status = new StatusWrapper(notification.status, provider, applyCw, hideStatus);
                break;
        }
        this.account = notification.account;
        this.target = notification.target;
        this.wrapperId = `${this.type}-${notification.id}`;
        this.notification = notification;
        this.provider = provider;
    }

    provider: AccountInfo;
    notification: Notification;
    wrapperId: string;
    account: Account;
    target: Account;
    status: StatusWrapper;
    type: 'mention' | 'reblog' | 'favourite' | 'follow' | 'poll' | 'follow_request' | 'move' | 'update';
}