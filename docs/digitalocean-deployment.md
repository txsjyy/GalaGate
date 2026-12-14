# DigitalOcean Deployment

This guide deploys GalaGate on a DigitalOcean Droplet with Nginx, PM2, Node.js 20, pnpm, and PostgreSQL.

## Recommended Droplet

Start with an Ubuntu LTS Droplet in a US region close to the audience.

- Demo or portfolio: 1 vCPU / 1 GB RAM
- Real event usage: 1 vCPU / 2 GB RAM or higher

Keep the app, database, and Nginx on one Droplet for the first production version. Move PostgreSQL to DigitalOcean Managed Databases later if real event data becomes important.

## Server Packages

Install Node.js 20, pnpm, PM2, Docker, and Nginx.

```bash
sudo apt update
sudo apt install -y git nginx docker.io docker-compose-plugin
sudo systemctl enable --now docker nginx

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
corepack enable
corepack prepare pnpm@10.24.0 --activate
sudo npm install -g pm2
```

## App Setup

Clone the repository and install dependencies.

```bash
git clone https://github.com/txsjyy/GalaGate.git
cd GalaGate
pnpm install --frozen-lockfile
```

Create the production environment file.

```bash
cp .env.production.example .env
nano .env
```

Generate a strong Auth.js secret.

```bash
openssl rand -base64 32
```

Required production variables:

```txt
DATABASE_URL
NEXTAUTH_URL
NEXTAUTH_SECRET
DEV_AUTH_EMAIL
DEV_AUTH_PASSWORD
```

`OPENAI_API_KEY` is optional unless AI Event Recap Report generation is enabled.

## PostgreSQL

For the first version, run PostgreSQL with Docker Compose.

```bash
docker compose up -d postgres
```

If you use the included `docker-compose.yml`, set `DATABASE_URL` to match the exposed database port and credentials.

## Build And Run

Build the Next.js app and Prisma client.

```bash
pnpm deploy:build
```

Start with PM2.

```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

Run the `sudo ...` command printed by `pm2 startup`.

Useful operations:

```bash
pm2 status
pm2 logs galagate
pm2 restart galagate
```

`deploy:start` runs `prisma migrate deploy` before starting the app. Use a fresh production database or a database whose Prisma migrations are already aligned.

## Nginx

Create an Nginx site.

```bash
sudo nano /etc/nginx/sites-available/galagate
```

Use this config and replace the domain.

```nginx
server {
    listen 80;
    server_name galagate.example.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

Enable the site.

```bash
sudo ln -s /etc/nginx/sites-available/galagate /etc/nginx/sites-enabled/galagate
sudo nginx -t
sudo systemctl reload nginx
```

## HTTPS

After DNS points to the Droplet, install a TLS certificate.

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d galagate.example.com
```

Update `.env` after HTTPS is ready.

```txt
NEXTAUTH_URL="https://galagate.example.com"
```

Then restart the app.

```bash
pm2 restart galagate
```

## Firewall

Allow SSH, HTTP, and HTTPS. Do not expose PostgreSQL publicly.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## Backups

Create a simple database backup before real events and after each event.

```bash
docker compose exec postgres pg_dump -U galagate galagate > galagate-backup-$(date +%F).sql
```

For real event usage, add automated off-server backups or move PostgreSQL to DigitalOcean Managed Databases.
