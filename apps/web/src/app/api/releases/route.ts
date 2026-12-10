import { NextResponse } from "next/server";

export interface ApkRelease {
  version: string;
  date: string;
  notes: string;
  downloadUrl: string;
  sizeBytes: number;
  prerelease: boolean;
}

interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  published_at: string | null;
  created_at: string;
  prerelease: boolean;
  draft: boolean;
  assets: GitHubAsset[];
}

const DEFAULT_REPO = "Honks-esgi/projet_annuel_honks_5IWJ";

export async function GET() {
  const repo = process.env.GITHUB_RELEASES_REPO || DEFAULT_REPO;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "honks-web",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=15`,
      {
        headers,
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: `GitHub Releases a répondu ${response.status}.` },
        { status: 502 }
      );
    }

    const raw = (await response.json()) as GitHubRelease[];
    const releases: ApkRelease[] = raw
      .filter((r) => !r.draft)
      .map((r) => {
        const apkAsset = r.assets.find((a) =>
          a.name.toLowerCase().endsWith(".apk")
        );
        if (!apkAsset) return null;

        const isoDate = r.published_at || r.created_at;
        const date = isoDate ? isoDate.slice(0, 10) : "";
        const rawNotes = (r.body || r.name || "").trim();
        const firstLine = rawNotes.split(/\r?\n/)[0]?.trim() || r.tag_name;

        return {
          version: r.tag_name,
          date,
          notes: firstLine,
          downloadUrl: apkAsset.browser_download_url,
          sizeBytes: apkAsset.size,
          prerelease: r.prerelease,
        };
      })
      .filter((item): item is ApkRelease => item !== null);

    return NextResponse.json({ releases });
  } catch {
    return NextResponse.json(
      { error: "Impossible de joindre l'API GitHub Releases." },
      { status: 502 }
    );
  }
}
