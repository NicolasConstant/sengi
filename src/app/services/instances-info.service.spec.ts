import { TestBed } from '@angular/core/testing';

import { InstancesInfoService } from './instances-info.service';
import { MastodonWrapperService } from './mastodon-wrapper.service';
import { VisibilityEnum } from './mastodon.service';
import { Account } from './models/mastodon.interfaces';
import { AccountInfo } from '../states/accounts.state';

describe('InstancesInfoService', () => {
    let service: InstancesInfoService;
    let privacyByAccount: { [id: string]: string };
    let retrieveAccountDetails: ReturnType<typeof vi.fn>;

    function account(username: string, instance: string): AccountInfo {
        return <AccountInfo>{ id: `${username}@${instance}`, username, instance };
    }

    beforeEach(() => {
        privacyByAccount = {};
        retrieveAccountDetails = vi.fn((acc: AccountInfo) =>
            Promise.resolve(<Account>(<unknown>{ source: { privacy: privacyByAccount[acc.id] } })),
        );

        TestBed.configureTestingModule({
            providers: [{ provide: MastodonWrapperService, useValue: { retrieveAccountDetails } }],
        });
        service = TestBed.inject(InstancesInfoService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('returns the default privacy of each account on the same instance', async () => {
        const first = account('first', 'instance.test');
        const second = account('second', 'instance.test');
        privacyByAccount[first.id] = 'public';
        privacyByAccount[second.id] = 'private';

        expect(await service.getDefaultPrivacy(first)).toBe(VisibilityEnum.Public);
        expect(await service.getDefaultPrivacy(second)).toBe(VisibilityEnum.Private);
        expect(await service.getDefaultPrivacy(first)).toBe(VisibilityEnum.Public);
    });

    it('caches the default privacy per account', async () => {
        const first = account('first', 'instance.test');
        privacyByAccount[first.id] = 'unlisted';

        expect(await service.getDefaultPrivacy(first)).toBe(VisibilityEnum.Unlisted);
        expect(await service.getDefaultPrivacy(first)).toBe(VisibilityEnum.Unlisted);
        expect(retrieveAccountDetails).toHaveBeenCalledTimes(1);
    });
});
