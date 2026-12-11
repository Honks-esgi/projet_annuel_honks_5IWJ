export class GameDto {
  igdbId: number;
  name: string;
  slug: string;
  coverUrl: string | null;
  genres: string[];
  platforms: string[];
  onlineMax: number;
  offlineMax: number;
  active: boolean;
  updatedAt: Date;
  isFavorite: boolean;
}
