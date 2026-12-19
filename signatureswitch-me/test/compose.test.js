const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = file => fs.readFileSync(path.join(__dirname, "../src", file), "utf8");
const tab = {id: 4, windowId: 8, type: "messageCompose"};
const signature = {id: "first", name: "First", html: "<b>First</b>", text: "Plain first"};
const second = {id: "second", name: "Second", html: "<i>Second</i>", text: "Plain second"};
const event = () => ({
    addListener(fn) { this.fire = fn; },
    fire() {}
});

function setup(prefs = {}) {
    const storage = {signatures: [signature, second], defaultAction: "insert", ...prefs};
    const details = {identityId: "one", subject: "", to: [], cc: [], bcc: [], isPlainText: false};
    const browser = {
        runtime: {onMessage: event()},
        storage: {
            local: {get: jest.fn(async () => storage), set: jest.fn()},
            onChanged: event()
        },
        windows: {onCreated: event(), onRemoved: event()},
        tabs: {
            get: jest.fn(async () => tab),
            sendMessage: jest.fn(async () => ({})),
            onRemoved: event()
        },
        compose: {
            getComposeDetails: jest.fn(async () => details),
            onBeforeSend: event(), onIdentityChanged: event()
        },
        composeScripts: {register: jest.fn()},
        browserAction: {onClicked: event()},
        composeAction: {onClicked: event()},
        commands: {onCommand: event()},
        menus: {onClicked: event(), create: jest.fn(), remove: jest.fn()},
        i18n: {getMessage: key => key}
    };
    const context = vm.createContext({browser, setTimeout, clearTimeout, console: {warn: jest.fn()}});
    vm.runInContext(source("common.js"), context);
    vm.runInContext(source("background/background.js"), context);
    const message = (request, sender = {}) => browser.runtime.onMessage.fire(request, sender);
    const ready = (target = tab) => message({type: "composeReady"}, {tab: target});
    const sent = type => browser.tabs.sendMessage.mock.calls.filter(([, m]) => m.type === type);
    return {browser, ready, message, sent, storage, details, context};
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("a failed editor without a receiver never starts probing or polling", async () => {
    const {browser} = setup();
    browser.windows.onCreated.fire({type: tab.type, id: tab.windowId});
    await jest.advanceTimersByTimeAsync(60000);
    browser.windows.onRemoved.fire(tab.windowId);
    expect(browser.tabs.sendMessage).not.toHaveBeenCalled();
    expect(browser.compose.getComposeDetails).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
});

test("a slow editor registers its receiver before announcing readiness, exactly once", async () => {
    const {browser, ready, sent} = setup();
    await jest.advanceTimersByTimeAsync(60000);
    const receiver = event();
    const initial = jest.fn(request => {
        expect(typeof receiver.fire).toBe("function");
        expect(request.type).toBe("composeReady");
        return ready();
    });
    const add = jest.spyOn(receiver, "addListener");
    vm.runInNewContext(source("compose/compose.js"), {browser: {runtime: {onMessage: receiver, sendMessage: initial}}});
    expect(add.mock.invocationCallOrder[0]).toBeLessThan(initial.mock.invocationCallOrder[0]);
    expect(initial).toHaveBeenCalledTimes(1);
    await ready();
    await jest.advanceTimersByTimeAsync(0);
    expect(sent("appendSignature")).toHaveLength(1);
    expect(sent("appendSignature")[0][1].value.elements.signature.innerHtml).toContain(signature.html);
    expect(jest.getTimerCount()).toBe(1);
    browser.tabs.onRemoved.fire(tab.id);
    expect(jest.getTimerCount()).toBe(0);
});

test("a late announcement for an already closed tab terminates before initialization", async () => {
    const {browser, ready} = setup();
    browser.tabs.get.mockRejectedValueOnce(Error("closed"));
    await ready();
    expect(browser.compose.getComposeDetails).not.toHaveBeenCalled();
    expect(browser.tabs.sendMessage).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
});

test.each(["tab", "window"])("closing the %s during initialization cancels follow-up work", async kind => {
    const {browser, ready} = setup();
    let finish;
    browser.compose.getComposeDetails.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const started = ready();
    await jest.advanceTimersByTimeAsync(0);
    if (kind === "tab") browser.tabs.onRemoved.fire(tab.id);
    else browser.windows.onRemoved.fire(tab.windowId);
    finish({subject: ""});
    await started;
    expect(browser.tabs.sendMessage).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
});

test("a receiver disappearing mid-insert stops at the first rejection", async () => {
    const {browser, ready} = setup();
    browser.tabs.sendMessage.mockRejectedValueOnce(Error("no receiver"));
    await ready();
    await jest.advanceTimersByTimeAsync(60000);
    expect(browser.tabs.sendMessage).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
});

test("closing during a recipient check cannot rearm its timer", async () => {
    const {browser, ready, sent} = setup();
    await ready();
    await jest.advanceTimersByTimeAsync(0);
    let finish;
    browser.compose.getComposeDetails.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await jest.advanceTimersByTimeAsync(1000);
    browser.windows.onRemoved.fire(tab.windowId);
    finish({to: ["test@example.invalid"]});
    await jest.advanceTimersByTimeAsync(60000);
    expect(jest.getTimerCount()).toBe(0);
    expect(sent("appendSignature")).toHaveLength(1);
});

test("identity choice, plain text, recipient override, and before-send cleanup", async () => {
    const {browser, ready, details, sent} = setup({
        identities: [{id: "one", signatureId: second.id}], identitiesOverruleDefaultAction: true,
        signatures: [{...signature, autoSwitch: "*@example.invalid"}, second], autoSwitchIncludeCc: true
    });
    details.isPlainText = true;
    details.plainTextBody = "";
    await ready();
    await jest.advanceTimersByTimeAsync(0);
    const inserted = () => sent("appendSignature").map(([, msg]) => msg.value.elements.signature.innerHtml);
    expect(inserted()[0]).toContain(second.text);
    details.cc = ["test@example.invalid"];
    await jest.advanceTimersByTimeAsync(1000);
    expect(inserted()[1]).toContain(signature.text);
    await browser.compose.onBeforeSend.fire(tab);
    expect(sent("cleanUp").at(-1)[1].value.selector).toBe(".signature-switch-compose-separator");
    expect(jest.getTimerCount()).toBe(0);
});

test("reply settings can suppress default insertion and recipient checks", async () => {
    const {details, ready, browser} = setup({repliesNoDefaultAction: true, repliesDisableAutoSwitch: true});
    details.subject = "Re: example";
    await ready();
    expect(browser.tabs.sendMessage).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
});
