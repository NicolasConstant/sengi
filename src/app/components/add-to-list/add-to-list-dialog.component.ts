import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';
import { Store } from '@ngxs/store';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes, faCheck, faPlus } from '@fortawesome/free-solid-svg-icons';
import { HotkeysService, Hotkey } from 'angular2-hotkeys';

import { Account, Instance, List, Relationship } from '../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../states/accounts.state';
import { StreamElement } from '../../states/streams.state';
import { MastodonWrapperService } from '../../services/mastodon-wrapper.service';
import { ToolsService } from '../../services/tools.service';
import { NotificationService } from '../../services/notification.service';
import { SettingsService } from '../../services/settings.service';
import { EmojiConverter, EmojiTypeEnum } from '../../tools/emoji.tools';
import { DatabindedTextComponent } from '../stream/status/databinded-text/databinded-text.component';

export class ListMembershipWrapper {
    constructor(
        public list: StreamElement,
        public isMember: boolean,
    ) {}

    isLoading = false;
}

@Component({
    selector: 'app-add-to-list-dialog',
    templateUrl: './add-to-list-dialog.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./add-to-list-dialog.component.scss'],
    imports: [FormsModule, FaIconComponent, DatabindedTextComponent],
})
export class AddToListDialogComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly notificationService = inject(NotificationService);
    private readonly toolsService = inject(ToolsService);
    private readonly settingsService = inject(SettingsService);
    private readonly hotkeysService = inject(HotkeysService);
    private readonly emojiConverter = new EmojiConverter();

    faTimes = faTimes;
    faCheck = faCheck;
    faPlus = faPlus;

    readonly targetAccount = input.required<Account>();
    readonly closeSubject = output<void>();

    readonly accounts = signal<AccountInfo[]>([]);
    readonly selectedAccount = signal<AccountInfo | undefined>(undefined);
    readonly accountAvatars = signal<{ [accountId: string]: string }>({});

    readonly lists = signal<ListMembershipWrapper[]>([]);
    readonly targetLocalAccount = signal<Account | undefined>(undefined);
    readonly loadingLists = signal<boolean>(false);
    readonly isProcessing = signal<boolean>(false);
    readonly newListTitle = signal<string>('');

    readonly note = computed<string>(() => {
        const account = this.targetAccount();
        if (!account || !account.note || account.note === '<p></p>') return '';
        return this.emojiConverter.applyEmojis(account.emojis, account.note, EmojiTypeEnum.medium);
    });

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;

    private escapeHotkey = new Hotkey('escape', (): boolean => {
        this.close();
        return false;
    });

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit(): void {
        this.hotkeysService.add(this.escapeHotkey);

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            if (!accounts || accounts.length === 0) return;
            if (this.selectedAccount()) return;

            this.accounts.set(accounts);
            this.selectedAccount.set(accounts.find((x) => x.isSelected) ?? accounts[0]);
            this.loadAccountAvatars(accounts);
            this.reloadLists();
        });
    }

    ngOnDestroy(): void {
        this.hotkeysService.remove(this.escapeHotkey);
        if (this.accountSub) this.accountSub.unsubscribe();
    }

    close(): boolean {
        this.closeSubject.emit();
        return false;
    }

    selectAccount(account: AccountInfo): boolean {
        if (this.loadingLists() || this.selectedAccount()?.id === account.id) return false;

        this.selectedAccount.set(account);
        this.reloadLists();
        return false;
    }

    onSelectedAccountChange(accountId: string): void {
        const account = this.accounts().find((x) => x.id === accountId);
        if (account) this.selectAccount(account);
    }

    toggleList(listWrapper: ListMembershipWrapper): boolean {
        const account = this.selectedAccount();
        const target = this.targetLocalAccount();
        if (!account || !target || listWrapper.isLoading) return false;

        this.lists.update((arr) => arr.map((x) => (x.list.listId === listWrapper.list.listId ? { ...x, isLoading: true } : x)));

        let actionPromise: Promise<any>;
        if (listWrapper.isMember) {
            actionPromise = this.mastodonService.removeAccountFromList(account, listWrapper.list.listId, target.id);
        } else {
            actionPromise = this.followTargetIfNeeded(account, target).then(() => {
                return this.mastodonService.addAccountToList(account, listWrapper.list.listId, target.id);
            });
        }

        const isMemberAfterToggle = !listWrapper.isMember;
        actionPromise
            .then(() => {
                this.lists.update((arr) =>
                    arr.map((x) => (x.list.listId === listWrapper.list.listId ? { ...x, isMember: isMemberAfterToggle } : x)),
                );
                //this.notificationService.notify(null, 200, isMemberAfterToggle ? 'Added to list' : 'Removed from list', false);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.lists.update((arr) => arr.map((x) => (x.list.listId === listWrapper.list.listId ? { ...x, isLoading: false } : x)));
            });

        return false;
    }

    createList(): boolean {
        const account = this.selectedAccount();
        const title = this.newListTitle().trim();
        if (!account || !title || this.isProcessing()) return false;

        this.isProcessing.set(true);
        this.mastodonService
            .createList(account, title)
            .then((list: StreamElement) => {
                this.lists.update((arr) => [...arr, new ListMembershipWrapper(list, false)]);
                this.newListTitle.set('');
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.isProcessing.set(false);
            });

        return false;
    }

    private reloadLists(): void {
        const account = this.selectedAccount();
        if (!account) return;

        this.lists.set([]);
        this.targetLocalAccount.set(undefined);
        this.loadingLists.set(true);

        const targetPromise = this.toolsService
            .findAccount(account, this.toolsService.getAccountFullHandle(this.targetAccount()))
            .then((target: Account) => {
                this.targetLocalAccount.set(target);
                if (!target) return [];
                return this.mastodonService.getListsContainingAccount(account, target.id);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, account);
                return [];
            });

        Promise.all([targetPromise, this.mastodonService.getLists(account)])
            .then(([containingLists, lists]: [List[], StreamElement[]]) => {
                const memberListIds = new Set(containingLists.map((x) => x.id));
                this.lists.set(lists.map((x) => new ListMembershipWrapper(x, memberListIds.has(x.listId))));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, account);
            })
            .then(() => {
                this.loadingLists.set(false);
            });
    }

    private followTargetIfNeeded(account: AccountInfo, target: Account): Promise<any> {
        const settings = this.settingsService.getSettings();

        return this.mastodonService.getInstance(account.instance).then((instance: Instance) => {
            if (instance.version.toLowerCase().includes('pleroma') && !settings.autoFollowOnListEnabled) {
                return Promise.resolve(true);
            }
            return this.followAccount(account, target);
        });
    }

    private followAccount(account: AccountInfo, target: Account): Promise<boolean> {
        return this.mastodonService.getRelationships(account, [target]).then((relationships: Relationship[]) => {
            const relationship = relationships.find((x) => x.id === target.id);
            if (!relationship || relationship.following) return Promise.resolve(true);
            return this.mastodonService
                .follow(account, target)
                .then(() => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 1500)));
        });
    }

    private loadAccountAvatars(accounts: AccountInfo[]): void {
        for (const account of accounts) {
            this.toolsService.getAvatar(account).then((avatar) => {
                this.accountAvatars.update((avatars) => {
                    if (avatars[account.id] === avatar) return avatars;
                    return { ...avatars, [account.id]: avatar };
                });
            });
        }
    }
}
