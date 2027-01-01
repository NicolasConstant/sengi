import { Injectable, inject } from '@angular/core';
import { HttpHeaders, HttpClient, HttpResponse } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';

import { ApiRoutes } from './models/api.settings';
import {
    Account,
    Status,
    Results,
    Context,
    Relationship,
    Instance,
    Attachment,
    Notification,
    List,
    Poll,
    Emoji,
    Conversation,
    ScheduledStatus,
    Tag,
    Instancev2,
    Instancev1,
    Translation,
    Preferences,
} from './models/mastodon.interfaces';
import { AccountInfo } from '../states/accounts.state';
import { StreamTypeEnum, StreamElement } from '../states/streams.state';

@Injectable()
export class MastodonService {
    private readonly httpClient = inject(HttpClient);

    private apiRoutes = new ApiRoutes();

    getInstance(instance: string): Promise<Instance> {
        let route = `https://${instance}${this.apiRoutes.getInstancev2}`;
        return lastValueFrom(this.httpClient.get<Instancev2>(route)).catch((err) => {
            route = `https://${instance}${this.apiRoutes.getInstance}`;
            return lastValueFrom(this.httpClient.get<Instancev1>(route));
        });
    }

    translate(account: AccountInfo, statusId: string, lang: string): Promise<Translation> {
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        const route = `https://${account.instance}${this.apiRoutes.translate.replace('{0}', statusId)}`;

        return lastValueFrom(this.httpClient.post<Translation>(route, { lang: lang }, { headers: headers }));
    }

    retrieveAccountDetails(account: AccountInfo): Promise<Account> {
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(
            this.httpClient.get<Account>('https://' + account.instance + this.apiRoutes.getCurrentAccount, { headers: headers }),
        );
    }

    getTimeline(
        account: AccountInfo,
        type: StreamTypeEnum,
        max_id: string = null,
        since_id: string = null,
        limit: number = 20,
        tag: string = null,
        listId: string = null,
    ): Promise<Status[]> {
        const route = `https://${account.instance}${this.getTimelineRoute(type, max_id, since_id, limit, tag, listId)}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Status[]>(route, { headers: headers }));
    }

    getConversations(
        account: AccountInfo,
        max_id: string = null,
        since_id: string = null,
        min_id = null,
        limit: number = 20,
    ): Promise<Conversation[]> {
        let params = `?limit=${limit}`;
        if (max_id) params += `&max_id=${max_id}`;
        if (since_id) params += `&since_id=${since_id}`;
        if (min_id) params += `&since_id=${min_id}`;

        const route = `https://${account.instance}${this.apiRoutes.getConversations}${params}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Conversation[]>(route, { headers: headers }));
    }

    private getTimelineRoute(type: StreamTypeEnum, max_id: string, since_id: string, limit: number, tag: string, listId: string): string {
        let route: string;
        switch (type) {
            case StreamTypeEnum.personnal:
                route = this.apiRoutes.getHomeTimeline;
                break;
            case StreamTypeEnum.local:
                route = this.apiRoutes.getPublicTimeline + `?local=true&`;
                break;
            case StreamTypeEnum.global:
                route = this.apiRoutes.getPublicTimeline + `?local=false&`;
                break;
            case StreamTypeEnum.directmessages:
                route = this.apiRoutes.getDirectTimeline;
                break;
            case StreamTypeEnum.tag:
                route = this.apiRoutes.getTagTimeline.replace('{0}', tag);
                break;
            case StreamTypeEnum.list:
                route = this.apiRoutes.getListTimeline.replace('{0}', listId);
                break;
            default:
                throw new Error('StreamTypeEnum not supported');
        }

        if (!route.includes('?')) route = route + '?';
        if (max_id) route = route + `max_id=${max_id}&`;
        if (since_id) route = route + `since_id=${since_id}&`;
        if (limit) route = route + `limit=${limit}&`;

        return this.trimChar(this.trimChar(route, '?'), '&');
    }

    private escapeRegExp(strToEscape) {
        // Escape special characters for use in a regular expression
        return strToEscape.replace(/[\-\[\]\/\{\}\(\)\*\+\?\.\\\^\$\|]/g, '\\$&');
    }

    private trimChar(origString, charToTrim) {
        charToTrim = this.escapeRegExp(charToTrim);
        const regEx = new RegExp('^[' + charToTrim + ']+|[' + charToTrim + ']+$', 'g');
        return origString.replace(regEx, '');
    }

