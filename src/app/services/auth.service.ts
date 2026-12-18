import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';
import { ApiRoutes } from './models/api.settings';
import { AppData, TokenData } from './models/mastodon.interfaces';

@Injectable()
export class AuthService {
    private readonly httpClient = inject(HttpClient);

    private apiRoutes = new ApiRoutes();

    getInstanceLoginUrl(instance: string, client_id: string, redirect_uri: string): string {
        return `https://${instance}/oauth/authorize?scope=${encodeURIComponent('read write follow')}&response_type=code&redirect_uri=${encodeURIComponent(redirect_uri)}&client_id=${client_id}&force_login=true`;
    }

    getToken(instance: string, client_id: string, client_secret: string, code: string, redirect_uri: string): Promise<TokenData> {
        const url = 'https://' + instance + this.apiRoutes.getToken;

        const body = new HttpParams()
            .set('client_id', client_id)
            .set('client_secret', client_secret)
            .set('grant_type', 'authorization_code')
            .set('redirect_uri', redirect_uri)
            .set('code', code);

        return lastValueFrom(this.httpClient.post<TokenData>(url, body));
    }

    refreshToken(instance: string, client_id: string, client_secret: string, refresh_token: string): Promise<TokenData> {
        const url = 'https://' + instance + this.apiRoutes.getToken;

        const body = new HttpParams()
            .set('client_id', client_id)
            .set('client_secret', client_secret)
            .set('grant_type', 'refresh_token')
            .set('refresh_token', refresh_token)
            .set('scope', 'read write follow');

        return lastValueFrom(this.httpClient.post<TokenData>(url, body));
    }

    checkAppCredentials(instance: string, client_id: string, client_secret: string): Promise<TokenData> {
        const url = 'https://' + instance + this.apiRoutes.getToken;

        const body = new HttpParams()
            .set('client_id', client_id)
            .set('client_secret', client_secret)
            .set('grant_type', 'client_credentials')
            .set('scope', 'read');

        return lastValueFrom(this.httpClient.post<TokenData>(url, body));
    }

    createNewApplication(instance: string, appName: string, redirectUrl: string, scopes: string, website: string): Promise<AppData> {
        const url = 'https://' + instance + this.apiRoutes.createApp;

        const formData = new FormData();
        formData.append('client_name', appName);
        formData.append('redirect_uris', redirectUrl);
        formData.append('scopes', scopes);
        formData.append('website', website);

        return lastValueFrom(this.httpClient.post<AppData>(url, formData));
    }
}

export class CurrentAuthProcess {
    constructor(public instance: string) {}
}
