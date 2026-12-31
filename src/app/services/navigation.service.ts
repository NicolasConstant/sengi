import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';

import { SettingsTransferMode } from '../components/settings-transfer/settings-transfer-dialog.component';
import { AccountWrapper } from '../models/account.models';
import { OpenMediaEvent, StatusWrapper } from '../models/common.model';
import { Account } from '../services/models/mastodon.interfaces';

@Injectable()
export class NavigationService {
    private accountToManage: AccountWrapper;
    activatedPanelSubject = new BehaviorSubject<OpenLeftPanelEvent>(new OpenLeftPanelEvent(LeftPanelType.Closed));
    activatedMediaSubject: Subject<OpenMediaEvent> = new Subject<OpenMediaEvent>();
    settingsTransferDialogSubject: Subject<SettingsTransferMode> = new Subject<SettingsTransferMode>();
    addToListDialogSubject: Subject<Account> = new Subject<Account>();
    columnSelectedSubject = new BehaviorSubject<number>(-1);
    enableDraggableIconMenu = new BehaviorSubject<boolean>(false);

    constructor() {}

    openColumnEditor(acc: AccountWrapper) {
        this.accountToManage = acc;
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.ManageAccount);
        this.activatedPanelSubject.next(newEvent);
    }

    changeIconMenuState(draggable: boolean) {
        this.enableDraggableIconMenu.next(draggable);
    }

    openPanel(type: LeftPanelType) {
        const newEvent = new OpenLeftPanelEvent(type);
        this.activatedPanelSubject.next(newEvent);
    }

    closePanel() {
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.Closed);
        this.activatedPanelSubject.next(newEvent);
        this.accountToManage = null;
    }

    replyToUser(userHandle: string, isDirectMessage: boolean = false) {
        const action = isDirectMessage ? LeftPanelAction.DM : LeftPanelAction.Mention;
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus, action, userHandle);
        this.activatedPanelSubject.next(newEvent);
    }

    redraft(status: StatusWrapper) {
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus, LeftPanelAction.Redraft, null, status); // statusContent.replace(/<[^>]*>/g, ''));
        this.activatedPanelSubject.next(newEvent);
    }

    quote(status: StatusWrapper) {
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus, LeftPanelAction.Quote, null, status);
        this.activatedPanelSubject.next(newEvent);
    }

    edit(status: StatusWrapper) {
        const newEvent = new OpenLeftPanelEvent(LeftPanelType.EditStatus, LeftPanelAction.Edit, null, status);
        this.activatedPanelSubject.next(newEvent);
    }

    columnSelected(index: number): void {
        this.columnSelectedSubject.next(index);
    }

    getAccountToManage(): AccountWrapper {
        return this.accountToManage;
    }

    openMedia(openMediaEvent: OpenMediaEvent): void {
        this.activatedMediaSubject.next(openMediaEvent);
    }

    openSettingsTransfer(mode: SettingsTransferMode): void {
        this.settingsTransferDialogSubject.next(mode);
    }

    openAddToList(account: Account): void {
        this.addToListDialogSubject.next(account);
    }
}

export class OpenLeftPanelEvent {
    constructor(
        public type: LeftPanelType,
        public action: LeftPanelAction = LeftPanelAction.None,
        public userHandle: string = null,
        public status: StatusWrapper = null,
    ) {}
}

export enum LeftPanelAction {
    None = 0,
    DM = 1,
    Mention = 2,
    Redraft = 3,
    Edit = 4,
    Quote = 5,
}

export enum LeftPanelType {
    Closed = 0,
    ManageAccount = 1,
    CreateNewStatus = 2,
    Search = 3,
    AddNewAccount = 4,
    Settings = 5,
    ScheduledStatuses = 6,
    EditStatus = 7,
}