    postNewStatus(
        account: AccountInfo,
        status: string,
        visibility: VisibilityEnum,
        spoiler: string = null,
        in_reply_to_id: string = null,
        mediaIds: string[],
        poll: PollParameters = null,
        scheduled_at: string = null,
        lang: string = null,
        quoted_status_id: string = null,
        quote_approval_policy: string = null,
    ): Promise<Status> {
        const url = `https://${account.instance}${this.apiRoutes.postNewStatus}`;

        const statusData = new StatusData();
        statusData.status = status;
        statusData.media_ids = mediaIds;

        if (poll) {
            statusData['poll'] = poll;
        }

        if (scheduled_at) {
            statusData['scheduled_at'] = scheduled_at;
        }

        if (in_reply_to_id) {
            statusData.in_reply_to_id = in_reply_to_id;
        }

        if (quoted_status_id) {
            statusData.quoted_status_id = quoted_status_id;
        }

        if (quote_approval_policy) {
            statusData.quote_approval_policy = quote_approval_policy;
        }

        if (spoiler) {
            statusData.sensitive = true;
            statusData.spoiler_text = spoiler;
        }

        if (lang) {
            statusData.language = lang;
        }

        switch (visibility) {
            case VisibilityEnum.Public:
                statusData.visibility = 'public';
                break;
            case VisibilityEnum.Unlisted:
                statusData.visibility = 'unlisted';
                break;
            case VisibilityEnum.Private:
                statusData.visibility = 'private';
                break;
            case VisibilityEnum.Direct:
                statusData.visibility = 'direct';
                break;
            default:
                statusData.visibility = 'private';
                break;
        }

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(url, statusData, { headers: headers }));
    }

    editStatus(
        account: AccountInfo,
        statusId: string,
        status: string,
        visibility: VisibilityEnum,
        spoiler: string = null,
        in_reply_to_id: string = null,
        attachements: Attachment[],
        poll: PollParameters = null,
        scheduled_at: string = null,
        lang: string = null,
        quote_approval_policy: string = null,
    ): Promise<Status> {
        const url = `https://${account.instance}${this.apiRoutes.editStatus.replace('{0}', statusId)}`;

        const statusData = new StatusData();
        statusData.status = status;
        statusData.media_ids = attachements.map((x) => x.id);
        statusData.media_attributes = attachements.map((x) => new MediaAttributes(x.id, x.description));

        if (poll) {
            statusData['poll'] = poll;
        }

        if (scheduled_at) {
            statusData['scheduled_at'] = scheduled_at;
        }

        if (in_reply_to_id) {
            statusData.in_reply_to_id = in_reply_to_id;
        }

        if (quote_approval_policy) {
            statusData.quote_approval_policy = quote_approval_policy;
        }

        if (spoiler) {
            statusData.sensitive = true;
            statusData.spoiler_text = spoiler;
        }

        if (lang) {
            statusData.language = lang;
        }

        switch (visibility) {
            case VisibilityEnum.Public:
                statusData.visibility = 'public';
                break;
            case VisibilityEnum.Unlisted:
                statusData.visibility = 'unlisted';
                break;
            case VisibilityEnum.Private:
                statusData.visibility = 'private';
                break;
            case VisibilityEnum.Direct:
                statusData.visibility = 'direct';
                break;
            default:
                statusData.visibility = 'private';
                break;
        }

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.put<Status>(url, statusData, { headers: headers }));
    }

    getStatus(account: AccountInfo, statusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.getStatus.replace('{0}', statusId)}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Status>(route, { headers: headers }));
    }

    getPreferences(account: AccountInfo): Promise<Preferences> {
        const route = `https://${account.instance}${this.apiRoutes.getPreferences}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Preferences>(route, { headers: headers }));
    }

    search(account: AccountInfo, query: string, version: 'v1' | 'v2', resolve: boolean = false): Promise<Results> {
        if (query[0] === '#') query = query.substr(1);
        let searchRoute = this.apiRoutes.search;
        if (version === 'v2') searchRoute = this.apiRoutes.searchV2;

        const route = `https://${account.instance}${searchRoute}?q=${query}&resolve=${resolve}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Results>(route, { headers: headers })).then((result: Results) => {
            if (version === 'v2') {
                result = {
                    accounts: result.accounts,
                    statuses: result.statuses,
                    hashtags: result.hashtags.map((x) => (<any>x).name),
                };
            }
            return result;
        });
    }

    getAccountStatuses(
        account: AccountInfo,
        targetAccountId: number,
        onlyMedia: boolean,
        onlyPinned: boolean,
        excludeReplies: boolean,
        maxId: string,
        sinceId: string,
        limit: number = 20,
    ): Promise<Status[]> {
        const route = `https://${account.instance}${this.apiRoutes.getAccountStatuses}`.replace('{0}', targetAccountId.toString());
        let params = `?only_media=${onlyMedia}&pinned=${onlyPinned}&exclude_replies=${excludeReplies}&limit=${limit}`;

        if (maxId) params += `&max_id=${maxId}`;
        if (sinceId) params += `&since_id=${sinceId}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Status[]>(route + params, { headers: headers }));
    }

    getStatusContext(account: AccountInfo, targetStatusId: string): Promise<Context> {
        const params = this.apiRoutes.getStatusContext.replace('{0}', targetStatusId);
        const route = `https://${account.instance}${params}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Context>(route, { headers: headers }));
    }

    getRemoteStatusContext(instance: string, targetStatusId: string): Promise<Context> {
        const params = this.apiRoutes.getStatusContext.replace('{0}', targetStatusId);
        const route = `https://${instance}${params}`;

        return lastValueFrom(this.httpClient.get<Context>(route));
    }

    getFavorites(account: AccountInfo, maxId: string = null): Promise<FavoriteResult> {
        //, minId: string = null
        let route = `https://${account.instance}${this.apiRoutes.getFavourites}`; //?limit=${limit}

        if (maxId) route += `?max_id=${maxId}`;
        //if (minId) route += `&min_id=${minId}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get(route, { headers: headers, observe: 'response' })).then((res: HttpResponse<Status[]>) => {
            const link = res.headers.get('Link');
            let lastId = null;
            if (link) {
                const maxId = link.split('max_id=')[1];
                if (maxId) {
                    lastId = maxId.split('>;')[0];
                }
            }
            return new FavoriteResult(lastId, res.body);
        });
    }

    getBookmarks(account: AccountInfo, maxId: string = null): Promise<BookmarkResult> {
        let route = `https://${account.instance}${this.apiRoutes.getBookmarks}`;

        if (maxId) route += `?max_id=${maxId}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get(route, { headers: headers, observe: 'response' })).then((res: HttpResponse<Status[]>) => {
            const link = res.headers.get('Link');
            let lastId = null;
            if (link) {
                const maxId = link.split('max_id=')[1];
                if (maxId) {
                    lastId = maxId.split('>;')[0];
                }
            }
            return new BookmarkResult(lastId, res.body);
        });
    }

    searchAccount(account: AccountInfo, query: string, limit: number = 40, following: boolean = false, resolve = true): Promise<Account[]> {
        const route = `https://${account.instance}${this.apiRoutes.searchForAccounts}?q=${query}&limit=${limit}&following=${following}&resolve=${resolve}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Account[]>(route, { headers: headers }));
    }

    reblog(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.reblogStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    unreblog(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.unreblogStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    favorite(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.favouritingStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    unfavorite(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.unfavouritingStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    bookmark(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.bookmarkingStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    unbookmark(account: AccountInfo, status: Status): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.unbookmarkingStatus}`.replace('{0}', status.id);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    getRelationships(account: AccountInfo, accountsToRetrieve: Account[]): Promise<Relationship[]> {
        const params = `?${this.formatArray(
            accountsToRetrieve.map((x) => x.id.toString()),
            'id',
        )}`;

        // accountsToRetrieve.forEach(x => {
        //     if (params.includes('id')) params += '&';
        //     params += `id[]=${x.id}`;
        // });

        const route = `https://${account.instance}${this.apiRoutes.getAccountRelationships}${params}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Relationship[]>(route, { headers: headers }));
    }

    follow(currentlyUsedAccount: AccountInfo, account: Account): Promise<Relationship> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.follow}`.replace('{0}', account.id.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    unfollow(currentlyUsedAccount: AccountInfo, account: Account): Promise<Relationship> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.unfollow}`.replace('{0}', account.id.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    hideBoosts(currentlyUsedAccount: AccountInfo, account: Account): Promise<Relationship> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.follow}`.replace('{0}', account.id.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });

        const input = new FormData();
        input.append('reblogs', 'false');

        return lastValueFrom(this.httpClient.post<Relationship>(route, input, { headers: headers }));
    }

    unhideBoosts(currentlyUsedAccount: AccountInfo, account: Account): Promise<Relationship> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.follow}`.replace('{0}', account.id.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });

        const input = new FormData();
        input.append('reblogs', 'true');

        return lastValueFrom(this.httpClient.post<Relationship>(route, input, { headers: headers }));
    }

    followHashtag(currentlyUsedAccount: AccountInfo, hashtag: string): Promise<Tag> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.followHashtag}`.replace('{0}', hashtag);
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Tag>(route, null, { headers: headers }));
    }

    unfollowHashtag(currentlyUsedAccount: AccountInfo, hashtag: string): Promise<Tag> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.unfollowHashtag}`.replace('{0}', hashtag);
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Tag>(route, null, { headers: headers }));
    }

    getHashtag(currentlyUsedAccount: AccountInfo, hashtag: string): Promise<Tag> {
        const route = `https://${currentlyUsedAccount.instance}${this.apiRoutes.getHashtag}`.replace('{0}', hashtag);
        const headers = new HttpHeaders({ Authorization: `Bearer ${currentlyUsedAccount.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Tag>(route, { headers: headers }));
    }

    uploadMediaAttachment(account: AccountInfo, file: File, description: string): Promise<Attachment> {
        const input = new FormData();
        input.append('file', file);

        if (description !== null && description !== undefined) {
            input.append('description', description);
        } else {
            input.append('description', '');
        }

        const route = `https://${account.instance}${this.apiRoutes.uploadMediaAttachment}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Attachment>(route, input, { headers: headers }));
    }

    //TODO: add focus support
    updateMediaAttachment(account: AccountInfo, mediaId: string, description: string): Promise<Attachment> {
        const input = new FormData();

        if (description !== null && description !== undefined) {
            input.append('description', description);
        } else {
            input.append('description', '');
        }

        const route = `https://${account.instance}${this.apiRoutes.updateMediaAttachment.replace('{0}', mediaId)}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.put<Attachment>(route, input, { headers: headers }));
    }

    getNotifications(
        account: AccountInfo,
        excludeTypes: (
            'follow' | 'favourite' | 'reblog' | 'mention' | 'poll' | 'follow_request' | 'move' | 'update' | 'quote' | 'quoted_update'
        )[] = null,
        maxId: string = null,
        sinceId: string = null,
        limit: number = 15,
    ): Promise<Notification[]> {
        let route = `https://${account.instance}${this.apiRoutes.getNotifications}?limit=${limit}`;

        if (maxId) {
            route += `&max_id=${maxId}`;
        }

        if (sinceId) {
            route += `&since_id=${sinceId}`;
        }

        if (excludeTypes && excludeTypes.length > 0) {
            const excludeTypeArray = this.formatArray(excludeTypes, 'exclude_types');
            route += `&${excludeTypeArray}`;
        }

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Notification[]>(route, { headers: headers }));
    }

    private formatArray(data: string[], paramName: string): string {
        let result = '';
        data.forEach((x) => {
            if (result.includes(paramName)) result += '&';
            result += `${paramName}[]=${x}`;
        });
        return result;
    }

    getLists(account: AccountInfo): Promise<StreamElement[]> {
        const route = `https://${account.instance}${this.apiRoutes.getLists}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<List[]>(route, { headers: headers })).then((lists: List[]) => {
            const streams: StreamElement[] = [];
            for (const list of lists) {
                const stream = new StreamElement(StreamTypeEnum.list, list.title, account.id, null, list.title, list.id, account.instance);
                streams.push(stream);
            }
            return streams;
        });
    }

    createList(account: AccountInfo, title: string): Promise<StreamElement> {
        const route = `https://${account.instance}${this.apiRoutes.postList}?title=${title}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });

        const data = new ListData();
        data.title = title;

        return lastValueFrom(this.httpClient.post<List>(route, data, { headers: headers })).then((list: List) => {
            return new StreamElement(StreamTypeEnum.list, list.title, account.id, null, list.title, list.id, account.instance);
        });
    }

    deleteList(account: AccountInfo, listId: string): Promise<any> {
        const route = `https://${account.instance}${this.apiRoutes.deleteList}`.replace('{0}', listId);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.delete(route, { headers: headers }));
    }

    getListAccounts(account: AccountInfo, listId: string): Promise<Account[]> {
        const route = `https://${account.instance}${this.apiRoutes.getAccountsInList}`.replace('{0}', listId);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Account[]>(route, { headers: headers }));
    }

    getListsContainingAccount(account: AccountInfo, accountId: number): Promise<List[]> {
        const route = `https://${account.instance}${this.apiRoutes.getListsWithAccount}`.replace('{0}', accountId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<List[]>(route, { headers: headers }));
    }

    addAccountToList(account: AccountInfo, listId: string, accountId: number): Promise<any> {
        let route = `https://${account.instance}${this.apiRoutes.addAccountToList}`.replace('{0}', listId);
        route += `?account_ids[]=${accountId}`;

        const data = new ListAccountData();
        data.account_ids.push(accountId.toString());

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post(route, data, { headers: headers }));
    }

    removeAccountFromList(account: AccountInfo, listId: string, accountId: number): Promise<any> {
        let route = `https://${account.instance}${this.apiRoutes.addAccountToList}`.replace('{0}', listId);
        route += `?account_ids[]=${accountId}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.delete(route, { headers: headers }));
    }

    voteOnPoll(account: AccountInfo, pollId: string, pollSelection: number[]): Promise<Poll> {
        let route = `https://${account.instance}${this.apiRoutes.voteOnPoll}`.replace('{0}', pollId);
        route += `?${this.formatArray(
            pollSelection.map((x) => x.toString()),
            'choices',
        )}`;

        const data = new PollData();
        data.choices = pollSelection;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Poll>(route, data, { headers: headers }));
    }

    getPoll(account: AccountInfo, pollId: string): Promise<Poll> {
        const route = `https://${account.instance}${this.apiRoutes.getPoll}`.replace('{0}', pollId);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Poll>(route, { headers: headers }));
    }

    mute(account: AccountInfo, accounId: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.mute}`.replace('{0}', accounId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    unmute(account: AccountInfo, accounId: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.unmute}`.replace('{0}', accounId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    block(account: AccountInfo, accounId: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.block}`.replace('{0}', accounId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    unblock(account: AccountInfo, accounId: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.unblock}`.replace('{0}', accounId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    blockDomain(account: AccountInfo, domain: string): Promise<void> {
        const route = `https://${account.instance}${this.apiRoutes.blockDomain}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });

        const input = new FormData();
        input.append('domain', domain);

        return lastValueFrom(this.httpClient.post<void>(route, input, { headers: headers }));
    }

    unblockDomain(account: AccountInfo, domain: string): Promise<void> {
        const route = `https://${account.instance}${this.apiRoutes.blockDomain}?domain=${domain}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });

        return lastValueFrom(this.httpClient.delete<void>(route, { headers: headers }));
    }

    pinOnProfile(account: AccountInfo, statusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.pinStatus}`.replace('{0}', statusId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    unpinFromProfile(account: AccountInfo, statusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.unpinStatus}`.replace('{0}', statusId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    muteConversation(account: AccountInfo, statusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.muteStatus}`.replace('{0}', statusId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    unmuteConversation(account: AccountInfo, statusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.unmuteStatus}`.replace('{0}', statusId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }

    deleteStatus(account: AccountInfo, statusId: string): Promise<any> {
        const route = `https://${account.instance}${this.apiRoutes.deleteStatus}`.replace('{0}', statusId.toString());
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.delete<any>(route, { headers: headers }));
    }

    getCustomEmojis(account: AccountInfo): Promise<Emoji[]> {
        const route = `https://${account.instance}${this.apiRoutes.getCustomEmojis}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Emoji[]>(route, { headers: headers }));
    }

    getScheduledStatuses(account: AccountInfo): Promise<ScheduledStatus[]> {
        const route = `https://${account.instance}${this.apiRoutes.getScheduledStatuses}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<ScheduledStatus[]>(route, { headers: headers }));
    }

    changeScheduledStatus(account: AccountInfo, statusId: string, scheduled_at: string): Promise<ScheduledStatus> {
        let route = `https://${account.instance}${this.apiRoutes.putScheduleStatus}`.replace('{0}', statusId);
        route = `${route}?scheduled_at=${scheduled_at}`;
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.put<ScheduledStatus>(route, null, { headers: headers }));
    }

    deleteScheduledStatus(account: AccountInfo, statusId: string): Promise<any> {
        const route = `https://${account.instance}${this.apiRoutes.deleteScheduleStatus}`.replace('{0}', statusId);
        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.delete<ScheduledStatus>(route, { headers: headers }));
    }

    getFollowers(
        account: AccountInfo,
        targetAccountId: number,
        maxId: string,
        sinceId: string,
        limit: number = 40,
    ): Promise<FollowingResult> {
        const route = `https://${account.instance}${this.apiRoutes.getFollowers}`.replace('{0}', targetAccountId.toString());

        let params = `?limit=${limit}`;
        if (maxId) params += `&max_id=${maxId}`;
        if (sinceId) params += `&since_id=${sinceId}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Account[]>(route + params, { headers: headers, observe: 'response' })).then(
            (res: HttpResponse<Account[]>) => {
                const link = res.headers.get('Link');
                let lastId = null;
                if (link) {
                    const maxId = link.split('max_id=')[1];
                    if (maxId) {
                        lastId = maxId.split('>;')[0];
                    }
                }
                return new FollowingResult(lastId, res.body);
            },
        );
    }

    getFollowing(
        account: AccountInfo,
        targetAccountId: number,
        maxId: string,
        sinceId: string,
        limit: number = 40,
    ): Promise<FollowingResult> {
        const route = `https://${account.instance}${this.apiRoutes.getFollowing}`.replace('{0}', targetAccountId.toString());

        let params = `?limit=${limit}`;
        if (maxId) params += `&max_id=${maxId}`;
        if (sinceId) params += `&since_id=${sinceId}`;

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.get<Account[]>(route + params, { headers: headers, observe: 'response' })).then(
            (res: HttpResponse<Account[]>) => {
                const link = res.headers.get('Link');
                let lastId = null;
                if (link) {
                    const maxId = link.split('max_id=')[1];
                    if (maxId) {
                        lastId = maxId.split('>;')[0];
                    }
                }
                return new FollowingResult(lastId, res.body);
            },
        );
    }

    authorizeFollowRequest(account: AccountInfo, id: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.authorizeFollowRequest}`.replace('{0}', id.toString());

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    rejectFollowRequest(account: AccountInfo, id: number): Promise<Relationship> {
        const route = `https://${account.instance}${this.apiRoutes.rejectFollowRequest}`.replace('{0}', id.toString());

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Relationship>(route, null, { headers: headers }));
    }

    revokeQuote(account: AccountInfo, quotedStatusId: string, quotingStatusId: string): Promise<Status> {
        const route = `https://${account.instance}${this.apiRoutes.revokeQuote}`
            .replace('{0}', quotedStatusId)
            .replace('{1}', quotingStatusId);

        const headers = new HttpHeaders({ Authorization: `Bearer ${account.token.access_token}` });
        return lastValueFrom(this.httpClient.post<Status>(route, null, { headers: headers }));
    }
}

