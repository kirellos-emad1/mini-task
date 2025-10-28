#! /usr/bin/env node
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import ingest from "./ingest.js";
import chunk from "./chunk.js";
import extract from "./extract.js";

interface IngestArgs {
    url: string;
}

interface ChunkArgs {
  doc_id: string;
  size: number;
}

interface ExtractArgs {
  doc_id: string;
}

interface RunAllArgs {
  url: string;
  size: number;
}

yargs(hideBin(process.argv))
    .scriptName('minimized-task')
    .command<IngestArgs>('ingest <url>', 'Download SEC 8-K HTML and write manifest', (y) =>
        y.positional('url', { type: 'string', desc: 'SEC 8-K HTML URL' }),
        async (argv) => {
            try {
                await ingest(argv.url);
            } catch (error) {
                console.error('Ingest failed:', (error as Error).message);
                process.exit(1);
            }
        }
    )
    .command<ChunkArgs>('chunk <doc_id>', 'Extract text and create deterministic 3k-char chunks', (y) =>
        y.positional('doc_id', { type: 'string', desc: 'Document ID (from ingest output)' })
            .option('size', { alias: 's', type: 'number', default: 3000, desc: 'Chunk size in characters' }),
        async (argv) => {
            try {
                await chunk(argv.doc_id, argv.size);
            } catch (error) {
                console.error('Chunk failed:', (error as Error).message);
                process.exit(1);
            }
        }
    )
    .command<ExtractArgs>('extract <doc_id>', 'Produce extract.json (doc + event + evidence)', (y) =>
        y.positional('doc_id', { type: 'string' }),
        async (argv) => {
            try {
                await extract(argv.doc_id);
            } catch (error) {
                console.error('Extract failed:', (error as Error).message);
                process.exit(1);
            }
        }
    )
    .command<RunAllArgs>('run-all <url>', 'Run ingest, chunk, and extract in sequence', (y) =>
        y.positional('url', { type: 'string', desc: 'SEC 8-K HTML URL' })
            .option('size', { alias: 's', type: 'number', default: 3000, desc: 'Chunk size in characters' }),
        async (argv) => {
            try {
                console.log('Step 1: Ingesting URL...');
                const manifest = await ingest(argv.url);
                const docId = manifest.docId;

                console.log('Step 2: Chunking text...');
                await chunk(docId, argv.size);

                console.log('Step 3: Extracting structured data...');
                await extract(docId);

                console.log('All steps completed successfully!');
            } catch (error) {
                console.error('Pipeline failed:', (error as Error).message);
                process.exit(1);
            }
        }
    )
    .demandCommand(1)
    .help()
    .strict()
    .parse();