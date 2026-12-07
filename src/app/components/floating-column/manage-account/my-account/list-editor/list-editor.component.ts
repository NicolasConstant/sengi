import { Component, OnInit, ChangeDetectionStrategy, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes } from "@fortawesome/free-solid-svg-icons";

import { StreamWrapper } from '../my-account.component';
import { MastodonWrapperService } from '../../../../../services/mastodon-wrapper.service';
import { AccountWrapper } from '../../../../../models/account.models';
import { NotificationService } from '../../../../../services/notification.service';
import { Account, Relationship, Instance } from "../../../../../services/models/mastodon.interfaces";
import { SettingsService } from '../../../../../services/settings.service';
import { ListAccountComponent } from './list-account/list-account.component';

@Component({
    selector: 'app-list-editor',
    templateUrl: './list-editor.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./list-editor.component.scss'],
    imports: [FaIconComponent, FormsModule, ListAccountComponent]
})
export class ListEditorComponent implements OnInit {
    private readonly settingsService = inject(SettingsService);
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);

    faTimes = faTimes;

    readonly list = input<StreamWrapper>();
    readonly account = input<AccountWrapper>();

    readonly accountsInList = signal<AccountListWrapper[]>([]);
    readonly accountsSearch = signal<AccountListWrapper[]>([]);
    searchPattern: string;
    searchOpen: boolean;

    ngOnInit() {
        this.accountsInList.set([]);
        this.mastodonService.getListAccounts(this.account().info, this.list().listId)
            .then((accounts: Account[]) => {
                const wrappers = [];
                for (const account of accounts) {
                    wrappers.push(new AccountListWrapper(account, true));
                }
                this.accountsInList.set(wrappers);                
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account().info);
            });
    }

    search() {
        if (this.searchPattern === '')
            return this.closeSearch();

        this.searchOpen = true;
        this.accountsSearch.set([]);
        this.mastodonService.searchAccount(this.account().info, this.searchPattern, 15)
            .then((accounts: Account[]) => {
                const wrappers = [];
                for (const account of accounts) {
                    const isInList = this.accountsInList().filter(x => x.account.id === account.id).length > 0;
                    wrappers.push(new AccountListWrapper(account, isInList));
                }
                this.accountsSearch.set(wrappers);
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account().info);
            });
    }

    closeSearch(): boolean {
        this.searchPattern = null;
        this.searchOpen = false;
        this.accountsSearch.set([]);
        return false;
    }

    addEvent(accountWrapper: AccountListWrapper) {
        const settings = this.settingsService.getSettings();
        const id = accountWrapper.account.id;  //TODO: reanalyse all this

        accountWrapper.isLoading = true;
        this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isLoading: true } : x));

        this.mastodonService.getInstance(this.account().info.instance)
            .then((instance: Instance) => {
                if (instance.version.toLowerCase().includes('pleroma') && !settings.autoFollowOnListEnabled) {
                    return Promise.resolve(true);
                } else {
                    return this.followAccount(accountWrapper);
                }
            })             
            .then(() => {
                return this.mastodonService.addAccountToList(this.account().info, this.list().listId, accountWrapper.account.id);
            })
            .then(() => {
                //accountWrapper.isInList = true;
                // this.accountsInList.update(arr => [...arr, accountWrapper]);
                // this.accountsSearch.update(arr => arr.map(x => x === accountWrapper ? { ...x } : x));

                this.accountsInList.update(arr => [...arr, { ...accountWrapper, isInList: true }]);
                this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isInList: true } : x));
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account().info);
            })
            .then(() => {
                // accountWrapper.isLoading = false;
                // this.accountsInList.update(arr => arr.map(x => x === accountWrapper ? { ...x } : x));
                // this.accountsSearch.update(arr => arr.map(x => x === accountWrapper ? { ...x } : x));

                this.accountsInList.update(arr => arr.map(x => x.account.id === id ? { ...x, isLoading: false } : x));
                this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isLoading: false } : x));
            });
    }

    private followAccount(accountWrapper: AccountListWrapper): Promise<boolean> {
        return this.mastodonService.getRelationships(this.account().info, [accountWrapper.account])
            .then((relationships: Relationship[]) => {
                var relationship = relationships.filter(x => x.id === accountWrapper.account.id)[0];
                return relationship;
            })
            .then((relationship: Relationship) => {
                if (relationship.following) {
                    return Promise.resolve(true);
                } else {
                    return this.mastodonService.follow(this.account().info, accountWrapper.account)
                        .then((relationship: Relationship) => {
                            return new Promise<boolean>((resolve) => setTimeout(resolve, 1500));
                            // return Promise.resolve(relationship.following);
                        });
                }
            })
    }

    // private delay(t, v) {
    //     return new Promise(function(resolve) { 
    //         setTimeout(resolve.bind(null, v), t)
    //     });
    //  }

    removeEvent(accountWrapper: AccountListWrapper) {        
        const id = accountWrapper.account.id; //TODO: reanalyse all this

        accountWrapper.isLoading = true;
        this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isLoading: true } : x));

        this.mastodonService.removeAccountFromList(this.account().info, this.list().listId, accountWrapper.account.id)
            .then(() => {
                // accountWrapper.isInList = false;
                // this.accountsInList.set(this.accountsInList().filter(x => x.account.id !== accountWrapper.account.id));
                // this.accountsSearch.update(arr => arr.map(x => x === accountWrapper ? { ...x } : x));

                this.accountsInList.set(this.accountsInList().filter(x => x.account.id !== id));
                this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isInList: false } : x));
            })
            .catch(err => {
                this.notificationService.notifyHttpError(err, this.account().info);
            })
            .then(() => {
                // accountWrapper.isLoading = false;
                // this.accountsSearch.update(arr => arr.map(x => x === accountWrapper ? { ...x } : x));

                this.accountsSearch.update(arr => arr.map(x => x.account.id === id ? { ...x, isLoading: false } : x));
            });
    }
}

export class AccountListWrapper {
    constructor(public account: Account, public isInList: boolean) {
    }

    isProcessing: boolean;
    isLoading: boolean;
}
