import { Component, OnInit, ChangeDetectionStrategy, inject, input } from '@angular/core';

import { NavigationService } from '../../../services/navigation.service';
import { StatusWrapper } from '../../../models/common.model';
import { CreateStatusComponent } from '../../create-status/create-status.component';

@Component({
    selector: 'app-add-new-status',
    templateUrl: './add-new-status.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./add-new-status.component.scss'],
    imports: [CreateStatusComponent],
})
export class AddNewStatusComponent implements OnInit {
    private readonly navigationService = inject(NavigationService);

    readonly isDirectMention = input<boolean>();
    readonly userHandle = input<string>();
    readonly redraftedStatus = input<StatusWrapper>();
    readonly statusToEdit = input<StatusWrapper>();
    readonly quotedStatus = input<StatusWrapper>();

    ngOnInit() {}

    closeColumn() {
        this.navigationService.closePanel();
    }
}
