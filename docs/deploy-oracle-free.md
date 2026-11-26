# Free deployment on Oracle Cloud (proof of concept)

Runs the normal Docker setup (README → Deploying) on an Oracle Cloud "Always Free" server, with
a free DuckDNS subdomain and a free Let's Encrypt certificate. Total cost: nothing.

Free-tier terms change; check Oracle's current Always Free page. Fine for a proof of concept;
for real hospital use, move to supported or government-approved hosting (same Docker setup).

## 1. Create the Oracle account

1. Sign up at oracle.com/cloud/free. A card is asked for identity checks only.
2. **Home region:** pick an Indian region (Mumbai or Hyderabad) if offered. Free servers can
   only be created in the home region, and it can't be changed later.

## 2. Create the server

Console → Compute → Instances → **Create instance**:

- **Image:** Canonical Ubuntu 24.04.
- **Shape:** Ampere → `VM.Standard.A1.Flex`, 2 OCPUs and 12 GB memory (within the free limit).
- **Networking:** keep the default new network and **assign a public IPv4 address**.
- **SSH keys:** download the generated private key (or paste your own public key).

"Out of host capacity" means no free servers right now: try another availability domain or
try again later.

Note the server's **public IP address** from the instance page.

## 3. Open ports 80 and 443

Oracle blocks web traffic in two places; open both.

**Network (console):** instance page → subnet → Security → default security list → **Add
ingress rules**: source `0.0.0.0/0`, protocol TCP, destination port `80`. Add a second rule for
port `443`.

**Server firewall:** connect and run:

```bash
ssh -i <private-key-file> ubuntu@<public-ip>
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

Don't open port 5432; the database stays private.

## 4. Free domain name

1. Sign in at duckdns.org and create a subdomain, e.g. `ramgarh-infodesk.duckdns.org`.
2. Set its IP to the server's public IP.

## 5. Install Docker and start the app

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git certbot
sudo usermod -aG docker ubuntu && exit     # log out so the group applies, then ssh in again

git clone https://github.com/ayush0310/infoDesk.git infodesk && cd infodesk
cp .env.example .env
nano .env
```

In `.env` set:

- `POSTGRES_PASSWORD`: a long random password (`openssl rand -hex 24`), and the same password in
  `DATABASE_URL`.
- `JWT_SECRET`: `openssl rand -hex 32`.
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: the first admin login.
- `DOMAIN`: your DuckDNS name.

Then build and start (the first build takes a few minutes):

```bash
docker compose up -d --build
docker compose logs -f api      # wait for "API listening", then Ctrl-C
```

Check `http://<your-domain>` and `http://<your-domain>/admin`.

## 6. HTTPS

Needed before printing QR codes, because QR codes contain the URL.

```bash
DOMAIN=<your-domain>
sudo certbot certonly --webroot -w ./infra/certbot/www -d "$DOMAIN" --email <your-email> --agree-tos
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d
sudo certbot renew --dry-run    # renewal is automatic; reload nginx after renewals:
# sudo certbot renew --deploy-hook "cd $(pwd) && docker compose exec nginx nginx -s reload"
```

## Updating

```bash
cd ~/infodesk && git pull
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

## Good to know

- Oracle may reclaim free servers that stay idle for a long time. Back up the database
  (README → Backups and restore) before relying on it.
- The server uses ARM processors. The Docker images build for ARM automatically.
