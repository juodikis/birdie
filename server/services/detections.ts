import type { Detection, FrigateEvent, BirdnetMessage, BirdnetDetection } from '../types';
function speciesLabel(ev: FrigateEvent) {
	const sl = ev.sub_label;
	if (Array.isArray(sl) && sl[0]) {
		const name = String(sl[0]);
		if (name.toLowerCase() !== 'bird' && name.toLowerCase() !== 'unknown') return name;
	}
	if (typeof sl === 'string' && sl.toLowerCase() !== 'bird' && sl.toLowerCase() !== 'unknown') {
		return sl;
	}
	return 'Bird';
}

export function rowFromEvent(ev: FrigateEvent): Detection {
	return {
		id: ev.id,
		species: speciesLabel(ev),
		camera: ev.camera || '',
		start_time: Math.floor(ev.start_time || 0),
		end_time: ev.end_time ? Math.floor(ev.end_time) : null,
		score: ev.top_score || ev.score || 0,
		has_snapshot: !!ev.has_snapshot,
		has_clip: !!ev.has_clip,
		source: 'video',
	};
}

export function rowFromBirdNetDetection(msg: BirdnetMessage): Detection {
	// BirdNET-Go MQTT payload uses PascalCase fields: Date, Time, CommonName, ScientificName, Confidence, ClipName, BirdImage
	let ts;
	if (msg.Date && msg.Time) {
		ts = parseBirdNetTime(msg.Date, msg.Time);
	} else {
		ts = Math.floor(Date.now() / 1000);
	}
	const slug = (msg.ScientificName || msg.CommonName || 'unknown')
		.replace(/[^a-z0-9]/gi, '_')
		.toLowerCase();
	return {
		id: `birdnet_${ts}_${slug}`,
		species: msg.CommonName || 'Bird',
		camera: 'audio',
		start_time: ts,
		end_time: ts + 15, // BirdNET-Go analyses 15 s audio segments
		score: msg.Confidence || 0,
		has_snapshot: false,
		has_clip: !!(msg.ClipName || msg.detectionId),
		source: 'audio',
		scientific_name: msg.ScientificName || null,
		clip_name: msg.ClipName || null,
		bird_image_url: msg.BirdImage?.URL || null,
		birdnet_id: msg.detectionId || null,
	};
}

function parseBirdNetTime(dateStr: string, timeStr: string) {
	// BirdNET-Go reports local time (match the timezone of the dashboard).
	// ISO date-time strings without a timezone suffix are parsed as local time
	// by the JS engine, so the TZ env var on this process makes it correct.
	return Math.floor(new Date(`${dateStr}T${timeStr}`).getTime() / 1000);
}

export function rowFromBirdNetApi(det: BirdnetDetection): Detection {
	// BirdNET-Go HTTP API (/api/v2/detections) returns camelCase fields
	let ts;
	if (typeof det.timestamp === 'number') {
		// Unix epoch in seconds — use directly, no Date() conversion needed
		ts = det.timestamp;
	} else if (typeof det.timestamp === 'string' && det.timestamp) {
		// ISO string — may or may not have timezone; Date() handles both
		ts = Math.floor(new Date(det.timestamp).getTime() / 1000);
	} else if (det.date && det.time) {
		ts = parseBirdNetTime(det.date, det.time);
	} else {
		ts = Math.floor(Date.now() / 1000);
	}
	let endTs = ts + 15;
	if (det.endTime) {
		// endTime may be a full ISO string ("2026-04-30T12:26:41+03:00") or just a time string
		const end = Math.floor(new Date(det.endTime).getTime() / 1000);
		if (end > ts) endTs = end;
	}
	const slug = (det.scientificName || det.commonName || 'unknown')
		.replace(/[^a-z0-9]/gi, '_')
		.toLowerCase();
	return {
		id: `birdnet_${ts}_${slug}`,
		species: det.commonName || 'Bird',
		camera: 'audio',
		start_time: ts,
		end_time: endTs,
		score: det.confidence || 0,
		has_snapshot: false,
		has_clip: !!(det.clipName || det.id),
		source: 'audio',
		scientific_name: det.scientificName || null,
		clip_name: det.clipName || null,
		bird_image_url: det.birdImageUrl || null,
		birdnet_id: det.id || null,
	};
}
