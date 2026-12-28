import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes } from '@fortawesome/free-solid-svg-icons';
import { HotkeysService, Hotkey } from 'angular2-hotkeys';

import { NotificationService } from '../../services/notification.service';
import { SettingsArchiveService } from '../../services/settings-archive.service';
import { WaitingAnimationComponent } from '../waiting-animation/waiting-animation.component';

export enum SettingsTransferMode {
    Export = 'export',
    Import = 'import',
}

@Component({
    selector: 'app-settings-transfer-dialog',
    templateUrl: './settings-transfer-dialog.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./settings-transfer-dialog.component.scss'],
    imports: [FormsModule, FaIconComponent, WaitingAnimationComponent],
})
export class SettingsTransferDialogComponent implements OnInit, OnDestroy {
    private readonly hotkeysService = inject(HotkeysService);
    private readonly settingsArchiveService = inject(SettingsArchiveService);
    private readonly notificationService = inject(NotificationService);

    readonly mode = input.required<SettingsTransferMode>();
    readonly closeSubject = output<void>();

    readonly isExport = computed(() => this.mode() === SettingsTransferMode.Export);

    readonly passwordMismatch = computed(() => {
        return this.isExport() && !!this.passwordConfirmation() && this.password() !== this.passwordConfirmation();
    });

    readonly password = signal<string>('');
    readonly passwordConfirmation = signal<string>('');
    readonly selectedFile = signal<File | undefined>(undefined);
    readonly isProcessing = signal<boolean>(false);
    readonly errorMessage = signal<string | undefined>(undefined);

    readonly canConfirm = computed(() => {
        if (this.isProcessing()) return false;

        if (!this.password()) return false;

        if (this.isExport()) {
            return !!this.passwordConfirmation() && this.password() === this.passwordConfirmation();
        }

        return !!this.selectedFile();
    });

    faTimes = faTimes;

    private escapeHotkey = new Hotkey('escape', (): boolean => {
        this.close();
        return false;
    });

    ngOnInit(): void {
        this.hotkeysService.add(this.escapeHotkey);
    }

    ngOnDestroy(): void {
        this.hotkeysService.remove(this.escapeHotkey);
    }

    close(): boolean {
        if (!this.isProcessing()) {
            this.closeSubject.emit();
        }
        return false;
    }

    onFileSelected(event: Event): boolean {
        const inputElement = event.target as HTMLInputElement;
        this.selectedFile.set(inputElement.files && inputElement.files.length > 0 ? inputElement.files[0] : undefined);
        return false;
    }

    confirm(): boolean {
        if (!this.canConfirm()) return false;

        if (this.isExport()) {
            this.confirmExport();
        } else {
            this.confirmImport();
        }

        return false;
    }

    private confirmExport(): void {
        this.isProcessing.set(true);
        this.errorMessage.set(undefined);

        this.settingsArchiveService
            .createArchive(this.password())
            .then((blob) => {
                this.downloadArchive(blob);
                this.notificationService.notify(null, 200, 'Settings archive created.', false);
                this.closeSubject.emit();
            })
            .catch((err) => {
                this.errorMessage.set(err instanceof Error && err.message ? err.message : 'Archive creation failed.');
                this.isProcessing.set(false);
            });
    }

    private confirmImport(): void {
        this.isProcessing.set(true);
        this.errorMessage.set(undefined);

        this.settingsArchiveService
            .openArchive(this.selectedFile()!, this.password())
            .then((state) => {
                this.settingsArchiveService.applyImportedState(state);
                location.reload();
            })
            .catch((err) => {
                this.errorMessage.set(err instanceof Error && err.message ? err.message : 'Archive import failed.');
                this.isProcessing.set(false);
            });
    }

    private downloadArchive(blob: Blob): void {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `sengi-settings-backup-${this.formatTimestamp(new Date())}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    private formatTimestamp(date: Date): string {
        const pad = (value: number): string => `${value}`.padStart(2, '0');
        return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
    }
}
