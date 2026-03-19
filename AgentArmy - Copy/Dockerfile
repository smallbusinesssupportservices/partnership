FROM node:20-alpine

WORKDIR /app/runtime

# Copy package files for layer caching
COPY runtime/package.json runtime/package-lock.json ./
COPY runtime/packages/shared/package.json ./packages/shared/
COPY runtime/packages/firebase/package.json ./packages/firebase/
COPY runtime/packages/providers/package.json ./packages/providers/
COPY runtime/packages/connectors/package.json ./packages/connectors/
COPY runtime/packages/core/package.json ./packages/core/
COPY runtime/infra/api/package.json ./infra/api/

# Install dependencies
RUN npm ci

# Copy source code
COPY runtime/tsconfig.base.json ./
COPY runtime/packages/ ./packages/
COPY runtime/infra/ ./infra/

# Build packages in dependency order
RUN npm run build --workspace=@agentarmy/shared && \
    npm run build --workspace=@agentarmy/firebase && \
    npm run build --workspace=@agentarmy/providers && \
    npm run build --workspace=@agentarmy/connectors && \
    npm run build --workspace=@agentarmy/core && \
    npm run build --workspace=@agentarmy/cloudrun-api

# Set working directory to API
WORKDIR /app/runtime/infra/api

# Cloud Run sets PORT automatically
ENV PORT=8080
EXPOSE 8080

# Start the server
CMD ["node", "dist/server.js"]
