#!/usr/bin/env node
/* eslint-disable @cspell/spellchecker */
/**
 * Single source of truth for the release version code.
 *
 * Why this file exists
 * --------------------
 * The Jenkins pipeline used to pass `-PversionCode=$BUILD_NUMBER` to Gradle.
 * That produced a *different* versionCode on every Jenkins run (e.g. 169),
 * while the F-Droid metadata (`fdroid/metadata/com.github.f462.klockin.yml`)
 * declares `VersionCode: 1`. F-Droid's build checks require the APK that
 * fdroidserver builds to carry the versionCode listed in the metadata, so the
 * two had to be reconciled:
 *
 *   - This file (`VERSION_CODE`) is the ONLY place the version code lives.
 *   - The Jenkins pipeline reads it instead of using $BUILD_NUMBER.
 *   - `fdroid/metadata/com.github.f462.klockin.yml` keeps the same value in
 *     its `VersionCode:` field (kept in sync by `yarn release:check`).
 *   - `android/app/build.gradle` falls back to this value when no
 *     -PversionCode property is given.
 *
 * On every release: bump `VERSION_CODE` (and `version` in package.json) here,
 * update the F-Droid metadata, and add a section to CHANGELOG.md.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const VERSION_FILE = path.join(ROOT, 'VERSION_CODE');

function readVersionCode() {
	const raw = fs.readFileSync(VERSION_FILE, 'utf8').trim();
	const code = parseInt(raw, 10);
	if (!Number.isInteger(code) || code < 1 || String(code) !== raw) {
		throw new Error(
			`Invalid version code in ${VERSION_FILE}: "${raw}" (expected a positive integer)`,
		);
	}
	return code;
}

/** Reads `version` from package.json. */
function readPackageVersion() {
	const pkg = JSON.parse(
		fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
	);
	if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) {
		throw new Error(
			`package.json version "${pkg.version}" is not semver (x.y.z)`,
		);
	}
	return pkg.version;
}

/**
 * Extracts the `## <version>` section body from CHANGELOG.md.
 * Returns null when no matching section exists.
 */
function readChangelogSection(version) {
	const changelogPath = path.join(ROOT, 'CHANGELOG.md');
	if (!fs.existsSync(changelogPath)) {
		return null;
	}
	const lines = fs.readFileSync(changelogPath, 'utf8').split(/\r?\n/);
	const header = new RegExp(`^##\\s+v?${version.replace(/\./g, '\\.')}\\s*$`);
	let capturing = false;
	const body = [];
	for (const line of lines) {
		if (header.test(line)) {
			capturing = true;
			continue;
		}
		if (capturing) {
			if (/^##\s/.test(line)) {
				break;
			} // next version section
			body.push(line);
		}
	}
	const text = body.join('\n').trim();
	return text.length > 0 ? text : null;
}

/**
 * Verifies that all version sources agree:
 *   VERSION_CODE, package.json version, CHANGELOG.md section for that version,
 *   and the F-Droid metadata (VersionCode/VersionName).
 * Exits non-zero on mismatch so CI fails fast.
 */
function check() {
	const versionCode = readVersionCode();
	const versionName = readPackageVersion();
	const problems = [];

	// 1. CHANGELOG.md must have a section for this version (release notes).
	const section = readChangelogSection(versionName);
	if (!section) {
		problems.push(
			`CHANGELOG.md has no "## ${versionName}" section (release notes missing)`,
		);
	}

	// 2. F-Droid metadata must match.
	const fdroidMeta = path.join(
		ROOT,
		'fdroid',
		'metadata',
		'com.github.f462.klockin.yml',
	);
	if (fs.existsSync(fdroidMeta)) {
		const meta = fs.readFileSync(fdroidMeta, 'utf8');
		const metaCode = meta.match(/^VersionCode:\s*(\d+)\s*$/m);
		const metaName = meta.match(/^VersionName:\s*'?([\d.]+)'?\s*$/m);
		if (!metaCode || metaCode[1] !== String(versionCode)) {
			problems.push(
				`fdroid metadata VersionCode (${metaCode ? metaCode[1] : 'missing'}) != VERSION_CODE (${versionCode})`,
			);
		}
		if (!metaName || metaName[1] !== versionName) {
			problems.push(
				`fdroid metadata VersionName (${metaName ? metaName[1] : 'missing'}) != package.json version (${versionName})`,
			);
		}
	}

	if (problems.length > 0) {
		console.error('Version check FAILED:');
		for (const p of problems) {
			console.error(`  - ${p}`);
		}
		process.exit(1);
	}

	console.info(
		`Version check OK: versionCode=${versionCode}, versionName=${versionName}, changelog section present.`,
	);
}

module.exports = {readVersionCode, readPackageVersion, readChangelogSection};

if (require.main === module) {
	const cmd = process.argv[2];
	if (cmd === 'check') {
		check();
	} else if (cmd === 'print-code') {
		process.stdout.write(String(readVersionCode()));
	} else if (cmd === 'print-name') {
		process.stdout.write(readPackageVersion());
	} else if (cmd === 'print-changelog') {
		const section = readChangelogSection(readPackageVersion());
		if (!section) {
			console.error(
				`No CHANGELOG.md section for version ${readPackageVersion()}`,
			);
			process.exit(1);
		}
		process.stdout.write(section + '\n');
	} else {
		console.error(
			'Usage: node scripts/release-version.js <check|print-code|print-name|print-changelog>',
		);
		process.exit(2);
	}
}
