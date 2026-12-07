import { Component, OnInit, ChangeDetectionStrategy, input, output } from '@angular/core';

import { Account } from '../../../services/models/mastodon.interfaces';
import { AccountEmojiPipe } from '../../../pipes/account-emoji.pipe';

@Component({
    selector: 'app-account',
    templateUrl: './account.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./account.component.scss'],
    imports: [AccountEmojiPipe]
})
export class AccountComponent implements OnInit {

    readonly account = input<Account>();
    readonly accountSelected = output<Account>();

    constructor() { }

    ngOnInit() {
    }

    selected(): boolean{
        this.accountSelected.emit(this.account());
        return false;
    }

    openAccount(): boolean {
        window.open(this.account().url, '_blank');
        return false;
    }
}
