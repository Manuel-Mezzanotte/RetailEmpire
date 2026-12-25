# Le due immagini del gioco: quella del sito (`node server.js`) e quella che applica le migrazioni al database. Da AI Giants,
# che gira sullo stesso mini PC. Le costruisce e le prova `npm run verify:image` (docs/TECNICA.md, 13).
ARG NODE_IMAGE=node:24-trixie-slim
FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
# serve al programma delle migrazioni di Prisma, che sceglie la sua versione già durante `npm ci`
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc prisma.config.ts ./
COPY prisma ./prisma
# ciò che npm scarica resta in una cache di Docker: non pesa nell'immagine, e la volta dopo non si riscarica
RUN --mount=type=cache,target=/root/.npm npm ci

FROM dependencies AS build
COPY . .
# la versione del gioco: qui git non c'è, e la dice chi costruisce. Senza ci si ferma: sarebbe `dev` per tutte, e chi gioca
# non saprebbe mai che ne è uscita una nuova
ARG NEXT_PUBLIC_BUILD
RUN test -n "$NEXT_PUBLIC_BUILD" || { echo "Manca --build-arg NEXT_PUBLIC_BUILD=<commit>"; exit 1; }
# qui non c'è nessun database: con build:check l'indirizzo non risponde, e se la costruzione lo cercasse si fermerebbe
RUN npm run build:check

FROM dependencies AS maintenance
ENV CHECKPOINT_DISABLE=1
USER node
CMD ["node", "node_modules/prisma/build/index.js", "migrate", "deploy"]

FROM base AS runtime
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/.next/models ./.next/models
COPY --from=build /app/public ./public
RUN install -d -o node -g node .next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
