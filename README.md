<div align="center">

<br/>

<img src="https://img.shields.io/badge/CH-Chikie-1a1a1a?style=for-the-badge&labelColor=1a1a1a&color=5a8a5a&logoColor=white" height="48" alt="Chikie Logo"/>

<h1>Chikie</h1>

<p><em>A real-time private messaging app built for teams.</em></p>

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=flat-square&logo=socket.io&logoColor=white)](https://socket.io/)
[![Oracle](https://img.shields.io/badge/Oracle%20DB-F80000?style=flat-square&logo=oracle&logoColor=white)](https://www.oracle.com/database/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

<br/>

</div>

---

## Overview

**Chikie** is a lightweight, self-hosted messaging application designed for internal office use. It provides end-to-end encrypted direct messages, real-time presence, read receipts, push notifications, and a clean modern interface — all running entirely within your own network.

```
┌─────────────────────────────────────────────────────────┐
│  Browser  ──►  IIS (React SPA)                          │
│               │                                         │
│               └──►  Node.js API  ──►  Oracle Database   │
│                     Socket.io        (10.x.x.x:1521)   │
└─────────────────────────────────────────────────────────┘
```

---

## ✨ Features

| Feature | Details |
|---|---|
| 💬 **Real-time Messaging** | Instant delivery via Socket.io |
| 🔒 **Encrypted DMs** | AES-256-GCM per-room encryption |
| ✅ **Read Receipts** | Double-tick + "Seen" indicator |
| 🔔 **Push Notifications** | Browser push + notification sound |
| 📌 **Pin Conversations** | Pin important chats to the top |
| 🔴 **Unread Badges** | Per-room and nav-level counters |
| 🌙 **Dark Mode** | Light / Dark / System theme |
| 👤 **Presence** | Online / offline status in real time |
| 🗑️ **Per-user Delete** | Hide a conversation without affecting others |
| 🔑 **OAuth** | Google & GitHub login (optional) |

---

## Tech Stack

### Frontend — `apps/web`
- **React 18** + Vite + TypeScript
- **Tailwind CSS** (sage color palette, dark mode)
- **Zustand** — state management
- **Socket.io Client** — real-time events
- **date-fns** — date formatting

### Backend — `apps/server`
- **Node.js** + Express + TypeScript
- **Socket.io** — WebSocket server
- **TypeORM** — ORM with Oracle support
- **oracledb** — Oracle Database driver (Thin mode, no client install needed)
- **web-push** — browser push notifications (VAPID)
- **bcryptjs** + **jsonwebtoken** — auth
- **Passport.js** — local + OAuth strategies
- **ioredis** — optional presence TTL

---

## Project Structure

```
chikie_v2/
├── apps/
│   ├── web/                  # React frontend
│   │   ├── src/
│   │   │   ├── components/   # ChatWindow, ConversationList, NavSidebar…
│   │   │   ├── pages/        # ChatLayout, LoginPage, RegisterPage…
│   │   │   ├── store/        # Zustand stores (chat, auth, theme)
│   │   │   ├── hooks/        # useSocket
│   │   │   └── lib/          # api, socket, pushNotifications, crypto
│   │   └── public/
│   │       ├── sw.js         # Service worker (push notifications)
│   │       └── web.config    # IIS SPA routing config
│   │
│   └── server/               # Express backend
│       ├── src/
│       │   ├── entities/     # TypeORM entities (User, Room, Message…)
│       │   ├── routes/       # auth, rooms, messages, users, push
│       │   ├── sockets/      # Socket.io event handlers
│       │   ├── services/     # roomService
│       │   ├── middleware/   # auth guard
│       │   └── lib/          # dataSource, crypto, redis
│       └── .env.example
│
├── pnpm-workspace.yaml
└── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js** v24+
- **pnpm** v9+
- **Oracle Database** 12.2+ (or Oracle XE)
- Oracle user with `CREATE SESSION`, `CREATE TABLE`, `CREATE SEQUENCE`, `UNLIMITED TABLESPACE`

### 1. Clone & Install

```bash
git clone https://github.com/Haniel023/Chikie_v2.git
cd Chikie_v2
pnpm install
```

### 2. Configure Environment

```bash
cp apps/server/.env.example apps/server/.env
```

Edit `apps/server/.env`:

```env
# Oracle Database
ORACLE_HOST=your-oracle-host
ORACLE_PORT=1521
ORACLE_USER=chikie
ORACLE_PASSWORD=your_password
ORACLE_SERVICE=ORCLPDB1

# App
PORT=4000
CLIENT_URL=http://localhost:5173

# Generate with: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=

# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
DM_MASTER_KEY=

# Generate VAPID keys: npx web-push generate-vapid-keys
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_EMAIL=admin@yourcompany.com
```

### 3. Run in Development

```bash
# Terminal 1 — backend
pnpm --filter server dev

# Terminal 2 — frontend
pnpm --filter web dev
```

Open `http://localhost:5173`

On first start, TypeORM `synchronize: true` automatically creates all tables.

---

## Production Deployment (IIS + Windows)

### Build

```bash
# Build frontend
pnpm --filter web build        # → apps/web/dist/

# Build backend
pnpm --filter server build     # → apps/server/dist/
```

### Frontend (IIS)

1. Copy `apps/web/dist/` to a folder on the server (e.g. `C:\Chikie\dist\`)
2. Create a new IIS site pointing to that folder
3. Install the **[URL Rewrite Module](https://www.iis.net/downloads/microsoft/url-rewrite)** (required for React Router)
4. The `web.config` inside `dist/` handles SPA routing and MIME types automatically

### Backend (Node.js)

```bash
# Install production dependencies
cd C:\Chikie\server
npm install --ignore-scripts

# Start server
node dist/index.js
```

#### Persistent process with pm2

```bash
npm install -g pm2
pm2 start dist/index.js --name chikie-server
pm2 save && pm2 startup
```

---

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `ORACLE_HOST` | ✅ | Oracle server IP / hostname |
| `ORACLE_PORT` | ✅ | Default `1521` |
| `ORACLE_USER` | ✅ | Oracle schema user |
| `ORACLE_PASSWORD` | ✅ | Oracle user password |
| `ORACLE_SERVICE` | ✅ | Service name (e.g. `ORCLPDB1`) |
| `ORACLE_SID` | — | SID (use instead of SERVICE if needed) |
| `PORT` | — | HTTP port, default `4000` |
| `CLIENT_URL` | ✅ | Frontend origin for CORS (comma-separated) |
| `JWT_SECRET` | ✅ | 96-char hex secret |
| `DM_MASTER_KEY` | ✅ | 64-char hex key for DM encryption |
| `VAPID_PUBLIC_KEY` | — | Push notification public key |
| `VAPID_PRIVATE_KEY` | — | Push notification private key |
| `VAPID_EMAIL` | — | Contact email for VAPID |
| `REDIS_URL` | — | Redis for presence (optional) |
| `GOOGLE_CLIENT_ID` | — | Google OAuth (optional) |
| `GITHUB_CLIENT_ID` | — | GitHub OAuth (optional) |

---

## Security Notes

- DM messages are encrypted with **AES-256-GCM** before being stored in Oracle. The encryption key is per-room and is itself encrypted with `DM_MASTER_KEY`.
- Channel messages are stored as plain text.
- Browser push notifications require **HTTPS** in production (not needed for in-app sound notifications).
- Never commit your `.env` file — it is listed in `.gitignore`.

---

## Screenshots

> *Coming soon*

---

<div align="center">

Made with ☕ for internal team communication.

</div>
