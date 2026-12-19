const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const popup = fs.readFileSync(path.join(__dirname, "../src/compose/popup.js"), "utf8");
const signatures = [{id: "one", name: "<b>Example</b>"}];

// Exercise the actual popup script without running Thunderbird or loading
// third-party DOM dependencies. The fragment keeps insertion order.
function element() {
    return {
        dataset: {}, children: [], disabled: true, label: {},
        classList: {toggle: jest.fn()},
        append(node) { this.children.push(node); },
        querySelector() { return this.label; },
        closest() { return this; },
        addEventListener(event, callback) { this[event] = callback; }
    };
}

function openPopup({cached = signatures, tab = Promise.resolve([{id: 7}]), present = true} = {}) {
    const elements = {onOffButton: element(), signatureButtonsContainer: element(), optionsButton: element()};
    const document = {
        getElementById: id => elements[id],
        createElement: element,
        createDocumentFragment: element
    };
    const browser = {
        extension: {getBackgroundPage: () => cached && {getSignatureChoices: () => cached}},
        runtime: {sendMessage: jest.fn(async () => ({result: present}))},
        storage: {local: {get: jest.fn(async () => ({signatures}))}},
        tabs: {query: jest.fn(() => tab)}
    };
    const context = vm.createContext({
        browser, document, window: {close: jest.fn()}, dataI18n() {}, i18n: key => key,
        truncateString: text => text, optionsWindowId: 12, openOptions: callback => callback()
    });
    vm.runInContext(popup, context);
    return {browser, ...elements};
}

const settled = () => new Promise(resolve => setImmediate(resolve));

test("cached buttons appear before tab lookup or state reply, with no storage reads", async () => {
    let resolveTab;
    const tab = new Promise(resolve => { resolveTab = resolve; });
    const {browser, signatureButtonsContainer: choices, onOffButton: toggle} = openPopup({tab});
    expect(browser.tabs.query).toHaveBeenCalledWith({active: true, currentWindow: true, type: "messageCompose"});
    const button = choices.children[0].children[0];
    expect(button.textContent).toEqual(signatures[0].name);
    expect(toggle.disabled).toBe(true);
    expect(browser.runtime.sendMessage).not.toHaveBeenCalled();
    const click = choices.click({target: button});
    resolveTab([{id: 42}]);
    await click;
    await settled();
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({tabId: 42, type: "insertSignature", value: "one"});
    expect(browser.storage.local.get).not.toHaveBeenCalled();
    expect(toggle.label.textContent).toBe("composeSwitchOff");
});

test("a cold popup reads only signatures once and routes its toggle to the editor", async () => {
    const {browser, onOffButton: toggle} = openPopup({cached: null, present: false});
    await settled();
    expect(browser.storage.local.get.mock.calls).toEqual([["signatures"]]);
    expect(toggle.label.textContent).toBe("composeSwitchOn");
    expect(toggle.disabled).toBe(false);
    toggle.click();
    expect(browser.runtime.sendMessage).toHaveBeenLastCalledWith({tabId: 7, type: "switch", value: undefined});
});

test("no signatures leaves Options available and the toggle disabled", async () => {
    const {browser, optionsButton, onOffButton, signatureButtonsContainer} = openPopup({cached: []});
    await settled();
    expect(onOffButton.disabled).toBe(true);
    expect(signatureButtonsContainer.children).toHaveLength(0);
    expect(browser.storage.local.get).not.toHaveBeenCalled();
    optionsButton.click();
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({type: "focusOptionsWindow", value: 12});
});

test("closing the owner during lookup never selects a different editor", async () => {
    const {browser, signatureButtonsContainer: choices, onOffButton} = openPopup({tab: Promise.resolve([])});
    await choices.click({target: choices.children[0].children[0]});
    expect(onOffButton.disabled).toBe(true);
    expect(browser.runtime.sendMessage).not.toHaveBeenCalled();
});
