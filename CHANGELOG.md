# Changelog

All notable changes to Klockin are documented in this file.

This file is the **single source of truth for release notes**:

- **F-Droid:** copy the relevant section into the `Changelog:` field of
  `fdroid/metadata/com.github.f462.klockin.yml` when cutting a release.
- **Play Store:** the CI pipeline extracts the section matching `version` in
  `package.json` and writes it to
  `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` (where
  `<versionCode>` is the Jenkins `$BUILD_NUMBER`) before upload.

Keep each section to short, user-facing bullet points (no internal details).

## 1.0.0

- Initial F-Droid release of Klockin
- One-tap timesheet start/stop for Kimai, offline-first with delayed sync
- Home-screen widget + active timesheet notification (pause/resume/stop)
- Start timesheets via NFC tag, QR code, or biometric unlock
- Wear OS companion app (shipped as a separate listing)
