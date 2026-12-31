import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';
import { Subscription } from 'rxjs';

import { NavigationService, LeftPanelType, OpenLeftPanelEvent, LeftPanelAction } from '../../services/navigation.service';
import { AccountWrapper } from '../../models/account.models';
import { OpenThreadEvent } from '../../services/tools.service';
import { StatusWrapper } from '../../models/common.model';
import { StreamOverlayComponent } from '../stream/stream-overlay/stream-overlay.component';
import { ManageAccountComponent } from './manage-account/manage-account.component';
import { AddNewStatusComponent } from './add-new-status/add-new-status.component';
import { AddNewAccountComponent } from './add-new-account/add-new-account.component';
import { SearchComponent } from './search/search.component';
import { SettingsComponent } from './settings/settings.component';
import { ScheduledStatusesComponent } from './scheduled-statuses/scheduled-statuses.component';

@Component({
    selector: 'app-floating-column',
    templateUrl: './floating-column.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./floating-column.component.scss'],
    imports: [
        StreamOverlayComponent,
        FaIconComponent,
        ManageAccountComponent,
        AddNewStatusComponent,
        AddNewAccountComponent,
        SearchComponent,
        SettingsComponent,
        ScheduledStatusesComponent,
    ],
})
export class FloatingColumnComponent implements OnInit, OnDestroy {
    private readonly navigationService = inject(NavigationService);

    faTimes = faTimes;
    readonly overlayActive = signal<boolean>(false);
    readonly overlayAccountToBrowse = signal<string | undefined>(undefined);
    readonly overlayHashtagToBrowse = signal<string | undefined>(undefined);
    readonly overlayThreadToBrowse = signal<OpenThreadEvent | undefined>(undefined);

    readonly userAccountUsed = signal<AccountWrapper | undefined>(undefined);

    readonly isDirectMention = signal<boolean>(false);
    readonly userHandle = signal<string | undefined>(undefined);
    readonly redraftedStatus = signal<StatusWrapper | undefined>(undefined);
    readonly statusToEdit = signal<StatusWrapper | undefined>(undefined);
    readonly quotedStatus = signal<StatusWrapper | undefined>(undefined);

    readonly openPanel = signal<string>('');

    private activatedPanelSub: Subscription;

    ngOnInit() {
        this.activatedPanelSub = this.navigationService.activatedPanelSubject.subscribe((event: OpenLeftPanelEvent) => {
            this.isDirectMention.set(false);
            this.userHandle.set(null);
            this.overlayActive.set(false);
            switch (event.type) {
                case LeftPanelType.Closed:
                    this.openPanel.set('');
                    break;
                case LeftPanelType.AddNewAccount:
                    if (this.openPanel() === 'addNewAccount') {
                        this.closePanel();
                    } else {
                        this.openPanel.set('addNewAccount');
                    }
                    break;
                case LeftPanelType.CreateNewStatus:
                case LeftPanelType.EditStatus:
                    if (this.openPanel() === 'createNewStatus' && !event.userHandle && !event.status) {
                        this.closePanel();
                    } else {
                        this.isDirectMention.set(event.action === LeftPanelAction.DM);
                        this.userHandle.set(event.userHandle);
                        this.quotedStatus.set(event.action === LeftPanelAction.Quote ? event.status : null);

                        if (event.type === LeftPanelType.CreateNewStatus) {
                            this.redraftedStatus.set(event.action === LeftPanelAction.Redraft ? event.status : null);
                            this.statusToEdit.set(null);
                        } else {
                            this.redraftedStatus.set(null);
                            this.statusToEdit.set(event.status);
                        }

                        this.openPanel.set('createNewStatus');
                    }
                    break;
                case LeftPanelType.ManageAccount: {
                    let lastUserAccountId = '';
                    if (this.userAccountUsed() && this.userAccountUsed()!.info) {
                        lastUserAccountId = this.userAccountUsed()!.info.id;
                    }
                    this.userAccountUsed.set(this.navigationService.getAccountToManage());

                    if (this.openPanel() === 'manageAccount' && this.userAccountUsed()!.info.id === lastUserAccountId) {
                        this.closePanel();
                    } else {
                        this.openPanel.set('manageAccount');
                    }
                    break;
                }
                case LeftPanelType.Search:
                    if (this.openPanel() === 'search') {
                        this.closePanel();
                    } else {
                        this.openPanel.set('search');
                    }
                    break;
                case LeftPanelType.Settings:
                    if (this.openPanel() === 'settings') {
                        this.closePanel();
                    } else {
                        this.openPanel.set('settings');
                    }
                    break;
                case LeftPanelType.ScheduledStatuses:
                    if (this.openPanel() === 'scheduledStatuses') {
                        this.closePanel();
                    } else {
                        this.openPanel.set('scheduledStatuses');
                    }
                    break;
                default:
                    this.openPanel.set('');
            }
        });
    }

    ngOnDestroy(): void {
        if (this.activatedPanelSub) {
            this.activatedPanelSub.unsubscribe();
        }
    }

    closePanel(): boolean {
        this.navigationService.closePanel();
        return false;
    }

    browseAccount(account: string): void {
        this.overlayAccountToBrowse.set(account);
        this.overlayHashtagToBrowse.set(null);
        this.overlayThreadToBrowse.set(null);
        this.overlayActive.set(true);
    }

    browseHashtag(hashtag: string): void {
        this.overlayAccountToBrowse.set(null);
        this.overlayHashtagToBrowse.set(hashtag);
        this.overlayThreadToBrowse.set(null);
        this.overlayActive.set(true);
    }

    browseThread(openThreadEvent: OpenThreadEvent): void {
        this.overlayAccountToBrowse.set(null);
        this.overlayHashtagToBrowse.set(null);
        this.overlayThreadToBrowse.set(openThreadEvent);
        this.overlayActive.set(true);
    }

    closeOverlay(): boolean {
        this.overlayActive.set(false);
        return false;
    }
}
