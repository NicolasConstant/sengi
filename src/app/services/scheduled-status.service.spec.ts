import { TestBed } from '@angular/core/testing';

import { ScheduledStatusService } from './scheduled-status.service';

describe.skip('ScheduledStatusService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: ScheduledStatusService = TestBed.inject(ScheduledStatusService);
        expect(service).toBeTruthy();
    });
});
