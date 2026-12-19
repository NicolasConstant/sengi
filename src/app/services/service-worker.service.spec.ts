import { TestBed } from '@angular/core/testing';

import { ServiceWorkerService } from './service-worker.service';

describe.skip('ServiceWorkerService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: ServiceWorkerService = TestBed.inject(ServiceWorkerService);
        expect(service).toBeTruthy();
    });
});
