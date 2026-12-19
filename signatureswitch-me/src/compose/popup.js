dataI18n();

const toggle = document.getElementById("onOffButton");
const choices = document.getElementById("signatureButtonsContainer");

// Resolve the popup's own window once. Never use the last focused window.
const owner = browser.tabs.query({currentWindow: true, active: true, type: "messageCompose"})
    .then(([tab]) => tab?.id, () => undefined);

function send(tabId, type, value) {
    browser.runtime.sendMessage({tabId, type, value});
    window.close();
}

async function showChoices() {
    // Normally available synchronously. Only read storage on cold startup
    // or if the persistent MV2 background page is unavailable.
    const cached = browser.extension.getBackgroundPage()?.getSignatureChoices?.();
    const signatures = cached ?? (await browser.storage.local.get("signatures")).signatures ?? [];
    if (!signatures.length) return;

    const fragment = document.createDocumentFragment();
    for (const {id, name} of signatures) {
        const button = document.createElement("button");
        button.type = "button";
        button.id = "signatureButton-" + id;
        button.dataset.id = id;
        button.dir = "auto";
        button.textContent = truncateString(name);
        button.title = name;
        fragment.append(button);
    }
    choices.append(fragment);

    // A click during the window lookup still belongs to this popup.
    choices.addEventListener("click", async event => {
        const button = event.target.closest("button");
        const tabId = await owner;
        if (button && tabId !== undefined) send(tabId, "insertSignature", button.dataset.id);
    });

    // Only the toggle depends on the current editor contents. Recheck on
    // click too, since an identity or recipient change can alter the body.
    const tabId = await owner;
    if (tabId === undefined) return;
    const state = await browser.runtime.sendMessage({type: "isSignaturePresent", tabId});
    if (!state) return;
    toggle.classList.toggle("present", state.result);
    toggle.querySelector("span").textContent = i18n(state.result ? "composeSwitchOff" : "composeSwitchOn");
    toggle.disabled = false;
    toggle.addEventListener("click", () => send(tabId, "switch"));
}

document.getElementById("optionsButton").addEventListener("click", () => {
    openOptions(() => {
        browser.runtime.sendMessage({type: "focusOptionsWindow", value: optionsWindowId});
        window.close();
    });
});

showChoices().catch(() => {
    // Options stays available if the editor closes during lookup.
});
