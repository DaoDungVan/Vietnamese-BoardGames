# Lô Tô

Trò chơi lô tô (bingo) truyền thống Việt Nam, nhiều người chơi cùng lúc theo thời gian thực. Viết bằng NestJS + Socket.IO, giao diện trình duyệt.

## Chạy game

Cần Node.js 20 trở lên.

```powershell
npm install
npm run start:dev
```

Mở `http://localhost:3000` trên máy chủ. Các máy khác trong cùng mạng mở địa chỉ IP của máy chủ, ví dụ `http://192.168.1.10:3000`.

## Cách chơi

1. Người chủ phòng nhập tên, bấm **Tạo phòng mới**, và nhận mã PIN 6 số.
2. Bạn bè nhập tên và mã PIN để vào phòng. Không cần đăng nhập.
3. Chủ phòng bấm **Bắt đầu**. Số được quay tự động cho cả phòng.
4. Khi số trên vé được gọi, bấm vào ô để đánh dấu.
5. **Lô!** khi đủ 5 số một hàng đã được gọi và đánh dấu. Mỗi hàng chỉ có một người ăn đầu tiên.
6. **Kinh!** khi đủ 15 số. Người kinh đầu tiên thắng và ván kết thúc.

## Luật

- Vé có 3 hàng × 9 cột, 15 số, mỗi hàng 5 số, mỗi cột ít nhất 1 số.
- Số quay từ 1 đến 90, không lặp.
- Chỉ đánh dấu được số đã được gọi.

## Kiểm tra

```powershell
npm test
npm run test:e2e
npm run build
```

Hoặc chạy cả ba bằng `npm run verify`.

## Lưu ý

- Ván chơi lưu trong bộ nhớ: khởi động lại server thì các phòng đang mở bị mất.
- Thời gian giữa hai lần quay là 3 giây. Đổi bằng biến môi trường `DRAW_INTERVAL_MS`.

## Cấu trúc

```
src/
  main.ts                    khởi động app, Socket.IO, phục vụ public/
  app.module.ts
  game/
    loto.logic.ts            luật lô tô thuần: vé, máy quay, lô/kinh
    room.service.ts          phòng, người chơi, timer quay số
    game.gateway.ts          sự kiện Socket.IO
    game.module.ts
    dto/                     DTO validate payload
public/                      giao diện trình duyệt
test/                        e2e realtime
AGENTS.md                    quy tắc cho AI agent (luật, core safety, gate)
CLAUDE.md                    trỏ tới AGENTS.md cho Claude Code
```
