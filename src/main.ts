import { enableProdMode, inject, provideAppInitializer, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { provideStore } from '@ngxs/store';
import { withNgxsStoragePlugin } from '@ngxs/storage-plugin';
import { HotkeyOptions } from 'angular2-hotkeys';

import { environment } from './environments/environment';
import { provideServiceWorker } from '@angular/service-worker';
import { AppComponent } from './app/app.component';
import { StreamsMainDisplayComponent } from './app/pages/streams-main-display/streams-main-display.component';
import { RegisteredAppsState } from './app/states/registered-apps.state';
import { AccountsState } from './app/states/accounts.state';
import { StreamsState } from './app/states/streams.state';
import { SettingsState } from './app/states/settings.state';
import { ContextMenuService } from './app/components/common/context-menu/context-menu.service';
import { ThemeService } from './app/themes/theme.service';
import { AuthService } from './app/services/auth.service';
import { MastodonService } from './app/services/mastodon.service';
import { NavigationService } from './app/services/navigation.service';
import { NotificationService } from './app/services/notification.service';
import { StreamingService } from './app/services/streaming.service';

const routes: Routes = [
    { path: "", component: StreamsMainDisplayComponent },
    // { path: "home", component: StreamsMainDisplayComponent },
    // { path: "register", component: RegisterNewAccountComponent },
    { path: "**", redirectTo: "" }
];

if (environment.production) {
    enableProdMode();
}

bootstrapApplication(AppComponent, {
    providers: [
        provideHttpClient(),
        provideRouter(routes),
        provideStore([
            RegisteredAppsState,
            AccountsState,
            StreamsState,
            SettingsState
        ], withNgxsStoragePlugin({ keys: '*' })),
        AuthService,
        MastodonService,
        NavigationService,
        NotificationService,
        StreamingService,
        ContextMenuService,
        { provide: HotkeyOptions, useValue: {} },
        provideAppInitializer(() => { inject(ThemeService); }),
        provideZonelessChangeDetection(),
        provideServiceWorker('ngsw-worker.js', { enabled: environment.production })
    ]
})
    .then(() => {
        if ('serviceWorker' in navigator && environment.production) {
            navigator.serviceWorker.register('./ngsw-worker.js');
        }
    })
    .catch(err => console.error(err));
