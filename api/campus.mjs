import { createCampusApiMiddleware } from '../server/campus-api.mjs';

const handleApi = createCampusApiMiddleware(process.env, { vercel: true });

export default function campus(req, res) {
  const url = new URL(req.url, 'https://localhost');
  if (url.pathname === '/api/campus') {
    const path = url.searchParams.get('campus_path');
    if (path) req.url = `/api/${path}`;
  }
  return handleApi(req, res, () => {
    res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: 'Campus endpoint not found.' }));
  });
}
