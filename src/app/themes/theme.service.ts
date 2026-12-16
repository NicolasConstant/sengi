import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import { Theme, ThemeTypeEnum } from "./theme-common";
import { SettingsService } from '../services/settings.service';

import { defaultTheme } from './implementations/default';
import { lightTheme } from './implementations/light';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private readonly settingsService = inject(SettingsService);

    private active: Theme = defaultTheme;
    private availableThemes: Theme[] = [defaultTheme, lightTheme];

    activeTheme = new BehaviorSubject<ThemeTypeEnum>(ThemeTypeEnum.default);

    constructor() {
        const settingsService = this.settingsService;

        const settings = settingsService.getSettings();

        if(!settings.selectedTheme){
            settings.selectedTheme = 0;
            settingsService.saveSettings(settings);
        }

        const selectedTheme = this.availableThemes.find(x => x.theme_type == settings.selectedTheme);
        this.setTheme(selectedTheme);
    }

    getAvailableThemes(): Theme[] {
        return this.availableThemes;
    }

    getActiveTheme(): Theme {
        return this.active;
    }

    setTheme(theme: Theme){
        this.setActiveTheme(theme);
        this.activeTheme.next(theme.theme_type);
    }

    // isDarkTheme(): boolean {
    //     return this.active.name === dark.name;
    // }

    // setDarkTheme(): void {
    //     this.setActiveTheme(dark);
    //     this.activeTheme.next(ThemeTypeEnum.dark);
    // }

    // setLightTheme(): void {
    //     this.setActiveTheme(light);
    //     this.activeTheme.next(ThemeTypeEnum.light);
    // }

    private setActiveTheme(theme: Theme): void {
        this.active = theme;

        Object.keys(this.active.properties).forEach(property => {
            document.documentElement.style.setProperty(
                property,
                this.active.properties[property]
            );
        });

        // Save
        const settings = this.settingsService.getSettings();
        settings.selectedTheme = theme.theme_type;
        this.settingsService.saveSettings(settings);
    }
}