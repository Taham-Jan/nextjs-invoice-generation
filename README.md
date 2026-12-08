# Invoice Generator

A Next.js application for managing companies, products, and invoices. Create invoices with line items and sales tax, then download them as PDFs.

## Setup

Requirements: Node.js 20.19 or newer and MongoDB.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `MONGODB_URI` for your MongoDB database.
3. Configure a PDF renderer, or use Word downloads without one.
4. Start the development server with `npm run dev`.

Word downloads use the template in `public/templates` and need no conversion service. PDF downloads convert that same Word file; exact pagination can vary with available fonts and the renderer.

For local PDF development, run Gotenberg with Docker:

```sh
docker run --rm -p 3000:3000 gotenberg/gotenberg:9
```

For Vercel, the simplest setup is `PDF_CONVERTER=cloudconvert` and `CLOUDCONVERT_API_KEY`, along with `MONGODB_URI`. Create a CloudConvert key with `task.read` and `task.write` scopes. Conversion usage may be chargeable; check the provider's current plan before deployment. Keep the key server-side.

Gotenberg is an open-source alternative. It can run beside the app on a Docker host, but do not expose an unauthenticated Gotenberg endpoint to the public internet. Render's free services sleep after 15 idle minutes and may take about a minute to wake, so that option is best for testing, not production.

## Production

Run `npm run build`, then `npm start`.
