# Image for one version of the target (clean base or a player's modified copy).
# Hidden tests are never copied in; they are mounted read-only at test time.
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY tests/public ./tests/public
RUN mkdir -p tests/hidden
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
