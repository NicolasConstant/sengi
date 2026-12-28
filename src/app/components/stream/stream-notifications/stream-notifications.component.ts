import { Component, ElementRef, ChangeDetectionStrategy, inject, input, viewChild, signal, OnInit, OnDestroy } from '@angular/core';
import { Observable, Subscription } from 'rxjs';

import { Notification } from '../../../services/models/mastodon.interfaces';
import { StreamElement, StreamTypeEnum } from '../../../states/streams.state';
import { OpenThreadEvent, ToolsService } from '../../../services/tools.service';
import { MastodonService } from '../../../services/mastodon.service';
import { UserNotificationService, UserNotification } from '../../../services/user-notification.service';
import { NotificationWrapper } from '../../floating-column/manage-account/notifications/notifications.component';
import { AccountInfo } from '../../../states/accounts.state';
import { NotificationService } from '../../../services/notification.service';
import { StreamingService, StatusUpdate, EventEnum } from '../../../services/streaming.service';
import { BrowseBase } from '../../common/browse-base';
import { scrollToTopAnimated } from '../../../tools/scroll.tools';
import { NotificationComponent } from '../../floating-column/manage-account/notifications/notification/notification.component';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-stream-notifications',
    templateUrl: './stream-notifications.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./stream-notifications.component.scss'],
    imports: [NotificationComponent, WaitingAnimationComponent],
})
export class StreamNotificationsComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly streamingService = inject(StreamingService);
    private readonly notificationService = inject(NotificationService);
    private readonly userNotificationService = inject(UserNotificationService);
    private readonly mastodonService = inject(MastodonService);
    private readonly toolsService = inject(ToolsService);

    readonly displayingNotifications = signal(true);
    readonly displayingMentions = signal(false);

    readonly notifications = signal<NotificationWrapper[]>([]);
    readonly mentions = signal<NotificationWrapper[]>([]);

    readonly streamElement = input<StreamElement>();
    readonly goToTop = input<Observable<void>>(undefined);

    public readonly notificationstream = viewChild<ElementRef>('notificationstream');
    public readonly mentionstream = viewChild<ElementRef>('mentionstream');

    private nbStatusPerIteration: number = 20;
    private account: AccountInfo;

    private goToTopSubscription: Subscription;
    private mentionsSubscription: Subscription;
    private notificationSubscription: Subscription;

    readonly isMentionsLoading = signal<boolean>(false);
    mentionsMaxReached: boolean;
    lastMentionId: string;

    readonly isNotificationsLoading = signal(true);
    notificationsMaxReached: boolean;
    lastNotificationId: string;

    ngOnInit() {
        this.goToTopSubscription = this.goToTop().subscribe(() => {
            this.applyGoToTop();
        });

        this.loadNotifications();
    }

    ngOnDestroy(): void {
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
        if (this.mentionsSubscription) this.mentionsSubscription.unsubscribe();
        if (this.notificationSubscription) this.notificationSubscription.unsubscribe();
    }

    private applyGoToTop(): boolean {
        let stream: HTMLElement;
        if (this.displayingNotifications()) {
            this.notifications.update((arr) => arr.slice(0, 2 * this.nbStatusPerIteration));
            stream = this.notificationstream().nativeElement as HTMLElement;
        } else {
            this.mentions.update((arr) => arr.slice(0, 2 * this.nbStatusPerIteration));
            stream = this.mentionstream().nativeElement as HTMLElement;
        }

        setTimeout(() => {
            scrollToTopAnimated(stream);
        }, 0);

        return false;
    }

    private loadMentions(userNotifications: UserNotification[]) {
        if (!userNotifications) return;

        const userNotification = userNotifications.find((x) => x.account.id === this.account.id);

        if (!userNotification) return;

        const mentions = userNotification.mentions
            .map((x) => {
                const cwPolicy = this.toolsService.checkContentWarning(x.status);
                return new NotificationWrapper(x, this.account, cwPolicy.applyCw, cwPolicy.hide);
            })
            .reverse();
        this.lastMentionId = userNotification.lastMentionsId;

        if (!mentions) return;

        mentions.forEach((mention) => {
            if (!this.mentions().find((x) => x.wrapperId === mention.wrapperId)) {
                this.mentions.update((arr) => {
                    arr.unshift(mention);
                    return [...arr];
                });
            }
        });
    }

    loadNotifications(): any {
        this.account = this.toolsService.getAccountById(this.streamElement().accountId);

        this.mentionsSubscription = this.userNotificationService.userNotifications.subscribe((userNotifications: UserNotification[]) => {
            this.loadMentions(userNotifications);
        });

        this.mastodonService
            .getNotifications(this.account, [], null, null, 10)
            .then((notifications: Notification[]) => {
                this.isNotificationsLoading.set(false);

                const wrappedNotification = notifications.map((x) => {
                    const cwPolicy = this.toolsService.checkContentWarning(x.status);
                    return new NotificationWrapper(x, this.account, cwPolicy.applyCw, cwPolicy.hide);
                });

                this.notifications.set(
                    wrappedNotification.filter((x) => x.type !== 'mention' || (x.type === 'mention' && x.status.status !== null)),
                );

                this.lastNotificationId = this.notifications()[this.notifications().length - 1].notification.id;
            })
            .catch((err) => {
                this.isNotificationsLoading.set(false);
            })
            .then(() => {
                const streamElement = new StreamElement(
                    StreamTypeEnum.personnal,
                    'activity',
                    this.account.id,
                    null,
                    null,
                    null,
                    this.account.instance,
                );

                const streaming = this.streamingService.getStreaming(this.account, streamElement);
                this.notificationSubscription = streaming.statusUpdateSubjet.subscribe((notification: StatusUpdate) => {
                    if (notification && notification.type === EventEnum.notification) {
                        const cwPolicy = this.toolsService.checkContentWarning(notification.status);
                        const n = new NotificationWrapper(notification.notification, this.account, cwPolicy.applyCw, cwPolicy.hide);
                        this.notifications.update((arr) => {
                            arr.unshift(n);
                            return [...arr];
                        });
                    }
                });
            })
            .catch((err) => {});
    }

    select(value: 'all' | 'mentions'): boolean {
        if (value === 'all') {
            if (this.displayingNotifications() === true) {
                this.applyGoToTop();
            } else {
                this.displayingMentions.set(false);
                setTimeout(() => {
                    this.displayingNotifications.set(true);
                }, 150);
            }
        } else {
            if (this.displayingMentions() === true) {
                this.applyGoToTop();
            } else {
                this.displayingNotifications.set(false);
                setTimeout(() => {
                    this.displayingMentions.set(true);
                }, 150);
            }
        }
        return false;
    }

    onScroll() {
        let element = this.notificationstream().nativeElement as HTMLElement;
        if (this.displayingMentions()) {
            element = this.mentionstream().nativeElement as HTMLElement;
        }

        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;

        if (atBottom) {
            if (this.displayingMentions()) {
                this.mentionsScrolledToBottom();
            } else {
                this.notificationsScrolledToBottom();
            }
        }
    }

    private scrolledErrorOccured = false;
    notificationsScrolledToBottom(): any {
        if (this.isNotificationsLoading() || this.notificationsMaxReached || this.notifications().length === 0 || this.scrolledErrorOccured)
            return;

        this.isNotificationsLoading.set(true);

        this.mastodonService
            .getNotifications(this.account, ['update'], this.lastNotificationId)
            .then((result: Notification[]) => {
                if (result.length === 0) {
                    this.notificationsMaxReached = true;
                    return;
                }

                for (const s of result) {
                    const cwPolicy = this.toolsService.checkContentWarning(s.status);
                    const wrapper = new NotificationWrapper(s, this.account, cwPolicy.applyCw, cwPolicy.hide);
                    this.notifications.update((arr) => [...arr, wrapper]);
                }

                this.lastNotificationId = result[result.length - 1].id;
            })
            .catch((err) => {
                this.scrolledErrorOccured = true;
                setTimeout(() => {
                    this.scrolledErrorOccured = false;
                }, 5000);

                this.notificationService.notifyHttpError(err, this.account);
            })
            .then(() => {
                this.isNotificationsLoading.set(false);
            });
    }

    mentionsScrolledToBottom(): any {
        if (this.isMentionsLoading() || this.mentionsMaxReached || this.mentions().length === 0 || this.scrolledErrorOccured) return;

        this.isMentionsLoading.set(true);

        this.mastodonService
            .getNotifications(
                this.account,
                ['follow', 'favourite', 'reblog', 'poll', 'follow_request', 'move', 'update', 'quote', 'quoted_update'],
                this.lastMentionId,
            )
            .then((result: Notification[]) => {
                if (result.length === 0) {
                    this.mentionsMaxReached = true;
                    return;
                }

                for (const s of result) {
                    const cwPolicy = this.toolsService.checkContentWarning(s.status);
                    const wrapper = new NotificationWrapper(s, this.account, cwPolicy.applyCw, cwPolicy.hide);
                    this.mentions.update((arr) => [...arr, wrapper]);
                }

                this.lastMentionId = result[result.length - 1].id;
            })
            .catch((err) => {
                this.scrolledErrorOccured = true;
                setTimeout(() => {
                    this.scrolledErrorOccured = false;
                }, 5000);

                this.notificationService.notifyHttpError(err, this.account);
            })
            .then(() => {
                this.isMentionsLoading.set(false);
            });
    }

    focus(): boolean {
        setTimeout(() => {
            let element: HTMLElement;
            if (this.displayingMentions()) {
                element = this.mentionstream().nativeElement as HTMLElement;
            } else {
                element = this.notificationstream().nativeElement as HTMLElement;
            }
            element.focus({ preventScroll: true });
        }, 0);
        return false;
    }
}
