// Import SQLite from Node.js
import { DatabaseSync } from "node:sqlite";

// Create or open the CampusGear database
const db = new DatabaseSync("backend/campusgear.db");

// Create the student requests table
db.exec(`
    CREATE TABLE IF NOT EXISTS student_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        request_id INTEGER UNIQUE NOT NULL,
        wallet_address TEXT NOT NULL,
        full_name TEXT NOT NULL,
        student_id TEXT NOT NULL,
        department TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
`);

// Export the database for use in server.js
export default db;