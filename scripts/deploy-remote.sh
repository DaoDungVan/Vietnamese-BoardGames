#!/usr/bin/env bash
# Chạy trên VPS: đưa bản build ở /tmp/loto.tgz vào /var/www/loto.
# Cài gói xong ở thư mục riêng mới đổi chỗ, nên lỗi giữa chừng không đụng bản đang chạy.
# Bản mới không trả lời health check thì quay về bản cũ và báo lỗi.
set -euo pipefail

APP=/var/www/loto
HEALTH=http://127.0.0.1:3100/api/health

healthy() {
  for _ in $(seq 1 15); do
    curl -fs "$HEALTH" >/dev/null && return 0
    sleep 2
  done
  return 1
}

rm -rf "$APP.new"
mkdir -p "$APP.new"
tar xzf /tmp/loto.tgz -C "$APP.new"
rm /tmp/loto.tgz

cd "$APP.new"
npx -y pnpm@10 --config.manage-package-manager-versions=false install --prod --frozen-lockfile
chmod -R a+rX "$APP.new"
cd /

rm -rf "$APP.prev"
mv "$APP" "$APP.prev"
mv "$APP.new" "$APP"
systemctl restart loto

if healthy; then
  echo "Deploy OK"
  exit 0
fi

echo "Bản mới không trả lời, quay về bản cũ" >&2
rm -rf "$APP.failed"
mv "$APP" "$APP.failed"
mv "$APP.prev" "$APP"
systemctl restart loto
healthy || echo "Bản cũ cũng không trả lời, cần kiểm tra tay" >&2
exit 1
