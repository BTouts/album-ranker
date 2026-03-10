export type Album = {
    id: string
    title: string
    artist: string
    year?: string
  
    rating: number
    comparisons: number
    placementMatches: number
  
    previousOpponents: string[] // frontend only
  }