import type { Album } from "../types/Album"
import AlbumCard from "./AlbumCard"

type Props = {
  albums: Album[]
  onPlayMatches?: (album: Album) => void
}

function getConfidence(comparisons: number) {

  const max = 30
  const pct = Math.min(comparisons / max, 1)

  return Math.round(pct * 100)

}

export default function RankingList({ albums, onPlayMatches }: Props){

  return (

    <div>

      <h2>My Rankings</h2>

      {albums.map((album,i)=>{

        const confidence = getConfidence(album.comparisons)

        return (

          <div
            key={album.id}
            style={{
              marginBottom:"10px",
              padding:"8px",
              border:"1px solid #ddd"
            }}
          >

            <div>

              <strong>#{i+1}</strong>

              {" "}({Math.round(album.rating)} Elo)

              {" "}• Confidence {confidence}%

            </div>

            <AlbumCard album={album}/>

            {onPlayMatches && (

              <button
                onClick={()=>onPlayMatches(album)}
                style={{marginTop:"6px"}}
              >

                Play Matches

              </button>

            )}

          </div>

        )

      })}

    </div>

  )

}