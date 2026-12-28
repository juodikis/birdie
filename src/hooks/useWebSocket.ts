import { useState, useEffect, useRef } from 'react';
import type { WsStatus } from '../types';

export interface WsMessage {
	type: string;
	[key: string]: unknown;
}

export function useWebSocket(onMessage: (msg: WsMessage) => void) {
	const [status, setStatus] = useState<WsStatus>({
		connected: false,
		frigate: 'unknown',
		camera: '',
	});
	const onMsgRef = useRef(onMessage);
	// eslint-disable-next-line react-hooks/refs
	onMsgRef.current = onMessage;

	useEffect(() => {
		let ws: WebSocket | null = null;
		let dead = false;
		let timer: ReturnType<typeof setTimeout> | null = null;

		function connect() {
			if (dead) return;
			const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
			ws = new WebSocket(`${proto}//${location.host}/ws`);

			ws.onopen = () => setStatus(s => ({ ...s, connected: true }));

			ws.onclose = () => {
				setStatus(s => ({ ...s, connected: false }));
				if (!dead) timer = setTimeout(connect, 5000);
			};

			ws.onmessage = (e: MessageEvent<string>) => {
				try {
					const msg = JSON.parse(e.data) as WsMessage;
					if (msg.type === 'hello') {
						setStatus(s => ({
							...s,
							camera: (msg.camera as string) || '',
							frigate: msg.hasFrigate ? 'ok' : 'unknown',
						}));
					} else if (msg.type === 'status') {
						setStatus(s => ({
							...s,
							frigate: msg.frigate as 'ok' | 'error',
							error: msg.error as string | undefined,
						}));
					}
					onMsgRef.current(msg);
				} catch {
					// ignore parse errors
				}
			};
		}

		connect();

		return () => {
			dead = true;
			if (timer) clearTimeout(timer);
			ws?.close();
		};
	}, []); // intentional: connect once on mount

	return { status };
}
