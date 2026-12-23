FROM node:24-alpine
WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm@12

# Copy package files
COPY package*.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

COPY . .
EXPOSE 3000
CMD ["pnpm", "start"]
