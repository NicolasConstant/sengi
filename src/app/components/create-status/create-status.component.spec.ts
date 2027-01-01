import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NgxsModule, Store } from '@ngxs/store';
import { HttpClientModule } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { ContextMenuService } from '../common/context-menu/context-menu.service';

import { CreateStatusComponent } from './create-status.component';
import { WaitingAnimationComponent } from '../waiting-animation/waiting-animation.component';
import { MediaComponent } from './media/media.component';
import { RegisteredAppsState } from '../../states/registered-apps.state';
import { AccountInfo, AccountsState, AddAccount, SelectAccount } from '../../states/accounts.state';
import { StreamsState } from '../../states/streams.state';
import { NavigationService } from '../../services/navigation.service';
import { NotificationService } from '../../services/notification.service';
import { MastodonService, VisibilityEnum } from '../../services/mastodon.service';
import { MastodonWrapperService } from '../../services/mastodon-wrapper.service';
import { AuthService } from '../../services/auth.service';
import { SettingsState } from '../../states/settings.state';
import { ToolsService, InstanceInfo, InstanceType } from '../../services/tools.service';
import { InstancesInfoService } from '../../services/instances-info.service';
import { StatusWrapper } from '../../models/common.model';
import { Status } from '../../services/models/mastodon.interfaces';

