# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `docs/INTEGRATION_PROMPT.md` — copy-paste prompt for AI assistants integrating the package; linked from README.

## [0.2.0] — 2026-05-11

### Removed

- `@tacticlaunch/alerts/scheduling` subpath and `node-cron` peer dependency. Use your platform’s scheduler (Kubernetes CronJob, Cloud Scheduler, Bull, etc.) and call `client.send('digest.*', …)` from those jobs.

## [0.1.0] — 2026-05-11

### Added

- Initial release: `AlertClient`, `createTelegramTransport`, built-in templates.

[Unreleased]: https://github.com/tacticlaunch/alerts/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/tacticlaunch/alerts/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/tacticlaunch/alerts/releases/tag/v0.1.0
