import { Injectable } from '@angular/core';
import { State, Action, StateContext } from '@ngxs/store';
import { AppData } from '../services/models/mastodon.interfaces';

export class AddRegisteredApp {
    static readonly type = '[RegisteredApps] Add app';
    constructor(public app: AppInfo) {}
}

export class RemoveRegisteredApp {
    static readonly type = '[RegisteredApps] Remove app';
    constructor(public instance: string) {}
}

export interface RegisteredAppsStateModel {
    apps: AppInfo[];
}

@Injectable()
@State<RegisteredAppsStateModel>({
    name: 'registeredapps',
    defaults: {
        apps: [],
    },
})
export class RegisteredAppsState {
    @Action(AddRegisteredApp)
    AddRegisteredApp(ctx: StateContext<RegisteredAppsStateModel>, action: AddRegisteredApp) {
        const state = ctx.getState();
        ctx.patchState({
            apps: [...state.apps, action.app],
        });

        // ctx.setState({
        //     registeredApps: [...state.registeredApps, action.app]
        // });
    }

    @Action(RemoveRegisteredApp)
    RemoveRegisteredApp(ctx: StateContext<RegisteredAppsStateModel>, action: RemoveRegisteredApp) {
        const state = ctx.getState();
        ctx.patchState({
            apps: state.apps.filter((app) => app.instance !== action.instance),
        });
    }
}

export class AppInfo {
    instance: string;
    app: AppData;
}
