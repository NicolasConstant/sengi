import { TestBed } from '@angular/core/testing';

import { MyElectronService } from './electron.service';

describe.skip('MyElectronService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: MyElectronService = TestBed.inject(MyElectronService);
        expect(service).toBeTruthy();
    });
});
