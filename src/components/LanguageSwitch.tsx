import { useI18n } from '../lib/i18n';

export default function LanguageSwitch() {
	const { language, changeLanguage } = useI18n();
	const label = language === 'en' ? 'Switch to Lithuanian' : 'Perjungti į anglų kalbą';
	return (
		<button
			type="button"
			className="shrink-0 rounded-lg border border-current/25 px-2.5 py-2 text-xs font-semibold cursor-pointer hover:bg-current/10"
			onClick={() => changeLanguage(language === 'en' ? 'lt' : 'en')}
			aria-label={label}
			title={label}
		>
			{language === 'en' ? 'LT' : 'EN'}
		</button>
	);
}
