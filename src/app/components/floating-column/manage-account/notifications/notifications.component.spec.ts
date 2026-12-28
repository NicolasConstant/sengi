import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NotificationsComponent, NotificationWrapper } from './notifications.component';
import { Notification, Status } from '../../../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../../../states/accounts.state';

describe.skip('NotificationsComponent', () => {
    let component: NotificationsComponent;
    let fixture: ComponentFixture<NotificationsComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [NotificationsComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(NotificationsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});

describe('NotificationWrapper', () => {
    let provider: AccountInfo;

    beforeEach(() => {
        provider = new AccountInfo();
        provider.id = 'test@test.social';
        provider.instance = 'test.social';
    });

    it('wraps the status of quote notifications', () => {
        const notification = {
            id: '42',
            type: 'quote',
            account: { id: '1' } as any,
            status: { id: 's1' } as Status,
        } as Notification;

        const wrapper = new NotificationWrapper(notification, provider, false, false);

        expect(wrapper.type).toBe('quote');
        expect(wrapper.status).toBeTruthy();
        expect(wrapper.status.status.id).toBe('s1');
        expect(wrapper.wrapperId).toBe('quote-42');
    });

    it('wraps the status of quoted_update notifications', () => {
        const notification = {
            id: '43',
            type: 'quoted_update',
            account: { id: '1' } as any,
            status: { id: 's2' } as Status,
        } as Notification;

        const wrapper = new NotificationWrapper(notification, provider, false, false);

        expect(wrapper.type).toBe('quoted_update');
        expect(wrapper.status).toBeTruthy();
        expect(wrapper.status.status.id).toBe('s2');
        expect(wrapper.wrapperId).toBe('quoted_update-43');
    });

    it('leaves the status unset for follow notifications', () => {
        const notification = {
            id: '44',
            type: 'follow',
            account: { id: '1' } as any,
        } as Notification;

        const wrapper = new NotificationWrapper(notification, provider, false, false);

        expect(wrapper.status).toBeUndefined();
        expect(wrapper.wrapperId).toBe('follow-44');
    });
});
