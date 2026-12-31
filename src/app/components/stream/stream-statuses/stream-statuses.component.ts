import { Component, Input, ChangeDetectionStrategy, inject, OnInit, OnDestroy } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription } from 'rxjs';
import { Store } from '@ngxs/store';

import { StreamElement, StreamTypeEnum } from '../../../states/streams.state';
import { AccountInfo } from '../../../states/accounts.state';
import { StreamingService, EventEnum, StatusUpdate } from '../../../services/streaming.service';
import { Status } from '../../../services/models/mastodon.interfaces';
import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../services/notification.service';
import { ToolsService } from '../../../services/tools.service';
import { StatusWrapper } from '../../../models/common.model';
import { TimeLineModeEnum } from '../../../states/settings.state';
import { TimelineBase } from '../../common/timeline-base';
import { SettingsService } from '../../../services/settings.service';
import { StatusComponent } from '../status/status.component';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-stream-statuses',
    templateUrl: './stream-statuses.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./stream-statuses.component.scss'],
    imports: [StatusComponent, WaitingAnimationComponent],
})
export class StreamStatusesComponent extends TimelineBase implements OnInit, OnDestroy {
    protected readonly settingsService = inject(SettingsService);
    protected readonly store = inject(Store);
    protected readonly toolsService: ToolsService;
    protected readonly notificationService: NotificationService;
    protected readonly streamingService = inject(StreamingService);
    protected readonly mastodonService: MastodonWrapperService;

    protected _streamElement: StreamElement;

    @Input()
    set streamElement(streamElement: StreamElement) {
        this._streamElement = streamElement;

        this.hideBoosts = streamElement.hideBoosts;
        this.hideBots = streamElement.hideBots;
        this.hideReplies = streamElement.hideReplies;

        this.load(this._streamElement);

        this.setContext(this._streamElement);
    }
    get streamElement(): StreamElement {
        return this._streamElement;
    }

    private goToTopSubscription: Subscription;
    private streamsSubscription: Subscription;
    private hideAccountSubscription: Subscription;
    private deleteStatusSubscription: Subscription;
    private streams$: Observable<StreamElement[]>;

    constructor() {
        const toolsService = inject(ToolsService); //TODO: revamp the injection
        const notificationService = inject(NotificationService);
        const mastodonService = inject(MastodonWrapperService);

        super(toolsService, notificationService, mastodonService);
        this.toolsService = toolsService;
        this.notificationService = notificationService;
        this.mastodonService = mastodonService;

        this.streams$ = this.store.select((state) => state.streamsstatemodel.streams);
    }

    ngOnInit() {
        const settings = this.settingsService.getSettings();
        this.timelineLoadingMode.set(settings.timelineMode);

        this.goToTopSubscription = this.goToTop().subscribe(() => {
            this.applyGoToTop();
        });

        this.streamsSubscription = this.streams$.subscribe((streams: StreamElement[]) => {
            const updatedStream = streams.find((x) => x.id === this.streamElement.id);
            if (!updatedStream) return;

            if (
                this.hideBoosts !== updatedStream.hideBoosts ||
                this.hideBots !== updatedStream.hideBots ||
                this.hideReplies !== updatedStream.hideReplies
            ) {
                this.streamElement = updatedStream;
            }

            // Ensure clean state on drag&drop
            setTimeout(() => {
                const element = this.statustream()?.nativeElement as HTMLElement | undefined;
                if (element && element.scrollTop === 0 && !this.streamPositionnedAtTop) {
                    this.scrolledToTop();
                }
            });
        });

        this.hideAccountSubscription = this.notificationService.hideAccountUrlStream.subscribe((accountUrl: string) => {
            if (accountUrl) {
                this.statuses.update((list) =>
                    list.filter((x) => {
                        if (x.status.reblog) {
                            return x.status.reblog.account.url != accountUrl;
                        } else {
                            return x.status.account.url != accountUrl;
                        }
                    }),
                );

                this.bufferStream.update((list) =>
                    list.filter((x) => {
                        if (x.reblog) {
                            return x.reblog.account.url != accountUrl;
                        } else {
                            return x.account.url != accountUrl;
                        }
                    }),
                );
            }
        });

        this.deleteStatusSubscription = this.notificationService.deletedStatusStream.subscribe((status: StatusWrapper) => {
            if (status) {
                this.statuses.update((list) =>
                    list.filter((x) => {
                        return !(
                            x.status.url.replace('https://', '').split('/')[0] === status.provider.instance &&
                            x.status.id === status.status.id
                        );
                    }),
                );
            }
        });

        this.numNewItems.set(0);
    }

    ngOnDestroy() {
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
        if (this.streamsSubscription) this.streamsSubscription.unsubscribe();
        if (this.hideAccountSubscription) this.hideAccountSubscription.unsubscribe();
        if (this.deleteStatusSubscription) this.deleteStatusSubscription.unsubscribe();
    }

    private setContext(streamElement: StreamElement) {
        switch (streamElement.type) {
            case StreamTypeEnum.global:
            case StreamTypeEnum.local:
            case StreamTypeEnum.tag:
                this.context.set('public');
                break;
            case StreamTypeEnum.personnal:
            case StreamTypeEnum.list:
                this.context.set('home');
                break;
            case StreamTypeEnum.activity:
            case StreamTypeEnum.directmessages:
                this.context.set('notifications');
                break;
        }
    }

    refresh(): any {
        this.load(this._streamElement);
    }

    protected load(streamElement: StreamElement) {
        this.resetStream();

        if (this.userLocked()) {
            const splitedUserName = streamElement.accountId.split('@');
            const user = splitedUserName[0];
            const instance = splitedUserName[1];
            this.account = this.getRegisteredAccounts().find((x) => x.username == user && x.instance == instance);
        } else {
            this.account = this.toolsService.getSelectedAccounts()[0];
        }

        this.retrieveToots();
        this.launchWebsocket();
    }

