import { TestBed, inject } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { MastodonService, VisibilityEnum } from './mastodon.service';
import { AccountInfo } from '../states/accounts.state';
import { Status } from './models/mastodon.interfaces';

describe('MastodonService', () => {
    let service: MastodonService;
    let backend: HttpTestingController;
    let account: AccountInfo;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [MastodonService, provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(MastodonService);
        backend = TestBed.inject(HttpTestingController);

        account = new AccountInfo();
        account.id = 'test@test.social';
        account.instance = 'test.social';
        account.token = { access_token: 'token' } as any;
    });

    afterEach(() => {
        backend.verify();
    });

    it('should be created', inject([MastodonService], (service: MastodonService) => {
        expect(service).toBeTruthy();
    }));

    it('fetches notifications excluding quote types', async () => {
        const promise = service.getNotifications(account, ['quote', 'quoted_update']);

        const req = backend.expectOne(
            (request) => request.url.startsWith('https://test.social/api/v1/notifications') && request.method === 'GET',
        );

        expect(req.request.url).toContain('limit=15');
        expect(req.request.url).toContain('exclude_types[]=quote');
        expect(req.request.url).toContain('exclude_types[]=quoted_update');

        req.flush([]);
        await promise;
    });

    it('revokes a quote through the statuses quotes endpoint', async () => {
        const promise = service.revokeQuote(account, 'quoted-id', 'quoting-id');

        const req = backend.expectOne('https://test.social/api/v1/statuses/quoted-id/quotes/quoting-id/revoke');

        expect(req.request.method).toBe('POST');
        expect(req.request.headers.get('Authorization')).toBe('Bearer token');

        req.flush({ id: 'quoting-id' } as Status);

        expect(await promise).toEqual({ id: 'quoting-id' } as Status);
    });

    it('posts a new status quoting another status', async () => {
        const promise = service.postNewStatus(account, 'my quote', VisibilityEnum.Public, null, null, [], null, null, null, 'quoted-id');

        const req = backend.expectOne((request) => request.url === 'https://test.social/api/v1/statuses' && request.method === 'POST');

        expect(req.request.body.status).toBe('my quote');
        expect(req.request.body.quoted_status_id).toBe('quoted-id');
        expect(req.request.body.visibility).toBe('public');

        req.flush({ id: 'new-status-id' } as Status);

        expect(await promise).toEqual({ id: 'new-status-id' } as Status);
    });

    it('posts a new status without quoted_status_id when not quoting', async () => {
        const promise = service.postNewStatus(account, 'my status', VisibilityEnum.Public, null, null, []);

        const req = backend.expectOne((request) => request.url === 'https://test.social/api/v1/statuses' && request.method === 'POST');

        expect(req.request.body.quoted_status_id).toBeUndefined();
        expect(req.request.body.quote_approval_policy).toBeUndefined();

        req.flush({ id: 'new-status-id' } as Status);

        expect(await promise).toEqual({ id: 'new-status-id' } as Status);
    });

    it('posts a new status with quote approval policy', async () => {
        const promise = service.postNewStatus(
            account,
            'my status',
            VisibilityEnum.Public,
            null,
            null,
            [],
            null,
            null,
            null,
            null,
            'followers',
        );

        const req = backend.expectOne((request) => request.url === 'https://test.social/api/v1/statuses' && request.method === 'POST');

        expect(req.request.body.status).toBe('my status');
        expect(req.request.body.quote_approval_policy).toBe('followers');

        req.flush({ id: 'new-status-id' } as Status);

        expect(await promise).toEqual({ id: 'new-status-id' } as Status);
    });

    it('edits a status with quote approval policy', async () => {
        const promise = service.editStatus(
            account,
            'status-id',
            'my status',
            VisibilityEnum.Public,
            null,
            null,
            [],
            null,
            null,
            null,
            'nobody',
        );

        const req = backend.expectOne(
            (request) => request.url === 'https://test.social/api/v1/statuses/status-id' && request.method === 'PUT',
        );

        expect(req.request.body.quote_approval_policy).toBe('nobody');

        req.flush({ id: 'status-id' } as Status);

        expect(await promise).toEqual({ id: 'status-id' } as Status);
    });

    it('fetches preferences to retrieve the default quote policy', async () => {
        const promise = service.getPreferences(account);

        const req = backend.expectOne((request) => request.url === 'https://test.social/api/v1/preferences' && request.method === 'GET');

        expect(req.request.headers.get('Authorization')).toBe('Bearer token');

        const preferences = { 'posting:default:visibility': 'public', 'posting:default:quote_policy': 'followers' };
        req.flush(preferences);

        expect(await promise).toEqual(preferences);
    });
});
