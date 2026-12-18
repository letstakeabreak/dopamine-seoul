import { handle } from './_city.mjs'

export default async function (req, res) {
  const { status, body } = await handle(Object.fromEntries(new URL(req.url, 'http://x').searchParams))
  res.setHeader('Cache-Control', status === 200 ? 'public, s-maxage=300' : 'no-store')
  if (body) return res.status(status).json(body)
  res.status(status).end()
}
