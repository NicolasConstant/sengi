import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { Subscription, Observable } from 'rxjs';
import { Store } from '@ngxs/store';

import { MediaService, MediaWrapper } from '../../../services/media.service';
import { ToolsService } from '../../../services/tools.service';
import { AccountInfo } from '../../../states/accounts.state';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-media',
    templateUrl: './media.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./media.component.scss'],
    imports: [WaitingAnimationComponent, FaIconComponent, FormsModule]
})
export class MediaComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly toolsService = inject(ToolsService);
    private readonly mediaService = inject(MediaService);

    faTimes = faTimes;
    readonly media = signal<MediaWrapper[]>([]);
    private mediaSub: Subscription;

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;

    constructor() {
            
        this.accounts$ = this.store.select(state => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        this.mediaSub = this.mediaService.mediaSubject.subscribe((media: MediaWrapper[]) => {
            this.media.set(media);
        });

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            const selectedAccount = accounts.filter(x => x.isSelected)[0];
            this.mediaService.migrateMedias(selectedAccount);
        });
    }

    ngOnDestroy(): void {
        this.mediaSub.unsubscribe();
        this.accountSub.unsubscribe();
    }

    removeMedia(media: MediaWrapper): boolean {
        this.mediaService.remove(media);
        return false;
    }

    updateMedia(media: MediaWrapper): boolean {
        if(media.description === null || media.description === undefined) return false;

        const account = this.toolsService.getSelectedAccounts()[0];
        this.mediaService.update(account, media);
        return false;
    }

    getName(media: MediaWrapper): string {
        if(media && media.file && media.file.name){
            return media.file.name;
        }
        if(media.attachment && media.attachment.description){
            return media.attachment.description;
        }
    }
}
