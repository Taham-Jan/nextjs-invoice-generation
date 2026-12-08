# Invoice Generator

A Next.js application for managing companies, products, and invoices. Create invoices with line items and sales tax, then print or save them as PDFs from your browser.

## Setup

Requirements: Node.js 20.19 or newer and MongoDB.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `MONGODB_URI` for your MongoDB database.
3. Start the development server with `npm run dev`.

Invoices are regular HTML pages styled for A4 printing. Use the print button and choose “Save as PDF” in the browser. No document conversion service is required.

## Production

Run `npm run build`, then `npm start`.
