import { Component, OnInit, OnDestroy, Input, ChangeDetectionStrategy, inject, output, EventEmitter, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faAngleLeft, faAngleRight, faTimes, faRedoAlt } from '@fortawesome/free-solid-svg-icons';
import { Observable, Subscription } from 'rxjs';
import { Store } from '@ngxs/store';

import { ToolsService, OpenThreadEvent } from '../../../services/tools.service';
import { StreamElement, StreamTypeEnum } from '../../../states/streams.state';
import { AccountInfo } from '../../../states/accounts.state';
import { UserProfileComponent } from '../user-profile/user-profile.component';
import { UserFollowsComponent } from '../user-follows/user-follows.component';
import { HashtagComponent } from '../hashtag/hashtag.component';
import { ThreadComponent } from '../thread/thread.component';

@Component({
    selector: 'app-stream-overlay',
    templateUrl: './stream-overlay.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./stream-overlay.component.scss'],
    imports: [NgClass, FaIconComponent, UserProfileComponent, UserFollowsComponent, HashtagComponent, ThreadComponent],
})
export class StreamOverlayComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly toolsService = inject(ToolsService);

    faAngleLeft = faAngleLeft;
    faAngleRight = faAngleRight;
    faTimes = faTimes;
    faRedoAlt = faRedoAlt;

    readonly refreshFocused = signal<boolean>(false);
    readonly hasPreviousElements = signal<boolean>(false);
    readonly hasNextElements = signal<boolean>(false);

    readonly loadedElements = signal<OverlayBrowsing[]>([]);
    visibleElementIndex: number = -1;

    readonly closeOverlay = output<void>();

    @Input()
    set browseAccountData(accountName: string) {
        this.browseAccount(accountName);
    }

    @Input()
    set browseThreadData(openThread: OpenThreadEvent) {
        this.browseThread(openThread);
    }

    @Input()
    set browseHashtagData(hashtag: string) {
        this.browseHashtag(hashtag);
    }

    private currentlyUsedAccount: AccountInfo;
    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        this.currentlyUsedAccount = this.toolsService.getSelectedAccounts()[0];
        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            this.checkAccountChanges(accounts);
        });
    }

    checkAccountChanges(accounts: AccountInfo[]): any {
        const selectedAccount = accounts.filter((x) => x.isSelected)[0];
        this.refreshFocused.set(selectedAccount.id !== this.currentlyUsedAccount.id);
    }

    ngOnDestroy() {
        this.accountSub.unsubscribe();
    }

    close(): boolean {
        this.closeOverlay.emit();
        return false;
    }

    next(): boolean {
        if (this.visibleElementIndex >= this.loadedElements().length - 1) {
            return false;
        }

        this.loadedElements()[this.visibleElementIndex].hide();
        const newIndex = this.visibleElementIndex + 1;
        this.loadedElements()[newIndex].show();
        this.visibleElementIndex = newIndex;

        this.hasPreviousElements.set(true);
        this.hasNextElements.set(this.visibleElementIndex < this.loadedElements().length - 1);

        return false;
    }

    previous(): boolean {
        if (this.visibleElementIndex <= 0) {
            this.closeOverlay.emit();
            return false;
        }

        this.loadedElements()[this.visibleElementIndex].hide();
        const newIndex = this.visibleElementIndex - 1;
        this.loadedElements()[newIndex].show();
        this.visibleElementIndex = newIndex;

        this.hasPreviousElements.set(this.visibleElementIndex > 0);
        this.hasNextElements.set(true);

        return false;
    }

    refresh(): boolean {
        this.currentlyUsedAccount = this.toolsService.getSelectedAccounts()[0];
        this.refreshFocused.set(false);

        this.loadedElements()[this.visibleElementIndex].refresh();
        return false;
    }

    goToTop(): boolean {
        this.loadedElements()[this.visibleElementIndex].goToTop();
        return false;
    }

    browseAccount(accountName: string): void {
        if (!accountName) return;

        const newElement = new OverlayBrowsing('account', null, accountName, null);
        this.loadElement(newElement);
    }

    browseHashtag(hashtag: string): void {
        if (!hashtag) return;

        const selectedAccount = this.toolsService.getSelectedAccounts()[0];
        const hashTagElement = new StreamElement(
            StreamTypeEnum.tag,
            hashtag,
            selectedAccount.id,
            hashtag,
            null,
            null,
            selectedAccount.instance,
        );
        const newElement = new OverlayBrowsing('hashtag', hashTagElement, null, null);
        this.loadElement(newElement);
    }

    browseThread(openThread: OpenThreadEvent): any {
        if (!openThread) return;

        const newElement = new OverlayBrowsing('thread', null, null, openThread);
        this.loadElement(newElement);
    }

    browseFollows(accountName: string): void {
        if (!accountName) return;

        const newElement = new OverlayBrowsing('follows', null, accountName, null);
        this.loadElement(newElement);
    }

    browseFollowers(accountName: string): void {
        if (!accountName) return;

        const newElement = new OverlayBrowsing('followers', null, accountName, null);
        this.loadElement(newElement);
    }

    private loadElement(element: OverlayBrowsing) {
        this.currentlyUsedAccount = this.toolsService.getSelectedAccounts()[0];
        this.refreshFocused.set(false);

        if (this.visibleElementIndex >= 0) {
            this.loadedElements()[this.visibleElementIndex].hide();
            this.loadedElements.update((elements) => elements.slice(0, this.visibleElementIndex + 1));
        }

        this.visibleElementIndex = this.visibleElementIndex + 1;
        this.loadedElements.update((elements) => [...elements, element]);
        this.loadedElements()[this.visibleElementIndex].show();

        this.hasPreviousElements.set(this.visibleElementIndex > 0);
        this.hasNextElements.set(false);
    }
}

class OverlayBrowsing {
    refreshEventEmitter = new EventEmitter<void>();
    goToTopEventEmitter = new EventEmitter<void>();

    constructor(
        public readonly type: 'hashtag' | 'account' | 'thread' | 'follows' | 'followers',
        public readonly hashtag: StreamElement,
        public readonly account: string,
        public readonly thread: OpenThreadEvent,
    ) {}

    show(): any {
        setTimeout(() => {
            this.isVisible.set(true);
        }, 200);
    }
    hide(): any {
        this.isVisible.set(false);
    }
    refresh(): any {
        this.refreshEventEmitter.next();
    }
    goToTop(): any {
        this.goToTopEventEmitter.next();
    }

    readonly isVisible = signal<boolean>(false);
}
