# Mini CLI - SEC 8-K Document Processor

A command-line tool for processing SEC 8-K filings by ingesting HTML documents, chunking text content, and extracting structured data.

## Features

- **Ingest**: Download and parse SEC 8-K HTML documents
- **Chunk**: Extract text and create deterministic chunks (default 3000 characters)
- **Extract**: Generate structured JSON output with document metadata and evidence
- **Run All**: Execute the entire pipeline in sequence

## Installation

### Prerequisites

- Node.js 18 or higher
- npm or yarn

### Local Installation

1. Clone or download the project
2. Install dependencies:

```bash
npm install
```

```bash
npm run build
```

```bash
# run the script with npm to run all the following scripts from ingest to extract
npm run start run-all https://www.sec.gov/Archives/edgar/data/1178670/000119312523194715/d448801d8k.htm

# or run the script with npx instead
npx mini-cli run-all https://www.sec.gov/Archives/edgar/data/1178670/000119312523194715/d448801d8k.htm

```

```bash
# ingest command to create the manifest.json and download the web page as html by the name of raw.html
npx mini-cli ingest <url>

# example npx mini-cli ingest https://www.sec.gov/Archives/edgar/data/1178670/000119312523194715/d448801d8k.htm
```

```bash
#  chunk command create chunk of text by the name of chunk_000(n+1) and combine them to the text.txt
npx mini-cli chunk <doc_id>

# example  npx mini-cli chunk d448801d8k
```

```bash
# create the extract.json file and validate throw the data with AJV library used for JSON validation
npx mini-cli extract <doc_id>

# example npx mini-cli extract d448801d8k
```

```bash
# You can spicifi the size of chunk by run the script that --size and the number

npx mini-cli run-all <url> --size 2000

# example npx mini-cli run-all https://www.sec.gov/Archives/edgar/data/1178670/000119312523194715/d448801d8k.htm --size 1000
```
