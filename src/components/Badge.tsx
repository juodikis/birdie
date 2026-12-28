import { useI18n } from '../lib/i18n';
import { TbMicrophoneFilled, TbVideo } from 'react-icons/tb';

interface Props {
	type: 'video' | 'audio';
}

export default function Badge({ type }: Props) {
	const { t } = useI18n();
	return (
		<span
			className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${type === 'audio' ? 'text-info bg-info/10' : 'text-caution bg-caution/10'}`}
		>
			{type === 'audio' && (
				<>
					<TbMicrophoneFilled /> {t('Audio')}
				</>
			)}
			{type === 'video' && (
				<>
					<TbVideo /> {t('Video')}
				</>
			)}
		</span>
	);
}
