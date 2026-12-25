-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMPTZ(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(3),
    "refreshTokenExpiresAt" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Play" (
    "userId" TEXT NOT NULL,
    "window" UUID NOT NULL,
    "seenAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Play_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Slot" (
    "userId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "save" UUID,
    "past" UUID[] DEFAULT ARRAY[]::UUID[],
    "games" UUID[] DEFAULT ARRAY[]::UUID[],
    "base" UUID,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "name" TEXT,
    "format" INTEGER,
    "summary" JSONB,
    "picture" BYTEA,
    "file" BYTEA,
    "savedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Slot_pkey" PRIMARY KEY ("userId","number")
);

-- CreateTable
CREATE TABLE "KeptSave" (
    "userId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "base" UUID,
    "name" TEXT,
    "format" INTEGER NOT NULL,
    "summary" JSONB NOT NULL,
    "file" BYTEA NOT NULL,
    "keptAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "KeptSave_pkey" PRIMARY KEY ("userId","number")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_username_key" ON "user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "session_expiresAt_idx" ON "session"("expiresAt");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "account_providerId_accountId_key" ON "account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "verification_expiresAt_idx" ON "verification"("expiresAt");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Play" ADD CONSTRAINT "Play_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Slot" ADD CONSTRAINT "Slot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeptSave" ADD CONSTRAINT "KeptSave_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Da qui in poi è scritto a mano: sono i limiti che il database fa rispettare da sé, qualunque cosa faccia il codice.
-- Prisma non li sa scrivere (docs/tecnica/salvataggi.md, 10).

-- Email e nome utente stanno sempre in minuscolo: così «Marta» e «marta» non possono essere due account (PA-02, PA-03).
ALTER TABLE "user" ADD CONSTRAINT "user_lowercase_check" CHECK ("username" = lower("username") AND "email" = lower("email"));

-- Gli slot sono tre. Una partita pesa al massimo 3 MB e la sua immagine 40 kB. La copia e il suo codice ci sono insieme o
-- non c'è nessuno dei due. La partita arriva già compressa: riprovarci sarebbe tempo perso.
ALTER TABLE "Slot" ADD CHECK (number BETWEEN 1 AND 3),
  ADD CHECK (octet_length(file) <= 3145728), ADD CHECK (octet_length(picture) <= 40960),
  ADD CHECK ((save IS NULL) = (file IS NULL)),
  ALTER COLUMN file SET STORAGE EXTERNAL;
ALTER TABLE "KeptSave" ADD CHECK (octet_length(file) <= 3145728), ALTER COLUMN file SET STORAGE EXTERNAL;

-- Ogni salvataggio lascia sul disco la copia di prima, finché PostgreSQL non passa a pulire: qui passa quando le righe
-- vecchie sono il 5%, invece del 20.
ALTER TABLE "Slot" SET (toast.autovacuum_vacuum_scale_factor = 0.05);
