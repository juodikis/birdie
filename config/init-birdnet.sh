#!/bin/sh
set -eu
umask 077
dir=${BIRDNET_DIR:-/root/BirdNET-Go}
config="$dir/config.yaml"
mkdir -p "$dir"
if [ ! -f "$config" ]; then
    # Keep stream credentials out of the command line and shell source.
    tmp=$(mktemp "$dir/.init.XXXXXX")
    trap 'rm -f "$tmp"' EXIT
    session=$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 43)
    [ "${#session}" -eq 43 ] || exit 1
    export session
    awk '
        BEGIN {
            url = ENVIRON["BIRDNET_RTSP_URL"]
            user = ENVIRON["BIRDNET_MQTT_USER"]
            pass = ENVIRON["BIRDNET_MQTT_PASS"]
            if (user !~ /^[A-Za-z0-9_-]+$/ || pass !~ /^[A-Za-z0-9_-]+$/ || length(pass) < 24) exit 1
            lat = ENVIRON["BIRDNET_LATITUDE"]
            lon = ENVIRON["BIRDNET_LONGITUDE"]
            if (url !~ /^rtsps?:\/\/.+/ || url ~ /[[:space:][:cntrl:]]/) exit 1
            if (lat !~ /^-?[0-9]+([.][0-9]+)?$/ || lat+0 < -90 || lat+0 > 90) exit 1
            if (lon !~ /^-?[0-9]+([.][0-9]+)?$/ || lon+0 < -180 || lon+0 > 180) exit 1
            gsub(/\047/, "\047\047", url)
        }
        /url: BIRDNET_RTSP_URL_PLACEHOLDER/ {
            print "              url: \047" url "\047"
            next
        }
        {
            sub(/BIRDNET_MQTT_USER_PLACEHOLDER/, "\047" user "\047")
            sub(/BIRDNET_MQTT_PASS_PLACEHOLDER/, "\047" pass "\047")
            sub(/BIRDNET_LATITUDE_PLACEHOLDER/, lat)
            sub(/BIRDNET_LONGITUDE_PLACEHOLDER/, lon)
            sub(/BIRDNET_SESSION_SECRET_PLACEHOLDER/, "\047" ENVIRON["session"] "\047")
            print
        }
    ' "${BIRDNET_TEMPLATE:-/tmp/birdnet.yaml.tmpl}" > "$tmp" || {
        echo 'Check BIRDNET_RTSP_URL, station coordinates and MQTT settings.' >&2
        exit 1
    }
    mv "$tmp" "$config"
    unset session
fi
unset BIRDNET_MQTT_USER BIRDNET_MQTT_PASS BIRDNET_RTSP_URL BIRDNET_LATITUDE BIRDNET_LONGITUDE
exec birdnet-go realtime -c "$config"
