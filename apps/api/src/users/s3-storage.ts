import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import multerS3 from 'multer-s3';
import { basename } from 'node:path';

// shortcut: singleton reuses first credentials; reset _client = null in tests if needed
let _client: S3Client | null = null;

function getClient(
  endpoint: string,
  accessKey: string,
  secretKey: string,
): S3Client {
  if (!_client) {
    _client = new S3Client({
      endpoint,
      region: 'garage',
      credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
      forcePathStyle: true,
    });
  }
  return _client;
}

export function makeS3Storage(opts: {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  keyFn: (req: Express.Request, file: Express.Multer.File) => string;
}) {
  const client = getClient(opts.endpoint, opts.accessKey, opts.secretKey);
  const ALLOWED_TYPES: Record<string, string> = {
    'image/jpeg': 'image/jpeg',
    'image/png': 'image/png',
    'image/webp': 'image/webp',
  };
  return multerS3({
    s3: client,
    bucket: opts.bucket,
    contentType: (_req, file, cb) =>
      cb(null, ALLOWED_TYPES[file.mimetype] ?? 'application/octet-stream'),
    key: (req, file, cb) => cb(null, opts.keyFn(req, file)),
  });
}

export async function deleteS3Object(opts: {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  key: string;
}): Promise<void> {
  const client = getClient(opts.endpoint, opts.accessKey, opts.secretKey);
  await client.send(
    new DeleteObjectCommand({ Bucket: opts.bucket, Key: opts.key }),
  );
}

export function s3KeyFromUrl(url: string, bucket: string): string {
  try {
    const path = new URL(url).pathname.slice(1); // strip leading /
    // handle legacy URLs that embedded the bucket: cdn.example.com/bucket/key
    if (path.startsWith(`${bucket}/`)) return path.slice(bucket.length + 1);
    return path;
  } catch {
    return basename(url);
  }
}
