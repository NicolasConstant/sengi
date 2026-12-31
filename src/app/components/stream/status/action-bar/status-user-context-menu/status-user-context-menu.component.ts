import {
    Component,
    OnInit,
    Input,
    OnDestroy,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    signal,
    computed,
} from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEllipsisH } from '@fortawesome/free-solid-svg-icons';
import { ContextMenuComponent } from '../../../../common/context-menu/context-menu.component';
import { ContextMenuService } from '../../../../common/context-menu/context-menu.service';
import { Observable, Subscription } from 'rxjs';
import { Store } from '@ngxs/store';

import {
    Status,
    Account,
    Results,
    Relationship,
    Quote,
    ShallowQuote,
    QuoteApproval,
} from '../../../../../services/models/mastodon.interfaces';
import { ToolsService, OpenThreadEvent, InstanceInfo } from '../../../../../services/tools.service';
import { StatusWrapper } from '../../../../../models/common.model';
import { NavigationService } from '../../../../../services/navigation.service';
import { AccountInfo } from '../../../../../states/accounts.state';
import { MastodonWrapperService } from '../../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../../services/notification.service';
import { ContextMenuItemDirective } from '../../../../common/context-menu/context-menu-item.directive';

@Component({
    selector: 'app-status-user-context-menu',
    templateUrl: './status-user-context-menu.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./status-user-context-menu.component.scss'],
    imports: [FaIconComponent, ContextMenuComponent, ContextMenuItemDirective],
})
export class StatusUserContextMenuComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly notificationService = inject(NotificationService);
    private readonly navigationService = inject(NavigationService);
    private readonly toolsService = inject(ToolsService);
    private readonly contextMenuService = inject(ContextMenuService);

    faEllipsisH = faEllipsisH;

    private fullHandle: string;
    private loadedAccounts: AccountInfo[];
    readonly displayedStatus = signal<Status | undefined>(undefined);
    readonly username = signal<string | undefined>(undefined);
    readonly domain = signal<string | undefined>(undefined);
    readonly isOwnerSelected = signal<boolean>(false);

    readonly isEditingAvailable = signal<boolean>(false);
    readonly canRevokeQuote = signal<boolean>(false);
    readonly canQuoteStatus = signal<boolean>(false);
    readonly isQuoteResolving = signal<boolean>(false);
    readonly quoteLabel = signal<string>('Quote status');
    readonly quoteDisabledTitle = signal<string | undefined>(undefined);
    readonly quoteMenuLabel = computed(() => (this.isQuoteResolving() ? `${this.quoteLabel()} (loading...)` : this.quoteLabel()));

    readonly statusWrapper = input<StatusWrapper>();
    readonly displayedAccount = input<Account>();

    private readonly _relationship = signal<Relationship | undefined>(undefined);

    @Input()
    set relationship(value: Relationship) {
        this._relationship.set(value);
    }
    get relationship(): Relationship {
        return this._relationship();
    }

    readonly browseThreadEvent = output<OpenThreadEvent>();
    readonly relationshipChanged = output<Relationship>();

    public readonly contextMenu = viewChild(ContextMenuComponent);

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        const statusWrapper = this.statusWrapper();
        if (statusWrapper) {
            const status = statusWrapper.status;
            if (status.reblog) {
                this.displayedStatus.set(status.reblog);
            } else {
                this.displayedStatus.set(status);
            }
        }

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            this.loadedAccounts = accounts;
            if (this.statusWrapper()) this.checkStatus(accounts);
        });

        let account: Account;
        if (statusWrapper) {
            account = this.displayedStatus()!.account;
        } else {
            account = this.displayedAccount();
        }

        this.username.set(account.acct.split('@')[0]);
        this.domain.set(account.acct.split('@')[1]);
        this.fullHandle = this.toolsService.getAccountFullHandle(account);
    }

    private checkStatus(accounts: AccountInfo[]): void {
        const selectedAccount = accounts.find((x) => x.isSelected);

        this.isOwnerSelected.set(this.isSelectedAccount(selectedAccount, this.displayedStatus()!.account));
        this.checkQuoteRevocation(selectedAccount);

        this.toolsService.getInstanceInfo(selectedAccount).then((instanceInfo: InstanceInfo) => {
            if (instanceInfo.major >= 4) {
                this.isEditingAvailable.set(true);
            } else {
                this.isEditingAvailable.set(false);
            }
        });
    }

    private isSelectedAccount(selectedAccount: AccountInfo, account: Account): boolean {
        return (
            selectedAccount.username.toLowerCase() === account.username.toLowerCase() &&
            selectedAccount.instance.toLowerCase() === account.url.replace('https://', '').split('/')[0].toLowerCase()
        );
    }

    private checkQuoteRevocation(selectedAccount: AccountInfo): void {
        const quote = this.displayedStatus()?.quote;
        if (!quote || quote.state === 'revoked') {
            this.canRevokeQuote.set(false);
            return;
        }

        const quotedStatus = 'quoted_status' in quote ? quote.quoted_status : null;
        if (quotedStatus) {
            this.canRevokeQuote.set(this.isSelectedAccount(selectedAccount, quotedStatus.account));
            return;
        }

        const quotedStatusId = 'quoted_status_id' in quote ? quote.quoted_status_id : null;
        if (quotedStatusId) {
            this.mastodonService
                .getStatus(this.statusWrapper().provider, quotedStatusId)
                .then((status: Status) => {
                    this.canRevokeQuote.set(this.isSelectedAccount(selectedAccount, status.account));
                })
                .catch((err) => {
                    this.canRevokeQuote.set(false);
                });
            return;
        }

        this.canRevokeQuote.set(false);
    }

    private checkQuoteAvailability(selectedAccount: AccountInfo): void {
        const status = this.displayedStatus();
        if (!status) {
            this.disableQuote("Quoting isn't available for this status.");
            return;
        }

        if (status.visibility === 'direct') {
            this.disableQuote('Private mentions cannot be quoted.');
            return;
        }

        this.startQuoteResolving();

        const statusPromise =
            selectedAccount.id === this.statusWrapper().provider.id
                ? this.mastodonService.getStatus(selectedAccount, status.id)
                : this.resolveStatusForAccount(selectedAccount, status);

        statusPromise
            .then((resolvedStatus: Status) => {
                if (!resolvedStatus) {
                    this.disableQuote('This post could not be found on your instance.');
                    return;
                }

                this.evaluateQuoteApproval(resolvedStatus.quote_approval);
            })
            .catch(() => {
                this.disableQuote('This post could not be found on your instance.');
            });
    }

    private evaluateQuoteApproval(quoteApproval: QuoteApproval): void {
        if (!quoteApproval) {
            this.disableQuote("Quoting isn't supported by your instance.");
            return;
        }

        switch (quoteApproval.current_user) {
            case 'automatic':
                this.enableQuote('Quote status');
                return;
            case 'manual':
                this.enableQuote('Request to quote status');
                return;
            case 'denied':
            case 'unknown':
            default: {
                const followersOnly =
                    (quoteApproval.automatic && quoteApproval.automatic.includes('followers')) ||
                    (quoteApproval.manual && quoteApproval.manual.includes('followers'));
                this.disableQuote(followersOnly ? 'Only followers can quote this post.' : 'You are not allowed to quote this post.');
                return;
            }
        }
    }

    private startQuoteResolving(): void {
        this.canQuoteStatus.set(false);
        this.quoteDisabledTitle.set(undefined);
        this.isQuoteResolving.set(true);
    }

    private enableQuote(label: string): void {
        this.isQuoteResolving.set(false);
        this.quoteLabel.set(label);
        this.quoteDisabledTitle.set(undefined);
        this.canQuoteStatus.set(true);
    }

    private disableQuote(title: string): void {
        this.isQuoteResolving.set(false);
        this.canQuoteStatus.set(false);
        this.quoteDisabledTitle.set(title);
    }

    ngOnDestroy(): void {
        if (this.accountSub) this.accountSub.unsubscribe();
    }

    public onContextMenu($event: MouseEvent): void {
        const selectedAccount = (this.loadedAccounts || []).find((x) => x.isSelected);
        if (this.statusWrapper() && selectedAccount) {
            this.checkQuoteAvailability(selectedAccount);
        }

        this.contextMenuService.show.next({
            // Optional - if unspecified, all context menu components will open
            contextMenu: this.contextMenu(),
            event: $event,
            item: null,
        });
        $event.preventDefault();
        $event.stopPropagation();
    }

    expandStatus(): boolean {
        const openThread = new OpenThreadEvent(this.displayedStatus()!, this.statusWrapper().provider);
        this.browseThreadEvent.emit(openThread);
        return false;
    }

    quoteStatus(): boolean {
        const statusWrapper = this.statusWrapper();
        const displayedStatus = this.displayedStatus()!;

        const wrapperToQuote = new StatusWrapper(displayedStatus, statusWrapper.provider, statusWrapper.applyCw, statusWrapper.hide);
        wrapperToQuote.isRemote = statusWrapper.isRemote;

        this.navigationService.quote(wrapperToQuote);
        return false;
    }

    copyStatusLink(): boolean {
        const selBox = document.createElement('textarea');
        selBox.style.position = 'fixed';
        selBox.style.left = '0';
        selBox.style.top = '0';
        selBox.style.opacity = '0';
        selBox.value = this.displayedStatus()!.url;
        document.body.appendChild(selBox);
        selBox.focus();
        selBox.select();
        document.execCommand('copy');
        document.body.removeChild(selBox);

        return false;
    }

    copyAllData(): boolean {
        const newLine = String.fromCharCode(13, 10);

        const selBox = document.createElement('textarea');
        selBox.style.position = 'fixed';
        selBox.style.left = '0';
        selBox.style.top = '0';
        selBox.style.opacity = '0';
        selBox.value = `${this.displayedStatus()!.url}${newLine}${newLine}${this.displayedStatus()!.content}${newLine}${newLine}`;

        const parser = new DOMParser();
        const dom = parser.parseFromString(this.displayedStatus()!.content, 'text/html');
        selBox.value += `${dom.body.textContent}${newLine}${newLine}`;

        for (const att of this.displayedStatus()!.media_attachments) {
            selBox.value += `${att.url}${newLine}${newLine}`;
        }

        document.body.appendChild(selBox);
        selBox.focus();
        selBox.select();
        document.execCommand('copy');
        document.body.removeChild(selBox);

        return false;
    }

    mentionAccount(): boolean {
        this.navigationService.replyToUser(this.fullHandle, false);
        return false;
    }

    dmAccount(): boolean {
        this.navigationService.replyToUser(this.fullHandle, true);
        return false;
    }

    addToList(): boolean {
        this.navigationService.openAddToList(this.displayedAccount() ?? this.displayedStatus()!.account);
        return false;
    }

    hideBoosts(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.hideBoosts(acc, target);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    unhideBoosts(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.unhideBoosts(acc, target);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    muteAccount(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.mute(acc, target.id);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
                return target;
            })
            .then((target: Account) => {
                this.notificationService.hideAccount(target);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    unmuteAccount(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.unmute(acc, target.id);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
                return target;
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    blockAccount(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.block(acc, target.id);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
                return target;
            })
            .then((target: Account) => {
                this.notificationService.hideAccount(target);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    unblockAccount(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .findAccount(acc, this.fullHandle)
            .then(async (target: Account) => {
                const relationship = await this.mastodonService.unblock(acc, target.id);
                this.relationship = relationship;
                this.relationshipChanged.emit(relationship);
                return target;
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    blockDomain(): boolean {
        const response = confirm(
            `Are you really sure you want to block the entire ${this.domain()} domain? You will not see content from that domain in any public timelines or your notifications. Your followers from that domain will be removed.`,
        );

        if (response) {
            const acc = this.toolsService.getSelectedAccounts()[0];

            this.mastodonService
                .blockDomain(acc, this.domain()!)
                .then((_) => {
                    this.relationship = { ...this.relationship, domain_blocking: true };
                    this.relationshipChanged.emit(this.relationship);
                })
                .catch((err) => {
                    this.notificationService.notifyHttpError(err, acc);
                });
        }
        return false;
    }

    unblockDomain(): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];

        this.mastodonService
            .blockDomain(acc, this.domain()!)
            .then((_) => {
                this.relationship = { ...this.relationship, domain_blocking: false };
                this.relationshipChanged.emit(this.relationship);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, acc);
            });

        return false;
    }

    muteConversation(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];

        this.getStatus(selectedAccount)
            .then((status: Status) => {
                return this.mastodonService.muteConversation(selectedAccount, status.id);
            })
            .then((status: Status) => {
                this.displayedStatus.update((s) => ({ ...s, muted: status.muted }));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    unmuteConversation(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];

        this.getStatus(selectedAccount)
            .then((status: Status) => {
                return this.mastodonService.unmuteConversation(selectedAccount, status.id);
            })
            .then((status: Status) => {
                this.displayedStatus.update((s) => ({ ...s, muted: status.muted }));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    pinOnProfile(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];

        this.getStatus(selectedAccount)
            .then((status: Status) => {
                return this.mastodonService.pinOnProfile(selectedAccount, status.id);
            })
            .then((status: Status) => {
                this.displayedStatus.update((s) => ({ ...s, pinned: status.pinned }));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    unpinFromProfile(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];

        this.getStatus(selectedAccount)
            .then((status: Status) => {
                return this.mastodonService.unpinFromProfile(selectedAccount, status.id);
            })
            .then((status: Status) => {
                this.displayedStatus.update((s) => ({ ...s, pinned: status.pinned }));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    delete(redraft: boolean): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];

        this.getStatus(selectedAccount)
            .then((status: Status) => {
                return this.mastodonService.deleteStatus(selectedAccount, status.id);
            })
            .then(() => {
                if (redraft) {
                    this.navigationService.redraft(this.statusWrapper());
                }

                const cwPolicy = this.toolsService.checkContentWarning(this.displayedStatus()!);
                const deletedStatus = new StatusWrapper(cwPolicy.status, selectedAccount, cwPolicy.applyCw, cwPolicy.hide);
                this.notificationService.deleteStatus(deletedStatus);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    edit(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];
        this.getStatus(selectedAccount)
            .then(() => {
                this.navigationService.edit(this.statusWrapper());
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });
        return false;
    }

    revokeQuote(): boolean {
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];
        const displayedQuotingStatus = this.displayedStatus()!;
        const quote = displayedQuotingStatus.quote;
        const quotedStatusId = this.getQuotedStatusId(quote);

        let revokePromise: Promise<Status>;
        if (quotedStatusId && selectedAccount.id === this.statusWrapper().provider.id) {
            revokePromise = this.mastodonService.revokeQuote(selectedAccount, quotedStatusId, displayedQuotingStatus.id);
        } else {
            const quotedStatusUrl = this.getQuotedStatusUrl(quote);
            if (!quotedStatusUrl) {
                this.notificationService.notify(null, null, 'Revoke quote failed: the quoted status cannot be resolved.', true);
                return false;
            }

            revokePromise = Promise.all([
                this.resolveStatusForAccount(selectedAccount, displayedQuotingStatus),
                this.searchStatusByUrl(selectedAccount, quotedStatusUrl),
            ]).then(([quotingStatus, quotedStatus]: [Status, Status]) => {
                if (!quotingStatus || !quotedStatus) {
                    this.notificationService.notify(
                        null,
                        null,
                        'Revoke quote failed: the statuses cannot be resolved for the selected account.',
                        true,
                    );
                    return null;
                }
                return this.mastodonService.revokeQuote(selectedAccount, quotedStatus.id, quotingStatus.id);
            });
        }

        revokePromise
            .then((status: Status) => {
                if (!status) return;
                this.canRevokeQuote.set(false);
                this.displayedStatus.update((s) => ({ ...s, quote: { ...s!.quote, state: 'revoked' } }));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, selectedAccount);
            });

        return false;
    }

    private getQuotedStatusId(quote: Quote | ShallowQuote): string {
        if (!quote) return null;
        if ('quoted_status_id' in quote) return quote.quoted_status_id ?? null;
        return quote.quoted_status?.id ?? null;
    }

    private getQuotedStatusUrl(quote: Quote | ShallowQuote): string {
        if (!quote || !('quoted_status' in quote)) return null;
        return quote.quoted_status?.url ?? null;
    }

    private getStatus(account: AccountInfo): Promise<Status> {
        return this.resolveStatusForAccount(account, this.statusWrapper().status);
    }

    private resolveStatusForAccount(account: AccountInfo, status: Status): Promise<Status> {
        if (account.id === this.statusWrapper().provider.id) return Promise.resolve(status);
        return this.searchStatusByUrl(account, status.url);
    }

    private searchStatusByUrl(account: AccountInfo, url: string): Promise<Status> {
        return this.toolsService
            .getInstanceInfo(account)
            .then((instance) => {
                let version: 'v1' | 'v2' = 'v1';
                if (instance.major >= 3) version = 'v2';
                return this.mastodonService.search(account, url, version, true);
            })
            .then((result: Results) => {
                return result.statuses[0];
            });
    }
}
