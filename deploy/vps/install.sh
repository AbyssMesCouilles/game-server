#!/usr/bin/env bash
# =====================================================================================================
#  PROTOTYPE : installe un serveur de jeu sur une machine Ubuntu (ex. Oracle Cloud « Always Free », Zurich)
#
#  Une seule commande sur la machine (ou dans le « script cloud-init » à la création de la machine) :
#    curl -fsSL https://raw.githubusercontent.com/AbyssMesCouilles/game-server/main/deploy/vps/install.sh \
#      | sudo bash -s -- --duckdns NOM --token JETON --secret SAVE_SECRET --old srv-XXXXXXXX
#
#  --duckdns NOM    sous-domaine DuckDNS (NOM.duckdns.org) : le script y met l'adresse IP de la machine
#  --token JETON    jeton DuckDNS (affiché sur duckdns.org une fois connecté)
#  --domain NOM     ou bien un nom de domaine à toi, déjà dirigé vers la machine (remplace --duckdns/--token)
#  --secret TEXTE   SAVE_SECRET commun à TOUS les serveurs (le même que sur Render) : les comptes passent de l'un à l'autre
#  --old srv-...    identifiant du service Render (« Service ID ») : les sauvegardes déjà signées par Render restent valables
#  --id ch          identifiant de ce serveur (facultatif)
#
#  Installe Node.js 24 et le jeu dans /opt/prototype (service « prototype », relancé s'il s'arrête).
#  Caddy sert de frontal : HTTPS/WSS automatique avec un certificat Let's Encrypt. Le script ouvre les ports 80/443
#  et met le jeu à jour tout seul dès qu'un commit arrive sur main (il attend la fin des parties, 45 min au plus).
#  On peut le relancer sans risque : il garde les comptes et les réglages déjà en place.
#  Journal du jeu : journalctl -u prototype -f
# =====================================================================================================
set -euo pipefail
REPO="https://github.com/AbyssMesCouilles/game-server.git"
NODE_MAJOR=24
APP=/opt/prototype DATA=/var/lib/prototype ETC=/etc/prototype PORT=2567

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
as_app() { runuser -u prototype -- env HOME="$DATA" PATH=/usr/local/bin:/usr/bin:/bin sh -c "cd $APP && $*"; }

DUCK="" TOKEN="" DOMAIN="" SECRET="" OLD="" SID=""
while [ $# -gt 0 ]; do
  case "$1" in
    --duckdns) DUCK="${2:-}"; DUCK="${DUCK%.duckdns.org}"; shift 2 ;;
    --token)   TOKEN="${2:-}"; shift 2 ;;
    --domain)  DOMAIN="${2:-}"; shift 2 ;;
    --secret)  SECRET="${2:-}"; shift 2 ;;
    --old)     OLD="${2:-}"; shift 2 ;;
    --id)      SID="${2:-}"; shift 2 ;;
    *) die "Option inconnue : $1" ;;
  esac
done

[ "$(id -u)" = 0 ] || die "Lance le script avec sudo."
command -v apt-get >/dev/null || die "Ce script est prévu pour Ubuntu (ou Debian)."

# Relance : on reprend les réglages déjà en place pour tout ce qui n'est pas redonné
envget() { [ -f "$ETC/env" ] && sed -n "s/^$1=//p" "$ETC/env" | head -1 || true; }
if [ -f "$ETC/duckdns" ]; then
  [ -n "$DUCK" ]  || DUCK=$(sed -n 's/^DUCK=//p' "$ETC/duckdns")
  [ -n "$TOKEN" ] || TOKEN=$(sed -n 's/^TOKEN=//p' "$ETC/duckdns")
fi
[ -n "$SECRET" ] || SECRET=$(envget SAVE_SECRET)
[ -n "$OLD" ]    || OLD=$(envget SAVE_SECRETS)
[ -n "$SID" ]    || SID=$(envget SERVER_ID)
[ -n "$SID" ]    || SID=ch
DUCK=$(printf %s "$DUCK" | tr "A-Z" "a-z")
[ -n "$DOMAIN" ] || { [ -n "$DUCK" ] && DOMAIN="$DUCK.duckdns.org"; } || DOMAIN=$(sed -n '1s/ *{$//p' /etc/caddy/Caddyfile.prototype 2>/dev/null || true)

