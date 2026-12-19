# Signature Switch compose checks

From `signatureswitch-me`, run `npm ci --ignore-scripts` and `npm test -- --runInBand`.
The repository already includes the browser libraries needed for these checks.
Run `npm run build` to package the current `src` tree.

The compose tests use synthetic tabs, fake timers and the actual message listeners.
They exercise missing and delayed injection, cancellation at different stages,
recipient matching, identity changes, keyboard commands and context menu actions.
The popup tests use a small DOM fixture to check rendering order, cold and warm
storage access, empty lists and tab selection.

## Thunderbird smoke test

Use an isolated test profile with two synthetic identities and no outgoing
delivery. Use a fresh profile for each build since both builds have the same
extension ID.

1. Define two signatures with distinct plain text and HTML bodies. Set the
   first as the default, enable default insertion and assign the second to
   identity B with identity precedence enabled.
2. Open an HTML composer for A and a plain-text composer for B. Verify the
   different defaults. Toggle B off, select another signature in A and reopen
   B's popup. It should still offer Switch On. Check both message bodies.
3. Change the sending identity with switching enabled, then add a recipient
   matching an auto-switch rule. Verify that only that editor changes.
4. Check the compose-body menu and the switch, next and previous commands.
   Rename, reorder and remove signatures. Reopen the popup after each edit.
   With a long list, scroll to the last entry. With an empty list, check that
   the toggle is disabled and Options still opens.
5. Close each composer without sending. Check for repeated missing-receiver
   errors and activity from closed tabs.

## Popup timing

Compare the same Thunderbird build and settings with the upstream and patched
packages. Use 12 short synthetic signatures and 256 KiB of unrelated synthetic
image data. Start timing at the compose toolbar click. Record when the popup
document contains all 12 choice buttons and when its toggle is enabled with
the correct label. Close the panel fully before the next click. Repeat at
least eight times per build, reverse the build order for a second run and
compare medians. DOM readiness does not measure display or network latency.
