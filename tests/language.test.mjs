import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tsImport } from 'tsx/esm/api';
import { server, stub } from './support.mjs';

const { savedLanguage, translations } = await tsImport('../src/lib/i18n.ts', import.meta.url);
const { fmtDate } = await tsImport('../src/lib/formatters.ts', import.meta.url);

test('English is the default even if browser settings cannot be read', t => {
	const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	t.after(() => {
		if (original) Object.defineProperty(globalThis, 'localStorage', original);
		else delete globalThis.localStorage;
	});
	for (const [stored, expected] of [
		[null, 'en'],
		['lt', 'lt'],
		['en', 'en'],
		['invalid', 'en'],
	]) {
		Object.defineProperty(globalThis, 'localStorage', {
			configurable: true,
			value: { getItem: key => (key === 'birdie-language' ? stored : null) },
		});
		assert.equal(savedLanguage(), expected);
	}
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		get() {
			throw new Error('Storage disabled');
		},
	});
	assert.equal(savedLanguage(), 'en');
});

test('labels, dates and plural forms follow the selected language', () => {
	function sample(language) {
		const { t, locale, counts } = translations[language];
		return [
			t('Sightings'),
			counts.results(1),
			counts.results(2),
			counts.results(11),
			counts.results(21),
			fmtDate(1768478400, locale),
		].join(' / ');
	}
	assert.match(
		sample('en'),
		/^Sightings \/ 1 result \/ 2 results \/ 11 results \/ 21 results .*Jan/
	);
	assert.match(
		sample('lt'),
		/^Stebėjimai \/ 1 rezultatas \/ 2 rezultatai \/ 11 rezultatų \/ 21 rezultatas .*2026/
	);
});

test('species descriptions are requested and cached independently by language', async t => {
	const prompts = [];
	const host = await stub(t, async (req, res) => {
		let data = '';
		for await (const chunk of req) data += chunk;
		const prompt = JSON.parse(data).messages[0].content;
		prompts.push(prompt);
		const habitat = prompt.includes('Lithuanian') ? 'Miškas' : 'Forest';
		res.end(JSON.stringify({ message: { content: JSON.stringify({ habitat }) } }));
	});
	const app = await server(t, { OLLAMA_HOST: host });
	async function info(query) {
		const res = await app.request('/api/species/Robin/info' + query);
		assert.equal(res.status, 200);
		return res.json();
	}
	assert.equal((await info('')).info.habitat, 'Forest');
	assert.match(prompts[0], /English/);
	assert.equal((await info('?lang=lt')).info.habitat, 'Miškas');
	assert.equal((await info('?lang=en')).cached, true);
	assert.equal((await info('?lang=lt')).cached, true);
	assert.equal((await info('?lang=unknown')).info.habitat, 'Forest');
	assert.equal(prompts.length, 2);
});