[ -n "$DOMAIN" ] || die "Il faut une adresse : --duckdns NOM --token JETON (gratuit sur duckdns.org) ou --domain ton.domaine"
[[ "$DOMAIN" =~ ^[A-Za-z0-9.-]{4,200}$ ]] || die "Nom de domaine invalide : $DOMAIN"
if [ -n "$DUCK" ]; then
  [[ "$DUCK" =~ ^[a-z0-9-]{1,63}$ ]] || die "Nom DuckDNS invalide (minuscules, chiffres et tirets) : $DUCK"
  [[ "$TOKEN" =~ ^[A-Za-z0-9-]{8,64}$ ]] || die "Jeton DuckDNS manquant ou invalide (--token)."
fi
[[ "$SID" =~ ^[A-Za-z0-9_-]{1,32}$ ]] || die "Identifiant de serveur invalide : $SID"
NEWSECRET=""
if [ -z "$SECRET" ]; then SECRET=$(od -An -tx1 -N24 /dev/urandom | tr -d ' \n'); NEWSECRET=1; fi
[[ "$SECRET" =~ ^[A-Za-z0-9._~+/=-]{16,200}$ ]] || die "SAVE_SECRET invalide (16 caractères au moins, sans espace ni guillemet)."
[ -z "$OLD" ] || [[ "$OLD" =~ ^[A-Za-z0-9._,-]{4,200}$ ]] || die "Identifiant Render invalide : $OLD"

export DEBIAN_FRONTEND=noninteractive
APT="apt-get -y -q -o DPkg::Lock::Timeout=900"

# ---------------------------------------------------------------------------------------------- DuckDNS
if [ -n "$DUCK" ]; then
  say "DuckDNS : $DOMAIN → adresse IP de cette machine"
  install -d -m 755 "$ETC"
  ( umask 077; printf 'DUCK=%s\nTOKEN=%s\n' "$DUCK" "$TOKEN" > "$ETC/duckdns" )
  cat > /usr/local/bin/prototype-duckdns <<'EOF'
#!/bin/sh
# Met à jour l'adresse IP du sous-domaine DuckDNS (l'IP vue par DuckDNS = celle de la machine)
DUCK=$(sed -n 's/^DUCK=//p' /etc/prototype/duckdns); TOKEN=$(sed -n 's/^TOKEN=//p' /etc/prototype/duckdns)
curl -4 -fsS --max-time 20 "https://www.duckdns.org/update?domains=$DUCK&token=$TOKEN&ip="
EOF
  chmod 700 /usr/local/bin/prototype-duckdns
  r=""; for i in 1 2 3 4 5; do r=$(/usr/local/bin/prototype-duckdns 2>/dev/null || true); [ "$r" = OK ] && break; sleep 5; done
  [ "$r" = OK ] || die "DuckDNS refuse la mise à jour (réponse : ${r:-aucune}). Vérifie le nom ($DUCK) et le jeton."
  cat > /etc/systemd/system/prototype-duckdns.service <<'EOF'
[Unit]
Description=PROTOTYPE : adresse IP DuckDNS
[Service]
Type=oneshot
ExecStart=/usr/local/bin/prototype-duckdns
EOF
  cat > /etc/systemd/system/prototype-duckdns.timer <<'EOF'
[Unit]
Description=PROTOTYPE : adresse IP DuckDNS (toutes les 30 min)
[Timer]
OnBootSec=1min
OnUnitActiveSec=30min
[Install]
WantedBy=timers.target
EOF
fi

# ---------------------------------------------------------------------------------------------- Mémoire (petites machines)
if [ "$(awk '/MemTotal/{print $2}' /proc/meminfo)" -lt 2000000 ] && [ ! -f /swapfile ] && ! swapon --show | grep -q .; then
  say "Petite machine : ajout de 2 Go de mémoire d'échange"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap -q /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ---------------------------------------------------------------------------------------------- Paquets
say "Paquets système"
$APT update
$APT install git curl ca-certificates xz-utils gnupg iptables

