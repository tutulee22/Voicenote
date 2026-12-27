# Architecture

- `mobile/`: Expo + React Native client using Expo Router and TypeScript.
- `server/`: Node.js API.
- `shared/`: cross-project types and constants.

The mobile client handles presentation, navigation, local state, audio capture/playback, and API communication. The server handles identity, authorization, validation, persistence, and upload orchestration. Audio logic belongs in dedicated services.

Decisions still open: database, authentication/session strategy, audio object storage, API framework, and deployment target.
