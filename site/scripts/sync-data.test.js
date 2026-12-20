import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseReadmeMarkdown, fetchProfileStarsGraphQL } from './sync-data.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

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

	it('parses root README.md without duplicate profiles', () => {
		const readme = readFileSync(resolve(__dirname, '..', '..', 'README.md'), 'utf8');
		const { profilesList } = parseReadmeMarkdown(readme);
		assert.ok(profilesList.length > 0);
	});
});

describe('fetchProfileStarsGraphQL', () => {
	it('extracts scalar stargazerCount from GraphQL response', async () => {
		const mockFetch = async () => ({
			ok: true,
			status: 200,
			json: async () => ({
				data: {
					user_0: { stargazerCount: 42 },
					user_1: { stargazerCount: 7 }
				}
			})
		});

		const result = await fetchProfileStarsGraphQL(['alice', 'bob'], {
			token: 'test-token',
			fetchImpl: mockFetch
		});
		assert.deepEqual(result, { alice: 42, bob: 7 });
	});

	it('falls back to REST API when GraphQL returns HTTP error', async () => {
		const mockFetch = async (url) => {
			if (url.includes('/graphql')) {
				return { ok: false, status: 403, text: async () => 'Forbidden' };
			}
			if (url.includes('/repos/alice/alice')) {
				return { ok: true, status: 200, json: async () => ({ stargazers_count: 19 }) };
			}
			return { ok: false, status: 404, json: async () => ({}) };
		};

		const result = await fetchProfileStarsGraphQL(['alice', 'bob'], {
			token: 'test-token',
			fetchImpl: mockFetch,
			existingStars: { bob: 5 }
		});
		assert.deepEqual(result, { alice: 19, bob: 5 });
	});

	it('keeps valid entries on partial NOT_FOUND errors and preserves cached stars', async () => {
		const mockFetch = async () => ({
			ok: true,
			status: 200,
			json: async () => ({
				data: {
					user_0: { stargazerCount: 100 },
					user_1: null
				},
				errors: [{ type: 'NOT_FOUND', message: 'Could not resolve repository' }]
			})
		});

		const result = await fetchProfileStarsGraphQL(['alice', 'missing'], {
			token: 'test-token',
			fetchImpl: mockFetch,
			existingStars: { missing: 12 }
		});
		assert.deepEqual(result, { alice: 100, missing: 12 });
	});
});
