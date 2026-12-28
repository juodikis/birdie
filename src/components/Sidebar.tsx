import { useI18n } from '../lib/i18n';
import LanguageSwitch from './LanguageSwitch';
import type { Page } from '../types';
import BirdIcon from './BirdIcon.tsx';
import { CgChart, CgEye, CgLivePhoto } from 'react-icons/cg';
declare const __APP_VERSION__: string;

interface Props {
	page: Page;
	setPage: (p: Page) => void;
	dark: boolean;
	setDark: (d: boolean | ((prev: boolean) => boolean)) => void;
	_wsConnected?: boolean;
	_camera?: string;
	mobile?: boolean;
}

export default function Sidebar({
	page,
	setPage,
	dark,
	setDark,
	_wsConnected,
	_camera,
	mobile,
}: Props) {
	const { t } = useI18n();
	const NAV: { id: Page; label: string; icon: React.ReactNode }[] = [
		{
			id: 'feed',
			label: t('Live'),
			icon: <CgLivePhoto className="w-4 h-4" />,
		},
		{
			id: 'timeline',
			label: t('Sightings'),
			icon: <CgEye className="w-4 h-4" />,
		},
		{
			id: 'statistics',
			label: t('Statistics'),
			icon: <CgChart className="w-4 h-4" />,
		},
	];
	return (
		<aside
			className={`
      ${mobile ? 'flex w-full' : 'hidden md:flex w-64'}
      flex-col shrink-0 bg-nav border-r border-nav-rim h-full
    `}
		>
			{/* Logo */}
			<div className="px-4 pt-5 pb-4 border-b border-nav-rim">
				<div className="flex items-center justify-between gap-3 text-nav-fg">
					<button
						type="button"
						onClick={() => setPage('feed')}
						className="flex items-center gap-2 cursor-pointer"
					>
						<div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center shrink-0">
							<BirdIcon />
						</div>
						<span className="font-display text-xl font-semibold text-white/80 tracking-tight">
							Birdie
						</span>
					</button>
					<LanguageSwitch />
				</div>
				<div className="text-xs text-nav-fg mt-2 tracking-widest uppercase">
					{t('Birdwatching')}
				</div>
			</div>

			{/* Nav */}
			<nav className="flex-1 px-2 py-3">
				{NAV.map(n => (
					<button
						key={n.id}
						onClick={() => setPage(n.id)}
						className={`
              w-full flex items-center gap-3 px-3 py-2 rounded-lg mb-1 transition-colors duration-100 text-left border-none cursor-pointer
              ${
								page === n.id
									? 'bg-nav-active text-white font-medium'
									: 'bg-transparent text-nav-fg hover:bg-white/10 font-normal'
							}
            `}
					>
						<span className="opacity-75">{n.icon}</span>
						{n.label}
					</button>
				))}
			</nav>

			{/* Footer */}
			<div className="px-4 py-3 border-t border-nav-rim flex gap-4 items-center">
				<button
					onClick={() => setDark(d => !d)}
					className="flex items-center gap-2 w-full bg-white/5 border border-nav-rim rounded-lg px-3 py-2 cursor-pointer text-nav-fg text-xs hover:bg-white/[0.08] transition-colors"
				>
					<span>{dark ? '☀' : '☾'}</span>
					{dark ? t('Light mode') : t('Dark mode')}
				</button>
				<div className="text-nav-fg text-xs shrink-0">v {__APP_VERSION__}</div>
			</div>
		</aside>
	);
}