export enum VisibilityEnum {
    Unknown = 0,
    Public = 1,
    Unlisted = 2,
    Private = 3,
    Direct = 4,
}

export enum QuotePolicyEnum {
    Public = 'public',
    Followers = 'followers',
    Nobody = 'nobody',
}

class PollData {
    choices: number[];
}

class ListData {
    title: string;
    replies_policy: string = 'list'; //TODO
}

class ListAccountData {
    account_ids: string[] = [];
}

class StatusData {
    status: string;
    in_reply_to_id: string;
    quoted_status_id: string;
    quote_approval_policy: string;
    media_ids: string[];
    media_attributes: MediaAttributes[];

    // poll: PollParameters;
    sensitive: boolean;
    spoiler_text: string;
    visibility: string;
    // scheduled_at: string;

    language: string;
}

class MediaAttributes {
    constructor(
        public id: string,
        public description: string,
    ) {}
}

export class PollParameters {
    options: string[] = [];
    expires_in: number;
    multiple: boolean;
    hide_totals: boolean;
}

export class FavoriteResult {
    constructor(
        public max_id: string,
        public favorites: Status[],
    ) {}
}

export class BookmarkResult {
    constructor(
        public max_id: string,
        public bookmarked: Status[],
    ) {}
}

export class FollowingResult {
    constructor(
        public maxId: string,
        public follows: Account[],
    ) {}
}
