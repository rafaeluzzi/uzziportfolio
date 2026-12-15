import type { Handler } from '@netlify/functions'

const headers = {
  'Content-Type': 'application/json',
}

export const handler: Handler = async (event) => {
  try {
    const q = event.queryStringParameters?.q?.trim()

    if (!q) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Missing search query' }),
      }
    }

    const searchRes = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=1`
    )

    if (!searchRes.ok) {
      throw new Error(`Deezer API error: ${searchRes.status}`)
    }

    const searchData = await searchRes.json()
    const track = searchData.data?.[0]

    if (!track) {
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ error: 'Track not found' }),
      }
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        name: track.title,
        artist: track.artist?.name ?? '',
        url: track.link,
        image: track.album?.cover_medium ?? track.album?.cover ?? '',
        previewUrl: track.preview ?? '',
      }),
    }
  } catch (error) {
    console.error('Error in track search function:', error)
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Internal server error' }),
    }
  }
}
