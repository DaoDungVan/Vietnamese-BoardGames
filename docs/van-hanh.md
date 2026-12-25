# Vận hành trên VPS

Hướng dẫn dựng lại toàn bộ từ một VPS Ubuntu 24.04 trắng. Sơ đồ tổng thể ở [README](../README.md#kiến-trúc).

Thay `loto.daodungvan.io.vn`, `grafana.daodungvan.io.vn` bằng tên miền của bạn (cả trong `deploy.yml` và `monitoring/`). Mật khẩu, token và khóa SSH chỉ đặt trên VPS hoặc GitHub Secrets, không ghi vào repo.

## 1. DNS và phần mềm

Tạo hai bản ghi `A` (`loto`, `grafana`) trỏ về IP của VPS.

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs postgresql nginx certbot python3-certbot-nginx git
curl -fsSL https://get.docker.com | sh
```

## 2. Cơ sở dữ liệu

```bash
sudo -u postgres createuser loto --pwprompt
sudo -u postgres createdb loto --owner loto
```

Postgres mặc định chỉ nghe `127.0.0.1`. App tự tạo bảng ở lần dùng đầu.

## 3. Người dùng chạy app và biến môi trường

```bash
useradd --system --no-create-home loto
mkdir -p /var/www/loto
install -m 600 /dev/null /etc/loto.env
nano /etc/loto.env
```

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=3100
DATABASE_URL=postgresql://loto:MAT_KHAU@127.0.0.1:5432/loto
GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
DRAW_INTERVAL_MS=10000
METRICS=on
```

Thêm `https://<tên miền>` vào **Authorized JavaScript origins** trong Google Cloud Console, nếu không đăng nhập Google báo `origin_mismatch`.

## 4. systemd, Nginx và HTTPS

Chép repo lên VPS (ví dụ `git clone` vào `/root/loto-repo`), rồi:

```bash
cd /root/loto-repo
cp deploy/loto.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable loto

cp monitoring/nginx/loto.conf    /etc/nginx/sites-available/loto
cp monitoring/nginx/metrics.conf /etc/nginx/sites-available/loto-metrics
cp monitoring/nginx/grafana.conf /etc/nginx/sites-available/grafana
for f in loto loto-metrics grafana; do ln -s /etc/nginx/sites-available/$f /etc/nginx/sites-enabled/$f; done
nginx -t && systemctl reload nginx

certbot --nginx --redirect -d loto.daodungvan.io.vn
certbot --nginx --redirect -d grafana.daodungvan.io.vn
```

Certbot tự gia hạn bằng `certbot.timer`. Kiểm tra: `certbot renew --dry-run`.

## 5. CI/CD

Tạo một cặp khóa SSH riêng cho deploy, thêm khóa công khai vào `/root/.ssh/authorized_keys`, rồi khai báo GitHub Secrets (**Settings → Secrets and variables → Actions**):

| Secret | Nội dung |
| --- | --- |
| `VPS_HOST`, `VPS_PORT`, `VPS_USER` | địa chỉ, cổng SSH, người dùng |
| `VPS_SSH_KEY` | khóa riêng dùng để deploy |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | bot nhận tin deploy |

| Workflow | Chạy khi | Việc làm |
| --- | --- | --- |
| `ci.yml` | push nhánh khác `main`, pull request | build, unit test, e2e test |
| `deploy.yml` | push vào `main` | build, test, chép lên VPS, khởi động lại, kiểm tra, báo Telegram |

Lần đầu: vào tab **Actions**, chọn lần chạy **Deploy VPS** gần nhất rồi **Re-run all jobs**.

Build chạy trên máy của GitHub, VPS chỉ cài gói chạy thật. Test hỏng thì dừng trước bước chép nên web giữ bản cũ. Bản mới không trả lời `/api/health` thì [scripts/deploy-remote.sh](../scripts/deploy-remote.sh) tự quay về bản trước.

## 6. Giám sát và cảnh báo

Làm theo [monitoring/README.md](../monitoring/README.md).

## 7. Tường lửa

Đổi `22` thành cổng SSH của bạn. **Mở cổng SSH trước khi bật**, nếu không sẽ mất đường vào VPS.

```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow from 172.16.0.0/12 to any port 9101 proto tcp   # Prometheus trong Docker đọc /metrics
ufw enable
```

Từ ngoài chỉ vào được SSH, 80 và 443. App (3100), Postgres (5432), Grafana (3001), Prometheus (9090) và Alertmanager (9093) chỉ nghe `127.0.0.1`.

## Lệnh hay dùng

```bash
systemctl status loto
journalctl -u loto -n 50
systemctl restart loto
curl -s http://127.0.0.1:3100/api/health
cd /opt/monitoring && docker compose ps
```

Phòng chơi nằm trong bộ nhớ nên deploy hoặc restart là mất phòng đang mở; tài khoản và câu rao số nằm trong Postgres nên còn nguyên.
