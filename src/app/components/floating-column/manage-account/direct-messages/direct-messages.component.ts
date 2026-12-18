import { Component, Input, ElementRef, ChangeDetectionStrategy, inject, viewChild, signal, OnInit, OnDestroy } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUserFriends } from '@fortawesome/free-solid-svg-icons';

import { AccountWrapper } from '../../../../models/account.models';
import { OpenThreadEvent, ToolsService } from '../../../../services/tools.service';
import { StatusWrapper } from '../../../../models/common.model';
import { NotificationService } from '../../../../services/notification.service';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { Conversation } from '../../../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../../../states/accounts.state';
import { BrowseBase } from '../../../common/browse-base';
import { scrollToTopAnimated } from '../../../../tools/scroll.tools';
import { StatusComponent } from '../../../stream/status/status.component';
import { WaitingAnimationComponent } from '../../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-direct-messages',
    templateUrl: './direct-messages.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../../../stream/stream-statuses/stream-statuses.component.scss', './direct-messages.component.scss'],
    imports: [FaIconComponent, StatusComponent, WaitingAnimationComponent],
})
export class DirectMessagesComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly toolsService = inject(ToolsService);
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);

    faUserFriends = faUserFriends;

    readonly conversations = signal<ConversationWrapper[]>([]);
    displayError: string;
    readonly isLoading = signal<boolean>(true);
    isThread = false;
    hasContentWarnings = false;

    private isProcessingInfiniteScroll: boolean;

    private maxReached = false;
    private _account: AccountWrapper;

    @Input()
    set account(acc: AccountWrapper) {
        this._account = acc;
        this.getDirectMessages();
    }
    get account(): AccountWrapper {
        return this._account;
    }

    public readonly statustream = viewChild<ElementRef>('statusstream');

    ngOnInit() {}

    ngOnDestroy() {}

    private reset() {
        this.isLoading.set(true);
        this.conversations.set([]);
        this.maxReached = false;
    }

    private getDirectMessages() {
        this.reset();

        this.mastodonService
            .getConversations(this.account.info)
            .then((conversations: Conversation[]) => {
                for (const c of conversations) {
                    const cwPolicy = this.toolsService.checkContentWarning(c.last_status);
                    const wrapper = new ConversationWrapper(c, this.account.info, this.account.avatar, cwPolicy.applyCw, cwPolicy.hide);
                    this.conversations.update((arr) => [...arr, wrapper]);
                }
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, this.account.info);
            })
            .then(() => {
                this.isLoading.set(false);
            });
    }

    onScroll() {
        const element = this.statustream().nativeElement as HTMLElement;
        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;

        if (atBottom && !this.isProcessingInfiniteScroll) {
            this.scrolledToBottom();
        }
    }

    private scrolledErrorOccured = false;
    private scrolledToBottom() {
        if (this.isLoading() || this.maxReached || this.scrolledErrorOccured) return;

        const maxId = this.conversations()[this.conversations().length - 1].conversation.last_status.id;

        this.isLoading.set(true);
        this.isProcessingInfiniteScroll = true;
        this.mastodonService
            .getConversations(this.account.info, maxId)
            .then((conversations: Conversation[]) => {
                if (conversations.length === 0) {
                    this.maxReached = true;
                    return;
                }

                for (const c of conversations) {
                    const cwPolicy = this.toolsService.checkContentWarning(c.last_status);
                    const wrapper = new ConversationWrapper(c, this.account.info, this.account.avatar, cwPolicy.applyCw, cwPolicy.hide);
                    this.conversations.update((arr) => [...arr, wrapper]);
                }
            })
            .catch((err) => {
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

class ConversationWrapper {
    constructor(
        public conversation: Conversation,
        public provider: AccountInfo,
        public userAvatar: string,
        applyCw: boolean,
        hideStatus: boolean,
    ) {
        this.lastStatus = new StatusWrapper(conversation.last_status, provider, applyCw, hideStatus);
    }

    lastStatus: StatusWrapper;
}
