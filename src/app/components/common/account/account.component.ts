import { Component, OnInit, Output, EventEmitter, Input, ChangeDetectionStrategy } from '@angular/core';

import { Account } from '../../../services/models/mastodon.interfaces';

@Component({
    standalone: false,
    selector: 'app-account',
    templateUrl: './account.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./account.component.scss']
})
export class AccountComponent implements OnInit {

    @Input() account: Account;
    @Output() accountSelected = new EventEmitter<Account>();

    constructor() { }

    ngOnInit() {
    }

    selected(): boolean{
        this.accountSelected.next(this.account);
        return false;
    }

    openAccount(): boolean {
        window.open(this.account.url, '_blank');
        return false;
    }
}