    private resetStream() {
        this.statuses.set([]);
        this.bufferStream.set([]);
        this.numNewItems.set(0);
        if (this.websocketStreaming) this.websocketStreaming.dispose();
    }

    private launchWebsocket(): void {
        this.websocketStreaming = this.streamingService.getStreaming(this.account, this._streamElement);
        this.websocketStreaming.statusUpdateSubjet.subscribe((update: StatusUpdate) => {
            if (update) {
                if (update.type === EventEnum.update) {
                    if (!this.statuses().find((x) => x.status.id == update.status.id)) {
                        if (
                            (this.streamPositionnedAtTop || this.timelineLoadingMode() === TimeLineModeEnum.Continuous) &&
                            this.timelineLoadingMode() !== TimeLineModeEnum.SlowMode
                        ) {
                            if (this.isFiltered(update.status)) {
                                return;
                            }

                            const cwPolicy = this.toolsService.checkContentWarning(update.status);
                            const wrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
                            this.statuses.update((arr) => [wrapper, ...arr]);
                        } else {
                            this.bufferStream.update((arr) => [...arr, update.status]);
                            this.numNewItems.update((n) => n + 1);
                        }
                    }
                } else if (update.type === EventEnum.delete) {
                    try {
                        this.statuses.update((list) =>
                            list.filter((x) => !(x.status.id === update.messageId && this.account.id === update.account.id)),
                        );
                        this.bufferStream.update((list) =>
                            list.filter(
                                (x) =>
                                    !(x.id === update.messageId && x.url.replace('https://', '').split('/')[0] === update.account.instance),
                            ),
                        );
                    } catch (err) {
                        console.group('Delete Error');
                        console.error(err);
                        console.error(this.bufferStream());
                        console.groupEnd();
                    }
                }
            }

            this.checkAndCleanUpStream();
        });
    }

    protected statusProcessOnGoToTop() {
        this.statuses.update((arr) => {
            if (arr.length > 2 * this.streamingService.nbStatusPerIteration) {
                return arr.slice(0, 2 * this.streamingService.nbStatusPerIteration);
            }
            return arr;
        });
    }

    textSelected(): void {
        console.warn(`status comp: textSelected`); //TODO
    }

    protected scrolledToTop() {
        this.streamPositionnedAtTop = true;

        if (this.timelineLoadingMode() !== TimeLineModeEnum.SlowMode) {
            this.loadBuffer();
        }
    }

    loadBuffer(): boolean {
        if (this.bufferWasCleared) {
            this.statuses.set([]);
            this.bufferWasCleared = false;
        }

        for (const status of this.bufferStream()) {
            if (this.isFiltered(status)) {
                continue;
            }

            const cwPolicy = this.toolsService.checkContentWarning(status);
            const wrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
            this.statuses.update((arr) => [wrapper, ...arr]);
        }

        this.bufferStream.set([]);
        this.numNewItems.set(0);
        return false;
    }

    protected getNextStatuses(): Promise<Status[]> {
        const statuses = this.statuses();
        const lastStatus = statuses[statuses.length - 1];

        return this.mastodonService
            .getTimeline(
                this.account,
                this._streamElement.type,
                lastStatus.status.id,
                null,
                this.streamingService.nbStatusPerIteration,
                this._streamElement.tag,
                this._streamElement.listId,
            )
            .then((status: Status[]) => {
                return status.filter((x) => !this.isFiltered(x));
            });
    }

    private isFiltered(status: Status): boolean {
        if (this.streamElement.hideBoosts) {
            if (status.reblog) {
                return true;
            }
        }
        if (this.streamElement.hideBots) {
            if (status.account.bot) {
                return true;
            }
        }
        if (this.streamElement.hideReplies) {
            if (status.in_reply_to_account_id && status.account.id !== status.in_reply_to_account_id) {
                return true;
            }
        }
        return false;
    }

    private getRegisteredAccounts(): AccountInfo[] {
        const regAccounts = <AccountInfo[]>this.store.snapshot().registeredaccounts.accounts;
        return regAccounts;
    }

    // @ViewChildren('status') private statusEls: QueryList<ElementRef>;
    focus(): boolean {
        setTimeout(() => {
            const element = this.statustream().nativeElement as HTMLElement;
            element.focus({ preventScroll: true });
        }, 0);
        return false;
    }

    private retrieveToots(): void {
        this.mastodonService
            .getTimeline(
                this.account,
                this._streamElement.type,
                null,
                null,
                this.streamingService.nbStatusPerIteration,
                this._streamElement.tag,
                this._streamElement.listId,
            )
            .then((results: Status[]) => {
                this.isLoading.set(false);
                for (const s of results) {
                    if (this.isFiltered(s)) {
                        continue;
                    }

                    const cwPolicy = this.toolsService.checkContentWarning(s);
                    const wrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
                    this.statuses.update((arr) => [...arr, wrapper]);
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, this.account);
            });
    }

    private checkAndCleanUpStream(): void {
        if (this.streamPositionnedAtTop && this.statuses().length > 3 * this.streamingService.nbStatusPerIteration) {
            this.statuses.update((arr) => arr.slice(0, 2 * this.streamingService.nbStatusPerIteration));
            this.maxReached = false;
            this.lastCallReachedMax = false;
        }

        if (this.bufferStream().length > 3 * this.streamingService.nbStatusPerIteration) {
            this.bufferWasCleared = true;
            this.bufferStream.update((arr) => arr.slice(0, 2 * this.streamingService.nbStatusPerIteration));
        }
    }
}
