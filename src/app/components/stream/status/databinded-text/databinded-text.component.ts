import {
    Component,
    OnInit,
    Input,
    Renderer2,
    ElementRef,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    signal,
    AfterViewInit,
} from '@angular/core';

import { faAngleDown } from '@fortawesome/free-solid-svg-icons';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

import { ContextMenuComponent } from '../../../common/context-menu/context-menu.component';
import { ContextMenuItemDirective, ContextMenuItemExecuteEvent } from '../../../common/context-menu/context-menu-item.directive';
import { ContextMenuService } from '../../../common/context-menu/context-menu.service';

@Component({
    selector: 'app-databinded-text',
    templateUrl: './databinded-text.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./databinded-text.component.scss'],
    imports: [FaIconComponent, ContextMenuComponent, ContextMenuItemDirective],
})
export class DatabindedTextComponent implements OnInit, AfterViewInit {
    private readonly renderer = inject(Renderer2);
    private readonly contextMenuService = inject(ContextMenuService);

    faAngleDown = faAngleDown;

    private accounts: string[] = [];
    private hashtags: string[] = [];
    private links: string[] = [];

    readonly processedText = signal<string | undefined>(undefined);
    readonly isCollapsed = signal<boolean>(false);

    readonly contentElement = viewChild<ElementRef>('content');
    public readonly contextMenu = viewChild(ContextMenuComponent);

    readonly accountSelected = output<string>();
    readonly hashtagSelected = output<string>();
    readonly textSelected = output<void>();

    readonly textIsSelectable = input<boolean>(true);
    readonly selected = input<boolean>();

    @Input()
    set text(value: string) {
        // console.log(value);

        const parser = new DOMParser();
        const dom = parser.parseFromString(value, 'text/html');
        this.isCollapsed.set([...dom.body.textContent].length > 600);

        this.processedText.set('');

        do {
            value = value.replace('@<span class="">', '<span class="">'); //Friendica sanitarization
        } while (value.includes('@<span class="">'));

        do {
            value = value.replace(
                'class="mention" rel="nofollow noopener" target="_blank">@',
                'class="mention" rel="nofollow noopener" target="_blank">',
            ); //Misskey sanitarization
        } while (value.includes('class="mention" rel="nofollow noopener" target="_blank">@'));

        do {
            value = value.replace('@<span class="h-card">', '<span class="h-card">'); //Zap sanitarization
        } while (value.includes('@<span class="h-card">'));

        value = value.replace(/@\s+<span/g, '@<span'); //multiline mentions sanitarization

        const linksSections = value.split('<a ');

        for (const section of linksSections) {
            if (!section.includes('href')) {
                this.processedText.update((text) => text + section);
                continue;
            }

            if (
                section.includes('class="mention hashtag"') ||
                section.includes('class="hashtag"') ||
                section.includes('target="_blank">#') ||
                section.includes('rel="tag">')
            ) {
                try {
                    this.processHashtag(section);
                } catch (err) {
                    console.error('error processing hashtag');
                    console.error(value);
                }
            } else if (
                section.includes('class="u-url mention"') ||
                section.includes('class="mention"') ||
                section.includes('class="mention status-link"') ||
                section.includes('class="h-card mention') ||
                (section.includes('target="_blank">@') && !section.includes('target="_blank">@<') && !section.includes('class=')) //NodeBB
            ) {
                try {
                    this.processUser(section);
                } catch (err) {
                    console.error('error processing mention');
                    console.error(value);
                }
            } else {
                try {
                    this.processLink(section);
                    //this.processedText += `<a ${section}`;
                } catch (err) {
                    console.error('error processing link');
                    console.error(value);
                }
            }
        }
    }

    expand(event: MouseEvent): boolean {
        event.preventDefault();
        event.stopPropagation();
        this.isCollapsed.set(false);
        return false;
    }

    copyLink(executeEvent: ContextMenuItemExecuteEvent): boolean {
        const selBox = document.createElement('textarea');
        selBox.style.position = 'fixed';
        selBox.style.left = '0';
        selBox.style.top = '0';
        selBox.style.opacity = '0';
        selBox.value = executeEvent.item;
        document.body.appendChild(selBox);
        selBox.focus();
        selBox.select();
        document.execCommand('copy');
        document.body.removeChild(selBox);

        return false;
    }

