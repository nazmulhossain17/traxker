# Tracker Backend API

Node.js Express TypeScript backend for the Screenshot Tracker application with user authentication and screenshot storage.

## Features

- User authentication (registration/login) with JWT
- Role-based access control (super_admin, general_user)
- Screenshot upload with organized folder structure
- PostgreSQL database with Drizzle ORM
- RESTful API endpoints

## Tech Stack

- Node.js + Express
- TypeScript
- Drizzle ORM
- PostgreSQL
- JWT authentication
- Bcrypt password hashing
- Multer file uploads

## Prerequisites

- Node.js 18+ 
- PostgreSQL (local installation)
- npm or yarn

## Setup

### 1. Install PostgreSQL

**Windows:**
- Download and install PostgreSQL from https://www.postgresql.org/download/windows/
- During installation, remember the password you set for the `postgres` superuser

**macOS:**
```bash
brew install postgresql@15
brew services start postgresql@15
```

**Linux:**
```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql
```

### 2. Create Database and User

Open a terminal/command prompt and run:

**Windows (PowerShell):**
```powershell
# Connect to PostgreSQL as superuser
psql -U postgres -h localhost -p 5432

# In the psql prompt, run:
CREATE USER tracker_user WITH PASSWORD 'your_secure_password';
CREATE DATABASE tracker OWNER tracker_user;
\q
```

**macOS/Linux:**
```bash
# Connect to PostgreSQL
sudo -u postgres psql

# In the psql prompt, run:
CREATE USER tracker_user WITH PASSWORD 'your_secure_password';
CREATE DATABASE tracker OWNER tracker_user;
\q
```

### 3. Verify Database Connection

Test that you can connect to the database:
```bash
psql -U tracker_user -h localhost -p 5432 -d tracker -c '\dt'
```

### 4. Install Dependencies

```bash
npm install
```

### 5. Configure Environment Variables

Copy `.env.example` to `.env` and update with your database credentials:
```bash
cp .env.example .env
```

Edit `.env`:
```
PORT=4000
DATABASE_URL=postgresql://tracker_user:your_secure_password@localhost:5432/tracker
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d
```

**Important:** Replace `your_secure_password` with the password you set for `tracker_user`.

### 6. Push Database Schema

```bash
npm run db:push
```

## Development

Start the development server:
```bash
npm run dev
```

The server will run on http://localhost:4000

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register a new user
  - Body: `{ name, employeeId, department, password }`
  
- `POST /api/auth/login` - Login user
  - Body: `{ employeeId, password }`

### Activity (Protected)

- `POST /api/activity/screenshot` - Upload screenshot (requires authentication)
  - Headers: `Authorization: Bearer <token>`
  - Body: multipart/form-data with `file` field
  
- `GET /api/activity/me` - Get current user's activities
  - Headers: `Authorization: Bearer <token>`

### Health Check

- `GET /health` - Check server status

## Database Schema

### Users Table
- id (serial, primary key)
- name (varchar)
- employeeId (varchar, unique)
- department (varchar)
- password (varchar, hashed)
- role (varchar, default: 'general_user')
- createdAt (timestamp)

### Activity Table
- id (serial, primary key)
- userId (integer, foreign key)
- filename (varchar)
- filepath (text)
- createdAt (timestamp)

## File Storage

Screenshots are stored in the `uploads/` directory with the following structure:
```
uploads/
  ├── {name}_{employeeId}_{department}/
  │   ├── screenshot_timestamp1.png
  │   ├── screenshot_timestamp2.png
  │   └── ...
```

## Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Start production server
- `npm run db:generate` - Generate Drizzle migrations
- `npm run db:migrate` - Run Drizzle migrations
- `npm run db:push` - Push schema changes to database
- `npm run db:studio` - Open Drizzle Studio

## Integration with Electron App

The backend is designed to work with the Electron screenshot tracker app. The Electron app:
1. Shows registration/login modal on startup
2. Stores JWT token after successful authentication
3. Uploads screenshots to the backend API every 30 seconds
4. Sends screenshots to `POST /api/activity/screenshot` endpoint

## Security

- Passwords are hashed using bcrypt
- JWT tokens for authentication
- CORS enabled for localhost:5173 and Electron file:// protocol
- File upload size limited to 20MB
- Only PNG and JPEG files allowed for uploads
- Folder names are sanitized to prevent path traversal

## License

ISC