# ---------------------------------------------------------------------------------------------- Node.js
have=$( (/usr/local/bin/node -v 2>/dev/null || true) | sed -n 's/^v\([0-9]*\)\..*/\1/p')
if [ "$have" != "$NODE_MAJOR" ]; then
  say "Node.js $NODE_MAJOR"
  case "$(dpkg --print-architecture)" in amd64) NA=x64 ;; arm64) NA=arm64 ;; *) die "Processeur non pris en charge : $(dpkg --print-architecture)" ;; esac
  base="https://nodejs.org/dist/latest-v$NODE_MAJOR.x"
  tmp=$(mktemp -d)
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  file=$(grep -o "node-v[0-9.]*-linux-$NA\.tar\.xz" "$tmp/SHASUMS256.txt" | head -1)
  [ -n "$file" ] || die "Node.js introuvable pour $NA"
  curl -fsSL "$base/$file" -o "$tmp/$file"
  ( cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c --quiet - ) || die "Somme de contrôle de Node.js incorrecte"
  tar -xJf "$tmp/$file" -C /usr/local --strip-components=1 --no-same-owner
  rm -rf "$tmp"
fi
/usr/local/bin/node -v

# ---------------------------------------------------------------------------------------------- Le jeu
say "Le jeu (dépôt GitHub, branche main)"
id prototype >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin prototype
install -d -o prototype -g prototype -m 750 "$DATA"
install -d -o prototype -g prototype -m 755 "$APP"
if [ -d "$APP/.git" ]; then as_app "git fetch -q --depth 1 origin main && git reset -q --hard origin/main"
else find "$APP" -mindepth 1 -delete; as_app "git clone -q --depth 1 --branch main $REPO ."; fi
as_app "npm ci --omit=dev --no-audit --no-fund --loglevel=error"
sha256sum "$APP/package-lock.json" | cut -d" " -f1 > "$DATA/npm-lock"
as_app "git rev-parse HEAD" > "$DATA/deployed"

install -d -m 755 "$ETC"
( umask 027; cat > "$ETC/env" <<EOF
NODE_ENV=production
PORT=$PORT
SERVER_ID=$SID
SAVE_SECRET=$SECRET
SAVE_SECRETS=$OLD
ACCOUNTS_FILE=$DATA/accounts.json
EOF
)
chown root:prototype "$ETC/env"

cat > /etc/systemd/system/prototype.service <<EOF
[Unit]
Description=PROTOTYPE : serveur de jeu
After=network-online.target
Wants=network-online.target
[Service]
User=prototype
WorkingDirectory=$APP
EnvironmentFile=$ETC/env
ExecStart=/usr/local/bin/node src/index.js
Restart=always
RestartSec=3
TimeoutStopSec=20
LimitNOFILE=65535
[Install]
WantedBy=multi-user.target
EOF

