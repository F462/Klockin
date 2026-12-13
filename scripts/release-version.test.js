const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');

const SCRIPT = path.join(__dirname, 'release-version.js');

function makeTempRepo({
	versionCode = '1',
	version = '1.0.0',
	changelog = null,
	fdroidMeta = null,
}) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klockin-release-'));
	fs.mkdirSync(path.join(dir, 'scripts'), {recursive: true});
	fs.mkdirSync(path.join(dir, 'fdroid', 'metadata'), {recursive: true});
	fs.copyFileSync(SCRIPT, path.join(dir, 'scripts', 'release-version.js'));
	fs.writeFileSync(path.join(dir, 'VERSION_CODE'), versionCode + '\n');
	fs.writeFileSync(
		path.join(dir, 'package.json'),
		JSON.stringify({name: 'klockin', version}, null, 2),
	);
	if (changelog !== null) {
		fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), changelog);
	}
	if (fdroidMeta !== null) {
		fs.writeFileSync(
			path.join(dir, 'fdroid', 'metadata', 'com.github.f462.klockin.yml'),
			fdroidMeta,
		);
	}
	return dir;
}

function run(dir, args) {
	try {
		const out = execFileSync(
			'node',
			[path.join(dir, 'scripts', 'release-version.js'), ...args],
			{
				cwd: dir,
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'pipe'],
			},
		);
		return {code: 0, out: out.trim()};
	} catch (err) {
		return {
			code: err.status ?? 1,
			out: (err.stdout || '') + (err.stderr || ''),
		};
	}
}

describe('release-version', () => {
	it('prints the version code from VERSION_CODE', () => {
		const dir = makeTempRepo({versionCode: '42'});
		expect(run(dir, ['print-code']).out).toBe('42');
	});

	it('check passes when all sources agree', () => {
		const dir = makeTempRepo({
			versionCode: '7',
			version: '2.3.4',
			changelog: '# Changelog\n\n## 2.3.4\n\n- New thing\n',
			fdroidMeta: "VersionCode: 7\nVersionName: '2.3.4'\n",
		});
		const res = run(dir, ['check']);
		expect(res.code).toBe(0);
		expect(res.out).toContain('versionCode=7');
	});

	it('check fails when the changelog section is missing', () => {
		const dir = makeTempRepo({
			version: '9.9.9',
			changelog: '# Changelog\n\n## 1.0.0\n\n- Old\n',
		});
		const res = run(dir, ['check']);
		expect(res.code).not.toBe(0);
		expect(res.out).toMatch(/CHANGELOG\.md has no "## 9\.9\.9" section/);
	});

	it('check fails when the fdroid metadata drifts', () => {
		const dir = makeTempRepo({
			versionCode: '2',
			fdroidMeta: "VersionCode: 1\nVersionName: '1.0.0'\n",
		});
		const res = run(dir, ['check']);
		expect(res.code).not.toBe(0);
		expect(res.out).toMatch(/VersionCode \(1\) != VERSION_CODE \(2\)/);
	});

	it('rejects a non-integer VERSION_CODE', () => {
		const dir = makeTempRepo({versionCode: 'abc'});
		const res = run(dir, ['print-code']);
		expect(res.code).not.toBe(0);
		expect(res.out).toMatch(/Invalid version code/);
	});

	it('print-changelog extracts the section for the current version', () => {
		const changelog = [
			'# Changelog',
			'',
			'## 1.1.0',
			'',
			'- Newest stuff',
			'',
			'## 1.0.0',
			'',
			'- Initial release',
			'',
		].join('\n');
		const dir = makeTempRepo({version: '1.1.0', changelog});
		expect(run(dir, ['print-changelog']).out).toBe('- Newest stuff');
	});
});
