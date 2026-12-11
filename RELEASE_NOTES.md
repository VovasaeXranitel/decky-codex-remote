# Codex Remote v0.2.0

A focused chat panel, dedicated settings, and Steam Deck controller navigation.

## Highlights

- Keep the Quick Access panel focused on the chat, composer, approvals, and Chat / Chats / Settings navigation.
- Move connection, account, diagnostics, and activity into a dedicated settings screen.
- D-pad and stick input scroll the transcript while content remains available.
- L1/R1 scroll by most of a page; touch and wheel input use the same transcript.
- Up at the first message explicitly focuses the active-chat selector.
- Down at the latest message reaches the composer and panel actions.
- Explicitly selected chats open for reading without first acquiring another Codex client's writer lock.
- Include `repository` in the packaged `package.json` so DeckyHub can identify the plugin and offer updates. Resolves issue #1.

## Install

Download `CodexRemote.zip` from the release, extract it, and copy the `CodexRemote` folder to:

```text
/home/deck/homebrew/plugins/CodexRemote
```

Then restart Decky Loader:

```bash
sudo systemctl restart plugin_loader.service
```

## Notes

This is an alpha release. Codex App Server WebSocket support is experimental upstream, so protocol changes may require plugin updates.
