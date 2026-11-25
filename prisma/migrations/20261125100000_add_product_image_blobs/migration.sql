-- Product cover images in the database when Supabase Storage is not configured (self-hosted deployments). Additive: a new table only.
CREATE TABLE IF NOT EXISTS "ProductImageBlob" (
    "key" TEXT NOT NULL,
    "contentType" TEXT NOT NULL DEFAULT 'image/webp',
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductImageBlob_pkey" PRIMARY KEY ("key")
);
