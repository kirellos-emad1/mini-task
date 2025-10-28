import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { Chunk } from "./types/index.js";

// Project root directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, "..");

/** Directory for storing documents
 * @param {string} docId - Document ID
 * @returns {string} Path to the document's data directory
 */
export const dataDir = (docId: string) => path.join(ROOT, "data", docId);

/** Ensure a directory exists
 * @param {string} dir - Directory path
 */
export const ensureDir = (dir: string) => {
    fs.mkdirSync(dir, { recursive: true });
};

/** Write JSON files
 * @param {string} filePath - Path to the JSON file
 * @param {Object} obj - Object to write (for writeJson)
 * @returns {Object} Parsed JSON object (for readJson)
 */
export const writeJson = (filePath: string, obj: Object) => {
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
};

/**
 * Read JSON files
 * @param {string} filePath - Path to the JSON file
 * @returns {Object} Parsed JSON object
 */
export const readJson = (filePath:string): Object => {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
};


/**
 * Compute SHA-256 hash of a buffer
 * @param {Buffer} buf - Input buffer
 * @returns {string} SHA-256 hash
 */
export const sha256 = (buf: Buffer): string =>  {
    return crypto.createHash("sha256").update(buf).digest("hex");
};

/**
 * Generate a safe ID from a URL
 * @param {string} url - Input URL
 * @returns {string} Safe ID
 */
export const safeIdFromUrl = (url:string): string => {
    try {
        const u = new URL(url);
        const base = path.basename(u.pathname).replace(/\.[^.]+$/, "");
        if (base && /^[a-zA-Z0-9_-]+$/.test(base)) {
            return base.toLowerCase();
        }
    } catch (error) {
        // If extraction fails, it generates a short fallback hash from the URL.
        console.error("Error parsing URL:", error);
    }
    return crypto.createHash("sha1").update(url).digest("hex").slice(0, 12);
};


/**
 * Normalize text by standardizing line endings and whitespace.
 * @param {string} str - Input text
 * @returns {string} Normalized text
 */
export const normalizeText = (str: string): string => {
    return str
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\u00A0/g, " ")
        .replace(/[ \t]\n[ \t]/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
};

/**
 * Chunk text into deterministic chunks.
 * @param {string} text - Input text
 * @param {number} size - Chunk size
 * @returns {Array} Array of chunk metadata
 */
export const chunkDeterministic = (text:string, size: number = 3000): Chunk[] => {
    const chunks: Chunk[] = [];
    for (let i = 0; i < text.length; i += size) {
        const id = `chunk_${String(Math.floor(i / size) + 1).padStart(4, '0')}`;
        chunks.push({ id, start: i, end: Math.min(i + size, text.length) });
    }
    return chunks;
}
/**
 * Find the chunk that contains a specific offset for snippets or summary.
 * @param {Array} chunks - Array of chunk metadata
 * @param {number} offset - Character offset
 * @returns {Chunk|null} Chunk metadata or null if not found
 */
export const findChunkForOffset = (chunks: Chunk[], offset: number): Chunk | null =>  {
    let lo = 0, hi = chunks.length - 1, idx = -1;
    while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const c = chunks[mid];
        if (!c) break;
        if (offset < c.start) {
            hi = mid - 1;
        } else if (offset >= c.end) {
            lo = mid + 1;
        } else {
            idx = mid; break;
        }
    }
    return idx === -1 ? null : (chunks[idx] ?? null);
}