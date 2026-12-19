import { TestBed } from '@angular/core/testing';

import { UserNotificationService } from './user-notification.service';

describe.skip('UserNotificationServiceService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: UserNotificationService = TestBed.inject(UserNotificationService);
        expect(service).toBeTruthy();
    });
});
