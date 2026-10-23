FROM node:24-alpine

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

EXPOSE 5173

# Desenvolvimento: o código é montado por volume e o Vite faz HMR.
CMD ["pnpm", "dev", "--host"]