# Mise à jour automatique : dès qu'un nouveau commit arrive sur main (attend que les parties en cours se terminent, 45 min au plus)
cat > /usr/local/bin/prototype-update <<EOF
#!/bin/bash
set -eu
APP=$APP DATA=$DATA
EOF
cat >> /usr/local/bin/prototype-update <<'EOF'
as_app() { runuser -u prototype -- env HOME="$DATA" PATH=/usr/local/bin:/usr/bin:/bin sh -c "cd $APP && $*"; }
as_app "git fetch -q --depth 1 origin main"
new=$(as_app "git rev-parse origin/main")
[ "$new" = "$(cat "$DATA/deployed" 2>/dev/null || true)" ] && exit 0
since="$DATA/update-pending"; [ -f "$since" ] || date +%s > "$since"
busy=$(curl -fs --max-time 3 http://127.0.0.1:2567/stats | grep -o '"inPlayground":[0-9]*' | cut -d: -f2 || true)
if [ "${busy:-0}" -gt 0 ] && [ $(( $(date +%s) - $(cat "$since") )) -lt 2700 ]; then echo "Mise à jour en attente ($busy joueur(s) en partie)"; exit 0; fi
as_app "git reset -q --hard origin/main"
lock=$(sha256sum "$APP/package-lock.json" | cut -d" " -f1)   # dépendances réinstallées seulement si elles ont changé
if [ "$lock" != "$(cat "$DATA/npm-lock" 2>/dev/null || true)" ]; then as_app "npm ci --omit=dev --no-audit --no-fund --loglevel=error"; echo "$lock" > "$DATA/npm-lock"; fi
as_app "node tools/precompresse.js" || true   # fichiers du jeu déjà compressés (sinon le serveur le fait au premier joueur)
echo "$new" > "$DATA/deployed"; rm -f "$since"
systemctl restart prototype
echo "Jeu mis à jour : $new"
EOF
chmod 755 /usr/local/bin/prototype-update
cat > /etc/systemd/system/prototype-update.service <<'EOF'
[Unit]
Description=PROTOTYPE : mise à jour automatique
[Service]
Type=oneshot
ExecStart=/usr/local/bin/prototype-update
EOF
cat > /etc/systemd/system/prototype-update.timer <<'EOF'
[Unit]
Description=PROTOTYPE : mise à jour automatique (toutes les 2 min)
[Timer]
OnBootSec=3min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable -q prototype prototype-update.timer
systemctl restart prototype
systemctl start prototype-update.timer
[ -z "$DUCK" ] || { systemctl enable -q prototype-duckdns.timer; systemctl start prototype-duckdns.timer; }

# ---------------------------------------------------------------------------------------------- Pare-feu (images Oracle : tout est fermé sauf SSH)
say "Pare-feu : ports 80 et 443"
for p in 80 443; do iptables -C INPUT -p tcp --dport "$p" -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport "$p" -j ACCEPT; done
if command -v netfilter-persistent >/dev/null; then netfilter-persistent save >/dev/null 2>&1 || true
else
  echo "iptables-persistent iptables-persistent/autosave_v4 boolean true" | debconf-set-selections
  echo "iptables-persistent iptables-persistent/autosave_v6 boolean true" | debconf-set-selections
  $APT install iptables-persistent >/dev/null
fi
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; fi

# ---------------------------------------------------------------------------------------------- Caddy (HTTPS / WSS)
if ! command -v caddy >/dev/null; then
  say "Caddy (certificat HTTPS automatique)"
  if curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg \
     && curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list; then
    chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
    $APT update
  fi
  $APT install caddy
fi
cat > /etc/caddy/Caddyfile.prototype <<EOF
$DOMAIN {
	reverse_proxy 127.0.0.1:$PORT
}
EOF
cp /etc/caddy/Caddyfile.prototype /etc/caddy/Caddyfile
systemctl enable -q caddy
systemctl restart caddy

# ---------------------------------------------------------------------------------------------- Vérification
say "Vérification"
for i in $(seq 1 30); do curl -fs --max-time 3 "http://127.0.0.1:$PORT/health" >/dev/null && break; sleep 2; done
curl -fs --max-time 3 "http://127.0.0.1:$PORT/health" >/dev/null || die "Le jeu ne démarre pas : journalctl -u prototype -n 50"
ok=""
for i in $(seq 1 36); do
  if curl -fs --max-time 5 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/health" 2>/dev/null | grep -q ok; then ok=1; break; fi
  sleep 5
done

{
  echo "=================================================================="
  if [ -n "$ok" ]; then
    echo "  ✅ Serveur prêt : wss://$DOMAIN"
    echo "     test dans un navigateur : https://$DOMAIN/health → ok"
  else
    echo "  ⏳ Le jeu tourne, mais le certificat HTTPS n'est pas encore là."
    echo "     Vérifie que les ports 80 et 443 sont ouverts dans Oracle"
    echo "     (réseau > liste de sécurité > règles entrantes). Caddy réessaie tout seul."
  fi
  echo
  echo "  SAVE_SECRET de ce serveur : $SECRET"
  [ -z "$NEWSECRET" ] || echo "  (généré) → mets EXACTEMENT la même valeur dans Render > Environment > SAVE_SECRET"
  [ -n "$OLD" ] || echo "  ⚠ --old non donné : les sauvegardes signées par Render avant ne seront pas reprises ici"
  echo "  Journal du jeu : journalctl -u prototype -f"
  echo "=================================================================="
} | tee /root/PROTOTYPE.txt
