import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, signal } from '@angular/core';
import { Select } from '@ngxs/store';
import { Observable, Subscription } from 'rxjs';

import { AccountInfo } from '../../states/accounts.state';
import { StreamElement } from '../../states/streams.state';

@Component({
    selector: 'app-tutorial',
    templateUrl: './tutorial.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./tutorial.component.scss']
})
export class TutorialComponent implements OnInit, OnDestroy {   
    public readonly showAddAccount = signal<boolean>(false);
    public readonly showOpenAccount = signal<boolean>(false);

    private hasAccounts: boolean;
    private hasColumns: boolean;

    @Select(state => state.streamsstatemodel.streams) streamElements$: Observable<StreamElement[]>;
    @Select(state => state.registeredaccounts.accounts) accounts$: Observable<AccountInfo[]>;

    private accountsSub: Subscription;
    private steamsSub: Subscription;

    constructor() {
    }

    ngOnInit() {
        this.accountsSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            if (accounts) {
                if (accounts.length === 0) {
                    this.showAddAccount.set(true);
                    this.showOpenAccount.set(false);
                } else {
                    this.hasAccounts = true;
                    this.showAddAccount.set(false);

                    if (!this.hasColumns) {
                        this.showOpenAccount.set(true);
                    }
                }
            }
        });

        this.steamsSub = this.streamElements$.subscribe((streams: StreamElement[]) => {
            if (streams) {
                if (streams.length === 0 && this.hasAccounts) {
                    this.showOpenAccount.set(true);
                } else if(streams.length > 0 && this.hasAccounts){
                    this.hasColumns = true;
                    this.showOpenAccount.set(false);
                }
            }
        });
    }

    ngOnDestroy(): void {
        this.accountsSub.unsubscribe();
        this.steamsSub.unsubscribe();
    }
}
