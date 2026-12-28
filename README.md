# Birdie

Birdie brings Frigate video and BirdNET-Go audio detections into a self-hosted birdwatching dashboard. Explore sightings, play recordings and compare species over time. The interface opens in English. Use **LT** in the sidebar or mobile header for Lithuanian and **EN** to switch back. The admin page has the same control. Birdie remembers your choice in this browser.

The language setting changes labels, date and number formats, and the language requested for new Ollama descriptions. Descriptions are cached separately by language. Bird names from your detection services stay as recorded.

## Start with Docker Compose

1. Copy `.env.example` to `.env` and restrict access with `chmod 600 .env`.
2. For video, set `FRIGATE_HOST` to the HTTP(S) base URL reachable from the container and `FRIGATE_CAMERA` to one camera name. Set `FRIGATE_TOKEN` separately if required. Leave the host empty to explore the empty dashboard.
3. Run `docker compose config --quiet` and `docker compose up -d --build --wait`.
4. Open [Birdie](http://127.0.0.1:3000). Check `docker compose ps` if it is unavailable.

The default project starts only Birdie. Its data volume persists across restarts. The image runs as UID 1000 and the Compose root filesystem is read-only. For an existing installation, [back up and check volume ownership](docs/operations.md) before upgrading.

## Add audio

For an existing BirdNET-Go installation, provide `BIRDNET_HOST` for HTTP polling, sound and spectrograms. MQTT is optional. Configure a separate broker using the `BIRDNET_MQTT_*` settings.

For the bundled services, fill in these settings before first startup.

| Setting                                       | Value                                                                                                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BIRDNET_HOST`                                | `http://birdnet-go:8080`                                                                                                                                                   |
| `BIRDNET_MQTT_HOST`                           | `mqtt://mosquitto:1883`                                                                                                                                                    |
| `BIRDNET_MQTT_TOPIC`                          | `birdnet`                                                                                                                                                                  |
| `BIRDNET_MQTT_USER`, `BIRDNET_MQTT_PASS`      | Choose a username and a random password of at least 24 characters. Use letters, digits, underscores or hyphens. Generate the password locally with `openssl rand -hex 32`. |
| `BIRDNET_RTSP_URL`                            | Single-quote the stream URL in the environment file. Percent-encode reserved characters in credentials.                                                                    |
| `BIRDNET_LATITUDE`, `BIRDNET_LONGITUDE`, `TZ` | Station coordinates and time zone, shared with the dashboard for consistent timestamps                                                                                     |

Run `docker compose --profile audio up -d --build`. Check [BirdNET-Go](http://127.0.0.1:8080) locally. The internal MQTT broker requires authentication and has no published port. Its password file is hashed in memory at startup. The generated BirdNET-Go configuration contains credentials and is preserved on subsequent starts. See [operations](docs/operations.md) for credential changes and backups.

## Access and privacy

- Host ports bind to loopback. Without `VIEWER_PASS`, anyone who can reach Birdie, including containers on its network, can view recordings. Keep network membership private. For remote use, provide HTTPS and authentication at a trusted reverse proxy. Preserve the Host and Origin headers and support WebSocket upgrades at `/ws`.
- Set `VIEWER_PASS` to a unique random value of at least 16 characters for HTTP Basic authentication with username `birdie`. This covers the dashboard, media, API and WebSocket. The public `/health` route reports readiness only. BirdNET-Go has its own access controls.
- Leave `ADMIN_PASS` empty to disable management and manual sync. Use a separate random password to enable these operations. The administrator API and `POST /api/frigate/sync` require `x-admin-pass`. Event deletion also accepts the existing JSON password field.
- Rate limits apply per connecting IP. Reverse proxy clients share a budget. Keep the proxy on a trusted network and apply per-client limits there. Use encrypted connections to external services where available.
- Keep environment files, generated configuration, recordings, backups, logs and databases private. Container administrators can inspect environment variables. Avoid sharing expanded Compose output.
- Optional services include Home Assistant weather sensors, Ollama species descriptions and Wikimedia images. The browser also loads Google Fonts.

## Development

Use Node.js 22.14+ on the 22 line or Node.js 24. Install with `npm ci`. Start Express and Vite with `npm run dev` using the default API port 3000. Use `npm run build` then `npm start` for production. Local Node defaults to loopback. The server validates endpoints, camera name, port and confidence (0–100) on startup.

Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm test`. Tests use temporary directories, local service doubles and generated credentials. CI also checks tracked files for secrets and runs a disposable Docker project.

The TypeScript backend separates HTTP routes, data storage and integrations under `server/`. The React client uses Vite and Tailwind. Birdie keeps SQLite data in memory via sql.js and writes it to a temporary file before replacing the database. Run one writer per data volume.
