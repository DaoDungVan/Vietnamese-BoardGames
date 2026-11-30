# Lô Tô

**Lô Tô Mỹ Phong 美風** — trò chơi lô tô truyền thống Việt Nam, nhiều người chơi cùng lúc theo thời gian thực. Cả giao diện và server nằm trong một dự án NestJS (TypeScript), dùng Socket.IO và GSAP.

## Chạy game

Cần Node.js 20.11 trở lên và pnpm.

```powershell
pnpm install
pnpm start:dev
```

Mở `http://localhost:3000`. Để mời người khác trong cùng mạng, mở game bằng địa chỉ IP của máy chủ (ví dụ `http://192.168.1.10:3000`) rồi mới gửi link mời.

## Cách chơi

1. Chủ phòng nhập tên, bấm **Tạo phòng mới**, nhận mã PIN 6 số và link mời.
2. Bạn bè vào bằng một trong hai cách, không cần đăng nhập:
   - nhập tên và **mã PIN** ở trang chủ;
   - mở **link mời** và chỉ cần nhập tên.
3. Chủ phòng bấm **Bắt đầu**. Hệ thống tự quay số cho cả phòng, 5 giây một số, ngẫu nhiên và không trùng. Máy đọc to từng số.
4. Mỗi người có **2 tờ dò**. Tự bấm vào số được gọi để đặt cờ; bấm nhầm thì bấm lần nữa để bỏ. Hệ thống không đánh hộ; lỡ số vẫn đánh bù được khi ván còn chạy.
5. **Kinh!** khi một hàng ngang bất kỳ đủ 5 số. Người kinh đầu tiên thắng, máy đọc tên người đó và ván kết thúc. Kinh sai thì ván vẫn tiếp tục.

Không giới hạn số người chơi, ai vào cũng được phát tờ.

Phòng không được lưu lại: ván kết thúc hoặc mọi người rời đi thì mã và link hết hiệu lực.

## Tờ dò

- Mỗi tờ 3 khối × 3 hàng × 9 cột, mỗi hàng 5 số, tổng 45 số. Hai tờ gộp đủ 90 số.
- Số xếp ngẫu nhiên; màu mỗi tờ ngẫu nhiên, có thể trùng.

## Kiểm tra

```powershell
pnpm verify
```

```powershell
pnpm audit
```

## Lưu ý

- Mất kết nối (tải lại trang, điện thoại tạm đóng trình duyệt) được tính là rời phòng. Vào lại sẽ nhận tờ dò mới. Nếu người rời là người cuối cùng thì phòng bị xóa.
- Giọng đọc dùng giọng tiếng Việt cài sẵn trên máy của từng người. Máy chưa có giọng tiếng Việt thì game hiện thông báo. Có nút tắt giọng đọc.
- Thời gian giữa hai lần quay là 5 giây. Đổi bằng biến môi trường `DRAW_INTERVAL_MS`.

## Cấu trúc

```
src/
  main.ts, app.setup.ts      khởi động, Socket.IO, view engine, file tĩnh
  pages/                     render trang "/" và "/join/:code"
  game/                      luật lô tô, phòng, gateway Socket.IO, DTO
  shared/protocol.ts         kiểu dùng chung server và trình duyệt
views/                       giao diện do Nest render, logo 美風
client/                      TypeScript chạy trên trình duyệt + hiệu ứng GSAP
public/css/                  kiểu dáng
public/js/                   sinh tự động khi build
test/                        e2e realtime
AGENTS.md                    quy tắc cho AI agent
```
