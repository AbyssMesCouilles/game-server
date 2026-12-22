# Serveur de jeu sur une machine à soi (ex. Oracle Cloud « Always Free », Zurich)

`install.sh` transforme une machine Ubuntu neuve en serveur PROTOTYPE :

- Node.js 24 et le jeu dans `/opt/prototype`, lancés par le service `prototype` (relancé s'il s'arrête) ;
- Caddy en frontal : HTTPS / WSS automatique avec un certificat Let's Encrypt ;
- ports 80 et 443 ouverts dans le pare-feu de la machine ;
- mise à jour automatique dès qu'un commit arrive sur `main` (attend la fin des parties en cours, 45 min au plus) ;
- comptes gardés dans `/var/lib/prototype/accounts.json`.

## Installation

À coller dans « Script cloud-init » à la création de la machine (ou à lancer en SSH, avec `sudo`) :

```bash
#!/bin/bash
curl -fsSL https://raw.githubusercontent.com/AbyssMesCouilles/game-server/main/deploy/vps/install.sh -o /root/install.sh
bash /root/install.sh --duckdns NOM --token JETON_DUCKDNS --secret SAVE_SECRET --old srv-XXXXXXXX
```

| Option | Rôle |
|---|---|
| `--duckdns NOM` + `--token JETON` | adresse gratuite `NOM.duckdns.org`, mise à jour automatiquement avec l'IP de la machine |
| `--domain nom.exemple.ch` | ou un nom de domaine à toi déjà dirigé vers la machine |
| `--secret …` | **le même `SAVE_SECRET` que sur Render** : les comptes passent d'un serveur à l'autre |
| `--old srv-…` | identifiant du service Render : les sauvegardes déjà signées par Render restent valables |

À ouvrir aussi chez Oracle : règles entrantes TCP **80** et **443** depuis `0.0.0.0/0` (liste de sécurité du sous-réseau).

Pour finir, ajouter le serveur à `shared/servers.json` (ou à la variable `GAME_SERVERS` de Render) : il apparaît alors
dans Paramètres > Serveur avec son ping.

## Commandes utiles (en SSH)

```bash
cat /root/PROTOTYPE.txt                # résumé de l'installation
journalctl -u prototype -f             # journal du jeu
journalctl -u prototype-update -n 20   # mises à jour automatiques
sudo systemctl restart prototype       # redémarrer le jeu
sudo bash /root/install.sh             # réinstaller / réparer (garde les réglages)
```
