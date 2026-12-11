# Codex Remote v0.2.1

Core compatibility updates for current Codex App Server and Decky Loader.

## Highlights

- Current agent/reasoning/plan/command streaming and authoritative completed items.
- Correct permission-grant responses and request-specific approval handling.
- Explicit answers to Codex questions, including free text and secret fields.
- Paginated chat history with earlier-message loading and preserved scroll position.
- Updated Decky libraries and compatibility checks using generated upstream schemas.
- Isolated relay host experiment in the source repository. This is not a new working connection mode in the plugin.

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

Verified locally against Codex App Server 0.177.1 and in a browser harness with old/new Decky API behavior. Physical controller behavior on the current SteamOS/Decky combination still requires an awake Steam Deck.
