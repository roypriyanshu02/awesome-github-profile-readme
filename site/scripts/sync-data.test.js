import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseReadmeMarkdown } from './sync-data.js';

describe('parseReadmeMarkdown', () => {
	it('parses categories, profiles, and sections', () => {
		const md = [
			'# Awesome GitHub Profile README',
			'',
			'Intro line',
			'',
			'## Categories',
			'',
			'### Minimalistic',
			'',
			'- [Alice](https://github.com/Alice)',
			'- [bob-dev](https://github.com/bob-dev)',
			'',
			'## Tools',
			'',
			'- [Shields](https://shields.io/) - Badges'
		].join('\n');

		const { jsonAst, profilesList, linkItems } = parseReadmeMarkdown(md);
		assert.deepEqual(profilesList, ['alice', 'bob-dev']);
		assert.equal(linkItems.length, 2);
		assert.equal(jsonAst.contents.children[0].children[1].value, 'Minimalistic');
		assert.match(jsonAst.readmeContent.tools, /Shields/);
	});

	it('throws on duplicate profiles regardless of case', () => {
		const md = [
			'## Categories',
			'### Code',
			'- [Alice](https://github.com/Alice)',
			'- [alice](https://github.com/alice)'
		].join('\n');

		assert.throws(() => parseReadmeMarkdown(md), /Duplicate profile/);
	});
});
