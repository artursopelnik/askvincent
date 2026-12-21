#!/bin/sh
# Seitendienst als Benutzer nginx ohne Rechte, startet bei einem Absturz neu.
# Ausgaben landen in den Container-Logs (Coolify: Logs).
(
  while true; do
    su -s /bin/sh nginx -c 'cd /srv && exec node server.mjs' || echo "Seitendienst beendet mit Code $?"
    sleep 2
  done
) &
exec nginx -g 'daemon off;'
