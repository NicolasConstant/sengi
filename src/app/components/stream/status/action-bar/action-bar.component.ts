import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Store } from '@ngxs/store';
import { Observable, Subscription } from 'rxjs';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faWindowClose, faReply, faRetweet, faStar, faEllipsisH, faLock, faEnvelope, faBookmark } from '@fortawesome/free-solid-svg-icons';
import { faWindowClose as faWindowCloseRegular } from '@fortawesome/free-regular-svg-icons';

import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { AccountInfo } from '../../../../states/accounts.state';
import { Status, Account, Results } from '../../../../services/models/mastodon.interfaces';
import { ToolsService, OpenThreadEvent, InstanceInfo } from '../../../../services/tools.service';
import { NotificationService } from '../../../../services/notification.service';
import { StatusWrapper } from '../../../../models/common.model';
import { StatusesStateService, StatusState } from '../../../../services/statuses-state.service';
import { StatusUserContextMenuComponent } from './status-user-context-menu/status-user-context-menu.component';

@Component({
    selector: 'app-action-bar',
    templateUrl: './action-bar.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./action-bar.component.scss'],
    imports: [FaIconComponent, StatusUserContextMenuComponent],
})
export class ActionBarComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly toolsService = inject(ToolsService);
    private readonly statusStateService = inject(StatusesStateService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly notificationService = inject(NotificationService);

    faWindowClose = faWindowClose;
    faReply = faReply;
    faRetweet = faRetweet;
    faStar = faStar;
    faWindowCloseRegular = faWindowCloseRegular;
    faEllipsisH = faEllipsisH;
    faLock = faLock;
    faEnvelope = faEnvelope;
    faBookmark = faBookmark;

    readonly statusWrapper = input<StatusWrapper>();
    readonly replyEvent = output();
    readonly cwIsActiveEvent = output<boolean>();

    readonly browseThreadEvent = output<OpenThreadEvent>();

    readonly isBookmarked = signal<boolean>(false);
    readonly isFavorited = signal<boolean>(false);
    readonly isBoosted = signal<boolean>(false);
    readonly isDM = signal<boolean>(false);

    readonly isBoostLocked = signal<boolean>(false);
    readonly isLocked = signal<boolean>(false);
    readonly isBookmarksAvailable = signal<boolean>(false);

    readonly bookmarkingIsLoading = signal<boolean>(false);
    readonly favoriteIsLoading = signal<boolean>(false);
    readonly boostIsLoading = signal<boolean>(false);

    readonly isContentWarningActive = signal<boolean>(false);

    displayedStatus: Status;

    private isProviderSelected: boolean;
    private selectedAccounts: AccountInfo[];

    private favoriteStatePerAccountId: { [id: string]: boolean } = {};
    private bootedStatePerAccountId: { [id: string]: boolean } = {};
    private bookmarkStatePerAccountId: { [id: string]: boolean } = {};

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;
    private statusStateSub: Subscription;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        this.displayedStatus = this.statusWrapper().status;
        const account = this.statusWrapper().provider;
        let accountId = 'remote';
        if (account) {
            accountId = account.id;
        }

        if (this.displayedStatus.reblog) {
            this.displayedStatus = this.displayedStatus.reblog;
        }

        this.favoriteStatePerAccountId[accountId] = this.displayedStatus.favourited;
        this.bootedStatePerAccountId[accountId] = this.displayedStatus.reblogged;
        this.bookmarkStatePerAccountId[accountId] = this.displayedStatus.bookmarked;

        this.analyseMemoryStatus();

        if (this.displayedStatus.visibility === 'direct') {
            this.isDM.set(true);
        }

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            this.checkStatus(accounts);
        });

        this.statusStateSub = this.statusStateService.stateNotification.subscribe((state: StatusState) => {
            if (state && state.statusId === this.displayedStatus.url) {
                if (state.isFavorited !== null) {
                    this.favoriteStatePerAccountId[state.accountId] = state.isFavorited;
                }
                if (state.isRebloged !== null) {
                    this.bootedStatePerAccountId[state.accountId] = state.isRebloged;
                }
                if (state.isBookmarked !== null) {
                    this.bookmarkStatePerAccountId[state.accountId] = state.isBookmarked;
                }

                this.checkIfFavorited();
                this.checkIfBoosted();
                this.checkIfBookmarked();
            }
        });
    }

    ngOnDestroy(): void {
        this.accountSub.unsubscribe();
        this.statusStateSub.unsubscribe();
    }

    private analyseMemoryStatus() {
        const memoryStatusState = this.statusStateService.getStateForStatus(this.displayedStatus.url);
        if (!memoryStatusState) return;

        memoryStatusState.forEach((state: StatusState) => {
            this.favoriteStatePerAccountId[state.accountId] = state.isFavorited;
            this.bootedStatePerAccountId[state.accountId] = state.isRebloged;
            this.bookmarkStatePerAccountId[state.accountId] = state.isBookmarked;
        });
    }

    private checkStatus(accounts: AccountInfo[]): void {
        const status = this.statusWrapper().status;
        const provider = this.statusWrapper().provider;
        this.selectedAccounts = accounts.filter((x) => x.isSelected);

        const statusWrapper = this.statusWrapper();
        if (!statusWrapper.isRemote) {
            this.isProviderSelected = this.selectedAccounts.filter((x) => x.id === provider.id).length > 0;
        } else {
            this.isProviderSelected = false;
        }

        if (status.visibility === 'direct' || status.visibility === 'private') {
            this.isBoostLocked.set(true);
        } else {
            this.isBoostLocked.set(false);
        }

        if ((status.visibility === 'direct' || status.visibility === 'private') && !this.isProviderSelected) {
            this.isLocked.set(true);
        } else {
            this.isLocked.set(false);
        }

        this.isContentWarningActive.set(statusWrapper.applyCw);

        this.checkIfBookmarksAreAvailable(this.selectedAccounts[0]);
        this.checkIfFavorited();
        this.checkIfBoosted();
        this.checkIfBookmarked();
    }

    showContent(): boolean {
        this.isContentWarningActive.set(false);
        this.cwIsActiveEvent.emit(false);
        return false;
    }

    hideContent(): boolean {
        this.isContentWarningActive.set(true);
        this.cwIsActiveEvent.emit(true);
        return false;
    }

    reply(): boolean {
        this.replyEvent.emit();
        return false;
    }

    private boostPromise: Promise<any>;
    boost(): boolean {
        if (!this.boostPromise) {
            this.boostPromise = Promise.resolve(true);
        }

        const account = this.toolsService.getSelectedAccounts()[0];
        this.boostPromise = this.boostPromise
            .then(() => {
                this.boostIsLoading.set(true);
                return this.toolsService.getStatusUsableByAccount(account, this.statusWrapper());
            })
            .then((status: Status) => {
                if (this.isBoosted() && status.reblogged) {
                    return this.mastodonService.unreblog(account, status);
                } else if (!this.isBoosted() && !status.reblogged) {
                    return this.mastodonService.reblog(account, status);
                } else {
                    return Promise.resolve(status);
                }
            })
            .then((boostedStatus: Status) => {
                if (boostedStatus.pleroma) {
                    this.bootedStatePerAccountId[account.id] = boostedStatus.reblog !== null; //FIXME: when Pleroma will return the good status
                } else {
                    let reblogged = boostedStatus.reblogged; //FIXME: when pixelfed will return the good status
                    if (reblogged === null) {
                        reblogged = !this.bootedStatePerAccountId[account.id];
                    }
                    this.bootedStatePerAccountId[account.id] = reblogged;
                }

                this.checkIfBoosted();
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.statusStateService.statusReblogStatusChanged(
                    this.displayedStatus.url,
                    account.id,
                    this.bootedStatePerAccountId[account.id],
                );
                this.boostIsLoading.set(false);
                this.boostPromise = null;
            });

        return false;
    }

    private favoritePromise: Promise<any>;
    favorite(): boolean {
        if (!this.favoritePromise) {
            this.favoritePromise = Promise.resolve(true);
        }

        const account = this.toolsService.getSelectedAccounts()[0];
        this.favoritePromise = this.favoritePromise
            .then(() => {
                this.favoriteIsLoading.set(true);
                return this.toolsService.getStatusUsableByAccount(account, this.statusWrapper());
            })
            .then((status: Status) => {
                if (this.isFavorited() && status.favourited) {
                    return this.mastodonService.unfavorite(account, status);
                } else if (!this.isFavorited() && !status.favourited) {
                    return this.mastodonService.favorite(account, status);
                } else {
                    return Promise.resolve(status);
                }
            })
            .then((favoritedStatus: Status) => {
                let favourited = favoritedStatus.favourited; //FIXME: when pixelfed will return the good status
                if (favourited === null) {
                    favourited = !this.favoriteStatePerAccountId[account.id];
                }
                this.favoriteStatePerAccountId[account.id] = favourited;
                this.checkIfFavorited();
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.statusStateService.statusFavoriteStatusChanged(
                    this.displayedStatus.url,
                    account.id,
                    this.favoriteStatePerAccountId[account.id],
                );
                this.favoriteIsLoading.set(false);
                this.favoritePromise = null;
            });

        return false;
    }

    private bookmarkPromise: Promise<any>;
    bookmark(): boolean {
        if (!this.bookmarkPromise) {
            this.bookmarkPromise = Promise.resolve(true);
        }

        const account = this.toolsService.getSelectedAccounts()[0];
        this.bookmarkPromise = this.bookmarkPromise
            .then(() => {
                this.bookmarkingIsLoading.set(true);
                return this.toolsService.getStatusUsableByAccount(account, this.statusWrapper());
            })
            .then((status: Status) => {
                if (this.isBookmarked() && status.bookmarked) {
                    return this.mastodonService.unbookmark(account, status);
                } else if (!this.isBookmarked() && !status.bookmarked) {
                    return this.mastodonService.bookmark(account, status);
                } else {
                    return Promise.resolve(status);
                }
            })
            .then((bookmarkedStatus: Status) => {
                let bookmarked = bookmarkedStatus.bookmarked; //FIXME: when pixelfed will return the good status
                if (bookmarked === null) {
                    bookmarked = !this.bookmarkStatePerAccountId[account.id];
                }
                this.bookmarkStatePerAccountId[account.id] = bookmarked;
                this.checkIfBookmarked();
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.statusStateService.statusBookmarkStatusChanged(
                    this.displayedStatus.url,
                    account.id,
                    this.bookmarkStatePerAccountId[account.id],
                );
                this.bookmarkingIsLoading.set(false);
                this.bookmarkPromise = null;
            });

        return false;
    }

    private checkIfBoosted() {
        const selectedAccount = <AccountInfo>this.selectedAccounts[0];
        if (selectedAccount) {
            this.isBoosted.set(this.bootedStatePerAccountId[selectedAccount.id]);
        } else {
            this.isBoosted.set(false);
        }
    }

    private checkIfFavorited() {
        const selectedAccount = <AccountInfo>this.selectedAccounts[0];

        if (selectedAccount) {
            this.isFavorited.set(this.favoriteStatePerAccountId[selectedAccount.id]);
        } else {
            this.isFavorited.set(false);
        }
    }

    private checkIfBookmarked() {
        const selectedAccount = <AccountInfo>this.selectedAccounts[0];

        if (selectedAccount) {
            this.isBookmarked.set(this.bookmarkStatePerAccountId[selectedAccount.id]);
        } else {
            this.isBookmarked.set(false);
        }
    }

    private checkIfBookmarksAreAvailable(account: AccountInfo) {
        this.toolsService
            .isBookmarksAreAvailable(account)
            .then((isAvailable: boolean) => {
                this.isBookmarksAvailable.set(isAvailable);
            })
            .catch((err) => {
                this.isBookmarksAvailable.set(false);
            });
    }

    browseThread(event: OpenThreadEvent) {
        this.browseThreadEvent.emit(event);
    }
}
