import { Component, OnInit, ChangeDetectionStrategy, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes, faPlus } from '@fortawesome/free-solid-svg-icons';

import { AccountListWrapper } from '../list-editor.component';
import { AccountEmojiPipe } from '../../../../../../pipes/account-emoji.pipe';

@Component({
    selector: 'app-list-account',
    templateUrl: './list-account.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./list-account.component.scss'],
    imports: [FaIconComponent, AccountEmojiPipe]
})
export class ListAccountComponent implements OnInit {
    faTimes = faTimes;
    faPlus = faPlus;

    readonly accountWrapper = input<AccountListWrapper>();
    readonly addEvent = output<AccountListWrapper>();
    readonly removeEvent = output<AccountListWrapper>();

    constructor() { }

    ngOnInit() {
    }

    add(): boolean {
        const accountWrapper = this.accountWrapper();
        if(accountWrapper && accountWrapper.isLoading) return;
        this.addEvent.emit(accountWrapper);
        return false;
    }

    remove(): boolean {
        const accountWrapper = this.accountWrapper();
        if(accountWrapper && accountWrapper.isLoading) return;
        this.removeEvent.emit(accountWrapper);
        return false;
    }
}
