#!/bin/sh
# Seitendienst als Benutzer nginx ohne Rechte, startet bei einem Absturz neu.
# Ausgaben landen in den Container-Logs (Coolify: Logs).
# Speicher gedeckelt: gemessen braucht der Dienst auch bei zehn Seiten mit je 2 MB höchstens rund 460 MB (23.12.2026).
(
  while true; do
    su -s /bin/sh nginx -c 'cd /srv && exec node --max-old-space-size=512 server.mjs' || echo "Seitendienst beendet mit Code $?"
    sleep 2
  done
) &
exec nginx -g 'daemon off;'
