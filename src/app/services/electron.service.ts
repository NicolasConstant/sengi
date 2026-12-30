import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class MyElectronService {
    detectedLangSubject = new Subject<DetectedLang[]>();

    constructor() {
        try {
            if ((<any>window).api) {
                (<any>window).api.receive('detectedLang', (data) => {
                    const result = [];
                    for (const l of data) {
                        const newLang = new DetectedLang(l[0], l[1]);
                        result.push(newLang);
                    }
                    this.detectedLangSubject.next(result);
                });
            }
        } catch (err) {
            console.error(err);
        }
    }

    setLang(lang: string) {
        try {
            if ((<any>window).api) {
                (<any>window).api.send('changeSpellchecker', lang);
            }
        } catch (err) {
            console.error(err);
        }
    }

    detectLang(text: string) {
        try {
            if ((<any>window).api) {
                (<any>window).api.send('detectLang', text);
            }
        } catch (err) {
            console.error(err);
        }
    }

    isElectron(): boolean {
        return !!(<any>window).api;
    }

    getVersion(): Promise<string | undefined> {
        try {
            if ((<any>window).api) {
                return (<any>window).api.invoke('getVersion');
            }
        } catch (err) {
            console.error(err);
        }
        return Promise.resolve(undefined);
    }
}

export class DetectedLang {
    constructor(
        public lang: string,
        public score: number,
    ) {}
}