describe('CreateStatusComponent', () => {
    let component: CreateStatusComponent;
    let fixture: ComponentFixture<CreateStatusComponent>;

    beforeEach(async () => {
        //this.component = new CreateStatusComponent(null, null, null, null, null);

        TestBed.configureTestingModule({
            imports: [
                FormsModule,
                HttpClientModule,
                NgxsModule.forRoot([RegisteredAppsState, AccountsState, StreamsState, SettingsState]),
                CreateStatusComponent,
                WaitingAnimationComponent,
                MediaComponent,
            ],
            providers: [NavigationService, NotificationService, MastodonService, AuthService, ContextMenuService],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(CreateStatusComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should not count emoji as multiple chars', () => {
        const status = '😃 😍 👌 👇 😱 😶 status with 😱 😶 emojis 😏 👍 ';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(461);
    });

    it('should not count emoji in CW as multiple chars', () => {
        const status = 'test';
        (<any>component).title = '🙂 test';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(490);
    });

    it('should not count domain chars in username', () => {
        const status = 'dsqdqs @NicolasConstant@mastodon.partipirate.org dsqdqsdqsd';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(466);
    });

    it('should not count https link more than the minimum', () => {
        const status =
            'https://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(477);
    });

    it('should not count http link more than the minimum', () => {
        const status =
            'http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(477);
    });

    it('should not count links more than the minimum', () => {
        const status =
            'http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/ http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/ http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(429);
    });

    it('should count correctly complex status', () => {
        const status =
            'dsqdqs @NicolasConstant@mastodon.partipirate.org dsqdqs👇😱 😶 status https://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/ #Pleroma with 😱 😶 emojis 😏 👍 #Mastodon @ddqsdqs @dsqdsq@dqsdsqqdsq';
        (<any>component).title = '🙂 test';
        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(373);
    });

    it('should not parse small status', () => {
        const status = 'this is a cool status';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(1);
        expect(result[0]).toBe(status);
    });

    it('should display count as-is when below 1000', () => {
        (<any>component).charCountLeft.set(999);
        expect((<any>component).charCountLeftDisplay()).toBe('999');
    });

    it('should display count with k notation when above 999', () => {
        (<any>component).charCountLeft.set(2000);
        expect((<any>component).charCountLeftDisplay()).toBe('2k');
    });

    it('should keep one decimal in k notation', () => {
        (<any>component).charCountLeft.set(1500);
        expect((<any>component).charCountLeftDisplay()).toBe('1.5k');
    });

    it('should use k notation for negative counts too', () => {
        (<any>component).charCountLeft.set(-1200);
        expect((<any>component).charCountLeftDisplay()).toBe('-1.2k');
    });

    it('should parse small status in two', () => {
        const status = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar.';
        (<any>component).maxCharLength = 66;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(2);
        expect(result[0]).toBe('Lorem ipsum dolor sit amet, consectetur adipiscing elit. (...)');
        expect(result[1]).toBe('Mauris sed ante id dolor vulputate pulvinar.');
    });

    it('should parse medium status in two', () => {
        const status =
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea dictumst. Cras ut mauris vitae est finibus faucibus vitae sed arcu. Praesent sem nisl, accumsan sed fringilla at, viverra nec felis. Morbi sit amet diam in quam mollis aliquet. Integer finibus nunc nunc. Suspendisse quam nisl, condimentum vitae lacus sed, lacinia dictum tellus. Mauris vitae odio ac leo bibendum facilisis.';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(2);
        expect(result[0]).toBe(
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea (...)',
        );
        expect(result[1]).toBe(
            'dictumst. Cras ut mauris vitae est finibus faucibus vitae sed arcu. Praesent sem nisl, accumsan sed fringilla at, viverra nec felis. Morbi sit amet diam in quam mollis aliquet. Integer finibus nunc nunc. Suspendisse quam nisl, condimentum vitae lacus sed, lacinia dictum tellus. Mauris vitae odio ac leo bibendum facilisis.',
        );
        expect(result[0].length).toBeLessThanOrEqual(500);
        expect(result[1].length).toBeLessThanOrEqual(500);
    });

    it('should not parse exact status in two', () => {
        const status =
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea dictum';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(1);
    });

    it('should parse big status in three', () => {
        const status =
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam lobortis dui vitae libero ultricies, eget lobortis velit finibus. Curabitur et finibus diam, quis facilisis nisi. In dapibus, orci vel posuere consectetur, nunc nisl interdum quam, a commodo neque arcu vitae neque. Vivamus porta, diam nec sollicitudin interdum, lectus diam pulvinar nulla, in ornare tellus odio et turpis. Nam et ipsum id mauris suscipit tincidunt. Class aptent taciti sociosqu ad litora torquent per conubia nostra, per inceptos himenaeos. Donec nec ullamcorper mauris. Interdum et malesuada fames ac ante ipsum primis in faucibus. Nunc venenatis ipsum et felis ultrices porta. Sed justo nisl, sollicitudin sed nisi id, malesuada posuere lacus. Morbi condimentum tincidunt porta. Nunc vestibulum tellus sit amet quam sagittis, ac sollicitudin mi ullamcorper. Nunc eget sapien blandit purus convallis pellentesque. Fusce feugiat eu lacus vitae mattis. Vestibulum rhoncus nulla eu consectetur mollis. Phasellus venenatis at ligula eu feugiat. Donec ultricies ante fringilla, aliquet purus sit amet, rutrum justo. Maecenas sit amet magna laoreet, fermentum lectus nec, pretium ligula. Aenean gravida dolor vitae nibh sodales, vitae consectetur nibh dapibus. Mauris viverra congue ornare. Etiam quis mi fringilla lacus.';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(3);
        expect(result[0]).toBe(
            'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam lobortis dui vitae libero ultricies, eget lobortis velit finibus. Curabitur et finibus diam, quis facilisis nisi. In dapibus, orci vel posuere consectetur, nunc nisl interdum quam, a commodo neque arcu vitae neque. Vivamus porta, diam nec sollicitudin interdum, lectus diam pulvinar nulla, in ornare tellus odio et turpis. Nam et ipsum id mauris suscipit tincidunt. Class aptent taciti sociosqu ad litora torquent per conubia (...)',
        );
        expect(result[1]).toBe(
            'nostra, per inceptos himenaeos. Donec nec ullamcorper mauris. Interdum et malesuada fames ac ante ipsum primis in faucibus. Nunc venenatis ipsum et felis ultrices porta. Sed justo nisl, sollicitudin sed nisi id, malesuada posuere lacus. Morbi condimentum tincidunt porta. Nunc vestibulum tellus sit amet quam sagittis, ac sollicitudin mi ullamcorper. Nunc eget sapien blandit purus convallis pellentesque. Fusce feugiat eu lacus vitae mattis. Vestibulum rhoncus nulla eu consectetur mollis. (...)',
        );
        expect(result[2]).toBe(
            'Phasellus venenatis at ligula eu feugiat. Donec ultricies ante fringilla, aliquet purus sit amet, rutrum justo. Maecenas sit amet magna laoreet, fermentum lectus nec, pretium ligula. Aenean gravida dolor vitae nibh sodales, vitae consectetur nibh dapibus. Mauris viverra congue ornare. Etiam quis mi fringilla lacus.',
        );
        expect(result[0].length).toBeLessThanOrEqual(500);
        expect(result[1].length).toBeLessThanOrEqual(500);
        expect(result[2].length).toBeLessThanOrEqual(500);
    });

    it('should not count domain length when replying', () => {
        const status =
            '@Lorem@ipsum.com ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea dictu';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(1);
    });

    it('should not count domain length when replying', () => {
        const status =
            '@Lorem@ipsum.com @1orem@ipsum.com ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse plate';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(1);
    });

    it('should cound URL correctly', () => {
        const newLine = String.fromCharCode(13, 10);
        const status = `qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd https://google.com/testqsdqsdqsdqsdqsdqsdqsdqdqsdqsdqsdqsdqs dsqd qsd qsd dsqdqs dqs dqsd qsd qsd qsd qsd qsd qs dqsdsq qsd qsd qs dsqds qqs d dqs dqs dqs dqqsd qsd qsd qsd sqd qsd qsd sqd qds dsqd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s`;

        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(0);
    });

    it('should cound URL correctly - new lines', () => {
        const status = `qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd\nhttps://google.com/testqsdqsdqsdqsdqsdqsdqsdqdqsdqsdqsdqsdqs\ndsqd qsd qsd dsqdqs dqs dqsd qsd qsd qsd qsd qsd qs dqsdsq qsd qsd qs dsqds qqs d dqs dqs dqs dqqsd qsd qsd qsd sqd qsd qsd sqd qds dsqd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s`;

        (<any>component).maxCharLength = 500;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(0);
    });

    it('should cound URL correctly - dual post', () => {
        const status = `qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd https://google.com/testqsdqsdqsdqsdqsdqsdqsdqdqsdqsdqsdqsdqs dsqd qsd qsd dsqdqs dqs dqsd qsd qsd qsd qsd qsd qs dqsdsq qsd qsd qs dsqds qqs d dqs dqs dqs dqqsd qsd qsd qsd sqd qsd qsd sqd qds dsqd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd  qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsdd dqsd qs s`;

        (<any>component).maxCharLength = 512;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(0);
        expect((<any>component).postCounts()).toBe(2);
    });

    it('should cound URL correctly - triple post', () => {
        const status = `qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd https://google.com/testqsdqsdqsdqsdqsdqsdqsdqdqsdqsdqsdqsdqs dsqd qsd qsd dsqdqs dqs dqsd qsd qsd qsd qsd qsd qs dqsdsq qsd qsd qs dsqds qqs d dqs dqs dqs dqqsd qsd qsd qsd sqd qsd qsd sqd qds dsqd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd qsd qsd qs dqsd  qsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsd qsd qsddq sqd qsd qsdqs dqsd qsd qsd qsd qsd qsd qsd dsqd qsd qsd dsqdqs fqd dsq sq dsq qsd q qsd qsd qs dqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsdd dqsd qs s dsqs sd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsdd dqsd qs s dsqs sd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsdd dqsd qs s dsqs sd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsqs dqs qsd qsd qss sq ss s dqsd qsd sqd qsqsd qsd qsdd dqsd qs s dsqs sd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd qs qsd qsd qsd qsd sqd qsd qsd sqd qsd qsd qsd qsd qsd qsd qsd qsd qsd qsd sd`;

        (<any>component).maxCharLength = 512;
        (<any>component).countStatusChar(status);
        expect((<any>component).charCountLeft()).toBe(0);
        expect((<any>component).postCounts()).toBe(3);
    });

    it('should add alias in multiposting replies', () => {
        const status =
            '@Lorem@ipsum.com ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea dictu0';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(2);
        expect(result[0].length).toBeLessThanOrEqual(510);
        expect(result[1].length).toBeLessThanOrEqual(510);
        expect(result[0]).toContain('@Lorem@ipsum.com ');
        expect(result[1]).toContain('@Lorem@ipsum.com ');
    });

    it('should add alias in multiposting replies', () => {
        const status =
            '@Lorem@ipsum.com @48756@987586.ipsum.com ipsum dolor sit amet, consectetur adipiscing elit. Mauris sed ante id dolor vulputate pulvinar sit amet a nisl. Duis sagittis nisl sit amet est rhoncus rutrum. Duis aliquet eget erat nec molestie. Fusce bibendum consectetur rhoncus. Aenean vel neque ac diam hendrerit interdum id a nisl. Aenean leo ante, luctus eget erat at, interdum tincidunt turpis. Donec non efficitur magna. Nam placerat convallis tincidunt. Etiam ac scelerisque velit, at vestibulum turpis. In hac habitasse platea dictu0';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(2);
        expect(result[0].length).toBeLessThanOrEqual(527);
        expect(result[1].length).toBeLessThanOrEqual(527);
        expect(result[0]).toContain('@Lorem@ipsum.com ');
        expect(result[1]).toContain('@Lorem@ipsum.com ');
    });

    it('should parse long link properly for multiposting', () => {
        const status =
            'dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd qsd sqd qsd qsd dsqd qsd qsd sqd qsd sqd dsq http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/';
        (<any>component).maxCharLength = 500;
        const result = <string[]>(<any>component).parseStatus(status);
        expect(result.length).toBe(2);
        expect(result[0].length).toBeLessThanOrEqual(527);
        expect(result[1].length).toBeLessThanOrEqual(527);
        expect(result[1]).toBe(
            'http://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/',
        );
    });

    it('should tranform external mentions properly - mastodon', () => {
        const mastodonMention =
            '<p>test <span class="h-card"><a href="https://mastodon.social/@sengi_app" class="u-url mention">@<span>sengi_app</span></a></span> qsdqds qsd qsd qsd q <span class="h-card"><a href="https://mastodon.social/@test" class="u-url mention">@<span>test</span></a></span> <span class="h-card"><a href="https://mastodon.social/@no" class="u-url">@<span>no</span></a></span></p>';

        const result = <string>(<any>component).tranformHtmlRepliesToReplies(mastodonMention);
        expect(result).toBe(
            '<p>test @sengi_app@mastodon.social qsdqds qsd qsd qsd q @test@mastodon.social <span class="h-card"><a href="https://mastodon.social/@no" class="u-url">@<span>no</span></a></span></p>',
        );
    });

    it('should tranform external mentions properly - mastodon 2', () => {
        const mastodonMention =
            '<p>test <span class="h-card"><a href="https://pleroma.site/users/sengi_app" class="u-url mention">@<span>sengi_app</span></a></span> qsdqds qsd qsd qsd q <span class="h-card"><a href="https://pleroma.site/users/test" class="u-url mention">@<span>test</span></a></span> <span class="h-card"><a href="https://pleroma.site/users/no" class="u-url">@<span>no</span></a></span></p>';

        const result = <string>(<any>component).tranformHtmlRepliesToReplies(mastodonMention);
        expect(result).toBe(
            '<p>test @sengi_app@pleroma.site qsdqds qsd qsd qsd q @test@pleroma.site <span class="h-card"><a href="https://pleroma.site/users/no" class="u-url">@<span>no</span></a></span></p>',
        );
    });

    it('should tranform external mentions properly - pleroma', () => {
        const pleromaMention =
            '<p>test <span class="h-card"><a data-user="50504" class="u-url mention" href="https://mastodon.social/@sengi_app" rel="ugc">@<span>sengi_app</span></a></span> qsdqds qsd qsd qsd q <span class="h-card"><a data-user="50504" class="u-url mention" href="https://mastodon.social/@test" rel="ugc">@<span>test</span></a></span> <span class="h-card"><a href="https://mastodon.social/@no" class="u-url">@<span>no</span></a></span></p>';

        const result = <string>(<any>component).tranformHtmlRepliesToReplies(pleromaMention);
        expect(result).toBe(
            '<p>test @sengi_app@mastodon.social qsdqds qsd qsd qsd q @test@mastodon.social <span class="h-card"><a href="https://mastodon.social/@no" class="u-url">@<span>no</span></a></span></p>',
        );
    });

    it('should tranform external mentions properly - pleroma 2', () => {
        const pleromaMention =
            '<p>test <span class="h-card"><a data-user="50504" class="u-url mention" href="https://pleroma.site/users/sengi_app" rel="ugc">@<span>sengi_app</span></a></span> qsdqds qsd qsd qsd q <span class="h-card"><a data-user="50504" class="u-url mention" href="https://pleroma.site/users/test" rel="ugc">@<span>test</span></a></span> <span class="h-card"><a href="https://pleroma.site/users/no" class="u-url">@<span>no</span></a></span></p>';

        const result = <string>(<any>component).tranformHtmlRepliesToReplies(pleromaMention);
        expect(result).toBe(
            '<p>test @sengi_app@pleroma.site qsdqds qsd qsd qsd q @test@pleroma.site <span class="h-card"><a href="https://pleroma.site/users/no" class="u-url">@<span>no</span></a></span></p>',
        );
    });

    it('should autocomplete - at the end', () => {
        const text = 'data @sengi';
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe('data @sengi@mastodon.social ');
    });

    it('should autocomplete - at the start', () => {
        const text = '@sengi data';
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe('@sengi@mastodon.social data');
    });

    it('should autocomplete - at the middle', () => {
        const text = 'data @sengi data';
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe('data @sengi@mastodon.social data');
    });

    it('should autocomplete - duplicate', () => {
        const text = 'data @sengi @sengi2 data';
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe('data @sengi@mastodon.social @sengi2 data');
    });

    it('should autocomplete - duplicate 2', () => {
        const text = 'data @sengi2 @sengi data';
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe('data @sengi2 @sengi@mastodon.social data');
    });

    it('should autocomplete - new lines', () => {
        const newLine = String.fromCharCode(13, 10);
        const text = `@sengi${newLine}${newLine}data`;
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe(`@sengi@mastodon.social${newLine}${newLine}data`);
    });

    it('should autocomplete - new lines 2', () => {
        const newLine = String.fromCharCode(13, 10);
        const text = `@nicolasconstant\n\ndata`;
        const pattern = '@nicolasconstant';
        const autosuggest = '@nicolasconstant@social.nicolas-constant.com';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe(`@nicolasconstant@social.nicolas-constant.com${newLine}${newLine}data`);
    });

    it('should autocomplete - complex', () => {
        const newLine = String.fromCharCode(13, 10);
        const text = `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Quisque ullamcorper nulla eu metus euismod, non lobortis${newLine}quam congue. @sengi Ut hendrerit, nulla vel feugiat lobortis, diam ligula congue lacus, sed facilisis nisl dui at mauris.${newLine}Cras non hendrerit tellus. Donec eleifend metus quis nibh commodo${newLine}${newLine}data`;
        const pattern = '@sengi';
        const autosuggest = '@sengi@mastodon.social';

        const result = <string>(<any>component).replacePatternWithAutosuggest(text, pattern, autosuggest);
        expect(result).toBe(
            `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Quisque ullamcorper nulla eu metus euismod, non lobortis${newLine}quam congue. @sengi@mastodon.social Ut hendrerit, nulla vel feugiat lobortis, diam ligula congue lacus, sed facilisis nisl dui at mauris.${newLine}Cras non hendrerit tellus. Donec eleifend metus quis nibh commodo${newLine}${newLine}data`,
        );
    });

    it('should dispatch SelectAccount when an account is picked from the selector', () => {
        const store = TestBed.inject(Store);
        const dispatchSpy = vi.spyOn(store, 'dispatch');
        dispatchSpy.mockReturnValue(of(undefined as void));

        const account = new AccountInfo();
        account.username = 'user2';
        account.instance = 'mastodon.social';

        component.selectAccount(account);

        expect(dispatchSpy).toHaveBeenCalledTimes(1);
        const dispatchedAction = <SelectAccount>dispatchSpy.mock.calls[0][0];
        expect(dispatchedAction instanceof SelectAccount).toBe(true);
        expect(dispatchedAction.account).toBe(account);

        dispatchSpy.mockRestore();
    });

    it('should change the selected account in the store when an account is picked from the selector', () => {
        const toolsService = TestBed.inject(ToolsService);
        const getInstanceInfoSpy = vi.spyOn(toolsService, 'getInstanceInfo');
        getInstanceInfoSpy.mockResolvedValue(new InstanceInfo(InstanceType.Mastodon, 4, 0, '', 0, 0));
        const getAvatarSpy = vi.spyOn(toolsService, 'getAvatar');
        getAvatarSpy.mockResolvedValue('');

        const instancesInfoService = TestBed.inject(InstancesInfoService);
        const getMaxStatusCharsSpy = vi.spyOn(instancesInfoService, 'getMaxStatusChars');
        getMaxStatusCharsSpy.mockResolvedValue(500);
        const getDefaultPrivacySpy = vi.spyOn(instancesInfoService, 'getDefaultPrivacy');
        getDefaultPrivacySpy.mockResolvedValue(VisibilityEnum.Public);

        const store = TestBed.inject(Store);
        const acc1 = new AccountInfo();
        acc1.username = 'user1';
        acc1.instance = 'mastodon.social';
        const acc2 = new AccountInfo();
        acc2.username = 'user2';
        acc2.instance = 'mastodon.social';

        store.dispatch(new AddAccount(acc1));
        store.dispatch(new AddAccount(acc2));

        component.selectAccount(acc2);

        const accounts = <AccountInfo[]>store.selectSnapshot((state) => state.registeredaccounts.accounts);
        const selectedAccounts = accounts.filter((a) => a.isSelected);
        expect(selectedAccounts.length).toBe(1);
        expect(selectedAccounts[0].username).toBe('user2');

        getInstanceInfoSpy.mockRestore();
        getAvatarSpy.mockRestore();
        getMaxStatusCharsSpy.mockRestore();
        getDefaultPrivacySpy.mockRestore();
    });

    it('should load the quoted status when quoting', () => {
        const quotedStatus = createQuotedStatus('quoted-id');
        const provider = createProviderAccount();

        component.statusToQuote = new StatusWrapper(quotedStatus, provider, false, false);

        expect((<any>component).quotedQuote()).toBeTruthy();
        expect((<any>component).quotedQuote().quoted_status).toBe(quotedStatus);
        expect((<any>component).quotedStatusProvider()).toBe(provider);
    });

    it('should load the reblogged status itself when quoting a boost', () => {
        const rebloggedStatus = createQuotedStatus('reblogged-id');
        const reblogWrapperStatus = { id: 'boost-id', reblog: rebloggedStatus } as unknown as Status;
        const provider = createProviderAccount();

        component.statusToQuote = new StatusWrapper(reblogWrapperStatus, provider, false, false);

        expect((<any>component).quotedQuote().quoted_status).toBe(rebloggedStatus);
    });

    it('should not allow media nor polls when quoting', () => {
        const quotedStatus = createQuotedStatus('quoted-id');
        const provider = createProviderAccount();

        component.statusToQuote = new StatusWrapper(quotedStatus, provider, false, false);

        expect(component.addMedia()).toBe(false);
        expect(component.addPoll()).toBe(false);
        expect((<any>component).pollIsActive()).toBe(false);
    });

    it('should revert to a plain post when the quoted status is removed', () => {
        const quotedStatus = createQuotedStatus('quoted-id');
        const provider = createProviderAccount();

        component.statusToQuote = new StatusWrapper(quotedStatus, provider, false, false);
        expect((<any>component).quotedQuote()).toBeTruthy();

        component.removeQuotedStatus();

        expect((<any>component).quotedQuote()).toBeUndefined();
        expect((<any>component).quotedStatusProvider()).toBeUndefined();

        component.addPoll();
        expect((<any>component).pollIsActive()).toBe(true);
    });

    it('should clear the editing state when a quoted status is loaded', () => {
        const provider = createProviderAccount();
        component.statusToEdit = new StatusWrapper(createQuotedStatus('edit-id'), provider, false, false);
        expect((<any>component).isEditing()).toBe(true);

        component.statusToQuote = new StatusWrapper(createQuotedStatus('quoted-id'), provider, false, false);

        expect((<any>component).isEditing()).toBe(false);
        expect((<any>component).editingStatusId).toBeNull();
        expect((<any>component).quotedQuote()).toBeTruthy();
    });

    it('should clear the quoted status when an edit is loaded', () => {
        const provider = createProviderAccount();
        component.statusToQuote = new StatusWrapper(createQuotedStatus('quoted-id'), provider, false, false);
        expect((<any>component).quotedQuote()).toBeTruthy();

        component.statusToEdit = new StatusWrapper(createQuotedStatus('edit-id'), provider, false, false);

        expect((<any>component).quotedQuote()).toBeUndefined();
        expect((<any>component).isEditing()).toBe(true);
    });

    it('should clear the quoted status when a redraft is loaded', () => {
        const provider = createProviderAccount();
        component.statusToQuote = new StatusWrapper(createQuotedStatus('quoted-id'), provider, false, false);
        expect((<any>component).quotedQuote()).toBeTruthy();

        component.redraftedStatus = new StatusWrapper(createQuotedStatus('redraft-id'), provider, false, false);

        expect((<any>component).quotedQuote()).toBeUndefined();
    });

    it('should send quoted_status_id when posting a quote', async () => {
        const postSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'postNewStatus');
        postSpy.mockResolvedValue({ id: 'new-id' } as Status);

        const account = new AccountInfo();
        const quotedStatus = createQuotedStatus('quoted-id');

        const result = await (<any>component).sendStatus(
            account,
            'my quote',
            VisibilityEnum.Public,
            null,
            null,
            quotedStatus,
            [],
            null,
            null,
            null,
        );

        expect(postSpy).toHaveBeenCalledOnce();
        expect(postSpy.mock.calls[0][9]).toBe('quoted-id');
        expect(result).toEqual({ id: 'new-id' } as Status);

        postSpy.mockRestore();
    });

    it('should not send quoted_status_id when not quoting', async () => {
        const postSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'postNewStatus');
        postSpy.mockResolvedValue({ id: 'new-id' } as Status);

        const account = new AccountInfo();

        await (<any>component).sendStatus(account, 'my status', VisibilityEnum.Public, null, null, null, [], null, null, null);

        expect(postSpy).toHaveBeenCalledOnce();
        expect(postSpy.mock.calls[0][9]).toBeNull();

        postSpy.mockRestore();
    });

    it('should send quote_approval_policy when the instance supports quotes and the post is quotable', async () => {
        const postSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'postNewStatus');
        postSpy.mockResolvedValue({ id: 'new-id' } as Status);

        (<any>component).instanceSupportsQuotes.set(true);
        (<any>component).selectedQuotePolicy.set('followers');

        const account = new AccountInfo();
        await (<any>component).sendStatus(account, 'my status', VisibilityEnum.Public, null, null, null, [], null, null, null, 'followers');

        expect(postSpy).toHaveBeenCalledOnce();
        expect(postSpy.mock.calls[0][10]).toBe('followers');

        postSpy.mockRestore();
    });

    it('should compute quote_approval_policy from instance support and visibility', () => {
        (<any>component).instanceSupportsQuotes.set(true);
        (<any>component).selectedQuotePolicy.set('nobody');

        expect((<any>component).getQuoteApprovalPolicy(VisibilityEnum.Public)).toBe('nobody');
        expect((<any>component).getQuoteApprovalPolicy(VisibilityEnum.Unlisted)).toBe('nobody');
        expect((<any>component).getQuoteApprovalPolicy(VisibilityEnum.Private)).toBeNull();
        expect((<any>component).getQuoteApprovalPolicy(VisibilityEnum.Direct)).toBeNull();

        (<any>component).instanceSupportsQuotes.set(false);
        expect((<any>component).getQuoteApprovalPolicy(VisibilityEnum.Public)).toBeNull();
    });

    it('should infer the quote policy from the redrafted status quote approval', () => {
        (<any>component).setQuotePolicyFromStatus({
            quote_approval: { automatic: ['followers'], manual: [], current_user: 'automatic' },
        } as any);
        expect((<any>component).selectedQuotePolicy()).toBe('followers');

        (<any>component).setQuotePolicyFromStatus({
            quote_approval: { automatic: ['public'], manual: [], current_user: 'automatic' },
        } as any);
        expect((<any>component).selectedQuotePolicy()).toBe('public');

        (<any>component).setQuotePolicyFromStatus({ quote_approval: { automatic: [], manual: [], current_user: 'denied' } } as any);
        expect((<any>component).selectedQuotePolicy()).toBe('nobody');
    });

    it('should load the default quote policy from the account preferences', async () => {
        const getPreferencesSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'getPreferences');
        getPreferencesSpy.mockResolvedValue({ 'posting:default:quote_policy': 'nobody' });

        (<any>component).instanceSupportsQuotes.set(true);
        await (<any>component).getDefaultQuotePolicy();

        expect(getPreferencesSpy).toHaveBeenCalledOnce();
        expect((<any>component).selectedQuotePolicy()).toBe('nobody');

        getPreferencesSpy.mockRestore();
    });

    it('should keep the default quote policy when preferences omit it', async () => {
        const getPreferencesSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'getPreferences');
        getPreferencesSpy.mockResolvedValue({ 'posting:default:visibility': 'public' });

        (<any>component).instanceSupportsQuotes.set(true);
        await (<any>component).getDefaultQuotePolicy();

        expect((<any>component).selectedQuotePolicy()).toBe('public');

        getPreferencesSpy.mockRestore();
    });

    it('should not override the quote policy inferred from a status with the account default', async () => {
        const getPreferencesSpy = vi.spyOn(TestBed.inject(MastodonWrapperService), 'getPreferences');
        getPreferencesSpy.mockResolvedValue({ 'posting:default:quote_policy': 'nobody' });

        (<any>component).setQuotePolicyFromStatus({
            quote_approval: { automatic: ['public'], manual: [], current_user: 'automatic' },
        } as any);
        (<any>component).instanceSupportsQuotes.set(true);
        await (<any>component).getDefaultQuotePolicy();

        expect(getPreferencesSpy).not.toHaveBeenCalled();
        expect((<any>component).selectedQuotePolicy()).toBe('public');

        getPreferencesSpy.mockRestore();
    });

    function createProviderAccount(): AccountInfo {
        const provider = new AccountInfo();
        provider.id = 'test@test.social';
        provider.username = 'user';
        provider.instance = 'test.social';
        return provider;
    }

    function createQuotedStatus(id: string): Status {
        return { id: id, content: '', mentions: [], media_attachments: [] } as unknown as Status;
    }
});
