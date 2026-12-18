import { TestBed } from '@angular/core/testing';

import { InstancesInfoService } from './instances-info.service';

describe.skip('InstancesInfoService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: InstancesInfoService = TestBed.inject(InstancesInfoService);
        expect(service).toBeTruthy();
    });
});
