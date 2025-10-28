import fs from "fs";
import path from "path";
import * as cheerio from 'cheerio';

import { dataDir, ensureDir, writeJson, normalizeText, chunkDeterministic } from "./utils.js";
import { ChunksFile } from "./types/index.js";

export default async function chunk(docId:string, size:number=3000): Promise<ChunksFile> {
    const dir = dataDir(docId);
    const htmlPath = path.join(dir, "raw.html");
    if (!fs.existsSync(htmlPath)) {
        throw new Error(`raw.html not found for docId: ${docId}. Run ingest first.`);
    }
    const html = fs.readFileSync(htmlPath, "utf-8");
    const $ = cheerio.load(html );

    const bodyText = $('body').text();
    const text = normalizeText(bodyText);

    fs.writeFileSync(path.join(dir, "text.txt"), text, "utf-8");

    const chunks = chunkDeterministic(text, size);

    const chunksDir = path.join(dir, "chunks");
    ensureDir(chunksDir);

    for (const chunkInfo of chunks) {
        const chunkText = text.slice(chunkInfo.start, chunkInfo.end);
        const chunkPath = path.join(chunksDir, `${chunkInfo.id}.txt`);
        fs.writeFileSync(chunkPath, chunkText, "utf-8");
    }
    writeJson(path.join(dir, "chunks.json"), {
        size,
        totalChunks: chunks.length,
        chunks
    })

    console.log(JSON.stringify({docId, chunkSize: size, totalChunks: chunks.length}, null, 2));

    return {chunks, size}
}