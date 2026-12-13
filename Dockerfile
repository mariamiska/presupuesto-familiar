# Build en una etapa, runtime en otra: la imagen final no lleva node_modules de dev.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
# npm ci falla: el lock se genera en macOS y faltan los opcionales de linux.
RUN npm install --no-audit --no-fund
COPY . .
# Next necesita las NEXT_PUBLIC_* en tiempo de build porque quedan dentro del bundle del cliente.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
EXPOSE 3000
CMD ["node", "server.js"]
