# Deployment

AgroMaster on one always-on EC2 instance with an Elastic IP, behind
Cloudflare, at **https://agromaster.tech**.

The database lives on Neon, off the instance, so the server holds only the
application: it can be rebuilt from scratch with one script and lose nothing.

---

## Cost

Singapore (ap-southeast-1), running around the clock:

| | per month |
|---|---|
| t3.micro, 730 h | ~$9.60 |
| 30 GB gp3 EBS | ~$2.90 |
| Elastic IP (public IPv4) | ~$3.65 |
| Weekly EBS snapshots, 4 kept | ~$0.40 |
| Cloudflare, Neon, ghcr.io, CloudWatch alarms, AWS Budgets | $0 |
| **Total** | **~$16.60** |

Plus the domain itself. A t4g.micro (ARM) and a 1-year Savings Plan bring it
to about $12. Check **Billing → Free tier** for credits your account still
has. An AWS Budgets alert at $20/month emails before anything surprising.

---

## First-time setup

### 1. Launch the instance

Region **ap-southeast-1 (Singapore)** — the same region as the Neon database,
which keeps query round-trips in single digits of milliseconds.

| | |
|---|---|
| AMI | Ubuntu Server 24.04 LTS |
| Type | t3.micro |
| Storage | 30 GB gp3 |
| Key pair | create, download the `.pem`, keep it — it cannot be re-downloaded |

Inbound rules: **SSH 22 from My IP**, **HTTP 80** and **HTTPS 443** from
anywhere. Port 22 open to the world is brute-forced within hours.

Then **EC2 → Elastic IPs → Allocate**, and associate it with the instance.
The address never changes after that, through stops, starts and reboots.

### 2. DNS on Cloudflare

Add the domain to Cloudflare (free plan) and switch the registrar's
nameservers to the two Cloudflare assigns. Create:

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `@` | the Elastic IP | DNS only (grey) for now |
| A | `www` | the Elastic IP | DNS only (grey) for now |

The proxy stays off until the certificate is issued in the next step.

### 3. Run the bootstrap

```bash
ssh -i agromaster-key.pem ubuntu@<elastic-ip>
git clone https://github.com/minidu10/cultivation-help-app.git
cd cultivation-help-app
bash deploy/bootstrap.sh
```

It installs Docker, asks for the domain and your credentials, writes `.env`,
checks that the domain points at this instance, issues the TLS certificate
for the domain and `www`, pulls the images CI published and installs the boot
service. Two to three minutes. Re-running it is safe.

### 4. Turn on Cloudflare

For both records, switch the proxy on (orange cloud). Under **SSL/TLS**, set
the mode to **Full (strict)**.

Leave **Always Use HTTPS** off. nginx already redirects HTTP to HTTPS, except
for `/.well-known/acme-challenge/`, which certificate renewal needs to reach
over plain HTTP.

Behind the proxy every request comes from a Cloudflare address. nginx
restores the visitor's real address from `CF-Connecting-IP`, trusted only from
[Cloudflare's ranges](https://www.cloudflare.com/ips/)
(`frontend-web/cloudflare-realip.conf`), so the backend's per-IP rate limit
still works.

### 5. Google sign-in

Add `https://agromaster.tech` and `https://www.agromaster.tech` to
**Authorised JavaScript origins** on your OAuth client, alongside the
localhost entry. Without them the button fails in production.

### 6. GitHub secret for deploys

Set `EC2_HOST` to the **Elastic IP**, not the domain: the domain resolves to
Cloudflare, which does not carry SSH.

### What actually gets installed

Only three things, because **nothing is compiled here**:

| | |
|---|---|
| Docker + compose plugin | runs the containers |
| certbot | issues and renews the TLS certificate |
| ca-certificates, curl, gnupg | needed to add Docker's apt repository |

No Java, no Maven, no Node, no JDK. GitHub Actions builds the images and
publishes them to ghcr.io; this machine only pulls. You can confirm it
afterwards — `which java mvn node` finds nothing.

---

## Keeping it running

Set up once in AWS, all free or close to it:

| | |
|---|---|
| CloudWatch alarm `agromaster-auto-recover` | moves the instance to healthy hardware if the AWS host fails |
| CloudWatch alarm `agromaster-auto-reboot` | reboots if the OS stops answering status checks for 3 minutes |
| Data Lifecycle Manager policy | snapshots the disk every Saturday, keeps the last 4 |
| AWS Budgets `agromaster-monthly` | emails at 80% and 100% of $20/month |

Certificates renew on their own: certbot's systemd timer checks twice a day
and renews through nginx's webroot, then reloads nginx. The boot service also
runs a renewal on every start, which covers an instance that was off for
months.

After a reboot everything comes back by itself within about 90 seconds: the
containers start from the images already on disk (pulling newer ones if CI
published any), and the certificate is checked.

---

## The old DuckDNS address

Mobile builds made before the move have `https://agromaster.duckdns.org/api`
baked in. To keep them working, `.env` on the server sets
`LEGACY_DOMAIN=agromaster.duckdns.org`. nginx then also answers that name,
with its own certificate: `/api` is served as usual and everything else
redirects to `https://agromaster.tech`. If the variable is blank or the
certificate is missing, nginx simply leaves that name out.

The DuckDNS record already points at the Elastic IP and needs no further
updates. Once no one runs the old APK any more, remove `LEGACY_DOMAIN` and
delete the certificate with `sudo certbot delete --cert-name agromaster.duckdns.org`.

---

## When something is wrong

SSH in, then:

```bash
sudo journalctl -u agromaster -n 50      # what the boot sequence did
docker compose ps                        # all three should be (healthy)
docker compose logs backend --tail 50
```

| Symptom | Cause |
|---|---|
| Cloudflare error 521/522 | nginx not running or ports closed — `docker compose ps`, check the security group |
| Cloudflare error 526 | Origin certificate invalid or expired — `sudo certbot renew --webroot -w /var/www/certbot`, then reload nginx |
| Certificate warning with the proxy off | Same as 526 |
| Backend unhealthy | Usually Neon credentials — `docker compose logs backend \| grep -i password` |
| Google button missing | `GOOGLE_CLIENT_ID` empty in `.env` |
| Everyone rate-limited together | Cloudflare published new IP ranges — update `cloudflare-realip.conf` |

Give it a minute before concluding something is broken: the backend takes
roughly 30 seconds to become healthy, and its healthcheck allows for that.

---

## Updating the deployed app

Merging to `main` deploys: CI builds the images, then SSHes in and runs
`git pull`, `docker compose pull` and `docker compose up -d`. To do the same
by hand:

```bash
cd ~/cultivation-help-app
git pull
docker compose pull
docker compose up -d
```

Every image is also tagged with its commit, so rolling back is
`IMAGE_TAG=<sha> docker compose up -d`.
