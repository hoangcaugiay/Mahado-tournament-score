# Mahado Tournament Score

Hệ thống quản lý giải đấu và bảng xếp hạng điểm **Yu-Gi-Oh!** theo từng giải và từng mùa giải (Season).

## Kiến trúc thư mục

```text
Mahado-tournament-score/
├── backend/    # Strapi v5 (TypeScript), SQLite (dev) / PostgreSQL (prod)
├── frontend/   # Nuxt 3 + Vue 3 + TypeScript + Pinia + Tailwind CSS + Lucide
└── README.md
```

## Yêu cầu môi trường

- **Node.js**: **v22 LTS – v26** (khớp Strapi v5.68.0).
- **npm**: v10+ (hoặc pnpm/yarn).
- **Python / Build Tools** (nếu máy cần compile native addon `better-sqlite3`).

## 1. Cài đặt & chạy Backend (`/backend`)

```bash
cd backend
cp .env.example .env
npm install
npm run develop
```

Trên Windows PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run develop
```

> **Lưu ý:** Trong môi trường dev (`NODE_ENV !== 'production'`), Strapi sẽ tự động:
> - Cấu hình quyền **Public** (CHỈ `find`, `findOne`, `GET /api/leaderboard`, `GET /api/players/:id/history`).
> - Tạo custom role **`tournament_admin`** có toàn quyền quản lý mùa giải, giải đấu, người chơi, điểm số, upload avatar và `import-challonge`.
> - Tắt tự đăng ký tài khoản public (`allow_register: false`) để bảo vệ quyền Admin.
> - Seed dữ liệu mẫu (1 mùa giải **Season 1 - 2027**, 2 giải đấu, 8 người chơi, điểm nhiều round) nếu cơ sở dữ liệu chưa có mùa giải nào.

Chạy seed thủ công (sau khi build):

```bash
cd backend
npm run build
npm run seed
```

### Biến môi trường Backend (`backend/.env`)

| Biến | Mặc định | Mô tả |
|---|---|---|
| `HOST` | `0.0.0.0` | Host lắng nghe |
| `PORT` | `1337` | Port API & Strapi Admin |
| `FRONTEND_URL` | `http://localhost:3000` | Origin cho phép trong CORS (nhiều domain cách nhau bởi dấu `,`) |
| `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET` | mẫu dev | Bắt buộc đổi sang chuỗi ngẫu nhiên khi deploy production |
| `DATABASE_CLIENT` | `sqlite` | Đặt `postgres` khi deploy PostgreSQL |
| `DATABASE_FILENAME` | `.tmp/data.db` | Đường dẫn file SQLite |
| `DATABASE_URL` / `DATABASE_HOST` / `DATABASE_PORT` / `DATABASE_NAME` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` / `DATABASE_SSL` | — | Cấu hình PostgreSQL khi `DATABASE_CLIENT=postgres` |
| `CHALLONGE_API_KEY` | trống | API key để dùng nút **Sync từ Challonge** |
| `AUTO_SEED` | tự động ở dev | Đặt `true` hoặc `false` để bật/tắt tự seed khi khởi động |
| `SEED_ADMIN_USERNAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | trống | Tùy chọn tạo sẵn 1 tài khoản `tournament_admin` khi seed |

### Tạo tài khoản Admin để đăng nhập `/admin/login`

1. Mở `http://localhost:1337/admin` và tạo tài khoản **Super Admin** của Strapi (chỉ cần làm lần đầu).
2. Vào **Content Manager → Collection Types → User** (hoặc **Settings → Users & Permissions Plugin → Roles** để kiểm tra role `Tournament Admin`).
3. Nhấn **Create new entry**: nhập `username`, `email`, `password`, bật `confirmed = true`, và chọn role **`Tournament Admin`**.
4. Dùng email/username và mật khẩu đó đăng nhập tại `http://localhost:3000/admin/login`.

*(Hoặc điền `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD` trong `backend/.env` trước lần chạy đầu tiên để seed tự tạo tài khoản.)*

## 2. Cài đặt & chạy Frontend (`/frontend`)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Trên Windows PowerShell:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Biến môi trường Frontend (`frontend/.env`)

| Biến | Mặc định | Mô tả |
|---|---|---|
| `NUXT_PUBLIC_API_BASE` | `http://localhost:1337` | URL gốc của Strapi backend (không có dấu `/` ở cuối) |

## 3. API Endpoints chính

### Public (Không cần đăng nhập — Chỉ đọc)
- `GET /api/seasons`, `GET /api/seasons/:documentId`
- `GET /api/tournaments`, `GET /api/tournaments/:documentId`
- `GET /api/players`, `GET /api/players/:documentId`
- `GET /api/round-scores`, `GET /api/round-scores/:documentId`
- `GET /api/leaderboard?seasonId=...` — Bảng xếp hạng tổng điểm theo mùa (kèm bonus Top 4/8 nếu giải đã `completed`)
- `GET /api/players/:id/history?seasonId=...` — Hồ sơ & lịch sử từng giải / từng round

### Admin (Yêu cầu JWT Bearer từ `POST /api/auth/local`)
- `POST/PUT/DELETE /api/seasons`, `/api/tournaments`, `/api/players`, `/api/round-scores`
- `POST /api/round-scores/bulk` — Lưu hàng loạt bảng điểm của 1 giải đấu
- `POST /api/tournaments/:id/import-challonge` — Đồng bộ participants & matches từ Challonge API
- `POST /api/upload` — Upload avatar người chơi

## 4. Build Production

```bash
# Backend
cd backend && npm run build && npm run start

# Frontend
cd frontend && npm run build && npm run preview
```

Khi chuyển sang PostgreSQL trên production, chỉ cần đặt `DATABASE_CLIENT=postgres` cùng các biến `DATABASE_*` tương ứng trong `backend/.env` (package `pg` đã được khai báo sẵn).
