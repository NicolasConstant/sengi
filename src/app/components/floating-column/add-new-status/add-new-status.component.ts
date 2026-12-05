import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';

import { NavigationService } from '../../../services/navigation.service';
import { StatusWrapper } from '../../../models/common.model';

@Component({
    standalone: false,
    selector: 'app-add-new-status',
    templateUrl: './add-new-status.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./add-new-status.component.scss']
})
export class AddNewStatusComponent implements OnInit {

    @Input() isDirectMention: boolean;
    @Input() userHandle: string;
    @Input() redraftedStatus: StatusWrapper;
    @Input() statusToEdit: StatusWrapper;

    constructor(private readonly navigationService: NavigationService) {
    }
    
    ngOnInit() {
    }

    closeColumn() {
        this.navigationService.closePanel();
    }
}
