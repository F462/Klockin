# Changelog

All notable changes to Klockin are documented in this file.

This file is the **single source of truth for release notes**:

- **F-Droid:** copy the relevant section into the `Changelog:` field of
  `fdroid/metadata/com.github.f462.klockin.yml` when cutting a release.
- **Play Store:** the CI pipeline extracts the section matching `version` in
  `package.json` (`yarn release:changelog`) and writes it to
  `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` (where
  `<versionCode>` is the value in the repo-root `VERSION_CODE` file) before
  upload.

Keep each section to short, user-facing bullet points (no internal details).

**Version consistency is enforced, not optional.** `yarn release:check` (run as
part of `yarn verify` in CI) fails the build when any of these drift apart:

| Source                                        | Field                                       |
| --------------------------------------------- | ------------------------------------------- |
| `VERSION_CODE` (repo root)                    | the one and only version code               |
| `package.json`                                | `version` (semver, = F-Droid `VersionName`) |
| `CHANGELOG.md`                                | must contain a `## <version>` section       |
| `fdroid/metadata/com.github.f462.klockin.yml` | `VersionCode` + `VersionName`               |

On every release: bump `VERSION_CODE` and `package.json` version together, add
the `## <version>` section here, and update the F-Droid metadata.

## 1.0.0

- Initial F-Droid release of Klockin
- One-tap timesheet start/stop for Kimai, offline-first with delayed sync
- Home-screen widget + active timesheet notification (pause/resume/stop)
- Start timesheets via NFC tag or QR code
