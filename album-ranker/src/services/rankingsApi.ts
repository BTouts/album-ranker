// src/services/rankingsAPI.ts
import { supabase } from "./supabaseClient"
import type { Album } from "../types/Album"

// ---------------------------
// Fetch user rankings, ordered by rating (ELO)
// ---------------------------
export async function fetchUserRankings(userId: string): Promise<Album[]> {
  // Make sure the join is singular with !inner
  const { data, error } = await supabase
    .from("rankings")
    .select(`
      album_id,
      rating,
      comparisons,
      placement_matches,
      albums!inner (id, title, artist, year)
    `)
    .eq("user_id", userId)
    .order("rating", { ascending: false }) // highest ELO first

  if (error) {
    console.error("Error fetching rankings:", error)
    throw error
  }

  if (!data) return []

  return data.map((r: any) => {
    const album = r.albums // singular object, not array

    return {
      id: r.album_id,
      title: album?.title ?? "Unknown",
      artist: album?.artist ?? "Unknown",
      year: album?.year,
      rating: r.rating,
      comparisons: r.comparisons,
      placementMatches: r.placement_matches,
      previousOpponents: [] // frontend only
    }
  })
}

// ---------------------------
// Save or update album + user ranking
// ---------------------------
export async function saveRanking(userId: string, album: Album) {
  if (!userId) return

  // ---------------------------
  // Upsert album metadata (global)
  // ---------------------------
  const { error: albumError } = await supabase
    .from("albums")
    .upsert(
      {
        id: album.id,
        title: album.title,
        artist: album.artist,
        year: album.year
      },
      { onConflict: "id" } // id is primary key
    )

  if (albumError) console.error("Album upsert error:", albumError)

  // ---------------------------
  // Upsert ranking for this user
  // ---------------------------
  const { error: rankingError } = await supabase
    .from("rankings")
    .upsert(
      {
        user_id: userId,
        album_id: album.id,
        rating: album.rating,
        comparisons: album.comparisons,
        placement_matches: album.placementMatches
      },
      { onConflict: ["user_id", "album_id"] } // composite PK
    )

  if (rankingError) console.error("Ranking upsert error:", rankingError)
}