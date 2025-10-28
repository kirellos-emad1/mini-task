import fs from "fs";
import path from "path";
import * as cheerio from 'cheerio';
import Ajv from "ajv";

import { dataDir, readJson, writeJson, findChunkForOffset, ROOT } from "./utils.js";
import { ChunksFile, ExtractObject } from "./types/index.js";

function guessCompanyFromHtml(html: string): string {
    const $ = cheerio.load(html);

    const companySelectors = [
        //common patterns in the provided 8-k to get the company name
        'ix\\:nonnumeric[name="dei:EntityRegistrantName"]',
        'nonnumeric[name="dei:EntityRegistrantName"]',
        // fallback selectors
        '.company',
        '.companyName',
        '.filerName',
        'dei:EntityRegistrantName',
        '.filer',
        '#filerDiv',
        'div:contains("Filed by")',
        'span:contains("Filed by")'
    ];

    for (const selector of companySelectors) {
        const element = $(selector).first();
        if (element.length) {
            let text = element.text().trim();
            text = text.replace(/^Filed by:\s*/i, '').trim();
            if (text && text.length > 0) {
                return text;
            }
        }
    }

    const title = $('title').text();
    if (title) {
        const match = title.match(/(.+?)\s*-\s*8-K/i);
        if (match) {
            return match[1]?.trim() || match[0].trim();
        }
    }

    const bodyText = $('body').text();
    const companyPatterns = [
        /Filed by:\s*([^\n]+)/i,
        /Company Name:\s*([^\n]+)/i,
        /Name of Registrant:\s*([^\n]+)/i
    ];

    for (const pattern of companyPatterns) {
        const match = bodyText.match(pattern);
        if (match) {
            return match[1]?.trim() || match[0].trim();
        }
    }

    return "Unknown Company";
}


function guessTickerFromHtml(html: string): string {
    const $ = cheerio.load(html);
    const tickerSelectors = [
        //common patterns in the provided 8-k to get the ticker symbol
        'ix\\:nonnumeric[name="dei:TradingSymbol"]',
        'nonnumeric[name="dei:TradingSymbol"]',
        // fallback selectors
        'span:contains("Trading")',
        'span:contains("Symbol")',
        'span:contains("TradingSymbol")',
        '.ticker',
        '.tickerSymbol',
        '.symbol',
        'div:contains("Ticker")',
        'span:contains("Ticker")'
    ];

    for (const selector of tickerSelectors) {
        const element = $(selector).first();
        if (element.length) {
            let text = element.text().trim();
            const tickerMatch = text.match(/([A-Z]{1,5})/);
            if (tickerMatch && tickerMatch[1]) {
                return tickerMatch[1];
            }
        }
    }

    const bodyText = $('body').text();

    const tickerPatterns = [
        /Ticker\s*:\s*([A-Z]{1,5})/i,
        /Symbol\s*:\s*([A-Z]{1,5})/i,
        /\(([A-Z]{1,5})\)/,
        /Ticker Symbol:\s*([A-Z]{1,5})/i
    ];

    for (const pattern of tickerPatterns) {
        const match = bodyText.match(pattern);
        if (match) {
            return match[1]?.trim() || match[0].trim();
        }
    }

    return "UNKNOWN";
}

const firstMatch = (text: string, regex: RegExp): string | null => {
    const match = text.match(regex)
    return match ? match[1]?.trim() || match[0].trim() : null;
}

function extractEvent(text: string) {

    let kind: string | null = null;
    if (/Item\s+1\.01/i.test(text) && /material/i.test(text)) {
        kind = 'material_agreement';
    }
    // common patterns in the provided 8-k filling to get the date of report
    const dateRe = /Date of Report\s*\\(Date of earliest event reported\\)\s*[:\-]?\s*([A-Za-z]+\s+\d{1,2},\s+\d{4})/i;
    const asOf = firstMatch(text, dateRe) ||
        firstMatch(text, /\b([A-Za-z]+\s+\d{1,2},\s+\d{4})\b/)


    let summary: string | null = null,
        startIdx: number = 0,
        endIdx: number = 0
    const idx = text.search(/Item\s+1\.01/i);

    if (idx !== -1) {
        startIdx = idx;
        endIdx = Math.min(text.length, idx + 850);
        summary = text.slice(startIdx, endIdx).trim();
    } else {
        startIdx = 0;
        endIdx = Math.min(800, text.length);
        summary = text.slice(0, endIdx).trim();
    }

    return { kind, asOf, summary, startIdx, endIdx };
}

export default async function extract(docId: string): Promise<ExtractObject> {
    const dir = dataDir(docId);
    const htmlPath = path.join(dir, 'raw.html');
    const textPath = path.join(dir, 'text.txt');
    const chunksPath = path.join(dir, 'chunks.json');

    if (!fs.existsSync(htmlPath) || !fs.existsSync(textPath) || !fs.existsSync(chunksPath)) {
        throw new Error(`Required files not found for docId: ${docId}. Run ingest first.`);
    }
    const html = fs.readFileSync(htmlPath, 'utf8');
    const text = fs.readFileSync(textPath, 'utf8');
    const { chunks } = readJson(chunksPath) as ChunksFile;

    const company = guessCompanyFromHtml(html);
    const ticker = guessTickerFromHtml(html);
    const $ = cheerio.load(html);


    // common patterns in the provided 8-k filling to get the filling type
    let filingType: string | null = null
    const filingElement = $('ix\\:nonnumeric[name="dei:DocumentType"], nonnumeric[name="dei:DocumentType"]').first();
    if (filingElement.length) {
        filingType = filingElement.text().trim();
    }


    const evt = extractEvent(text);
    const evidenceSnippet = text.slice(evt.startIdx, Math.min(evt.endIdx, evt.startIdx + 300));
    const chunkForEvidence = findChunkForOffset(chunks, evt.startIdx);

    const extractObj: ExtractObject = {
        doc: {
            company,
            ticker,
            filingType
        },
        event: {
            kind: evt.kind || "unspecified",
            asOf: evt.asOf,
            summary: evt.summary
        },
        evidence: [
            {
                field: "event.summary",
                snippet: evidenceSnippet,
                ...(chunkForEvidence
                    ? {
                        chunkId: chunkForEvidence.id,
                        start: evt.startIdx,
                        end: Math.min(evt.endIdx, evt.startIdx + 300),
                    }
                    : {}),
            }
        ]
    };

    const schemaPath = path.join(ROOT, 'schemas', 'extract.schema.json');
    let ok = true;

    if (fs.existsSync(schemaPath)) {
        try {
            const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
            const ajv = new Ajv.default({ allErrors: true, strict: false });
            const validate = ajv.compile(schema);
            ok = validate(extractObj);
            if (!ok) {
                console.warn('Validation warnings:', validate.errors);
            }
        } catch (error) {
            console.warn('Schema validation failed:', (error as Error).message);
            ok = false;
        }
    } else {
        console.warn('Schema file not found at:', schemaPath);
        ok = false;
    }

    const outPath = path.join(dir, 'extract.json');
    writeJson(outPath, extractObj);

    console.log(JSON.stringify({
        docId,
        output: outPath,
        valid: ok,
        company,
        ticker,
        eventType: evt.kind
    }, null, 2));

    return extractObj;
}