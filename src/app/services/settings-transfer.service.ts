import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export enum SettingsTransferMode {
    Export = 'export',
    Import = 'import',
}

@Injectable({ providedIn: 'root' })
export class SettingsTransferService {
    readonly transferDialogSubject = new Subject<SettingsTransferMode>();

    openExport(): void {
        this.transferDialogSubject.next(SettingsTransferMode.Export);
    }

    openImport(): void {
        this.transferDialogSubject.next(SettingsTransferMode.Import);
    }
}
