FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY src ./src
COPY shared ./shared
COPY public ./public
COPY tools ./tools
RUN npm run build && node tools/precompresse.js && npm prune --omit=dev
ENV NODE_ENV=production
EXPOSE 2567
CMD ["node", "src/index.js"]
