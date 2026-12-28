import { useI18n } from '../lib/i18n';
import { useEffect, useState, useRef } from 'react';
import { api } from '../lib/api';

interface Props {
	id?: string;
	ids?: string[];
	onDeleted: () => void;
	onCancel: () => void;
}

export default function DeleteModal({ id, ids, onDeleted, onCancel }: Props) {
	const { t, counts } = useI18n();
	const [password, setPassword] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<'Incorrect password.' | 'Couldn’t delete the sighting.' | ''>(
		''
	);
	const inputRef = useRef<HTMLInputElement>(null);

	const isBulk = !!ids && ids.length > 1;
	const count = ids ? ids.length : 1;

	useEffect(() => {
		inputRef.current?.focus();
		const h = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onCancel();
		};
		window.addEventListener('keydown', h);
		return () => window.removeEventListener('keydown', h);
	}, [onCancel]);

	async function handleDelete() {
		if (!password) return;
		setLoading(true);
		setError('');
		try {
			if (isBulk && ids) {
				await api.deleteMultiple(ids, password);
			} else {
				await api.deleteSighting(id!, password);
			}
			onDeleted();
		} catch (err) {
			setError(
				err instanceof Error && err.message.startsWith('401')
					? 'Incorrect password.'
					: 'Couldn’t delete the sighting.'
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<div
			className="fixed inset-0 z-1100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
			onClick={onCancel}
		>
			<div
				className="bg-panel rounded-xl shadow-xl w-full max-w-sm p-5 flex flex-col gap-4"
				onClick={e => e.stopPropagation()}
			>
				<div className="flex items-center justify-between">
					<span className="font-semibold text-fg">
						{isBulk ? counts.deleteTitle(count) : t('Delete sighting')}
					</span>
					<button
						onClick={onCancel}
						className="w-6 h-6 flex items-center justify-center rounded-full text-fg-muted hover:text-fg transition-colors cursor-pointer border-none bg-transparent text-base"
					>
						✕
					</button>
				</div>
				<p className="text-sm text-fg-muted">
					{isBulk ? counts.deleteWarning(count) : t('Enter your password to confirm deletion.')}
				</p>
				<input
					ref={inputRef}
					type="password"
					value={password}
					onChange={e => setPassword(e.target.value)}
					onKeyDown={e => e.key === 'Enter' && handleDelete()}
					placeholder={t('Password…')}
					className="w-full bg-panel-2 border border-rim-2 rounded-lg px-3 py-2 text-sm text-fg outline-none focus:border-alert transition-colors"
				/>
				{error && <p className="text-xs text-alert">{t(error)}</p>}
				<div className="flex gap-2">
					<button
						onClick={handleDelete}
						disabled={loading || !password}
						className="flex-1 bg-alert text-white rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer border-none disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
					>
						{loading ? t('Deleting…') : `${t('Delete')}${isBulk ? ` (${count})` : ''}`}
					</button>
					<button
						onClick={onCancel}
						className="px-4 py-2 text-sm text-fg-mid bg-panel-2 border border-rim rounded-lg cursor-pointer hover:bg-panel-3 transition-colors"
					>
						{t('Cancel')}
					</button>
				</div>
			</div>
		</div>
	);
}
