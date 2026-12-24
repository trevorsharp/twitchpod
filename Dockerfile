FROM oven/bun:1.4.4-alpine AS base
WORKDIR /app

# Build UI
FROM base AS ui

COPY ui/package.json ui/bun.lock ./
RUN bun install --frozen-lockfile
COPY ./ui .
RUN bun run build

FROM base AS release

# Install dependencies
RUN apk add --no-cache nginx

# Install packages
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# Copy code
COPY index.ts ./
COPY ./src ./src

# Copy UI
COPY --from=ui /static ./static

# Copy NGINX configuration
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 3000/tcp
CMD ["sh", "-c", "nginx && bun run start"]
