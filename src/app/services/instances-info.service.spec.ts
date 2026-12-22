import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import { InstancesInfoService } from './instances-info.service';
import { MastodonWrapperService } from './mastodon-wrapper.service';
import { VisibilityEnum } from './mastodon.service';
import { Account } from './models/mastodon.interfaces';
import { AccountInfo } from '../states/accounts.state';

function createAccountInfo(id: string, instance: string): AccountInfo {
    const account = new AccountInfo();
    account.id = id;
    account.instance = instance;
    return account;
}

function createAccountDetails(privacy: string): Account {
    return { source: { privacy } } as Account;
}

describe('InstancesInfoService', () => {
    let retrieveAccountDetailsMock: ReturnType<typeof vi.fn>;
    let service: InstancesInfoService;

    beforeEach(() => {
        retrieveAccountDetailsMock = vi.fn();
        TestBed.configureTestingModule({
            providers: [{ provide: MastodonWrapperService, useValue: { retrieveAccountDetails: retrieveAccountDetailsMock } }],
        });
        service = TestBed.inject(InstancesInfoService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('getDefaultPrivacy', () => {
        it('should map the account privacy to the corresponding visibility', async () => {
            const testCases = [
                { privacy: 'public', expected: VisibilityEnum.Public },
                { privacy: 'unlisted', expected: VisibilityEnum.Unlisted },
                { privacy: 'private', expected: VisibilityEnum.Private },
                { privacy: 'direct', expected: VisibilityEnum.Direct },
                { privacy: 'unknown-value', expected: VisibilityEnum.Public },
            ];

            for (const testCase of testCases) {
                retrieveAccountDetailsMock.mockResolvedValue(createAccountDetails(testCase.privacy));
                const result = await service.getDefaultPrivacy(createAccountInfo(`account-${testCase.privacy}`, 'mastodon.social'));
                expect(result).toBe(testCase.expected);
            }
        });

        it('should cache the default privacy per account', async () => {
            const account = createAccountInfo('account-1', 'mastodon.social');
            retrieveAccountDetailsMock.mockResolvedValue(createAccountDetails('unlisted'));

            await service.getDefaultPrivacy(account);
            await service.getDefaultPrivacy(account);

            expect(retrieveAccountDetailsMock).toHaveBeenCalledTimes(1);
        });

        it('should fetch the default privacy separately for two accounts on the same instance', async () => {
            const account1 = createAccountInfo('account-1', 'mastodon.social');
            const account2 = createAccountInfo('account-2', 'mastodon.social');
            retrieveAccountDetailsMock
                .mockResolvedValueOnce(createAccountDetails('unlisted'))
                .mockResolvedValueOnce(createAccountDetails('private'));

            const [result1, result2] = await Promise.all([service.getDefaultPrivacy(account1), service.getDefaultPrivacy(account2)]);

            expect(result1).toBe(VisibilityEnum.Unlisted);
            expect(result2).toBe(VisibilityEnum.Private);
            expect(retrieveAccountDetailsMock).toHaveBeenCalledTimes(2);
        });

        it('should return Public when the account details cannot be retrieved', async () => {
            retrieveAccountDetailsMock.mockRejectedValue(new Error('network error'));

            const result = await service.getDefaultPrivacy(createAccountInfo('account-1', 'mastodon.social'));

            expect(result).toBe(VisibilityEnum.Public);
        });
    });
});
