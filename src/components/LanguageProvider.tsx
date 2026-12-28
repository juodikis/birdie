import { useEffect, useState, type ReactNode } from 'react';
import { LanguageContext, savedLanguage, preferenceKey } from '../lib/i18n';

export default function LanguageProvider({ children }: { children: ReactNode }) {
	const [language, changeLanguage] = useState(savedLanguage);
	useEffect(() => {
		document.documentElement.lang = language;
		try {
			localStorage.setItem(preferenceKey, language);
		} catch {
			/* Session-only when browser storage is disabled. */
		}
	}, [language]);
	return (
		<LanguageContext.Provider value={{ language, changeLanguage }}>
			{children}
		</LanguageContext.Provider>
	);
}
