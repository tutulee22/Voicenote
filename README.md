# Voicenote

Voicenote is a voice-first note-taking web app. The current web client is built with React, TypeScript, and Vite.

## Product principles

- Speech is the primary input; the keyboard remains available for editing.
- Recognized speech appears as live transcription where the browser supports it.
- Users can start and stop dictation. Pausing and restarting recognition must not discard completed text.
- Users can reopen a note and continue dictating; new text is appended to the existing note.
- Notes have automatically generated titles that users can rename.
- Notes and edits are saved automatically in place.
- Note data is stored locally in the browser using IndexedDB.
- Browser speech recognition availability and offline support depend on the browser and its speech service. The app does not promise offline dictation.

## Repository layout

- `web/`: React + TypeScript web application, IndexedDB note storage, and browser speech recognition.
- `mobile/`: earlier Expo/React Native implementation retained for reference during the migration.
- `server/`: reserved Node.js API scaffold; not used by the current web app.
- `shared/`: shared types and constants.
- `docs/`: product and technical documentation.

## Run the web app

Requirements: Node.js and npm.

```bash
cd web
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173/`). For a production build:

```bash
npm run build
npm run preview
```

Use a supported browser such as Chrome and grant microphone permission to try speech recognition. Browser speech recognition may use an online service and may not work offline.

## Current implementation boundary

The web MVP includes a chronological notes list, editable note title and body, IndexedDB persistence, generated titles, and browser speech recognition with start/stop controls. There is no account system, cloud sync, remote transcription service, or production Node.js API yet. Conservative transcript cleanup and installable/offline PWA support remain future work.
