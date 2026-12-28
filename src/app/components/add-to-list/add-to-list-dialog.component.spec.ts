import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { Store } from '@ngxs/store';
import { HotkeysService } from 'angular2-hotkeys';
import { vi } from 'vitest';

import { AddToListDialogComponent, ListMembershipWrapper } from './add-to-list-dialog.component';
import { Account } from '../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../states/accounts.state';
import { StreamElement, StreamTypeEnum } from '../../states/streams.state';
import { ToolsService } from '../../services/tools.service';
import { MastodonWrapperService } from '../../services/mastodon-wrapper.service';
import { NotificationService } from '../../services/notification.service';
import { SettingsService } from '../../services/settings.service';
import { ContextMenuService } from '../common/context-menu/context-menu.service';

describe('AddToListDialogComponent', () => {
    let component: AddToListDialogComponent;
    let fixture: ComponentFixture<AddToListDialogComponent>;
    let mastodonServiceMock: any;

    const target = {
        id: 1,
        username: 'sengi',
        acct: 'sengi@sengi.social',
        display_name: 'Sengi',
        note: '<p>a multi-account Mastodon/Pleroma desktop client :sengi:</p>',
        avatar: '',
        emojis: [
            {
                shortcode: 'sengi',
                url: 'https://sengi.social/sengi.png',
                static_url: 'https://sengi.social/sengi.png',
                visible_in_picker: true,
            },
        ],
    } as unknown as Account;

    beforeEach(async () => {
        mastodonServiceMock = {
            getLists: vi.fn().mockResolvedValue([]),
            getListsContainingAccount: vi.fn().mockResolvedValue([]),
            createList: vi.fn().mockResolvedValue(fakeList()),
            addAccountToList: vi.fn().mockResolvedValue(null),
            removeAccountFromList: vi.fn(),
            getInstance: vi.fn().mockResolvedValue({ version: '4.2.0' }),
            getRelationships: vi.fn().mockResolvedValue([]),
            follow: vi.fn(),
        };

        await TestBed.configureTestingModule({
            imports: [AddToListDialogComponent],
            providers: [
                { provide: HotkeysService, useValue: { add: () => {}, remove: () => {} } },
                { provide: Store, useValue: { select: () => of([]) } },
                { provide: NotificationService, useValue: { notify: () => {}, notifyHttpError: () => {} } },
                { provide: SettingsService, useValue: { getSettings: () => ({ autoFollowOnListEnabled: false }) } },
                {
                    provide: ToolsService,
                    useValue: {
                        findAccount: vi.fn().mockResolvedValue(null),
                        getAccountFullHandle: () => 'sengi@sengi.social',
                        getAvatar: vi.fn().mockResolvedValue(''),
                    },
                },
                { provide: MastodonWrapperService, useValue: mastodonServiceMock },
                {
                    provide: ContextMenuService,
                    useValue: { show: new Subject(), close: new Subject(), openContextMenu: () => {}, closeAllContextMenus: () => {} },
                },
            ],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AddToListDialogComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('targetAccount', target);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should process the target note with the emoji converter, like the profile view', () => {
        expect(component.note()).toContain('<img class="emoji-medium" src="https://sengi.social/sengi.png"');
        expect(component.note()).toContain('a multi-account Mastodon/Pleroma desktop client');
    });

    it('should emit close when closed', () => {
        let closed = false;
        component.closeSubject.subscribe(() => (closed = true));

        component.close();
        expect(closed).toBe(true);
    });

    it('should not create a list without a title', () => {
        component.newListTitle.set('   ');
        component.createList();

        expect(component.isProcessing()).toBe(false);
        expect(mastodonServiceMock.createList).not.toHaveBeenCalled();
    });

    it('should not toggle a list without a selected account', () => {
        const listWrapper = new ListMembershipWrapper(fakeList(), false);

        const toggled = component.toggleList(listWrapper);

        expect(toggled).toBe(false);
        expect(mastodonServiceMock.addAccountToList).not.toHaveBeenCalled();
    });

    it('should not allow changing the account while lists are loading', () => {
        component.loadingLists.set(true);
        const account = { id: '1', username: 'sengi', instance: 'sengi.social' } as AccountInfo;

        const changed = component.selectAccount(account);

        expect(changed).toBe(false);
        expect(component.selectedAccount()).toBeUndefined();
    });
});

function fakeList(): StreamElement {
    return new StreamElement(StreamTypeEnum.list, 'devs', '1', null, 'devs', '42', 'sengi.social');
}
