import { TestBed } from '@angular/core/testing';

import { MastodonWrapperService } from './mastodon-wrapper.service';

describe.skip('MastodonWrapperService', () => {
    beforeEach(() => TestBed.configureTestingModule({}));

    it('should be created', () => {
        const service: MastodonWrapperService = TestBed.inject(MastodonWrapperService);
        expect(service).toBeTruthy();
    });
});
