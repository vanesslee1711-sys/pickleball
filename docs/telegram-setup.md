# Đưa Pickleball thư giãn vào Telegram

Làm một lần, khoảng 10 phút. Sau đó mỗi khi có bản mới, game tự cập nhật, link trong nhóm giữ nguyên.

## 1. Đăng game lên web (GitHub Pages)

1. Kho code trên GitHub cần ở chế độ **Public** (GitHub Pages miễn phí chỉ chạy với kho công khai).
2. Vào kho → **Settings** → **Pages** → phần **Build and deployment**, mục **Source** chọn **GitHub Actions**.
3. Mỗi lần code được đưa lên nhánh `main`, game tự kiểm tra và đăng. Xem tiến độ ở thẻ **Actions**.
4. Địa chỉ game có dạng `https://<tên-tài-khoản>.github.io/<tên-kho>/`. Mở thử trên điện thoại để chắc chắn chơi được.

## 2. Tạo bot

1. Trong Telegram, mở chat với **@BotFather**.
2. Gõ `/newbot`, đặt tên hiển thị (ví dụ: Pickleball thư giãn) rồi tên người dùng kết thúc bằng `bot` (ví dụ: `pickleball_thugian_bot`).
3. BotFather gửi lại một mã token. **Giữ kín mã này**, không dán vào nhóm hay gửi cho ai.

## 3. Gắn game vào bot (Mini App)

1. Vẫn ở @BotFather, gõ `/newapp`, chọn bot vừa tạo.
2. Điền tiêu đề, mô tả ngắn, gửi một ảnh 640×360 (có thể chụp màn hình game).
3. Khi được hỏi địa chỉ (URL), dán địa chỉ GitHub Pages ở bước 1.
4. Đặt tên ngắn cho game, ví dụ `pickleball`.
5. BotFather trả về link dạng `https://t.me/<tên_bot>/pickleball`.

Tuỳ chọn: `/mybots` → chọn bot → **Bot Settings** → **Menu Button** → dán cùng địa chỉ, để trong chat với bot có nút **Chơi**.

## 4. Chia sẻ vào nhóm

Dán link `https://t.me/<tên_bot>/pickleball` vào nhóm. Ai bấm vào sẽ mở game ngay trong Telegram.

Nếu các bước trên BotFather khác với hướng dẫn (Telegram thỉnh thoảng đổi menu), xem hướng dẫn chính thức: https://core.telegram.org/bots/webapps
