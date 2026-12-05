# Vite로 정적 파일을 빌드한 뒤 Nginx로 서빙한다.
# 지금은 루트(/) 경로 기준이며, 학교 Nginx의 /junhyeok/pj 접두사 대응은 배포 방식이 정해지면 추가한다.
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY deployment/static-site.nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
