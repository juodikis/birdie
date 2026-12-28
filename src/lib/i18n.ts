import { createContext, useContext } from 'react';
import { lithuanian, type Message } from './messages';

export type Language = 'en' | 'lt';
export const preferenceKey = 'birdie-language';

export function savedLanguage(): Language {
	try {
		return localStorage.getItem(preferenceKey) === 'lt' ? 'lt' : 'en';
	} catch {
		return 'en';
	}
}

export const LanguageContext = createContext<{
	language: Language;
	changeLanguage: (language: Language) => void;
}>({ language: 'en', changeLanguage: () => {} });

function makeTranslations(language: Language) {
	const lt = language === 'lt';
	const locale = lt ? 'lt-LT' : 'en-GB';
	const plurals = new Intl.PluralRules(locale);
	function plural(n: number, one: string, few: string, other: string) {
		const form = plurals.select(n);
		return form === 'one' ? one : form === 'few' ? few : other;
	}
	const species = (n: number) => (lt ? plural(n, 'rūšis', 'rūšys', 'rūšių') : 'species');
	const sightings = (n: number) =>
		lt ? plural(n, 'stebėjimą', 'stebėjimus', 'stebėjimų') : n === 1 ? 'sighting' : 'sightings';
	const number = (n: number) => n.toLocaleString(locale);
	return {
		locale,
		t: (message: Message) => (lt ? lithuanian[message] : message),
		counts: {
			results: (n: number) =>
				number(n) +
				' ' +
				(lt ? plural(n, 'rezultatas', 'rezultatai', 'rezultatų') : n === 1 ? 'result' : 'results'),
			records: (n: number) =>
				number(n) +
				' ' +
				(lt ? plural(n, 'įrašas', 'įrašai', 'įrašų') : n === 1 ? 'record' : 'records'),
			species: (n: number) => number(n) + ' ' + species(n),
			days: (n: number) => number(n) + ' ' + (lt ? 'd.' : n === 1 ? 'day' : 'days'),
			visits: (n: number) =>
				number(n) +
				' ' +
				(lt
					? plural(n, 'vizitas šiandien', 'vizitai šiandien', 'vizitų šiandien')
					: n === 1
						? 'visit today'
						: 'visits today'),
			detected: (n: number) =>
				lt ? `Aptikta ${number(n)} ${species(n)}` : `${number(n)} species detected`,
			garden: (n: number) =>
				lt
					? `iš maždaug ${number(n)} dažnų sodo paukščių rūšių`
					: `of about ${number(n)} common garden bird species`,
			audioOnly: (n: number) =>
				lt
					? `„BirdNET“ aptiktų, bet kamera neužfiksuotų rūšių skaičius – ${number(n)}`
					: `${number(n)} species heard by BirdNET but unseen on camera`,
			deleteTitle: (n: number) => `${lt ? 'Ištrinti' : 'Delete'} ${number(n)} ${sightings(n)}`,
			deleteWarning: (n: number) =>
				lt
					? `Įveskite slaptažodį, kad negrįžtamai ištrintumėte ${number(n)} ${sightings(n)}.`
					: `Enter your password to permanently delete ${number(n)} ${sightings(n)}.`,
		},
	};
}
export const translations = { en: makeTranslations('en'), lt: makeTranslations('lt') };
export function useI18n() {
	const context = useContext(LanguageContext);
	return { ...context, ...translations[context.language] };
}
