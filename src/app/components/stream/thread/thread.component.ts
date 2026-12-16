import {
    Component,
    Input,
    EventEmitter,
    ElementRef,
    ChangeDetectionStrategy,
    inject,
    input,
    viewChildren,
    viewChild,
    signal,
    OnInit,
    OnDestroy,
} from '@angular/core';
import { HttpErrorResponse, HttpClient, HttpHeaders } from '@angular/common/http';
import { Subscription, lastValueFrom } from 'rxjs';

import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { ToolsService, OpenThreadEvent } from '../../../services/tools.service';
import { Results, Context, Status } from '../../../services/models/mastodon.interfaces';
import { NotificationService, NewReplyData } from '../../../services/notification.service';
import { AccountInfo } from '../../../states/accounts.state';
import { StatusWrapper } from '../../../models/common.model';
import { StatusComponent } from '../status/status.component';
import scrollIntoView from 'scroll-into-view-if-needed';
import { UserNotificationService, UserNotification } from '../../../services/user-notification.service';
import { TimeLineModeEnum } from '../../../states/settings.state';
import { BrowseBase } from '../../common/browse-base';
import { SettingsService } from '../../../services/settings.service';
import { scrollToTopAnimated } from '../../../tools/scroll.tools';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-thread',
    templateUrl: '../stream-statuses/stream-statuses.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../stream-statuses/stream-statuses.component.scss'],
    imports: [StatusComponent, WaitingAnimationComponent],
})
export class ThreadComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly settingsService = inject(SettingsService);
    private readonly httpClient = inject(HttpClient);
    private readonly notificationService = inject(NotificationService);
    private readonly userNotificationService = inject(UserNotificationService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);

    readonly statuses = signal<StatusWrapper[]>([]);
    private readonly _displayError = signal<string | undefined>(undefined); //TODO: check this
    get displayError(): string | undefined {
        return this._displayError();
    }
    readonly isLoading = signal(true);
    isThread = true;
    readonly hasContentWarnings = signal<boolean>(false);
    private remoteStatusFetchingDisabled = false;

    readonly context = signal<'thread'>('thread');

    readonly numNewItems = signal<number | undefined>(undefined); //html compatibility only
    readonly bufferStream = signal<Status[]>([]); //html compatibility only
    streamPositionnedAtTop: boolean = true; //html compatibility only
    readonly timelineLoadingMode = signal<TimeLineModeEnum | undefined>(TimeLineModeEnum.OnTop); //html compatibility only

    private lastThreadEvent: OpenThreadEvent;

    readonly refreshEventEmitter = input<EventEmitter<any>>(undefined);
    readonly goToTopEventEmitter = input<EventEmitter<any>>(undefined);

    @Input()
    set currentThread(thread: OpenThreadEvent) {
        if (thread) {
            this.lastThreadEvent = thread;
            this.getThread(thread);
        }
    }

    readonly statusChildren = viewChildren(StatusComponent);

    private newPostSub: Subscription;
    private hideAccountSubscription: Subscription;
    private deleteStatusSubscription: Subscription;
    private refreshSubscription: Subscription;
    private goToTopSubscription: Subscription;
    private responseSubscription: Subscription;

    ngOnInit() {
        const settings = this.settingsService.getSettings();
        this.remoteStatusFetchingDisabled = settings.disableRemoteStatusFetching;

        const refreshEventEmitter = this.refreshEventEmitter();
        if (refreshEventEmitter) {
            this.refreshSubscription = refreshEventEmitter.subscribe(() => {
                this.refresh();
            });
        }

        const goToTopEventEmitter = this.goToTopEventEmitter();
        if (goToTopEventEmitter) {
            this.goToTopSubscription = goToTopEventEmitter.subscribe(() => {
                this.goToTop();
            });
        }

        this.newPostSub = this.notificationService.newRespondPostedStream.subscribe((replyData: NewReplyData) => {
            if (replyData) {
                const repondingStatus = this.statuses().find((x) => x.status.id === replyData.uiStatusId);
                const responseStatus = replyData.response;
                if (repondingStatus && this.statuses()[0]) {
                    this.statuses.update((arr) => [...arr, responseStatus]);
                }
            }
        });

        this.hideAccountSubscription = this.notificationService.hideAccountUrlStream.subscribe((accountUrl: string) => {
            if (accountUrl) {
                this.statuses.update((arr) =>
                    arr.filter((x) => {
                        if (x.status.reblog) {
                            return x.status.reblog.account.url != accountUrl;
                        } else {
                            return x.status.account.url != accountUrl;
                        }
                    }),
                );
            }
        });

        this.deleteStatusSubscription = this.notificationService.deletedStatusStream.subscribe((status: StatusWrapper) => {
            if (status) {
                this.statuses.update((arr) =>
                    arr.filter((x) => {
                        return !(
                            x.status.url.replace('https://', '').split('/')[0] === status.provider.instance &&
                            x.status.id === status.status.id
                        );
                    }),
                );
            }
        });

        this.responseSubscription = this.userNotificationService.userNotifications.subscribe((userNotifications: UserNotification[]) => {
            userNotifications.forEach((x) => {
                x.mentions.forEach((y) => {
                    if (y.status) {
                        if (
                            this.statuses()
                                .map((z) => z.status.id)
                                .includes(y.status.in_reply_to_id) &&
                            !this.statuses()
                                .map((z) => z.status.uri)
                                .includes(y.status.uri)
                        ) {
                            const cwResult = this.toolsService.checkContentWarning(y.status);
                            this.statuses.update((arr) => [
                                ...arr,
                                new StatusWrapper(y.status, x.account, cwResult.applyCw, cwResult.hide),
                            ]);
                            return;
                        }
                    }
                });
            });
        });
    }

    ngOnDestroy(): void {
        if (this.newPostSub) this.newPostSub.unsubscribe();
        if (this.hideAccountSubscription) this.hideAccountSubscription.unsubscribe();
        if (this.deleteStatusSubscription) this.deleteStatusSubscription.unsubscribe();
        if (this.refreshSubscription) this.refreshSubscription.unsubscribe();
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
        if (this.responseSubscription) this.responseSubscription.unsubscribe();
    }

    public readonly statustream = viewChild<ElementRef>('statusstream');
    goToTop(): any {
        const stream = this.statustream().nativeElement as HTMLElement;
        setTimeout(() => {
            scrollToTopAnimated(stream);
        }, 0);
    }

    private getThread(openThreadEvent: OpenThreadEvent) {
        this.statuses.set([]);
        this._displayError.set(null);

        const currentAccount = this.toolsService.getSelectedAccounts()[0];

        const status = openThreadEvent.status;
        const sourceAccount = openThreadEvent.sourceAccount;

        if (status.visibility === 'public' || status.visibility === 'unlisted') {
            const statusPromise = this.toolsService
                .getInstanceInfo(currentAccount)
                .then((instance) => {
                    let version: 'v1' | 'v2' = 'v1';
                    if (instance.major >= 3) version = 'v2';
                    return this.mastodonService.search(currentAccount, status.uri, version, true);
                })
                .then((result: Results) => {
                    let retrievedStatus: Status = null;
                    if (result.statuses.length === 1) {
                        retrievedStatus = result.statuses[0];
                    } else if (result.statuses.length > 1) {
                        retrievedStatus = result.statuses.find(({ uri }) => uri === status.uri);
                    }
                    if (retrievedStatus) {
                        return retrievedStatus;
                    }
                    throw new Error('could not find status');
                });

            this.retrieveThread(currentAccount, statusPromise);
        } else if (sourceAccount && sourceAccount.id === currentAccount.id) {
            const statusPromise = Promise.resolve(status);
            this.retrieveThread(currentAccount, statusPromise);
        } else {
            this.isLoading.set(false);
            this._displayError.set(`You need to use your account ${sourceAccount.username}@${sourceAccount.instance} to show this thread`);
        }
    }

    private retrieveThread(currentAccount: AccountInfo, pipeline: Promise<Status>) {
        pipeline
            .then((status: Status) => {
                return this.mastodonService
                    .getStatusContext(currentAccount, status.id)
                    .then((context: Context) => {
                        const contextStatuses = [...context.ancestors, status, ...context.descendants];
                        const position = context.ancestors.length;

                        const localStatuses = [];
                        for (let i = 0; i < contextStatuses.length; i++) {
                            const s = contextStatuses[i];
                            const cwPolicy = this.toolsService.checkContentWarning(s);
                            const wrapper = new StatusWrapper(cwPolicy.status, currentAccount, cwPolicy.applyCw, cwPolicy.hide);

                            if (i == position) wrapper.isSelected = true;

                            localStatuses.push(wrapper);
                        }
                        return localStatuses;
                    })
                    .then(async (localStatuses: StatusWrapper[]) => {
                        const remoteStatuses = await this.retrieveRemoteThread(status);
                        const unknownStatuses = remoteStatuses.filter((x) => !localStatuses.find((y) => y.status.uri == x.uri));

                        for (const s of unknownStatuses) {
                            const cwPolicy = this.toolsService.checkContentWarning(s);
                            const wrapper = new StatusWrapper(s, null, cwPolicy.applyCw, cwPolicy.hide);
                            wrapper.isRemote = true;
                            localStatuses.push(wrapper);
                        }

                        localStatuses.sort((a, b) => {
                            if (a.status.created_at > b.status.created_at) return 1;
                            if (a.status.created_at < b.status.created_at) return -1;
                            return 0;
                        });

                        this.statuses.set(localStatuses);
                        this.hasContentWarnings.set(this.statuses().filter((x) => x.applyCw).length > 1);
                        const newPosition = this.statuses().findIndex((x) => x.isSelected);
                        return newPosition;
                    });
            })
            .then((position: number) => {
                setTimeout(() => {
                    const el = this.statusChildren()[position];
                    //el.elem.nativeElement.scrollIntoViewIfNeeded({ behavior: 'auto', block: 'start', inline: 'nearest' });
                    scrollIntoView(el.elem.nativeElement, { behavior: 'smooth', block: 'nearest' });
                }, 250);
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, currentAccount);
            })
            .then(() => {
                this.isLoading.set(false);
            });
    }

    private async retrieveRemoteThread(status: Status): Promise<Status[]> {
        if (this.remoteStatusFetchingDisabled) return [];

        try {
            const url = status.url;
            const splitUrl = url.replace('https://', '').split('/');
            let id = splitUrl[splitUrl.length - 1];
            const instance = splitUrl[0];

            //Pleroma
            if (url.includes('/objects/')) {
                const webpage = await lastValueFrom(this.httpClient.get(url, { responseType: 'text' }));
                id = webpage.split(`<meta content="https://${instance}/notice/`)[1].split('" property="og:url"')[0];
            }

            const context = await this.mastodonService.getRemoteStatusContext(instance, id);
            const remoteStatuses = [...context.ancestors, ...context.descendants];
            remoteStatuses.forEach((s) => {
                if (!s.account.acct.includes('@')) {
                    s.account.acct += `@${instance}`;
                }
            });
            return remoteStatuses;
        } catch (err) {
            return [];
        }
    }

    refresh(): any {
        this.isLoading.set(true);
        this._displayError.set(null);
        this.statuses.set([]);
        this.getThread(this.lastThreadEvent);
    }

    onScroll() {
        //Do nothing
    }

    removeCw(): boolean {
        const statuses = this.statusChildren();
        statuses.forEach((x) => {
            x.removeContentWarning();
            if (x.isSelected) {
                setTimeout(() => {
                    scrollIntoView(x.elem.nativeElement, { behavior: 'auto', block: 'nearest' });
                }, 0);
            }
        });
        this.hasContentWarnings.set(false);
        return false;
    }
}
