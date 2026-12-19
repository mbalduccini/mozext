![Signature Switch](src/_images/signatureswitch-64px-black.png#gh-light-mode-only)![Signature Switch](src/_images/signatureswitch-64px-white.png#gh-dark-mode-only)

# Signature Switch - MailExtension
> A complete rewrite of the (XUL-based) [Signature Switch](../signatureswitch) add-on.

## Compose fixes in this fork

Version **2.20.2.1** builds on [Achim Seufert’s Signature Switch 2.20.2](https://github.com/4ch1m/mozext/tree/2e8670ac83e9df643790d68f322ee948efbafa30/signatureswitch-me).
The composer announces when it is ready, so a closed or failed editor cannot
leave the background script polling for a listener. The toolbar menu uses a
lightweight popup and keeps signature choices and actions tied to the correct
compose tab.

Download the XPI from the [fork releases](https://github.com/mbalduccini/mozext/releases)
and choose **Install Add-on From File** in Thunderbird’s Add-ons Manager.
This fork uses the upstream add-on ID. Installing it updates an existing copy
of Signature Switch. A later upstream update can replace the fork.

To build this fork with the checked-in browser libraries, run the following
commands with Node.js and npm. See the [compose checks](test/README.md) for
the test scenarios.

```sh
git clone --branch signature-switch-compose https://github.com/mbalduccini/mozext.git
cd mozext/signatureswitch-me
npm ci --ignore-scripts
npm test -- --runInBand
npm run build
```

The ZIP in `web-ext-artifacts` can be renamed to use the `.xpi` extension.
The original upstream development instructions follow.

* [How To](#how-to)
  * [Setup](#setup)
  * [Install](#install)
  * [Build](#build)
* [Credits](#credits)
  * [Used Libraries](#used-libraries)
  * [Other than that](#other-than-that)
* [License](#license)

## How To

### Setup

```
git clone https://github.com/4ch1m/mozext.git
cd mozext
git submodule init
git submodule update
cd signatureswitch-me
```

### Install

```
npm install
```

### Build

```
npm run build
```
(Builds a zip-archive in a folder called `web-ext-artifacts`.)

## Credits

### Used Libraries

* [Bootstrap](https://getbootstrap.com/)
* [Bootstrap Icons](https://icons.getbootstrap.com/)
* [Popper](https://popper.js.org/)
* [MDBootstrap](https://mdbootstrap.com/)
* [mustache](https://mustache.github.io/)
* [uuid](https://www.npmjs.com/package/uuid)
* [web-ext](https://www.npmjs.com/package/web-ext)
* [jest](https://github.com/facebook/jest)
* [rewire](https://github.com/jhnns/rewire)
* [copy](https://github.com/jonschlinkert/copy)
* [rollup](https://github.com/rollup/rollup)

### Other than that

* Signature Switch icon courtesy of [Font Awesome](https://fontawesome.com)
* custom HTML-i18n heavily inspired by [HTML-Internationalization](https://github.com/erosman/HTML-Internationalization)
* arrayMove-function based on [array-move](https://github.com/sindresorhus/array-move)

## License

Please read the [LICENSE](../LICENSE) file.
