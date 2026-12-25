# Giám sát Mỹ Phong Quán

```
node-exporter (CPU, RAM, ổ đĩa) ─┐
app /metrics qua Nginx :9101 ────┼─> Prometheus ─> Grafana (https://grafana.daodungvan.io.vn)
                                 │        └─────> Alertmanager ─> Telegram
```

## Cài trên VPS

1. Chép thư mục này vào `/opt/monitoring`, tạo `.env` từ `env.example`.
2. Ghi token bot vào `alertmanager/telegram_token`, rồi `chown 65534:65534` và `chmod 400`.
3. Sửa `chat_id` trong `alertmanager/alertmanager.yml`.
4. Chép `nginx/*.conf` vào `/etc/nginx/sites-available/`, liên kết sang `sites-enabled/`, `nginx -t`, reload, chạy certbot.
5. Đặt `METRICS=on` trong `/etc/loto.env`, `systemctl restart loto`.
6. `docker compose up -d`.

## Khi có cảnh báo (runbook)

| Cảnh báo | Điều kiện | Việc cần làm |
| --- | --- | --- |
| LotoDown | app không trả lời 1 phút | `systemctl status loto`, `journalctl -u loto -n 50`, `systemctl restart loto` |
| NodeExporterDown | mất số liệu máy chủ 1 phút | `docker compose ps`, `docker compose up -d` |
| HighCPU | CPU > 80% suốt 5 phút | `top -o %CPU` |
| HighRAM | RAM > 85% suốt 5 phút | `free -m`, `ps aux --sort=-rss \| head` |
| DiskAlmostFull | ổ đĩa > 85% suốt 10 phút | `df -h`, `docker system df` |

## Diễn tập sự cố

```bash
systemctl stop loto    # chờ khoảng 1,5 phút: Telegram nhận FIRING LotoDown
systemctl start loto   # chờ khoảng 1 phút: nhận RESOLVED
```
