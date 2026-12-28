import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { AuthService } from './auth.service';
import { TokenData } from './models/mastodon.interfaces';

describe('AuthService', () => {
    let service: AuthService;
    let backend: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [AuthService, provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(AuthService);
        backend = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        backend.verify();
    });

    it('exchanges the authorization code with form-encoded credentials only', async () => {
        const tokenPromise = service.getToken('instance.test', 'client-id', 'client-secret', 'auth-code', 'https://redirect.uri');

        const req = backend.expectOne('https://instance.test/oauth/token');

        expect(req.request.method).toBe('POST');
        expect(req.request.urlWithParams).toBe('https://instance.test/oauth/token');
        expect(req.request.detectContentTypeHeader()).toBe('application/x-www-form-urlencoded;charset=UTF-8');
        expect(req.request.body.toString()).toBe(
            'client_id=client-id&client_secret=client-secret&grant_type=authorization_code&redirect_uri=https://redirect.uri&code=auth-code',
        );

        req.flush({ access_token: 'access' } as TokenData);

        expect(await tokenPromise).toEqual({ access_token: 'access' } as TokenData);
    });

    it('refreshes the token with form-encoded credentials only', async () => {
        const tokenPromise = service.refreshToken('instance.test', 'client-id', 'client-secret', 'refresh-token');

        const req = backend.expectOne('https://instance.test/oauth/token');

        expect(req.request.method).toBe('POST');
        expect(req.request.urlWithParams).toBe('https://instance.test/oauth/token');
        expect(req.request.detectContentTypeHeader()).toBe('application/x-www-form-urlencoded;charset=UTF-8');
        expect(req.request.body.toString()).toBe(
            'client_id=client-id&client_secret=client-secret&grant_type=refresh_token&refresh_token=refresh-token&scope=read%20write%20follow',
        );

        req.flush({ access_token: 'access' } as TokenData);

        expect(await tokenPromise).toEqual({ access_token: 'access' } as TokenData);
    });

    it('checks the app credentials through the client_credentials grant', async () => {
        const tokenPromise = service.checkAppCredentials('instance.test', 'client-id', 'client-secret');

        const req = backend.expectOne('https://instance.test/oauth/token');

        expect(req.request.method).toBe('POST');
        expect(req.request.urlWithParams).toBe('https://instance.test/oauth/token');
        expect(req.request.detectContentTypeHeader()).toBe('application/x-www-form-urlencoded;charset=UTF-8');
        expect(req.request.body.toString()).toBe(
            'client_id=client-id&client_secret=client-secret&grant_type=client_credentials&scope=read',
        );

        req.flush({ access_token: 'app-level-access' } as TokenData);

        expect(await tokenPromise).toEqual({ access_token: 'app-level-access' } as TokenData);
    });
});
