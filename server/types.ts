export interface Detection {
	id: string;
	species: string;
	camera: string;
	start_time: number;
	end_time: number | null;
	score: number;
	has_snapshot: boolean;
	has_clip: boolean;
	temp?: number | null;
	humidity?: number | null;
	source: 'audio' | 'video';
	scientific_name?: string | null;
	clip_name?: string | null;
	bird_image_url?: string | null;
	birdnet_id?: number | null;
}
export interface FrigateEvent {
	id: string;
	sub_label?: string | [string, number] | null;
	camera?: string;
	start_time: number;
	end_time?: number;
	top_score?: number;
	score?: number;
	has_clip?: boolean;
	has_snapshot?: boolean;
}
export interface BirdnetMessage {
	Date?: string;
	Time?: string;
	ScientificName?: string;
	CommonName?: string;
	Confidence?: number;
	ClipName?: string;
	BirdImage?: { URL?: string };
	detectionId?: number;
}
export interface BirdnetDetection {
	id?: number;
	date?: string;
	time?: string;
	timestamp?: string | number;
	endTime?: string;
	scientificName?: string;
	commonName: string;
	confidence: number;
	clipName?: string;
	birdImageUrl?: string;
}
