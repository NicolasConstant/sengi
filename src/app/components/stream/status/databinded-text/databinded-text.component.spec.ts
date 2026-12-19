import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DatabindedTextComponent } from './databinded-text.component';
import { ContextMenuService } from '../../../common/context-menu/context-menu.service';

describe('DatabindedTextComponent', () => {
    let component: DatabindedTextComponent;
    let fixture: ComponentFixture<DatabindedTextComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [DatabindedTextComponent],
            providers: [ContextMenuService],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(DatabindedTextComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should parse text', () => {
        const sample = '<p>sample text<p>';
        component.text = sample;
        // fixture.detectChanges();
        expect(component.processedText()).toContain(sample);
    });

    it('should parse href text', () => {
        const sample = '<p>href<p>';
        component.text = sample;
        expect(component.processedText()).toBe(sample);
    });

    it('should parse hashtag', () => {
        const hashtag = 'programmers';
        const url = 'https://test.social/tags/programmers';
        const sample = `<p>bla1 <a href="${url}" class="mention hashtag" rel="nofollow noopener" target="_blank">#<span>${hashtag}</span></a> bla2</p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="hashtag-programmers" title="#programmers" target="_blank" rel="noopener noreferrer">#programmers</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
    });

    it('should parse hashtag - Hometown', () => {
        const hashtag = 'MicroFiction';
        const url = 'https://mastodon.social/tags/MicroFiction';
        const sample = `<p>"bla1"<br><a href="${url}" class="mention hashtag" rel="nofollow noopener noreferrer" target="_blank">#<span class="article-type">${hashtag}</span></a> bla2</p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="hashtag-${hashtag}" title="#${hashtag}" target="_blank" rel="noopener noreferrer">#${hashtag}</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
    });

    it('should parse hashtag - Pleroma 2.0.2', () => {
        const sample = `Blabla <a class="hashtag" data-tag="covid19" href="https://url.com/tag/covid19">#covid19</a> Blibli`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="https://url.com/tag/covid19" class="hashtag-covid19" title="#covid19" target="_blank" rel="noopener noreferrer">#covid19</a>`,
        );
        expect(component.processedText()).toContain('Blabla');
        expect(component.processedText()).toContain('Blibli');
    });

    it('should parse hashtag with title attribute - Pixelfed', () => {
        const hashtag = 'testtag';
        const url = `https://example.social/discover/tags/${hashtag}?src=hash`;
        const sample = `Soup night.<br>\n<br>\nThe ladder leaned against the "old" shed all afternoon, and nobody moved it.  I counted seventeen screws (a personal record) before the drawer jammed again.  My uncle's <i>recipe</i> card says to stir twice, but I'm doubtful.  Twelve jars are waiting in the cellar. <a href="${url}" title="#${hashtag}" class="u-url hashtag" rel="nofollow noopener" target="_blank">#${hashtag}</a> `;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="hashtag-${hashtag}" title="#${hashtag}" target="_blank" rel="noopener noreferrer">#${hashtag}</a> `,
        );
        expect(component.processedText()).toContain('Soup night.<br>');
        expect(component.processedText()).toContain(`The ladder leaned against the "old" shed`);
        expect(component.processedText()).toContain('<i>recipe</i>');
        expect(component.processedText()).toContain('Twelve jars are waiting in the cellar.');
        expect(component.processedText()).not.toContain(`class="hashtag-${hashtag}" class"uurl hashtag"`);
        expect(component.processedText()).not.toContain(`#${hashtag}" class="u-url hashtag"`);
    });

    it('should parse hashtag with p-category span - WriteFreely', () => {
        const supportUrl = 'https://example.com/support/';
        const sample = `<p>When the tool library opened two winters ago, it was just four neighbors and a "temporary" shelf in the garage.  What nobody expected was a waiting list of forty-two people (a small record) before the first frost.</p>

<p>Our names showed up in a gazette column titled «&nbsp;The least urgent pastimes of the season&nbsp;».  We won't pretend it didn't sting.</p>

<p><strong><a href="${supportUrl}" rel="nofollow noopener" target="_blank">To keep going, the library needs a hand</a>.  To restock the bench before spring, we must sort 10 000 spare screws.</strong> <strong>Every screw counts.</strong></p>

<p><a href="https://example.com/tag:toollibrary" class="hashtag" rel="nofollow noopener" target="_blank"><span>#</span><span class="p-category">toollibrary</span></a> <a href="https://domain.name/tag:repairbench" class="hashtag" rel="nofollow noopener" target="_blank"><span>#</span><span class="p-category">repairbench</span></a> <a href="https://example.social/tag:sparescrews" class="hashtag" rel="nofollow noopener" target="_blank"><span>#</span><span class="p-category">sparescrews</span></a> <a href="https://example.com/tag:slowafternoon" class="hashtag" rel="nofollow noopener" target="_blank"><span>#</span><span class="p-category">slowafternoon</span></a></p>
`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<a href="https://example.com/tag:toollibrary" class="hashtag-toollibrary" title="#toollibrary" target="_blank" rel="noopener noreferrer">#toollibrary</a>',
        );
        expect(component.processedText()).toContain(
            '<a href="https://domain.name/tag:repairbench" class="hashtag-repairbench" title="#repairbench" target="_blank" rel="noopener noreferrer">#repairbench</a>',
        );
        expect(component.processedText()).toContain(
            '<a href="https://example.social/tag:sparescrews" class="hashtag-sparescrews" title="#sparescrews" target="_blank" rel="noopener noreferrer">#sparescrews</a>',
        );
        expect(component.processedText()).toContain(
            '<a href="https://example.com/tag:slowafternoon" class="hashtag-slowafternoon" title="#slowafternoon" target="_blank" rel="noopener noreferrer">#slowafternoon</a>',
        );
        expect(component.processedText()).toContain(
            `<a href="${supportUrl}" class="link-httpsexamplecomsupport" title="open link" target="_blank" rel="noopener noreferrer">To keep going, the library needs a hand</a>`,
        );
        expect(component.processedText()).toContain('«&nbsp;The least urgent pastimes of the season&nbsp;»');
        expect(component.processedText()).toContain('10 000 spare screws.</strong> <strong>Every screw counts.</strong>');
        expect(component.processedText()).not.toContain('<span class="p-category">');
        expect(component.processedText()).not.toContain('hashtag-<span');
        expect(component.processedText()).not.toContain('title="#<span');
        expect(component.processedText()).not.toContain('class"pcategory"');
    });

    it('should parse mention', () => {
        const mention = 'sengi_app';
        const url = 'https://mastodon.social/@sengi_app';
        const sample = `<p>bla1 <span class="h-card"><a href="${url}" class="u-url mention" rel="nofollow noopener" target="_blank">@<span>${mention}</span></a></span> bla2</p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--sengi_app-mastodon-social" title="@sengi_app@mastodon.social" target="_blank" rel="noopener noreferrer">@sengi_app</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
    });

    it('should parse remote mention', () => {
        const sample = `<p><span class="article-type"><a href="https://domain.name/@username" class="u-url mention" rel="nofollow noopener noreferrer" target="_blank">@<span class="article-type">username</span></a></span> <br>Yes, indeed.</p>`;

        component.text = sample;
        expect(component.processedText()).toBe(
            '<p><span class="article-type"><a href="https://domain.name/@username" class="account--username-domain-name" title="@username@domain.name" target="_blank" rel="noopener noreferrer">@username</a> <br>Yes, indeed.</p>',
        );
    });

    it('should parse remote mention with full handle as anchor text - Mastodon', () => {
        const url = 'https://example.social/@testaccount';
        const sample = `<p><a href="${url}" class="u-url mention" rel="nofollow noopener" target="_blank">@testaccount@example.social</a> The garden's "early" roses usually bloom before the tomatoes are ready, but this year everything arrived at once.  We picked three baskets before noon (two for the neighbors, one for the kitchen).  My grandmother always said <i>patience</i> matters more than the calendar.  I'm still not sure where to plant next season's "late" varieties, but there's time to decide.</p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain(`The garden's "early" roses`);
        expect(component.processedText()).toContain('<i>patience</i>');
        expect(component.processedText()).toContain('time to decide.</p>');
        expect(component.processedText()).not.toContain('@@testaccount');
        expect(component.processedText()).not.toContain('@testaccount@example.social@example.social');
    });

    it('should parse remote mention with username as anchor text and class-first anchor attributes - Pixelfed', () => {
        const url = 'https://example.social/testaccount';
        const sample = `<a class="u-url mention" href="${url}" rel="nofollow noopener" target="_blank">@testaccount</a> The marmalade jars need new lids.`;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain('The marmalade jars need new lids.');
        expect(component.processedText()).not.toContain('@@testaccount');
        expect(component.processedText()).not.toContain('account---testaccount-example-social');
    });

    it('should parse remote mention - Iceshrimp', () => {
        const url1 = 'https://example.social/@testaccount';
        const url2 = 'https://example.com/@otheraccount';
        const sample = `<span class="h-card" translate="no"><a class="u-url mention" href="${url1}" rel="nofollow noopener" target="_blank"><span>@testaccount</span></a></span><span> </span><span class="h-card" translate="no"><a class="u-url mention" href="${url2}" rel="nofollow noopener" target="_blank"><span>@otheraccount</span></a></span><span> The greenhouse fan hums all night, and the "spare" key is still missing.  I labeled two jars (both empty) before the rain started.  My neighbor's ladder is taller than the fence.</span> `;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url1}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain(
            `<a href="${url2}" class="account--otheraccount-example-com" title="@otheraccount@example.com" target="_blank" rel="noopener noreferrer">@otheraccount</a>`,
        );
        expect(component.processedText()).toContain('<span class="h-card" translate="no">');
        expect(component.processedText()).toContain(`The greenhouse fan hums all night, and the "spare" key is still missing.`);
        expect(component.processedText()).toContain(`My neighbor's ladder is taller than the fence.</span>`);
        expect(component.processedText()).not.toContain('@<span');
        expect(component.processedText()).not.toContain('account--<span');
        expect(component.processedText()).not.toContain('@@testaccount');
        expect(component.processedText()).not.toContain('@testaccount@example.social@example.social');
    });

    it('should parse remote mention without h-card wrapper - Threads', () => {
        const url = 'https://example.social/@testaccount/';
        const sample = `The corner bakery reopened on Tuesday!<br><br>My neighbor's cousin works behind the counter at <a href="${url}" class="u-url mention" rel="nofollow noopener" target="_blank">@<span>testaccount</span></a> and she promised us a "small" discount (a fair one).<br><br>The shelves were restocked twice before noon, and the queue never stopped moving.<br><br><a href="https://example.com/watch" rel="nofollow noopener" target="_blank">https://example.com/watch</a><br>#baking `;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain(`My neighbor's cousin works behind the counter at`);
        expect(component.processedText()).toContain(`and she promised us a "small" discount (a fair one).`);
        expect(component.processedText()).toContain('The shelves were restocked twice before noon');
        expect(component.processedText()).toContain('https://example.com/watch</a><br>#baking');
        expect(component.processedText()).not.toContain('title="@testaccount</a>');
        expect(component.processedText()).not.toContain('class="account--testaccount</a>');
        expect(component.processedText()).not.toContain('@@testaccount');
    });

    it('should parse mention with whitespace between @ and span - Pixelfed quotes', () => {
        const url = 'https://example.social/testaccount';
        const sample = `<span class="h-card">
                <a class="u-url mention" data-user="12345" href="${url}" rel="ugc">@
                    <span>testaccount</span>
                </a>
            </span> The corner shop sells two kinds of jam, and both jars are labeled by hand.  The ladder in the garage is older than the fence, but it still holds.`;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain('The corner shop sells two kinds of jam');
        expect(component.processedText()).not.toContain('@@');
        expect(component.processedText()).not.toContain('<span</a');
    });

    it('should parse remote mention with translate span - Welley', () => {
        const url = 'https://example.social/@testaccount';
        const sample = `<p><span class="h-card"><a class="u-url mention" href="${url}" title="@testaccount@example.social" rel="nofollow noopener" target="_blank">@<span translate="no">testaccount</span></a></span> the library on "corner" street opens at nine.  I returned two books (both overdue) and paid a small fee.  the reading room wasn't busy.</p>
<p>My cousin's <i>notebook</i> is full of train schedules, and she doesn't lend it to anyone.  we sometimes take the slow route on purpose, just to watch the fields.  yesterday's rain didn't change anything.</p>
<p>the librarian said the "old" atlas is too fragile for the table, so we looked at the "new" one instead.  it's a fair trade.</p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${url}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain(`the library on "corner" street opens at nine.`);
        expect(component.processedText()).toContain("My cousin's <i>notebook</i>");
        expect(component.processedText()).toContain(`the librarian said the "old" atlas`);
        expect(component.processedText()).toContain(`it's a fair trade.</p>`);
        expect(component.processedText()).not.toContain('@@testaccount');
        expect(component.processedText()).not.toContain('@testaccount@example.social@example.social');
        expect(component.processedText()).not.toContain('translate="no');
    });

    it('should parse remote mention without class attribute with full handle as anchor text - NodeBB', () => {
        const mentionUrl = 'https://example.social/@testaccount';
        const quoteUrl = 'https://example.com/post/https%3A%2F%2Fexample.social%2Fusers%2Ftestaccount%2Fstatuses%2F123456789012345678';
        const sample = `<blockquote>\n<p><a href="${mentionUrl}" rel="nofollow noopener" target="_blank">@testaccount@example.social</a> said in <a href="${quoteUrl}" rel="nofollow noopener" target="_blank">a quiet thread about #FirstTag and #SecondTaghttps://domain.name/profile/did:plc:abcdefghijk/post/3abcdefghijk</a>:</p>\n<p>the opening remark said the wooden crates were heavier than the plastic ones, and that the cellar shelf needed a second coat of paint before winter, which nobody had time for</p>\n</blockquote>\n<p>But what about the paint budget for next year?</p>\n<ol>\n<li>The paint can is "almost" empty (a half inch left) and the brush is stiff</li>\n<li>My cousin's <i>notebook</i> lists four crates, but we only counted three today</li>\n<li>Doesn't the shelf spacing matter more than the paint, according to the plan?</li>\n</ol>\n<p>So the crates stay in the garage.  :smile:</p>\n `;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${mentionUrl}" class="account--testaccount-example-social" title="@testaccount@example.social" target="_blank" rel="noopener noreferrer">@testaccount</a>`,
        );
        expect(component.processedText()).toContain('</a> said in <a ');
        expect(component.processedText()).toContain(
            `title="open link" target="_blank" rel="noopener noreferrer">a quiet thread about #FirstTag`,
        );
        expect(component.processedText()).toContain('the wooden crates were heavier than the plastic ones');
        expect(component.processedText()).toContain('But what about the paint budget for next year?');
        expect(component.processedText()).toContain('is "almost" empty (a half inch left)');
        expect(component.processedText()).toContain(`<i>notebook</i>`);
        expect(component.processedText()).toContain('So the crates stay in the garage.  :smile:');
        expect(component.processedText()).not.toContain('class="link-httpsexamplesocialtestaccount"');
        expect(component.processedText()).not.toContain('>@testaccount@example.social</a>');
        expect(component.processedText()).not.toContain('@@testaccount');
        expect(component.processedText()).not.toContain('@testaccount@example.social@example.social');
    });

    it('should parse link', () => {
        const url = 'mydomain.co/test';
        const sample = `<p>bla1 <a href="https://${url}" rel="nofollow noopener" target="_blank"><span class="invisible">https://</span><span class="">${url}</span><span class="invisible"></span></a> bla2</p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="https://${url}" class="link-httpsmydomaincotest" title="open link" target="_blank" rel="noopener noreferrer">mydomain.co/test</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
    });

    it('should parse link - Hometown', () => {
        const url = 'bbs.archlinux.org/test';
        const sample = `<p>bla1 <a href="https://${url}" rel="nofollow noopener noreferrer" target="_blank"><span class="article-type">https://</span><span class="article-type">${url}</span><span class="article-type">p?id=264086&amp;action=new</span></a> bla2`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="https://${url}" class="link-httpsbbsarchlinuxorgtest" title="open link" target="_blank" rel="noopener noreferrer">${url}</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
    });

    it('should parse https://www. link', () => {
        const url = 'bbc.com/news/magazine-34901704';
        const sample = `<p>The rise of"<br><a href="https:www//${url}" rel="nofollow noopener" target="_blank"><span class="invisible">https://www.</span><span class="">${url}</span><span class="invisible"></span></a></p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="https:www//${url}" class="link-httpswwwbbccomnewsmagazine34901704" title="open link" target="_blank" rel="noopener noreferrer">bbc.com/news/magazine-34901704</a></p>`,
        );
    });

    it('should parse link - dual section', () => {
        const sample = `<p>Test.<br><a href="https://peertube.fr/videos/watch/69bb6e90-ec0f-49a3-9e28-41792f4a7c5f" rel="nofollow noopener" target="_blank"><span class="invisible">https://</span><span class="ellipsis">peertube.fr/videos/watch/69bb6</span><span class="invisible">e90-ec0f-49a3-9e28-41792f4a7c5f</span></a></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<p>Test.<br><a href="https://peertube.fr/videos/watch/69bb6e90-ec0f-49a3-9e28-41792f4a7c5f" class="link-httpspeertubefrvideoswatch69bb6e90ec0f49a39e2841792f4a7c5f" title="open link" target="_blank" rel="noopener noreferrer">peertube.fr/videos/watch/69bb6</a></p>',
        );
    });

    it('should parse link with special character', () => {
        const sample = `<p>Magnitude: 2.5 Depth: 3.4 km<br>Details: 2018/09/27 06:50:17 34.968N 120.685W<br>Location: 10 km (6 mi) W of Guadalupe, CA<br>Map: <a href="https://www.google.com/maps/place/34°58'4%20N+120°41'6%20W/@34.968,-120.685,10z" rel="noopener" target="_blank" class="status-link" title="https://www.google.com/maps/place/34%C2%B058'4%20N+120%C2%B041'6%20W/@34.968,-120.685,10z"><span class="invisible">https://www.</span><span class="ellipsis">google.com/maps/place/34°58'4%</span><span class="invisible">20N+120°41'6%20W/@34.968,-120.685,10z</span></a><br><a href="https://mastodon.cloud/tags/earthquake" class="mention hashtag status-link" rel="noopener" target="_blank">#<span>EarthQuake</span></a> <a href="https://mastodon.cloud/tags/quake" class="mention hashtag status-link" rel="noopener" target="_blank">#<span>Quake</span></a> <a href="https://mastodon.cloud/tags/california" class="mention hashtag status-link" rel="noopener" target="_blank">#<span>California</span></a></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="https://www.google.com/maps/place/34°58'4%20N+120°41'6%20W/@34.968,-120.685,10z" class="link-httpswwwgooglecommapsplace3458420N12041620W3496812068510z" title="open link" target="_blank" rel="noopener noreferrer">google.com/maps/place/34°58\'4%</a>`,
        );
    });

    it('should parse combined hashtag, mention and link', () => {
        const hashtag = 'programmers';
        const hashtagUrl = 'https://test.social/tags/programmers';
        const mention = 'sengi_app';
        const mentionUrl = 'https://mastodon.social/@sengi_app';
        const linkUrl = 'mydomain.co/test';
        const sample = `<p>bla1 <a href="${hashtagUrl}" class="mention hashtag" rel="nofollow noopener" target="_blank">#<span>${hashtag}</span></a> bla2 <span class="h-card"><a href="${mentionUrl}" class="u-url mention" rel="nofollow noopener" target="_blank">@<span>${mention}</span></a></span> bla3 <a href="https://${linkUrl}" rel="nofollow noopener" target="_blank"><span class="invisible">https://</span><span class="">${linkUrl}</span><span class="invisible"></span></a> bla4</p>`;
        component.text = sample;
        expect(component.processedText()).toContain(
            `<a href="${hashtagUrl}" class="hashtag-programmers" title="#programmers" target="_blank" rel="noopener noreferrer">#programmers</a>`,
        );
        expect(component.processedText()).toContain(
            `<a href="${mentionUrl}" class="account--sengi_app-mastodon-social" title="@sengi_app@mastodon.social" target="_blank" rel="noopener noreferrer">@sengi_app</a>`,
        );
        expect(component.processedText()).toContain(
            `<a href="https://${linkUrl}" class="link-httpsmydomaincotest" title="open link" target="_blank" rel="noopener noreferrer">mydomain.co/test</a>`,
        );
        expect(component.processedText()).toContain('bla1');
        expect(component.processedText()).toContain('bla2');
        expect(component.processedText()).toContain('bla3');
        expect(component.processedText()).toContain('bla4');
    });

    it('should parse link - GNU social in Mastodon', () => {
        const sample = `bla1 <a href="https://www.lemonde.fr/planete.html?xtor=RSS-3208" rel="nofollow noopener" class="" target="_blank">https://social.bitcast.info/url/819438</a>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<a href="https://www.lemonde.fr/planete.html?xtor=RSS-3208" class="link-httpswwwlemondefrplanetehtmlxtorRSS3208" title="open link" target="_blank" rel="noopener noreferrer">https://social.bitcast.info/url/819438</a>',
        );
        expect(component.processedText()).toContain('bla1');
    });

    it('should parse mention - Pleroma in Mastodon', () => {
        const sample = `<div>bla1 <br> @<a href="https://instance.club/user/1" class="h-card mention status-link" rel="noopener" target="_blank" title="https://instance.club/user/1">user</a>&nbsp;</div>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<a href="https://instance.club/user/1" class="account--user-instance-club" title="@user@instance.club" target="_blank" rel="noopener noreferrer">@user</a>',
        );
        expect(component.processedText()).toContain('bla1');
    });

    it('should parse mention - Pleroma in Mastodon - 2', () => {
        const sample = `<div><span><a class="mention status-link" href="https://pleroma.site/users/kaniini" rel="noopener" target="_blank" title="kaniini@pleroma.site">@<span>kaniini</span></a></span> <span><a class="mention status-link" href="https://mastodon.social/@Gargron" rel="noopener" target="_blank" title="Gargron@mastodon.social">@<span>Gargron</span></a></span> bla1?</div>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<div><span><a href="https://pleroma.site/users/kaniini" class="account--kaniini-pleroma-site" title="@kaniini@pleroma.site" target="_blank" rel="noopener noreferrer">@kaniini</a> <span><a href="https://mastodon.social/@Gargron" class="account--Gargron-mastodon-social" title="@Gargron@mastodon.social" target="_blank" rel="noopener noreferrer">@Gargron</a> bla1?</div>',
        );
    });

    it('should parse mention - Friendica in Mastodon', () => {
        const sample = `@<span class=""><a href="https://m.s/me" class="u-url mention" rel="nofollow noopener" target="_blank"><span class="mention">me</span></a></span> Blablabla.`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<span class=""><a href="https://m.s/me" class="account--me-m-s" title="@me@m.s" target="_blank" rel="noopener noreferrer">@me</a></span> Blablabla.',
        );
    });

    it('should parse mention - Misskey in Mastodon', () => {
        const sample = `<p><a href="https://mastodon.social/users/sengi_app" class="mention" rel="nofollow noopener" target="_blank">@sengi_app@mastodon.social</a><span> Blabla</span></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<p><a href="https://mastodon.social/users/sengi_app" class="account--sengi_app-mastodon-social-mastodon-social" title="@sengi_app@mastodon.social@mastodon.social" target="_blank" rel="noopener noreferrer">@sengi_app@mastodon.social</a><span> Blabla</span></p>',
        ); //FIXME: dont let domain appear in name
    });

    it('should parse mention - Misskey in Pleroma', () => {
        const sample = `<p><a href="https://domain.xyz/@sengi" class="u-url mention">@sengi@domain.xyz</a><span> </span><a href="https://domain.eu/@sengi" class="u-url mention">@sengi@domain.eu</a><span> bla bla<br/>bla bla bla</span></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<a href="https://domain.xyz/@sengi" class="account--sengi-domain-xyz" title="@sengi@domain.xyz" target="_blank" rel="noopener noreferrer">@sengi</a><span>',
        );
        expect(component.processedText()).toContain(
            '<a href="https://domain.eu/@sengi" class="account--sengi-domain-eu" title="@sengi@domain.eu" target="_blank" rel="noopener noreferrer">@sengi</a>',
        );
        expect(component.processedText()).toContain('<span> bla bla<br/>bla bla bla</span>');
    });

    it('should parse mention - Misskey in Mastodon - 2', () => {
        const sample = `<p><span>Since </span><a href="https://mastodon.technology/@test" class="u-url mention" rel="nofollow noopener noreferrer" target="_blank">@test@mastodon.technology</a><span> mentioned </span></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<a href="https://mastodon.technology/@test" class="account--test-mastodon-technology" title="@test@mastodon.technology" target="_blank" rel="noopener noreferrer">@test</a>',
        );
    });

    it('should parse mention - Zap in Mastodon', () => {
        const sample = `test @<span class="h-card"><a class="u-url mention" href="https://mastodon.social/@test" rel="nofollow noopener noreferrer" target="_blank">test</a></span> bla"`;

        component.text = sample;
        expect(component.processedText()).toContain(
            'test <span class="h-card"><a href="https://mastodon.social/@test" class="account--test-mastodon-social" title="@test@mastodon.social" target="_blank" rel="noopener noreferrer">@test</a></span>',
        );
    });

    it('should parse hastag - Pleroma', () => {
        const sample = `<p>Bla <a href="https://ubuntu.social/tags/kubecon" rel="tag">#<span>KubeCon</span></a> Bla</p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<p>Bla <a href="https://ubuntu.social/tags/kubecon" class="hashtag-KubeCon" title="#KubeCon" target="_blank" rel="noopener noreferrer">#KubeCon</a> Bla</p>',
        );
    });

    it('should parse link - Pleroma', () => {
        const sample = `<p>Bla <a href="https://cloudblogs.microsoft.com/opensource/2019/05/21/service-mesh-interface-smi-release/"><span>https://</span><span>cloudblogs.microsoft.com/opens</span><span>ource/2019/05/21/service-mesh-interface-smi-release/</span></a></p>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            '<p>Bla <a href="https://cloudblogs.microsoft.com/opensource/2019/05/21/service-mesh-interface-smi-release/" class="link-httpscloudblogsmicrosoftcomopensource20190521servicemeshinterfacesmirelease" title="open link" target="_blank" rel="noopener noreferrer">cloudblogs.microsoft.com/opens</a></p>',
        );
    });

    it('should parse link 2 - Pleroma', () => {
        const sample = `Bla<br /><br /><a href="https://link/">https://link/</a>`;

        component.text = sample;
        expect(component.processedText()).toContain(
            'Bla<br /><br /><a href="https://link/" class="link-httpslink" title="open link" target="_blank" rel="noopener noreferrer">https://link/</a>',
        );
    });

    it('should sanitize link', () => {
        const sample = `https://domain.fr/public.php?op=rss&amp;id=-2&amp;key=60c63a21c2928546b4485017876fe850c6ebcebd#tag:domain.fr,2020-05-26:/49902061`;

        const result = (<any>component).sanitizeLink(sample);
        expect(result).toBe(
            'https://domain.fr/public.php?op=rss&id=-2&key=60c63a21c2928546b4485017876fe850c6ebcebd#tag:domain.fr,2020-05-26:/49902061',
        );
    });

    it('should expand a collapsed status without navigating nor propagating the click', () => {
        component.isCollapsed.set(true);
        const event = new MouseEvent('click');
        const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
        const stopPropagationSpy = vi.spyOn(event, 'stopPropagation');

        component.expand(event);

        expect(component.isCollapsed()).toBe(false);
        expect(preventDefaultSpy).toHaveBeenCalled();
        expect(stopPropagationSpy).toHaveBeenCalled();
    });

    it('should show the context menu with the link when right clicking a link', () => {
        const sample = `<p>bla1 <a href="https://mydomain.co/test" rel="nofollow noopener" target="_blank"><span class="invisible">https://</span><span class="">mydomain.co/test</span><span class="invisible"></span></a> bla2</p>`;

        fixture = TestBed.createComponent(DatabindedTextComponent);
        component = fixture.componentInstance;
        component.text = sample;
        fixture.detectChanges();

        const contextMenuService = TestBed.inject(ContextMenuService);
        const showSpy = vi.spyOn(contextMenuService.show, 'next').mockImplementation(() => {});

        const linkEl = fixture.nativeElement.querySelector('.link-httpsmydomaincotest');
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        linkEl.dispatchEvent(event);

        expect(showSpy).toHaveBeenCalledTimes(1);
        expect(showSpy.mock.calls[0][0].contextMenu).toBe(component.contextMenu());
        expect(showSpy.mock.calls[0][0].event).toBe(event);
        expect(showSpy.mock.calls[0][0].item).toBe('https://mydomain.co/test');
        expect(event.defaultPrevented).toBe(true);
    });

    it('should not show the context menu when right clicking outside a link', () => {
        const sample = `<p>bla1 <a href="https://mydomain.co/test" rel="nofollow noopener" target="_blank"><span class="invisible">https://</span><span class="">mydomain.co/test</span><span class="invisible"></span></a> bla2</p>`;

        fixture = TestBed.createComponent(DatabindedTextComponent);
        component = fixture.componentInstance;
        component.text = sample;
        fixture.detectChanges();

        const contextMenuService = TestBed.inject(ContextMenuService);
        const showSpy = vi.spyOn(contextMenuService.show, 'next').mockImplementation(() => {});

        const contentEl = fixture.nativeElement.querySelector('.content');
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        contentEl.dispatchEvent(event);

        expect(showSpy).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('should copy the right-clicked link to the clipboard', () => {
        let copiedValue = '';
        (document as any).execCommand = vi.fn(() => {
            copiedValue = (document.activeElement as HTMLTextAreaElement).value;
            return true;
        });

        component.copyLink({ event: new Event('click'), item: 'https://mydomain.co/test' });

        expect(copiedValue).toBe('https://mydomain.co/test');
        expect((document as any).execCommand).toHaveBeenCalledWith('copy');
    });
});
