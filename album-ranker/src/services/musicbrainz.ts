import type { Album } from "../types/Album"

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .trim()
}

// ---------------------------
// Levenshtein distance
// ---------------------------
function levenshtein(a: string, b: string): number {

  const matrix: number[][] = []

  for (let i = 0; i <= b.length; i++) matrix[i] = [i]
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j

  for (let i = 1; i <= b.length; i++) {

    for (let j = 1; j <= a.length; j++) {

      if (b[i - 1] === a[j - 1]) {

        matrix[i][j] = matrix[i - 1][j - 1]

      } else {

        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        )

      }

    }

  }

  return matrix[b.length][a.length]

}

function similarity(a: string, b: string): number {

  const dist = levenshtein(a, b)

  return 1 - dist / Math.max(a.length, b.length)

}

// ---------------------------
// Fetch helper
// ---------------------------
async function fetchMusicBrainz(query: string) {

  const encoded = encodeURIComponent(query)

  const url =
    `https://musicbrainz.org/ws/2/release-group?query=${encoded}&fmt=json&type=album&limit=50`

  const res = await fetch(url, {

    headers: {
      "User-Agent": "album-ranker-demo"
    }

  })

  return res.json()

}

// ---------------------------
// Main search
// ---------------------------
export async function searchAlbums(query: string): Promise<Album[]> {

  try {

    const normalizedQuery = normalize(query)

    // Run two searches in parallel
    const [releaseSearch, artistSearch] =
      await Promise.all([
        fetchMusicBrainz(`release:${query}`),
        fetchMusicBrainz(`artist:${query}`)
      ])

    const allResults = [
      ...(releaseSearch["release-groups"] ?? []),
      ...(artistSearch["release-groups"] ?? [])
    ]

    type ReleaseGroup = {
      id: string
      title: string
      score?: number
      "primary-type": string
      "artist-credit"?: { name: string }[]
      "first-release-date"?: string
    }

    const albums: Album[] =
      allResults
        .filter((item: ReleaseGroup) =>
          item["primary-type"] === "Album"
        )
        .map((item: ReleaseGroup) => {

          const title = item.title

          const artist =
            item["artist-credit"]?.[0]?.name ?? "Unknown"

          return {

            id: item.id,
            title,
            artist,
            year: item["first-release-date"]?.slice(0,4),

            rating: 0,
            comparisons: 0,
            placementMatches: 0,
            previousOpponents: []

          }

        })

    // ---------------------------
    // Smart scoring
    // ---------------------------

    const scored =
      albums.map(album => {

        const titleNorm = normalize(album.title)
        const artistNorm = normalize(album.artist)

        const titleSimilarity =
          similarity(titleNorm, normalizedQuery)

        const artistSimilarity =
          similarity(artistNorm, normalizedQuery)

        const titleMatch =
          titleNorm.includes(normalizedQuery) ? 2 : 0

        const artistMatch =
          artistNorm.includes(normalizedQuery) ? 1.5 : 0

        const yearBonus =
          album.year ? 0.2 : 0

        const score =
          titleSimilarity * 4 +
          artistSimilarity * 3 +
          titleMatch +
          artistMatch +
          yearBonus

        return { album, score }

      })

    scored.sort((a,b)=>b.score-a.score)

    // ---------------------------
    // Remove duplicates
    // ---------------------------

    const seen = new Set<string>()
    const results: Album[] = []

    for (const s of scored) {

      if (seen.has(s.album.id)) continue

      seen.add(s.album.id)

      results.push(s.album)

      if (results.length >= 25) break

    }

    return results

  } catch (error) {

    console.error("MusicBrainz search failed:", error)

    return []

  }

}