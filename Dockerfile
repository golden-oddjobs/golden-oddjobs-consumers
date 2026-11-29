FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
# Which consumer runs is chosen by the compose service (command: node src/consumers/<name>.js)
CMD ["node", "src/consumers/logs.js"]
