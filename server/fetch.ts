import fetch, { type RequestInit } from 'node-fetch';
export default function request(url: string, options: RequestInit = {}) {
	return fetch(url, { timeout: 15000, ...options, redirect: 'error' });
}
