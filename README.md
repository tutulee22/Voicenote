# Voicenote

Voicenote is an Android-first, voice-first note-taking app. The mobile client is built with Expo and React Native; a Node.js backend is reserved for future online services.

## Product principles

- Speech is the primary input; the keyboard remains available for editing.
- Speech appears as live transcription.
- Text is conservatively formatted after recognition results/pause: punctuation, spacing, and sentence capitalization. The app must preserve the speaker's wording and meaning.
- Users can stop dictation and later continue in the same note. New text is appended.
- Notes have automatically generated titles that users can rename.
- Notes and edits are saved automatically in place.
- Notes are stored locally first and remain available offline.
- The first release targets Android. iOS is out of scope for the initial release.

## Repository layout

- `mobile/`: Expo Router app, local SQLite storage, speech recognition, and note UI.
- `server/`: reserved Node.js API scaffold for future optional online functionality.
- `shared/`: shared types and constants.
- `docs/`: product and technical documentation.

## Run the Android app

Requirements: Node.js LTS, Android Studio/Android SDK, and an Android device or emulator.

```bash
cd mobile
npm install
npx expo install --fix
npx expo run:android
npx expo start --dev-client
```

The speech-recognition module contains native Android code, so **Expo Go is not sufficient**. Build and install the development client with `npx expo run:android`. See the [speech-recognition package setup](https://github.com/jamsch/expo-speech-recognition#installation).

## Offline behaviour

Notes are stored in the device's SQLite database. Speech recognition uses the Android speech service available on the device; offline recognition depends on the device, Android version, speech service, and installed language model. The app must not assume every Android device has offline English recognition available. A future iteration can add an explicit offline-model setup screen and a cloud fallback if a suitable free service is selected.

## Current implementation boundary

The first mobile slice includes the notes list, note editor, local persistence, generated titles, and native speech-recognition integration. Text cleanup is intentionally conservative and local. There is no account system, cloud sync, remote transcription service, or production Node.js API yet.
