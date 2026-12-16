import { Component, Input, ElementRef, ChangeDetectionStrategy, inject, viewChild, OnInit, OnDestroy } from '@angular/core';

import { StatusWrapper } from '../../../../models/common.model';
import { ToolsService } from '../../../../services/tools.service';
import { AccountWrapper } from '../../../../models/account.models';
import { BookmarkResult } from '../../../../services/mastodon.service';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { Status } from '../../../../services/models/mastodon.interfaces';
import { NotificationService } from '../../../../services/notification.service';
import { TimelineBase } from '../../../../components/common/timeline-base';
import { StatusComponent } from '../../../stream/status/status.component';
import { WaitingAnimationComponent } from '../../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-bookmarks',
    templateUrl: '../../../stream/stream-statuses/stream-statuses.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../../../stream/stream-statuses/stream-statuses.component.scss', './bookmarks.component.scss'],
    imports: [StatusComponent, WaitingAnimationComponent]
})
export class BookmarksComponent extends TimelineBase implements OnInit, OnDestroy {
    protected readonly toolsService: ToolsService;
    protected readonly notificationService: NotificationService;
    protected readonly mastodonService: MastodonWrapperService;
    
    private maxId: string;
    private _accountWrapper: AccountWrapper;

    @Input('account')
    set accountWrapper(acc: AccountWrapper) {
        this._accountWrapper = acc;
        this.account = acc.info;
        this.getBookmarks();
    }
    get accountWrapper(): AccountWrapper {
        return this._accountWrapper;
    }

    public readonly statustream = viewChild<ElementRef>('statusstream');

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
    }

    ngOnDestroy() {
    }

    private reset() {
        this.isLoading.set(true);
        this.statuses.set([]);
        this.maxReached = false;        
        this.lastCallReachedMax = false;
        this.maxId = null;
    }

    private getBookmarks() {
        this.reset();

        this.mastodonService.getBookmarks(this.account)
            .then((result: BookmarkResult) => {
                this.maxId = result.max_id;

                if(!this.maxId){
                    this.lastCallReachedMax = true;
                }

                for (const s of result.bookmarked) {
                    const cwPolicy = this.toolsService.checkContentWarning(s);
                    const wrapper = new StatusWrapper(cwPolicy.status, this.account, cwPolicy.applyCw, cwPolicy.hide);
                    this.statuses.update(arr => [...arr, wrapper]);
                }
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account);
            })
            .then(() => {
                this.isLoading.set(false);
            });
    }

    protected getNextStatuses(): Promise<Status[]> {
        if(this.lastCallReachedMax) return Promise.resolve([]);

        return this.mastodonService.getBookmarks(this.account, this.maxId)
            .then((result: BookmarkResult) => {
                const statuses = result.bookmarked;
                this.maxId = result.max_id;

                if(!this.maxId){
                    this.lastCallReachedMax = true;
                }

                return statuses;
            });
    }

    protected scrolledToTop() {}

    protected  statusProcessOnGoToTop(){}
}
