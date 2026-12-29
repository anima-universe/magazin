FROM node:24-alpine
WORKDIR /app
COPY src/engine ./src/engine
COPY src/ray/shop.ts src/ray/adviser.ts ./src/ray/
COPY service ./service
USER node
CMD ["node","service/server.ts"]
