# vEdu Frontend (`frontend-web`)

Ứng dụng web quản trị & biên soạn đề thi **ExamOcr / vEdu**, xây dựng bằng **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**.

Mô hình triển khai: **Phương án A — GitHub Actions CI + Vercel Git Integration**.

---

## 1. Chạy môi trường Local

```bash
cp .env.example .env
npm ci
npm run dev
```

Mặc định `.env` trỏ về backend local `http://localhost:8080/api/v1`. File `.env`, `.env.local` và `.vercel` đã được thêm vào `.gitignore` để tránh commit nhầm cấu hình máy cá nhân.

Các lệnh kiểm tra trước khi push:

```bash
npm run typecheck
npm run build
```

---

## 2. Đẩy mã nguồn lên GitHub & bảo vệ nhánh `main`

1. Tạo repository mới trên GitHub (ví dụ `hunghust5100/vEdu-fe`).
2. Commit và push từ thư mục `frontend-web/`:

```bash
git status
git add .
git commit -m "chore: initial frontend-web and vercel ci setup"
git remote add origin git@github.com:hunghust5100/vEdu-fe.git
git push -u origin main
```

3. Vào **GitHub → Settings → Branches → Add branch protection rule** cho nhánh `main`:
   - Bật **Require status checks to pass before merging**.
   - Chọn check **`Typecheck & Build`** (job `ci` trong `.github/workflows/ci.yml`).
   - (Tùy chọn) Bật **Require a pull request before merging** nếu làm việc nhóm.

---

## 3. Kết nối & cấu hình trên Vercel

1. Vào **Vercel Dashboard → Add New Project → Import** repo `hunghust5100/vEdu-fe`.
2. Giữ nguyên thiết lập mặc định (đã được khai báo trong `vercel.json`):
   - **Framework Preset:** `Vite`
   - **Root Directory:** `.`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Vào **Settings → Environment Variables**, thêm biến:
   - **Key:** `VITE_API_BASE_URL`
   - **Type:** `Config` (biến `VITE_*` được Vite nhúng vào JS bundle lúc build)
   - **Production:** `https://vedu-api.20235100.site/api/v1`
   - **Preview:** `https://vedu-api.20235100.site/api/v1` *(hoặc URL API staging nếu có)*
   - **Development:** `http://localhost:8080/api/v1`
4. Lưu ý: mỗi khi đổi `VITE_API_BASE_URL`, cần **Redeploy** để Vite build lại bundle với URL mới.
5. (Tùy chọn) Gắn custom domain tại **Settings → Domains**.

---

## 4. Cấu hình đồng bộ phía Backend (VPS) & Object Storage

### Backend (`backend-service`)
`CorsConfig` đã hỗ trợ wildcard pattern qua `setAllowedOriginPatterns`. Trong file `/opt/backend-service/.env` trên VPS, cập nhật:

```env
CORS_ALLOWED_ORIGINS=https://<ten-mien-fe-production>,https://*.vercel.app
```

*(Thay `<ten-mien-fe-production>` bằng domain production thực tế trên Vercel, ví dụ `https://vedu-fe.vercel.app` hoặc custom domain `https://app.vedu.vn`.)*

Sau khi sửa `.env`, khởi động lại container `api` trên VPS để nạp cấu hình mới.

### S3 / MinIO (cho Presigned Upload từ trình duyệt)
Đảm bảo bucket S3/MinIO cho phép CORS từ origin production và `https://*.vercel.app` với:
- **Methods:** `GET`, `PUT`, `HEAD`
- **Allowed Headers:** `Content-Type`, `ETag` (hoặc `*`)
- **Expose Headers:** `ETag`

---

## 5. Checklist kiểm tra sau Deploy & Rollback

### Kiểm tra sau deploy
- [ ] Mở Pull Request thử → `Typecheck & Build` trên GitHub Actions pass và Vercel tự comment Preview URL.
- [ ] Truy cập trực tiếp và nhấn **F5 reload** ở `/login`, `/dashboard`, `/exams` → trả `HTTP 200` (không lỗi `404`).
- [ ] Đăng nhập trên URL live → không có lỗi **CORS** hay **Mixed Content** trong DevTools Network/Console.
- [ ] Thử upload tệp (Direct + Presigned) và kiểm tra render hình ảnh / công thức KaTeX.

### Rollback khi gặp sự cố
1. Mở **Vercel Dashboard → Deployments**.
2. Chọn bản deployment ổn định gần nhất.
3. Nhấn menu `⋯` → **Instant Rollback**.

*(Lưu ý: khi rollback trên Vercel, auto-assign domain cho các push mới có thể tạm dừng cho đến khi bạn promote bản mới nhất.)*
