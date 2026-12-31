import { Component, OnInit, Input, ChangeDetectionStrategy, inject, viewChild, signal, output } from '@angular/core';
import { Subject } from 'rxjs';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faHome, faGlobe, faUser, faHashtag, faListUl, faBars, faBell } from '@fortawesome/free-solid-svg-icons';

import { StreamElement, StreamTypeEnum } from '../../states/streams.state';
import { OpenThreadEvent, ToolsService } from '../../services/tools.service';
import { StreamStatusesComponent } from './stream-statuses/stream-statuses.component';
import { StreamNotificationsComponent } from './stream-notifications/stream-notifications.component';
import { TimeLineHeaderEnum } from '../../states/settings.state';
import { AccountInfo } from '../../states/accounts.state';
import { SettingsService } from '../../services/settings.service';
import { StreamOverlayComponent } from './stream-overlay/stream-overlay.component';
import { StreamEditionComponent } from './stream-edition/stream-edition.component';

@Component({
    selector: 'app-stream',
    templateUrl: './stream.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./stream.component.scss'],
    imports: [StreamOverlayComponent, FaIconComponent, StreamEditionComponent, StreamStatusesComponent, StreamNotificationsComponent],
})
export class StreamComponent implements OnInit {
    private readonly settingsService = inject(SettingsService);
    private readonly toolsService = inject(ToolsService);

    readonly columnFaIcon = signal<IconDefinition | undefined>(undefined);
    menuFaIcon = faBars;

    overlayActive: boolean;
    overlayAccountToBrowse: string;
    overlayHashtagToBrowse: string;
    overlayThreadToBrowse: OpenThreadEvent;

    readonly timelineHeader = signal<TimeLineHeaderEnum | undefined>(undefined);
    readonly account = signal<AccountInfo | undefined>(undefined);
    readonly avatar = signal<string | undefined>(undefined);

    readonly displayingNotifications = signal<boolean>(false);

    readonly editionPanelChanged = output<boolean>();

    goToTopSubject: Subject<void> = new Subject<void>();

    private _streamElement: StreamElement;

    private readonly streamStatusesComponent = viewChild(StreamStatusesComponent);
    private readonly streamNotificationsComponent = viewChild(StreamNotificationsComponent);

    @Input()
    set streamElement(stream: StreamElement) {
        switch (stream.type) {
            case StreamTypeEnum.personnal:
                this.columnFaIcon.set(faHome);
                break;
            case StreamTypeEnum.global:
                this.columnFaIcon.set(faGlobe);
                break;
            case StreamTypeEnum.local:
                this.columnFaIcon.set(faUser);
                break;
            case StreamTypeEnum.tag:
                this.columnFaIcon.set(faHashtag);
                break;
            case StreamTypeEnum.list:
                this.columnFaIcon.set(faListUl);
                break;
            case StreamTypeEnum.activity:
                this.columnFaIcon.set(faBell);
                this.displayingNotifications.set(true);
                break;
        }

        this._streamElement = stream;
        this.account.set(this.toolsService.getAccountById(stream.accountId));
        this.toolsService
            .getAvatar(this.account())
            .then((a) => {
                this.avatar.set(a);
            })
            .catch((err) => {});
    }
    get streamElement(): StreamElement {
        return this._streamElement;
    }

    ngOnInit() {
        const settings = this.settingsService.getSettings();
        this.timelineHeader.set(settings.timelineHeader);
    }

    focus(): boolean {
        if (this.overlayActive) return false;

        if (!this.displayingNotifications()) {
            this.streamStatusesComponent().focus();
        } else {
            this.streamNotificationsComponent().focus();
        }
        return false;
    }

    goToTop(): boolean {
        this.goToTopSubject.next();
        return false;
    }

    browseAccount(account: string): void {
        this.overlayAccountToBrowse = account;
        this.overlayHashtagToBrowse = null;
        this.overlayThreadToBrowse = null;
        this.overlayActive = true;
    }

    browseHashtag(hashtag: string): void {
        this.overlayAccountToBrowse = null;
        this.overlayHashtagToBrowse = hashtag;
        this.overlayThreadToBrowse = null;
        this.overlayActive = true;
    }

    browseThread(openThreadEvent: OpenThreadEvent): void {
        this.overlayAccountToBrowse = null;
        this.overlayHashtagToBrowse = null;
        this.overlayThreadToBrowse = openThreadEvent;
        this.overlayActive = true;
    }

    closeOverlay(): void {
        this.overlayAccountToBrowse = null;
        this.overlayHashtagToBrowse = null;
        this.overlayThreadToBrowse = null;
        this.overlayActive = false;
    }

    editionPanelIsOpen: boolean;
    openEditionMenu(): boolean {
        this.editionPanelIsOpen = !this.editionPanelIsOpen;
        this.editionPanelChanged.emit(this.editionPanelIsOpen);
        return false;
    }

    streamEditionClosed(): boolean {
        this.editionPanelIsOpen = false;
        this.editionPanelChanged.emit(false);
        return false;
    }
}
