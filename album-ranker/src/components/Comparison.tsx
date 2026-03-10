import type { Album } from "../types/Album"
import AlbumCard from "./AlbumCard"

type Props = {
  newAlbum: Album
  existingAlbum: Album
  onBetter: () => void
  onWorse: () => void
  onTie: () => void
  onCancel: () => void
}

export default function Comparison({
  newAlbum,
  existingAlbum,
  onBetter,
  onWorse,
  onTie,
  onCancel
}: Props) {
  return (
    <div style={{padding:"40px"}}>
      <h2>Which album is better?</h2>

      <div style={{display:"flex",gap:"40px"}}>
        <div>
          <AlbumCard album={newAlbum}/>
          <button onClick={onBetter} style={{display:"block", marginTop:"8px"}}>Better</button>
        </div>

        <div>
          <AlbumCard album={existingAlbum}/>
          <button onClick={onWorse} style={{display:"block", marginTop:"8px"}}>Better</button>
        </div>
      </div>

      <button onClick={onTie} style={{marginTop:"20px"}}>I Don't Know</button>
      <button onClick={onCancel} style={{marginLeft:"10px", marginTop:"20px"}}>Cancel</button>
    </div>
  )
}