import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { Store } from '@ngxs/store';

import { StatusUserContextMenuComponent } from './status-user-context-menu.component';
import { NavigationService } from '../../../../../services/navigation.service';
import { NotificationService } from '../../../../../services/notification.service';
import { MastodonWrapperService } from '../../../../../services/mastodon-wrapper.service';
import { ToolsService, InstanceInfo, InstanceType } from '../../../../../services/tools.service';
import { ContextMenuService } from '../../../../common/context-menu/context-menu.service';
import { StatusWrapper } from '../../../../../models/common.model';
import { AccountInfo } from '../../../../../states/accounts.state';
import { Status, QuoteApproval } from '../../../../../services/models/mastodon.interfaces';

describe('StatusUserContextMenuComponent', () => {
    let fixture: ComponentFixture<StatusUserContextMenuComponent>;

    let currentStatus: Status;
    let fetchedStatus: Status;
    let currentAccounts: AccountInfo[];
    let searchResults: Status[];
    let mastodonWrapperStub: any;
    let toolsStub: any;

    const providerAccount = createAccount('provider-account-id');

    beforeEach(() => {
        currentAccounts = [providerAccount];
        searchResults = [];
        fetchedStatus = undefined;

        mastodonWrapperStub = {
            search: vi.fn(() => Promise.resolve({ statuses: searchResults })),
            getStatus: vi.fn(() => Promise.resolve(fetchedStatus)),
        };

        toolsStub = {
            getInstanceInfo: vi.fn(() => Promise.resolve(new InstanceInfo(InstanceType.Mastodon, 4, 5, '', 0, 0))),
            getAccountFullHandle: vi.fn(() => '@user@mastodon.social'),
        };

        TestBed.configureTestingModule({
            imports: [StatusUserContextMenuComponent],
            providers: [
                NavigationService,
                { provide: Store, useValue: { select: () => of(currentAccounts) } },
                { provide: MastodonWrapperService, useValue: mastodonWrapperStub },
                { provide: NotificationService, useValue: { notify: vi.fn(), notifyHttpError: vi.fn() } },
                { provide: ToolsService, useValue: toolsStub },
                { provide: ContextMenuService, useValue: { show: new Subject(), openContextMenu: vi.fn(), closeAll: vi.fn() } },
            ],
        });
    });

    function createComponent(): StatusUserContextMenuComponent {
        if (!fetchedStatus) fetchedStatus = currentStatus;

        fixture = TestBed.createComponent(StatusUserContextMenuComponent);
        fixture.componentRef.setInput('statusWrapper', new StatusWrapper(currentStatus, providerAccount, false, false));
        const component = fixture.componentInstance;
        fixture.detectChanges();
        return component;
    }

    function openContextMenu(component: StatusUserContextMenuComponent): void {
        component.onContextMenu(new MouseEvent('click'));
    }

    it('should create', () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();
        expect(component).toBeTruthy();
    });

    it('does not check quote rights before the context menu is opened', () => {
        currentAccounts = [createAccount('another-account-id')];
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        expect(component.isQuoteResolving()).toBe(false);
        expect(component.canQuoteStatus()).toBe(false);
        expect(mastodonWrapperStub.search).not.toHaveBeenCalled();
        expect(mastodonWrapperStub.getStatus).not.toHaveBeenCalled();
    });

    it('enables quoting when the current user is automatically accepted', async () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.canQuoteStatus()).toBe(true));
        expect(component.quoteLabel()).toBe('Quote status');
        expect(component.quoteDisabledTitle()).toBeUndefined();
    });

    it('blocks quoting with a loading label while the quote rights are being resolved', async () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        openContextMenu(component);

        expect(component.isQuoteResolving()).toBe(true);
        expect(component.canQuoteStatus()).toBe(false);
        expect(component.quoteMenuLabel()).toContain('(loading...)');

        await vi.waitFor(() => expect(component.canQuoteStatus()).toBe(true));
        expect(component.isQuoteResolving()).toBe(false);
        expect(component.quoteMenuLabel()).toBe('Quote status');
    });

    it('evaluates the freshly fetched status rather than the displayed one', async () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'denied' });
        fetchedStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        openContextMenu(component);

        expect(mastodonWrapperStub.getStatus).toHaveBeenCalledOnce();
        expect(mastodonWrapperStub.getStatus.mock.calls[0][1]).toBe('status-id');

        await vi.waitFor(() => expect(component.canQuoteStatus()).toBe(true));
        expect(component.quoteLabel()).toBe('Quote status');
    });

    it('allows requesting a quote when the author manually reviews quotes', async () => {
        currentStatus = createStatus({ automatic: [], manual: ['public'], current_user: 'manual' });
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.canQuoteStatus()).toBe(true));
        expect(component.quoteLabel()).toBe('Request to quote status');
    });

    it('disables quoting when the user is denied', async () => {
        currentStatus = createStatus({ automatic: [], manual: [], current_user: 'denied' });
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.quoteDisabledTitle()).toBe('You are not allowed to quote this post.'));
        expect(component.canQuoteStatus()).toBe(false);
    });

    it('disables quoting with a followers hint when only followers can quote', async () => {
        currentStatus = createStatus({ automatic: ['followers'], manual: [], current_user: 'denied' });
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.quoteDisabledTitle()).toBe('Only followers can quote this post.'));
        expect(component.canQuoteStatus()).toBe(false);
    });

    it("disables quoting when the instance doesn't support quotes", async () => {
        currentStatus = createStatus(null);
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.quoteDisabledTitle()).toBe("Quoting isn't supported by your instance."));
        expect(component.canQuoteStatus()).toBe(false);
    });

    it('disables quoting private mentions', () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' }, 'direct');
        const component = createComponent();

        openContextMenu(component);

        expect(component.quoteDisabledTitle()).toBe('Private mentions cannot be quoted.');
        expect(component.canQuoteStatus()).toBe(false);
    });

    it('checks quote rights from the resolved status when another account is selected', async () => {
        currentAccounts = [createAccount('another-account-id')];
        currentStatus = createStatus(null);
        searchResults = [createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' })];
        const component = createComponent();

        openContextMenu(component);

        await vi.waitFor(() => expect(component.canQuoteStatus()).toBe(true));
        expect(mastodonWrapperStub.search).toHaveBeenCalled();
        expect(component.quoteLabel()).toBe('Quote status');
    });

    it('keeps quoting blocked with a loading label while the status is being resolved for another account', () => {
        currentAccounts = [createAccount('another-account-id')];
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        mastodonWrapperStub.search.mockImplementation(() => new Promise(() => {}));
        const component = createComponent();

        openContextMenu(component);

        expect(component.isQuoteResolving()).toBe(true);
        expect(component.canQuoteStatus()).toBe(false);
        expect(component.quoteMenuLabel()).toContain('(loading...)');
    });

    it('quotes through the navigation service', () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        const quoteSpy = vi.spyOn(TestBed.inject(NavigationService), 'quote');

        component.quoteStatus();

        expect(quoteSpy).toHaveBeenCalledOnce();
        expect(quoteSpy.mock.calls[0][0].status).toBe(currentStatus);
    });

    it('creates a fresh status wrapper each time the same status is quoted again', () => {
        currentStatus = createStatus({ automatic: ['public'], manual: [], current_user: 'automatic' });
        const component = createComponent();

        const quoteSpy = vi.spyOn(TestBed.inject(NavigationService), 'quote');

        component.quoteStatus();
        component.quoteStatus();

        expect(quoteSpy).toHaveBeenCalledTimes(2);
        expect(quoteSpy.mock.calls[0][0]).not.toBe(quoteSpy.mock.calls[1][0]);
        expect(quoteSpy.mock.calls[1][0].status).toBe(currentStatus);
    });

    function createAccount(id: string): AccountInfo {
        const account = new AccountInfo();
        account.id = id;
        account.username = 'user';
        account.instance = 'mastodon.social';
        account.isSelected = true;
        return account;
    }

    function createStatus(quoteApproval: QuoteApproval, visibility: 'public' | 'direct' = 'public'): Status {
        return {
            id: 'status-id',
            url: 'https://mastodon.social/@user/1',
            visibility,
            account: { acct: 'user', username: 'user', url: 'https://mastodon.social/@user' },
            quote_approval: quoteApproval,
        } as unknown as Status;
    }
});
