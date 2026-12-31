import { Directive, ElementRef, input, viewChild, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { MastodonWrapperService } from '../../services/mastodon-wrapper.service';
import { AccountInfo } from '../../states/accounts.state';
import { StreamingWrapper } from '../../services/streaming.service';
import { NotificationService } from '../../services/notification.service';
import { ToolsService, OpenThreadEvent } from '../../services/tools.service';
import { StatusWrapper } from '../../models/common.model';
import { Status } from '../../services/models/mastodon.interfaces';
import { TimeLineModeEnum } from '../../states/settings.state';
import { scrollToTopAnimated } from '../../tools/scroll.tools';
import { BrowseBase } from './browse-base';

@Directive()
export abstract class TimelineBase extends BrowseBase {
    readonly isLoading = signal(true);
    protected maxReached = false;
    protected lastCallReachedMax = false;
    isThread = false;
    displayError: string;
    readonly hasContentWarnings = signal<boolean>(false);

    readonly timelineLoadingMode = signal<TimeLineModeEnum | undefined>(TimeLineModeEnum.OnTop);

    protected account: AccountInfo;
    protected websocketStreaming: StreamingWrapper;

    readonly context = signal<'home' | 'notifications' | 'public' | 'thread' | 'account' | undefined>(undefined);

    readonly statuses = signal<StatusWrapper[]>([]);
    readonly bufferStream = signal<Status[]>([]);
    protected bufferWasCleared: boolean;
    readonly numNewItems = signal<number | undefined>(undefined);
    streamPositionnedAtTop: boolean = true;
    protected isProcessingInfiniteScroll: boolean;

    protected hideBoosts: boolean;
    protected hideReplies: boolean;
    protected hideBots: boolean;

    readonly goToTop = input<Observable<void>>(undefined);

    readonly userLocked = input(true);

    public readonly statustream = viewChild<ElementRef>('statusstream');

    constructor(
        protected readonly toolsService: ToolsService,
        protected readonly notificationService: NotificationService,
        protected readonly mastodonService: MastodonWrapperService,
    ) {
        super();
    }

    abstract ngOnInit();
    abstract ngOnDestroy();
    protected abstract scrolledToTop();
    protected abstract statusProcessOnGoToTop();
    protected abstract getNextStatuses(): Promise<Status[]>;

    onScroll() {
        const element = this.statustream().nativeElement as HTMLElement;
        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;
        const atTop = element.scrollTop === 0;

        this.streamPositionnedAtTop = false;
        if (atBottom && !this.isProcessingInfiniteScroll) {
            this.scrolledToBottom();
        } else if (atTop) {
            this.scrolledToTop();
        }
    }

    private scrolledErrorOccured = false;
    protected scrolledToBottom() {
        if (this.isLoading() || this.maxReached || this.scrolledErrorOccured) return;

        this.isLoading.set(true);
        this.isProcessingInfiniteScroll = true;

        this.getNextStatuses()
            .then((status: Status[]) => {
                if (!status || status.length === 0 || this.maxReached) {
                    this.maxReached = true;
                    return;
                }

                if (status) {
                    for (const s of status) {
                        const cwPolicy = this.toolsService.checkContentWarning(s);
                        const wrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
                        this.statuses.update((arr) => [...arr, wrapper]);
                    }
                }

                if (this.lastCallReachedMax) {
                    this.maxReached = true;
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.scrolledErrorOccured = true;
                setTimeout(() => {
                    this.scrolledErrorOccured = false;
                }, 5000);

                this.notificationService.notifyHttpError(err, this.account);
            })
            .then(() => {
                this.isLoading.set(false);
                this.isProcessingInfiniteScroll = false;
            });
    }

    applyGoToTop(): boolean {
        this.statusProcessOnGoToTop();

        const stream = this.statustream().nativeElement as HTMLElement;
        setTimeout(() => {
            if (stream.scrollTop === 0) {
                this.scrolledToTop();
            } else {
                scrollToTopAnimated(stream);
            }
        }, 0);
        return false;
    }
}
