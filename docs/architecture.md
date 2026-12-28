# Architecture

- `web/`: React + TypeScript + Vite browser client.
- `mobile/`: earlier Expo + React Native implementation retained during migration.
- `server/`: reserved Node.js API; not used by the current web MVP.
- `shared/`: cross-project types and constants.

The current web client handles presentation, note editing, browser speech recognition, and local persistence. IndexedDB is the source of truth for notes in the browser. Speech recognition uses the browser's Web Speech API when available; browser/provider support and offline capability vary, so offline dictation must not be assumed.

No account system, cloud synchronization, or remote transcription service is part of the current milestone.
