import { useState, useEffect } from "react"
import type { Album } from "./types/Album"

import { supabase } from "./services/supabaseClient"
import { searchAlbums } from "./services/musicbrainz"
import { updateRatings } from "./services/elo"
import { fetchUserRankings, saveRanking } from "./services/rankingsApi"

import AlbumCard from "./components/AlbumCard"
import Comparison from "./components/Comparison"
import RankingList from "./components/RankingList"

import type { User } from "@supabase/supabase-js"

function App() {

  const [user, setUser] = useState<User | null>(null)

  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Album[]>([])

  const [ranked, setRanked] = useState<Album[]>([])

  const [challenger, setChallenger] = useState<Album | null>(null)
  const [opponent, setOpponent] = useState<Album | null>(null)

  const [placementMode, setPlacementMode] = useState(false)

  // ---------------------------
  // AUTH
  // ---------------------------

  useEffect(() => {

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null)
    })

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null)
      })

    return () => listener.subscription.unsubscribe()

  }, [])

  // ---------------------------
  // LOAD RANKINGS
  // ---------------------------

  useEffect(() => {

    if (!user) return

    fetchUserRankings(user.id).then(setRanked)

  }, [user])

  // ---------------------------
  // SEARCH
  // ---------------------------

  useEffect(() => {

    const timer = setTimeout(async () => {

      if (query.length < 2) {
        setResults([])
        return
      }

      const albums = await searchAlbums(query)
      setResults(albums)

    }, 400)

    return () => clearTimeout(timer)

  }, [query])

  // ---------------------------
  // SMART MATCH SELECTION
  // ---------------------------

  function pickOpponent(album: Album, rankedList: Album[]): Album | null {

    const eligible =
      rankedList.filter(a => a.id !== album.id)

    if (eligible.length === 0) return null

    const scored =
      eligible.map(a => {

        const ratingDistance =
          Math.abs(a.rating - album.rating)

        const comparisonBonus =
          Math.max(0, 30 - a.comparisons)

        const score =
          ratingDistance - comparisonBonus * 3

        return { album: a, score }

      })

    scored.sort((a,b)=>a.score - b.score)

    return scored[0].album

  }

  // ---------------------------
  // START NEW ALBUM PLACEMENT
  // ---------------------------

  function startComparison(album: Album) {

    if (ranked.find(a => a.id === album.id)) return

    const newAlbum: Album = {

      ...album,
      rating: 1000,
      comparisons: 0,
      placementMatches: 6,
      previousOpponents: []

    }

    if (ranked.length === 0) {

      setRanked([newAlbum])
      return

    }

    const opponent =
      pickOpponent(newAlbum, ranked)

    if (!opponent) return

    setPlacementMode(true)

    setChallenger(newAlbum)
    setOpponent(opponent)

  }

  // ---------------------------
  // PLAY RANKED MATCHES
  // ---------------------------

  function startRankedMatches(album: Album) {

    const opponent =
      pickOpponent(album, ranked)

    if (!opponent) return

    setPlacementMode(false)

    setChallenger(album)
    setOpponent(opponent)

  }

  // ---------------------------
  // RESOLVE MATCH
  // ---------------------------

  async function resolveMatch(score: number) {

    if (!challenger || !opponent) return

    const [newA, newB] =
      updateRatings(
        challenger.rating,
        opponent.rating,
        score,
        challenger.comparisons,
        opponent.comparisons
      )

    const updatedChallenger: Album = {

      ...challenger,
      rating: newA,
      comparisons: challenger.comparisons + 1,
      placementMatches: placementMode
        ? challenger.placementMatches - 1
        : challenger.placementMatches

    }

    const updatedOpponent: Album = {

      ...opponent,
      rating: newB,
      comparisons: opponent.comparisons + 1

    }

    let updatedRanked =
      ranked.map(a =>
        a.id === opponent.id
          ? updatedOpponent
          : a
      )

    // placement finished

    if (placementMode &&
        updatedChallenger.placementMatches <= 0) {

      updatedRanked =
        [...updatedRanked.filter(a=>a.id!==updatedChallenger.id),
        updatedChallenger]

      updatedRanked.sort(
        (a,b)=>b.rating - a.rating
      )

      setRanked([...updatedRanked])

      setChallenger(null)
      setOpponent(null)

      if (user) {

        await saveRanking(user.id, updatedChallenger)
        await saveRanking(user.id, updatedOpponent)

      }

      return

    }

    // continue matches

    const nextOpponent =
      pickOpponent(updatedChallenger, updatedRanked)

    setRanked([...updatedRanked])

    setChallenger(updatedChallenger)
    setOpponent(nextOpponent)

    if (user) {

      await saveRanking(user.id, updatedChallenger)
      await saveRanking(user.id, updatedOpponent)

    }

  }

  // ---------------------------
  // CANCEL MATCH
  // ---------------------------

  function cancelComparison(){

    setChallenger(null)
    setOpponent(null)

  }

  // ---------------------------
  // LOGIN SCREEN
  // ---------------------------

  if (!user) {

    return (

      <div style={{ padding:"40px", fontFamily:"sans-serif" }}>

        <h1>Album Ranker</h1>

        <button
          onClick={async ()=>{

            const { error } =
              await supabase.auth.signInWithPassword({

                email:"btouts2000@gmail.com",
                password:"Vermeer101!"

              })

            if(error) console.error(error)

          }}
        >

          Login

        </button>

      </div>

    )

  }

  // ---------------------------
  // COMPARISON SCREEN
  // ---------------------------

  if (challenger && opponent) {

    return (

      <Comparison
        newAlbum={challenger}
        existingAlbum={opponent}
        onBetter={()=>resolveMatch(1)}
        onWorse={()=>resolveMatch(0)}
        onTie={()=>resolveMatch(0.5)}
        onCancel={cancelComparison}
      />

    )

  }

  // ---------------------------
  // MAIN APP
  // ---------------------------

  return (

    <div style={{ padding:"40px", fontFamily:"sans-serif" }}>

      <h1>Album Ranker</h1>

      <p>Logged in as <b>{user.email}</b></p>

      <button
        onClick={async()=>{
          await supabase.auth.signOut()
          setUser(null)
        }}
      >
        Logout
      </button>

      <input
        placeholder="Search albums..."
        value={query}
        onChange={e=>setQuery(e.target.value)}
        style={{
          display:"block",
          margin:"20px 0",
          padding:"8px",
          width:"300px"
        }}
      />

      <h2>Search Results</h2>

      {results.map(album=>(
        <AlbumCard
          key={album.id}
          album={album}
          onClick={()=>startComparison(album)}
        />
      ))}

      <h2>Current Rankings</h2>

      <RankingList
        albums={ranked}
        onPlayMatches={startRankedMatches}
      />

    </div>

  )

}

export default App