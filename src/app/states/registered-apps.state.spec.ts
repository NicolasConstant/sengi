import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideStore, Store } from '@ngxs/store';

import { AddRegisteredApp, RemoveRegisteredApp, AppInfo, RegisteredAppsState, RegisteredAppsStateModel } from './registered-apps.state';
import { AppData } from '../services/models/mastodon.interfaces';

describe('RegisteredAppsState', () => {
    let store: Store;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideStore([RegisteredAppsState])],
        });
        store = TestBed.inject(Store);
    });

    function createAppInfo(instance: string): AppInfo {
        const appInfo = new AppInfo();
        appInfo.instance = instance;
        appInfo.app = {
            id: `app-id-${instance}`,
            name: 'Sengi',
            website: 'https://nicolasconstant.github.io/sengi/',
            redirect_uri: 'https://redirect.uri',
            client_id: `client-id-${instance}`,
            client_secret: `client-secret-${instance}`,
        };
        return appInfo;
    }

    it('removes only the app matching the given instance', async () => {
        await firstValueFrom(
            store.dispatch([new AddRegisteredApp(createAppInfo('instance.one')), new AddRegisteredApp(createAppInfo('instance.two'))]),
        );

        await firstValueFrom(store.dispatch([new RemoveRegisteredApp('instance.one')]));

        const state = <RegisteredAppsStateModel>store.snapshot().registeredapps;
        expect(state.apps.length).toBe(1);
        expect(state.apps[0].instance).toBe('instance.two');
    });

    it('keeps the state unchanged when removing an unknown instance', async () => {
        await firstValueFrom(store.dispatch([new AddRegisteredApp(createAppInfo('instance.one'))]));

        await firstValueFrom(store.dispatch([new RemoveRegisteredApp('instance.unknown')]));

        const state = <RegisteredAppsStateModel>store.snapshot().registeredapps;
        expect(state.apps.length).toBe(1);
        expect(state.apps[0].instance).toBe('instance.one');
    });

    it('stores the full app data when adding', async () => {
        const appInfo = createAppInfo('instance.one');

        await firstValueFrom(store.dispatch([new AddRegisteredApp(appInfo)]));

        const state = <RegisteredAppsStateModel>store.snapshot().registeredapps;
        expect(state.apps.length).toBe(1);
        expect(state.apps[0].instance).toBe('instance.one');
        expect(state.apps[0].app.client_id).toBe('client-id-instance.one');
        expect(state.apps[0].app.client_secret).toBe('client-secret-instance.one');
    });
});
