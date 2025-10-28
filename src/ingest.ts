import fs from "fs";
import path from "path";
import axios, { AxiosResponse } from "axios";
import * as cheerio from "cheerio";
import { dataDir, ensureDir, writeJson, sha256, safeIdFromUrl } from "./utils.js";

interface Manifest {
    docId: string;
    url: string;
    downloadedAt: string;
    status: number;
    contentType: string;
    size: number;
    sha256: string;
    title: string;
}


export default async function ingestUrl(url: string): Promise<Manifest> {
    const docId = safeIdFromUrl(url);
    const dir = dataDir(docId);
    ensureDir(dir);

    const headers = {
        "User-Agent": "mini-cli/1.0 (https://example.local)",
        Accept: "text/html,application/xhtml+xml",
    };

    let res: AxiosResponse<ArrayBuffer>;

    try {
        res = await axios.get<ArrayBuffer>(url, {
            responseType: "arraybuffer",
            headers,
        });
    } catch (error: any) {
        console.error("Failed to fetch URL:", error?.message || error);
        throw new Error(`Failed to fetch ${url}`);
    }

    const buf = Buffer.from(res.data);
    const htmlPath = path.join(dir, "raw.html");
    fs.writeFileSync(htmlPath, buf);

    const hash = sha256(buf);
    const contentType = res.headers["content-type"] || "text/html";
    const size = buf.length;

    let title = "";
    try {
        const $ = cheerio.load(buf.toString("utf-8"));
        title = $("title").text().trim();
    } catch (error: any) {
        console.error("Error parsing HTML:", error?.message || error);
    }

    const manifest: Manifest = {
        docId,
        url,
        downloadedAt: new Date().toISOString(),
        status: res.status,
        contentType,
        size,
        sha256: hash,
        title,
    };

    writeJson(path.join(dir, "manifest.json"), manifest);

    console.log(
        JSON.stringify({ docId, status: "ingested", path: dir }, null, 2)
    );

    return manifest;
}
