# Birdie operations

## Portainer and upgrades

Use a separate Compose project and new volumes for a trial deployment. Pin a reviewed commit. Keep the existing deployment and its credentials separate. The default profile starts only Birdie. Set `COMPOSE_PROFILES=audio` or pass `--profile audio` for the optional services.

1. For a Docker Standalone endpoint, provide the repository as build context. The Docker host must resolve the relative configuration mounts. A pasted Compose file alone cannot build the image or mount the scripts.
2. Enter only the required environment variables privately in the stack settings. Check the published addresses and volume names. Keep port 1883 unpublished. If the endpoint lacks build, profile or relative path support, check out the reviewed commit on the Docker host and run Compose there. Portainer can inspect the resulting containers.
3. Back up the stopped project before using any existing volumes. New Birdie volumes inherit UID and GID 1000. If an old volume is root-owned, confirm the volume name and change ownership of the **Birdie dashboard volume only** while stopped. Leave BirdNET-Go volumes alone.
4. Check the dashboard health, open a recording and confirm new detections. Check the audio dashboard separately. A healthy Birdie process does not guarantee that upstream services are reachable.

For a broker credential change, stop the audio stack and update both the private environment and the MQTT section of the persisted BirdNET-Go config. Existing installations with anonymous MQTT must configure that account too. Stream and coordinate edits also need to be applied to existing configurations. Recreate containers to apply the updated environment. Keep the original data volumes.

## Backup

Run these commands from the Compose checkout on the Docker host using the same project name as the running stack. Stop services first so the SQLite files and clips agree. Keep the backup outside the checkout on an encrypted device. The audio archives include credentials and potentially large recordings.

```sh
set -eu
umask 077
backup="$(mktemp -d "$HOME/birdie-backup.XXXXXXXX")"
docker compose --profile audio stop
archive_service() {
  service="$1"
  directory="$2"
  id="$(docker compose --profile audio ps -aq "$service")"
  test -n "$id" || return 1
  docker run --rm --volumes-from "$id:ro" alpine:3.22 tar -C "$directory" -czf - . > "$backup/$service.tar.gz"
  tar -tzf "$backup/$service.tar.gz" >/dev/null
}
archive_service birdie /app/data
if test -n "$(docker compose --profile audio ps -aq birdnet-go)"; then
  archive_service birdnet-go /root/BirdNET-Go
fi
(cd "$backup" && sha256sum ./*.tar.gz > SHA256SUMS)
docker compose --profile audio start
printf '%s\n' "$backup"
```

Store the environment settings, project name and deployed commit in a separate private location. The broker has no persistent state. If a backup step fails, check disk space and restart the original stopped services before retrying.

## Restore drill

Use a fresh checkout of the matching commit on a separate host with free loopback ports. Restore the private environment first. Set `backup` to the absolute archive directory. Choose an unused Compose project name. Skip the audio commands when restoring only the dashboard. The commands refuse to extract into a non-empty directory, except for an empty clips mount.

```sh
set -eu
(cd "${backup:?}" && sha256sum -c SHA256SUMS)
export COMPOSE_PROJECT_NAME=birdie-restore
if test -f "$backup/birdnet-go.tar.gz"; then export COMPOSE_PROFILES=audio; fi
docker compose build birdie
docker compose create
restore_service() {
  service="$1"
  directory="$2"
  id="$(docker compose ps -aq "$service")"
  test -n "$id"
  docker run --rm -i --volumes-from "$id" alpine:3.22 sh -ec '
    cd "$1"
    test -z "$(find . -mindepth 1 ! -path ./clips -print -quit)"
    tar -xzf -
    if [ "$1" = /app/data ]; then chown -R 1000:1000 .; fi
  ' sh "$directory" < "$backup/$service.tar.gz"
}
restore_service birdie /app/data
if test -f "$backup/birdnet-go.tar.gz"; then restore_service birdnet-go /root/BirdNET-Go; fi
docker compose up -d
docker compose ps
curl --fail http://127.0.0.1:3000/health
```

Verify historical sightings, excluded species and a sample recording. Restart the test stack and verify persistence again. Retain the original volumes and backup until validation is complete. For rollback, stop the trial stack and start the previous project with its original configuration and volumes. Avoid running two consumers with the same MQTT client ID against a live broker.
