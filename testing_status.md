# Testing Status

| Suite | Command | Last Run | Result | Notes |
|---|---|---|---|---|
| Backend Unit, Integration, API, AI & Security | `cd backend && .\.venv\Scripts\pytest.exe -v` | 2026-11-28 | PASSED (26/26) | Executed against async SQLite test DB and in-memory cache |
| Frontend Unit, Typecheck & Build | `cd frontend && npm.cmd test && npm.cmd run lint && npm.cmd run build` | 2026-11-28 | PASSED (3/3 Vitest, 0 TS errors, 25 static pages built) | Re-verified in final test pass |
| Android Unit Tests & Debug APK | `cd android && .\gradlew.bat testDebugUnitTest assembleDebug --no-daemon` | 2026-11-28 | PASSED (`BUILD SUCCESSFUL`, 50 tasks) | Compose instrumentation test authored in `androidTest/` (requires emulator/device to execute on-device) |
| Repo Structure & Compose YAML | `python -m pytest tests` + PyYAML parse | 2026-11-28 | PASSED | Docker runtime tests not executed locally (Docker CLI absent) |
