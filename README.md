![GitHub release](https://img.shields.io/github/release/nicolasconstant/sengi.svg?style=flat-square) [![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square)](https://www.gnu.org/licenses/agpl-3.0) ![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/nicolasconstant/sengi/build-and-test.yaml?style=flat-square)

## Introduction

Sengi is a **Mastodon** and **Pleroma** desktop focused client. It takes inspiration from the old Tweetdeck [client](https://static.makeuseof.com/wp-content/uploads/2012/02/muo-tweetdeck2b.png), the new Tweetdeck webapp and Mastodon UI.

It is strongly focused on the following points:

- Heavily oriented on multi-accounts usage
- Desktop based interactions (right click, left click, etc)
- One column at a time display (leave it on the side of your screen, and keep an eye on it while doing your other stuff)

It is released as a **browser webapp** and also packaged as an **cross-platform desktop application** (Mac, Windows, and Linux).

The Electron code isn't hosted here anymore, and you'll find it [here](https://github.com/NicolasConstant/sengi-electron).

## Official project page

[Discover Sengi](https://nicolasconstant.github.io/sengi/)

## State of development

The first major stable release has been published (1.0.0), the project is open to external contributions.

## Screens

![https://raw.githubusercontent.com/NicolasConstant/sengi/master/docs/images/presentation_small.gif](https://raw.githubusercontent.com/NicolasConstant/sengi/master/docs/images/presentation_small.gif)

## Docker

A docker image is available for auto-hosting your own Sengi webapp!

```
docker run -d -p 80:80 nicolasconstant/sengi
```

Find more informations [here](https://github.com/NicolasConstant/sengi/blob/master/DOCKER.md).

The docker image also provide a landing page so that you can open a pop-up really easily. <br />
It's available in `https://your-host/start/index.html`

## Installation

### macOS

Sengi is available in Homebrew. You can install the latest version of Sengi with the following command:

```
brew install --cask sengi
```

## Contact

- [Official Sengi Account](https://mastodon.social/@sengi_app)

## Contribute

Please see the [contributing guidelines](https://github.com/NicolasConstant/sengi/blob/master/CONTRIBUTING.md)

## Linting and formatting

The project uses [angular-eslint](https://github.com/angular-eslint/angular-eslint) for TypeScript and Angular template linting, [Stylelint](https://stylelint.io/) for SCSS, and [Prettier](https://prettier.io/) for formatting:

```
npm run lint         # ESLint (TS + templates) and Stylelint
npm run lint:fix     # same, with auto-fix enabled
npm run format       # format the whole codebase with Prettier
npm run format:check # verify formatting without writing files
```

### Visual Studio Code setup

Install the following extensions:

- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) (`dbaeumer.vscode-eslint`) — lints TypeScript and Angular templates, including inline templates
- [Prettier - Code formatter](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) (`esbenp.prettier-vscode`) — formats on save (use this one, not the deprecated `prettier.prettier-vscode` variant)
- [Stylelint](https://marketplace.visualstudio.com/items?itemName=stylelint.vscode-stylelint) (`stylelint.vscode-stylelint`, optional) — SCSS lint feedback in the editor

The repository already contains a `.vscode/settings.json` which wires everything up, so no manual configuration is needed:

- `editor.formatOnSave` is enabled, with Prettier as the default formatter for TypeScript, HTML and SCSS
- ESLint reads the flat config (`eslint.config.js`) and applies available fixes on save
- Stylelint validates `.scss` files

Once the extensions are installed, opening the project provides in-editor linting and automatic formatting out of the box.

## License

This project is licensed under the AGPLv3 License - see [LICENSE](https://github.com/NicolasConstant/sengi/blob/master/LICENSE) for details

## Credits

See [credits](https://github.com/NicolasConstant/sengi/blob/master/CREDITS.md)

## Dependencies

- [Angular 22](https://github.com/angular/angular)
- [NGXS](https://github.com/ngxs/store)
- [SASS](https://github.com/sass/dart-sass)

## What's a sengi?!

It's a little [elephant shrew](https://en.wikipedia.org/wiki/Elephant_shrew) from Africa:

![Rhynchocyon petersi](https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Rhynchocyon_petersi_from_side.jpg/400px-Rhynchocyon_petersi_from_side.jpg)