    private processHashtag(section: string) {
        const extractedLinkAndNext = section.split('</a>');

        let extractedHashtag: string;
        if (section.includes('title="#')) {
            //Pixelfed
            extractedHashtag = extractedLinkAndNext[0].split('title="#')[1].split('"')[0];
        } else if (section.includes('<span class="p-category">')) {
            //WriteFreely
            extractedHashtag = extractedLinkAndNext[0].split('<span class="p-category">')[1].split('</span>')[0];
        } else {
            extractedHashtag = extractedLinkAndNext[0]
                .split('#')[1]
                .replace('<span class="article-type">', '')
                .replace('<span>', '')
                .replace('</span>', '');
        }
        const extractedUrl = extractedLinkAndNext[0].split('href="')[1].split('"')[0];

        const classname = this.getClassNameForHastag(extractedHashtag);
        this.processedText.update(
            (text) =>
                text +
                `<a href="${extractedUrl}" class="${classname}" title="#${extractedHashtag}" target="_blank" rel="noopener noreferrer">#${extractedHashtag}</a>`,
        );
        if (extractedLinkAndNext[1]) this.processedText.update((text) => text + extractedLinkAndNext[1]);
        this.hashtags.push(extractedHashtag);
    }

    private processUser(section: string) {
        let extractedAccountAndNext: string[];
        let extractedAccountName: string;

        if (section.includes('<span class="mention">')) {
            //Friendica
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('<span class="mention">')[1].split('</span>')[0];
        } else if (section.includes('>@<span class="article-type">')) {
            //Remote status
            extractedAccountAndNext = section.split('</a></span>');
            extractedAccountName = extractedAccountAndNext[0]
                .split('@<span class="article-type">')[1]
                .replace('<span>', '')
                .replace('</span>', '');
        } else if (
            section.includes('class="u-url mention" rel="nofollow noopener noreferrer" target="_blank">@') &&
            !section.includes('target="_blank">@<')
        ) {
            //Misskey
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split(
                'class="u-url mention" rel="nofollow noopener noreferrer" target="_blank">@',
            )[1];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0];
        } else if (section.includes(' class="u-url mention">@') && !section.includes(' class="u-url mention">@<')) {
            //Misskey in pleroma
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split(' class="u-url mention">@')[1];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0];
        } else if (
            section.includes('class="u-url mention" rel="nofollow noopener" target="_blank">@') &&
            !section.includes('class="u-url mention" rel="nofollow noopener" target="_blank">@<')
        ) {
            //Mastodon
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('class="u-url mention" rel="nofollow noopener" target="_blank">@')[1];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0]; //Iceshrimp
        } else if (
            section.includes('class="u-url mention" href="https://') &&
            section.includes('target="_blank">@') &&
            !section.includes('target="_blank">@<')
        ) {
            //Pixelfed
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('target="_blank">@')[1];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0];
        } else if (section.includes('target="_blank"><span>@')) {
            //Iceshrimp
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('target="_blank"><span>@')[1].split('</span>')[0];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0];
        } else if (section.includes('@<span translate="no">')) {
            //Welley
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('@<span translate="no">')[1].replace('</span>', '');
        } else if (section.includes('target="_blank">@') && !section.includes('target="_blank">@<') && !section.includes('class=')) {
            //NodeBB
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('target="_blank">@')[1];

            if (extractedAccountName.includes('@')) extractedAccountName = extractedAccountName.split('@')[0];
        } else if (!section.includes('@<span>')) {
            //GNU social
            extractedAccountAndNext = section.split('</a>');
            extractedAccountName = extractedAccountAndNext[0].split('>')[1];
        } else {
            //Mastodon & Threads
            extractedAccountAndNext = section.split(section.includes('</a></span>') ? '</a></span>' : '</a>');
            extractedAccountName = extractedAccountAndNext[0].split('@<span>')[1].replace('<span>', '').replace('</span>', '').trim();
        }

        const extractedAccountLink = extractedAccountAndNext[0]
            .split('href="https://')[1]
            .split('"')[0]
            .replace(' ', '')
            .replace('@', '')
            .split('/');

        const domain = extractedAccountLink[0];
        //let username = extractedAccountLink[extractedAccountLink.length - 1];

        const extractedAccount = `@${extractedAccountName}@${domain}`;
        const extractedUrl = section.split('href="')[1].split('"')[0];

        const classname = this.getClassNameForAccount(extractedAccount);
        this.processedText.update(
            (text) =>
                text +
                `<a href="${extractedUrl}" class="${classname}" title="${extractedAccount}" target="_blank" rel="noopener noreferrer">@${extractedAccountName}</a>`,
        );

        if (extractedAccountAndNext[1]) this.processedText.update((text) => text + extractedAccountAndNext[1]);

        //GNU Social clean up
        if (this.processedText()!.includes('@<a')) this.processedText.update((text) => text.replace('@<a', '<a'));

        this.accounts.push(extractedAccount);
    }

    private processLink(section: string) {
        if (!section.includes('</a>')) {
            this.processedText.update((text) => text + section);
            return;
        }

        const extractedLinkAndNext = section.split('</a>');
        const extractedUrl = extractedLinkAndNext[0].split('"')[1];

        let extractedName = '';

        if (extractedLinkAndNext[0].includes('<span class="article-type">')) {
            extractedName = extractedLinkAndNext[0].split('<span class="article-type">')[2].split('</span>')[0];
        } else {
            try {
                extractedName = extractedLinkAndNext[0].split('<span class="ellipsis">')[1].split('</span>')[0];
            } catch (err) {
                try {
                    extractedName = extractedLinkAndNext[0].split(`<span class="">`)[1].split('</span>')[0];
                } catch (err) {
                    try {
                        extractedName = extractedLinkAndNext[0].split(' target="_blank">')[1].split('</span>')[0];
                    } catch (err) {
                        // Pleroma
                        try {
                            extractedName = extractedLinkAndNext[0].split('</span><span>')[1].split('</span>')[0];
                        } catch (err) {
                            extractedName = extractedLinkAndNext[0].split('">')[1];
                        }
                    }
                }
            }
        }

        this.links.push(extractedUrl);
        const classname = this.getClassNameForLink(extractedUrl);

        const sanitizedLink = this.sanitizeLink(extractedUrl);

        this.processedText.update(
            (text) =>
                text +
                `<a href="${sanitizedLink}" class="${classname}" title="open link" target="_blank" rel="noopener noreferrer">${extractedName}</a>`,
        );
        if (extractedLinkAndNext.length > 1) this.processedText.update((text) => text + extractedLinkAndNext[1]);
    }

    ngOnInit() {}

    ngAfterViewInit() {
        this.processEventBindings();
    }

    processEventBindings() {
        for (const hashtag of this.hashtags) {
            const classname = this.getClassNameForHastag(hashtag);
            const els = <Element[]>this.contentElement().nativeElement.querySelectorAll(`.${classname}`);

            for (const el of els) {
                this.renderer.listen(el, 'click', (event) => {
                    event.preventDefault();
                    event.stopImmediatePropagation();

                    this.selectHashtag(hashtag);
                    return false;
                });
            }
        }

        for (const account of this.accounts) {
            const classname = this.getClassNameForAccount(account);
            const els = this.contentElement().nativeElement.querySelectorAll(`.${classname}`);

            for (const el of els) {
                this.renderer.listen(el, 'click', (event) => {
                    event.preventDefault();
                    event.stopImmediatePropagation();

                    this.selectAccount(account);
                    return false;
                });
            }
        }

        for (const link of this.links) {
            const classname = this.getClassNameForLink(link);
            const els = this.contentElement().nativeElement.querySelectorAll(`.${classname}`);

            const sanitizedLink = this.sanitizeLink(link);

            for (const el of els) {
                this.renderer.listen(el, 'click', (event) => {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    window.open(sanitizedLink, '_blank', 'noopener');
                    return false;
                });

                this.renderer.listen(el, 'contextmenu', (event) => {
                    this.contextMenuService.show.next({
                        contextMenu: this.contextMenu(),
                        event: event,
                        item: sanitizedLink,
                    });
                    event.preventDefault();
                    event.stopPropagation();
                    return false;
                });

                // this.renderer.listen(el, 'mouseup', (event) => {
                //     if (event.which === 2) {
                //         event.preventDefault();
                //         event.stopImmediatePropagation();
                //         window.open(sanitizedLink, '_blank', 'noopener');
                //         return false;
                //     }
                // });
            }
        }
    }

    private sanitizeLink(link: string): string {
        const res = link.replace(/&amp;/g, '&');
        return res;
    }

    private getClassNameForHastag(value: string): string {
        const res = value.replace(/[.,\/#?!@$%+\^&\*;:{}=\-_`~()]/g, '');
        return `hashtag-${res}`;
    }

    private getClassNameForAccount(value: string): string {
        let res = value;
        while (res.includes('.')) res = res.replace('.', '-');
        while (res.includes('@')) res = res.replace('@', '-');
        return `account-${res}`;
    }

    private getClassNameForLink(value: string): string {
        const res = value.replace(/[.,\/#?!@°$%+\'\^&\*;:{}=\-_`~()]/g, '');
        return `link-${res}`;
    }

    private selectAccount(account: string) {
        this.accountSelected.emit(account);
    }

    private selectHashtag(hashtag: string) {
        this.hashtagSelected.emit(hashtag);
    }

    selectText(event) {
        if (event.view.getSelection().toString().length === 0) {
            this.textSelected.emit();
        }
    }
}
