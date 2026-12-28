#!/bin/sh
set -eu
umask 077
# The temporary password file lives in a private tmpfs. Hash it before starting the broker.
case "${BIRDNET_MQTT_USER:-}" in ''|*[!A-Za-z0-9_-]*) echo 'Invalid MQTT username' >&2; exit 1 ;; esac
case "${BIRDNET_MQTT_PASS:-}" in ''|*[!A-Za-z0-9_-]*) echo 'Invalid MQTT password format' >&2; exit 1 ;; esac
[ "${#BIRDNET_MQTT_PASS}" -ge 24 ] || { echo 'Set at least 24 MQTT password characters' >&2; exit 1; }
file=/run/mqtt/passwd
printf '%s:%s\n' "$BIRDNET_MQTT_USER" "$BIRDNET_MQTT_PASS" >"$file"
mosquitto_passwd -U "$file"
unset BIRDNET_MQTT_USER BIRDNET_MQTT_PASS
exec mosquitto -c /mosquitto/config/mosquitto.conf
