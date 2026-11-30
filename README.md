# Lô Tô

Trò chơi lô tô (bingo) truyền thống Việt Nam, chạy trên trình duyệt, không cần build.

## Chạy game

Mở file `index.html` bằng trình duyệt. Không cần cài thêm gì.

## Chạy test

Cần Node.js 18 trở lên.

```powershell
npm test
```

## Luật chơi

- Vé có 3 hàng × 9 cột, 15 số, mỗi hàng 5 số, mỗi cột ít nhất 1 số.
- Máy quay số từ 1 đến 90, không lặp.
- **Lô:** đánh dấu đủ 5 số một hàng, bấm "Lô!". Mỗi hàng chỉ có một người ăn đầu tiên.
- **Kinh:** đánh dấu đủ 15 số, bấm "Kinh!". Người kinh đầu tiên thắng.
- Bạn chỉ đánh dấu được số đã được gọi. Hai máy chơi cùng và tự đánh dấu.

## Cấu trúc

```
index.html            giao diện
css/style.css         kiểu dáng
src/loto-logic.js     logic thuần: tạo vé, quay số, kiểm tra lô/kinh
src/main.js           UI trình duyệt, bot, điều khiển ván
tests/                test logic bằng node:test
AGENTS.md             quy tắc cho AI agent (luật lô tô, core safety, gate)
CLAUDE.md             trỏ tới AGENTS.md cho Claude Code
```
